# Evently — Event Ticket Booking Frontend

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