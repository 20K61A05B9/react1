I installed the dependencies, configured .env, installed local MongoDB, and built the frontend. 30 API checks passed, including login, booking changes, seat conflicts, and admin permissions.
Login	Email	Password
Admin	admin@wayfare.demo	Wayfare123!
Passenger	rider@wayfare.demo	Wayfare123!


After stopping the app or restarting your PC, run:
cd /home/ram/wayfare
npm run local
Explain the project like this:
“Wayfare is a bus booking management application built with React, Node.js, Express, and MongoDB. Visitors can browse routes. Passengers can view their tickets. Administrators can create, update, and delete bookings and manage account roles. The backend handles authentication, authorization, validation, and database operations.”

The request flow is:
React screen → Fetch request → Express API → MongoDB
React screen ← JSON response ← Express API ← Database result
What API is used?

This project uses its own REST API, built with Express. React calls it using the browser’s fetch() function.
API	Purpose
GET /api/routes	Display bus routes
POST /api/auth/register	Create a passenger account
POST /api/auth/login	Sign in
GET /api/auth/me	Get the current account
GET /api/bookings	Get permitted bookings
POST /api/bookings	Admin creates a booking
PUT /api/bookings/:id	Admin edits a booking
DELETE /api/bookings/:id	Admin deletes a booking
PATCH /api/users/:id/role	Admin changes another account’s role


There is no external bus booking API or payment gateway. The route timetable and fares are seeded demo data.

How is MongoDB used?

The database is named wayfare. It uses the native MongoDB Node.js driver, without Mongoose.
Collection	Stores
users	Names, emails, password hashes, roles
routes	Cities, times, fares, seat capacity
bookings	Passenger ID, route code, date, seat, status


A booking references its passenger through userId. The backend uses MongoDB’s $lookup aggregation to include the passenger’s name.

A unique compound index on route, date, and seat prevents duplicate Confirmed or Pending reservations. Cancelled bookings release the seat. I verified this with simultaneous booking requests.

How does admin access work?
1. Registration always creates a passenger with role: "user".
2. Login checks the password against its bcrypt hash.
3. Successful login creates an eight-hour signed JWT, stored in an HTTP-only cookie.
4. On protected requests, Express verifies the JWT and loads the account’s current role from MongoDB.
5. The admin() middleware permits admin actions only when role === "admin".
Selecting “Admin” on the login screen does not grant permission. The backend checks the stored role. Existing admins can grant or revoke access under User Access.

Useful interview answers:
- Authentication vs authorization? Authentication checks who you are; authorization checks what you may do.
- How are other passengers’ tickets protected? The server filters bookings using the signed-in account’s ID.
- Are passwords encrypted? They are hashed using bcrypt; the original password is never stored.
- What happens if two people reserve the same seat? MongoDB accepts one active reservation; the other request receives HTTP 409 Conflict.
- What would you improve? Passenger booking, payment integration, login rate limiting, audit logs, and pagination. These are future features.
I saved a fuller explanation, interview Q&A, and demonstration steps in your
