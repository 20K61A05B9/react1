import bcrypt from 'bcryptjs';

export const routes = [
  { code: 'WF-101', from: 'San Francisco', to: 'Los Angeles', departure: '08:00', arrival: '14:30', fare: 38, type: 'Express', seats: 42 },
  { code: 'WF-204', from: 'New York', to: 'Boston', departure: '09:15', arrival: '13:40', fare: 29, type: 'Express', seats: 42 },
  { code: 'WF-318', from: 'Chicago', to: 'Milwaukee', departure: '10:30', arrival: '12:15', fare: 18, type: 'Standard', seats: 36 },
  { code: 'WF-426', from: 'Seattle', to: 'Portland', departure: '11:00', arrival: '14:25', fare: 25, type: 'Standard', seats: 36 },
  { code: 'WF-512', from: 'Los Angeles', to: 'San Francisco', departure: '13:45', arrival: '20:15', fare: 38, type: 'Express', seats: 42 },
  { code: 'WF-606', from: 'Boston', to: 'New York', departure: '15:10', arrival: '19:35', fare: 29, type: 'Standard', seats: 36 },
];

export const demoMode = process.env.DEMO_MODE === 'true';

export async function seed(db) {
  const users = db.collection('users');
  const bookings = db.collection('bookings');

  await users.createIndex({ email: 1 }, { unique: true });
  await db.collection('routes').createIndex({ code: 1 }, { unique: true });
  await bookings.createIndex({ route: 1, date: 1, seat: 1 }, {
    unique: true,
    partialFilterExpression: { status: { $in: ['Confirmed', 'Pending'] } },
  });

  for (const route of routes) {
    await db.collection('routes').updateOne({ code: route.code }, { $setOnInsert: route }, { upsert: true });
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (Boolean(ADMIN_EMAIL) !== Boolean(ADMIN_PASSWORD)) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD together.');
  }
  if (ADMIN_EMAIL) await createUser('Administrator', ADMIN_EMAIL.trim().toLowerCase(), ADMIN_PASSWORD, 'admin');
  if (!demoMode) return;

  await createUser('Alex Morgan', 'admin@wayfare.demo', 'Wayfare123!', 'admin');
  const rider = await createUser('Jamie Rivera', 'rider@wayfare.demo', 'Wayfare123!', 'user');
  if (!rider.upsertedId) return;

  const today = Date.now();
  await bookings.insertMany([
    { userId: rider.upsertedId, route: 'WF-101', date: dateAfter(3), seat: 12, status: 'Confirmed', createdAt: new Date(today) },
    { userId: rider.upsertedId, route: 'WF-204', date: dateAfter(8), seat: 7, status: 'Pending', createdAt: new Date(today - 1000) },
    { userId: rider.upsertedId, route: 'WF-318', date: dateAfter(-7), seat: 4, status: 'Cancelled', createdAt: new Date(today - 2000) },
  ]);

  function dateAfter(days) {
    return new Date(today + days * 86_400_000).toISOString().slice(0, 10);
  }

  async function createUser(name, email, password, role) {
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new Error('Bootstrap passwords must be at least 8 characters and at most 72 bytes.');
    }
    return users.updateOne({ email }, {
      $setOnInsert: { name, email, password: await bcrypt.hash(password, 12), role, protected: role === 'admin' },
    }, { upsert: true });
  }
}
