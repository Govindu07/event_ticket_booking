# Ticket Booking Backend Implementation

## Existing setup retained
- Node.js, TypeScript, Express 5
- Prisma 7 with MariaDB adapter and MySQL database
- JWT authentication, bcrypt password hashing, Zod validation
- Vitest and Supertest integration tests

## Environment
Keep your existing `.env` file private. It must define:

```env
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/DATABASE_NAME"
JWT_SECRET="a-long-random-secret-at-least-32-characters"
PORT=3000
```

Do not commit `.env`.

## Install / generate / migrate

```powershell
npm install
npx prisma generate --config prisma7.config.ts
npx prisma migrate dev --config prisma7.config.ts --name init
```

If the database tables already exist, inspect migration status before running a migration. Do not reset the database.

## Run

```powershell
npm run dev
```

Health check: `GET http://localhost:3000/health`

## API endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/events` (ADMIN)
- `GET /api/events`
- `GET /api/events/search?q=concert&category=Music`
- `GET /api/events/:id`
- `PUT /api/events/:id` (ADMIN)
- `DELETE /api/events/:id` (ADMIN; only when no seats have been booked)
- `POST /api/events/:id/book` (authenticated; body `{ "tickets": 2 }`)
- `POST /api/events/:id/add-seats` (ADMIN; body `{ "seats": 50 }`)
- `GET /api/bookings/me` (authenticated)
- `POST /api/bookings/:id/cancel` (owner only, before event start)

Registration always creates a USER. Promote the intended administrator through a controlled database operation; never accept a role from public registration input.

## Tests

The integration suite uses the configured MySQL database and creates uniquely named test records. Run it against a dedicated development/test database:

```powershell
npm test
```

The suite cleans up its own test records; it does not reset or drop the database.


# Evently — Event Ticket Booking Frontend

## Screenshots

### Homepage

![Event Ticket Booking Homepage](./screenshots/event_ticket_booking.png)

React single-page application for the Event Ticket Booking System assessment.

## Requirements
- Node.js 18+
- The assessment backend running locally (default: `http://localhost:3000`)

## Run locally
```bash
npm install
cp .env.example .env
npm run dev
```
On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Open http://localhost:5173.

Set `VITE_API_URL` in `.env` to the backend origin if it is not `http://localhost:3000`.

## Included UI
- Registration and login
- Upcoming event listing and search
- Category filter
- Ticket booking
- My bookings and cancellation
- Admin event create, update, delete and add-seats controls
- Responsive layout with Tailwind CSS

## Backend API integration
The frontend calls the assessment routes:
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/events`, `GET /api/events/search`
- `POST /api/events/:id/book`
- `POST /api/events/:id/add-seats`
- `PUT /api/events/:id`, `DELETE /api/events/:id`
- `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`

The UI assumes login returns `{ token }` or `{ accessToken }`. It expects event lists as an array or `{ events: [] }`, and bookings as an array or `{ bookings: [] }`. If your backend uses different response field names or a different event date/price/seat property, adjust the normalization helpers and field mappings in `src/App.jsx`.

## Important
This frontend is a client for the assessment backend; it does not replace backend authorization. Admin routes must remain protected by the backend. Verify all flows against your actual API before submission.
