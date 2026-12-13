# Wayfare

Wayfare is a bus ticket booking demo built with React, Node.js, Express, and MongoDB. Visitors can browse daily routes, passengers can view their own tickets, and administrators can manage bookings and account access.

## Run locally

You need Node.js 20.19+ or 22.12+ and MongoDB 7.0 or later. Start a local MongoDB instance or use a MongoDB Atlas connection string. Then run:

```sh
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `JWT_SECRET` in `.env`. Set `MONGODB_URI` to your database URI, including a database name. Keep `DEMO_MODE=true` for the interview data. Run:

```sh
npm run build
npm start
```

Open http://localhost:3000. For frontend development with hot reload, run `npm run dev` and open the Vite URL it prints. That command uses port 3000 for the API and proxies API calls from Vite.

With demo mode on, the login page has one-click demo buttons for both roles. You can also use these credentials:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@wayfare.demo` | `Wayfare123!` |
| Passenger | `rider@wayfare.demo` | `Wayfare123!` |

To run with your own first administrator, use a fresh database, set `DEMO_MODE=false`, and set both `ADMIN_EMAIL` and `ADMIN_PASSWORD` before starting. Turning off demo mode leaves any existing demo data in the database. Set `COOKIE_SECURE=true` when serving over HTTPS http://localhost:5174/  outside local development.

## A three-minute interview demo

1. Start at **Overview**. Search for Boston and open a route to show its departure, arrival, service, and fare.
2. Sign in with **Try passenger demo**. Open a booking in **My Tickets** and explain that passengers can only read their own records.
3. Sign out, select **Admin**, and click **Try admin demo**. Add a booking for Jamie Rivera. Choose a future date, an unused seat such as 20, and a route. Edit the booking and change its status.
4. Open **User Access**. Grant admin access to a newly registered passenger, then revoke it. Explain that the server reads each account's current role on every authenticated request, so an already signed-in account gets the new permissions on its next request. Refreshing also updates the interface.
5. Sign in as the passenger again to see the new ticket. Switch back to the admin and delete the test booking to demonstrate the full booking lifecycle.

## What to say

> React renders the screens and calls the Express API. Express verifies the login, decides what the account can access, and reads or writes MongoDB. Passengers see their own bookings. Admins manage system-wide bookings and assign access.

| Collection | Fields you can explain |
| --- | --- |
| `users` | Name, unique email, bcrypt password hash, role, and an optional protected-administrator flag |
| `routes` | Route code, cities, recurring daily times, service, fare, and seat capacity |
| `bookings` | Passenger ID, route code, travel date, seat, status, and creation time |

- **Registration and login.** Registration always creates a passenger account and hashes the password with bcrypt. Login checks that hash and issues a signed JWT in an HTTP-only cookie. The token contains the account ID and expires after eight hours.
- **Authorization.** The server verifies the token, loads the current account from MongoDB, and applies the role check before executing admin actions. The passenger booking query filters by the account ID from the verified session.
- **Seat conflicts.** A partial unique MongoDB index covers route, date, and seat for confirmed or pending bookings. If two admins try to reserve the same seat at once, MongoDB accepts one and the API returns a conflict for the other. Cancelling a booking frees that seat.
- **Role changes.** An administrator can grant or revoke access for other accounts. The seeded administrator is protected so the app retains an administrator.

| Action | API |
| --- | --- |
| Browse routes | `GET /api/routes` |
| Register, sign in, sign out | `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout` |
| Read bookings | `GET /api/bookings` |
| Create, edit, delete bookings | `POST /api/bookings`, `PUT /api/bookings/:id`, `DELETE /api/bookings/:id` |
| List accounts or change a role | `GET /api/users`, `PATCH /api/users/:id/role` |

Start with [server/index.js](server/index.js) for authentication and the API. [server/demo.js](server/demo.js) creates indexes and seeds the route catalog. [src/main.jsx](src/main.jsx) contains the route browser and login screens. [src/management.jsx](src/management.jsx) contains the ticket list, booking forms, and user access screen.

The demo uses a seeded daily timetable and fixed fares. Booking creation is an administrator action. Payments and passenger self-service are outside this demo's scope.
