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
