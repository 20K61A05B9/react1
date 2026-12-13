import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MongoClient, ObjectId } from 'mongodb';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { demoMode, seed } from './demo.js';

const { JWT_SECRET, MONGODB_URI, PORT = 3000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters in .env.');
}

const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
await client.connect();
const db = client.db();
await seed(db);

const users = db.collection('users');
const routes = db.collection('routes');
const bookings = db.collection('bookings');
const app = express();
const cookie = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
};

app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

function publicUser({ _id, name, email, role, protected: protectedAdmin }) {
  return { _id, name, email, role, protected: Boolean(protectedAdmin) };
}

function fail(res, status, message) {
  return res.status(status).json({ message });
}

function objectId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value) ? new ObjectId(value) : null;
}

async function session(req, res, next) {
  let id;
  try {
    const token = jwt.verify(req.cookies.wayfare_session, JWT_SECRET, { algorithms: ['HS256'] });
    id = objectId(token.sub);
  } catch {
    return fail(res, 401, 'Please sign in to continue.');
  }
  req.user = id && await users.findOne({ _id: id }, { projection: { password: 0 } });
  if (!req.user) return fail(res, 401, 'Please sign in to continue.');
  next();
}

function admin(req, res, next) {
  if (req.user.role !== 'admin') return fail(res, 403, 'Administrator access is required.');
  next();
}

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return null;
  return { email, password };
}

app.get('/api/config', (req, res) => res.json({ demoMode }));
app.get('/api/routes', async (req, res) => res.json(await routes.find().sort({ departure: 1 }).toArray()));

app.post('/api/auth/register', async (req, res) => {
  const account = credentials(req.body);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!account || name.length < 2 || name.length > 80) {
    return fail(res, 400, 'Enter a name, a valid email, and a password of at least 8 characters (up to 72 bytes).');
  }
  const { email, password } = account;
  await users.insertOne({ name, email, password: await bcrypt.hash(password, 12), role: 'user' });
  res.status(201).json({ message: 'Account created. You can now sign in.' });
});

app.post('/api/auth/login', async (req, res) => {
  const account = credentials(req.body);
  const loginType = req.body?.loginType;
  const user = account && await users.findOne({ email: account.email });
  if (!user || !await bcrypt.compare(account.password, user.password) ||
      (loginType === 'admin' && user.role !== 'admin')) {
    return fail(res, 401, 'Email or password is incorrect for this sign-in.');
  }
  const token = jwt.sign({}, JWT_SECRET, { subject: String(user._id), expiresIn: '8h' });
  res.cookie('wayfare_session', token, { ...cookie, maxAge: 8 * 60 * 60 * 1000 });
  res.json(publicUser(user));
});

app.get('/api/auth/me', session, (req, res) => res.json(publicUser(req.user)));
app.post('/api/auth/logout', (req, res) => res.clearCookie('wayfare_session', cookie).sendStatus(204));

app.get('/api/bookings', session, async (req, res) => {
  const match = req.user.role === 'admin' ? {} : { userId: req.user._id };
  const results = await bookings.aggregate([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'passenger' } },
    { $set: { passenger: { $arrayElemAt: ['$passenger.name', 0] } } },
  ]).toArray();
  res.json(results);
});

async function bookingInput(body) {
  if (!body) return null;
  const userId = objectId(body.userId);
  const { route, date, seat, status } = body;
  if (!userId || typeof route !== 'string' || typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(seat) ||
      !['Confirmed', 'Pending', 'Cancelled'].includes(status)) return null;

  const day = new Date(date);
  if (isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  const [passenger, service] = await Promise.all([
    users.findOne({ _id: userId }),
    routes.findOne({ code: route }),
  ]);
  if (!passenger || !service || seat < 1 || seat > service.seats) return null;
  return { userId, route, date, seat, status };
}

app.post('/api/bookings', session, admin, async (req, res) => {
  const data = await bookingInput(req.body);
  if (!data) return fail(res, 400, 'Choose a passenger, route, valid date, and a seat within the vehicle capacity.');
  const { insertedId } = await bookings.insertOne({ ...data, createdAt: new Date() });
  res.status(201).json({ _id: insertedId });
});

app.put('/api/bookings/:id', session, admin, async (req, res) => {
  const id = objectId(req.params.id);
  const data = id && await bookingInput(req.body);
  if (!data) return fail(res, 400, 'Choose a passenger, route, valid date, and a seat within the vehicle capacity.');
  const result = await bookings.updateOne({ _id: id }, { $set: data });
  if (!result.matchedCount) return fail(res, 404, 'Booking not found.');
  res.sendStatus(204);
});

app.delete('/api/bookings/:id', session, admin, async (req, res) => {
  const id = objectId(req.params.id);
  const result = id && await bookings.deleteOne({ _id: id });
  if (!result?.deletedCount) return fail(res, 404, 'Booking not found.');
  res.sendStatus(204);
});

app.get('/api/users', session, admin, async (req, res) => {
  const accounts = await users.find({}, { projection: { password: 0 } }).sort({ name: 1 }).toArray();
  res.json(accounts.map(publicUser));
});

app.patch('/api/users/:id/role', session, admin, async (req, res) => {
  const id = objectId(req.params.id);
  const role = req.body?.role;
  if (!id || !['admin', 'user'].includes(role)) return fail(res, 400, 'Choose a valid account and role.');
  if (req.user._id.equals(id)) return fail(res, 400, 'You cannot change your own role.');
  const target = await users.findOne({ _id: id });
  if (!target) return fail(res, 404, 'Account not found.');
  if (target.protected) return fail(res, 400, 'The initial administrator role is protected.');
  await users.updateOne({ _id: id }, { $set: { role } });
  res.sendStatus(204);
});

app.use('/api', (req, res) => fail(res, 404, 'API endpoint not found.'));

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (req, res) => res.sendFile(dist + 'index.html'));
}

app.use((error, req, res, next) => {
  if (error.code === 11000) {
    const message = error.keyPattern?.email ? 'That email is already registered.' : 'That seat is already booked for this trip.';
    return fail(res, 409, message);
  }
  if (error.status === 400 || error.status === 413) return fail(res, error.status, 'Invalid request body.');
  console.error(error);
  fail(res, 500, 'Something went wrong. Please try again.');
});

app.listen(Number(PORT), '0.0.0.0', () => console.log(`Wayfare listening on port ${PORT}`));
