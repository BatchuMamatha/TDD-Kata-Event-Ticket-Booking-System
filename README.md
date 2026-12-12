# EventCraft — Event Ticket Booking System (TDD Kata)

A full-stack, concurrency-safe **Event Ticket Booking System** built with **Node.js (v24) + TypeScript + Express + SQLite** on the backend and **React + Vite + Tailwind CSS** on the frontend.

Designed and built iteratively in Agile modules following strict **Red → Green → Refactor Test-Driven Development (TDD)**, clean layered architecture (SOLID), and full AI transparency.

---

## Table of Contents

1. [Problem Deconstruction & Solution Design](#problem-deconstruction--solution-design)
2. [Key Architectural & UX Highlights](#key-architectural--ux-highlights)
3. [Tech Stack & Project Structure](#tech-stack--project-structure)
4. [REST API Reference](#rest-api-reference)
5. [Local Setup & Running the Application](#local-setup--running-the-application)
6. [Application Screenshots](#application-screenshots)
7. [Test & Coverage Report](#test--coverage-report)
8. [My AI Usage](#my-ai-usage)

---

## Problem Deconstruction & Solution Design

Rather than building a naive `read -> check -> write` CRUD app that breaks under simultaneous bookings or retroactive price edits, the system is engineered around an **atomic ticket inventory ledger**:

- **Concurrency-Safe Bookings (`BEGIN IMMEDIATE` + Conditional SQL):**
  Seat deduction executes atomically in SQLite:
  ```sql
  UPDATE events
  SET seats_available = seats_available - ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = ? AND seats_available >= ?
  ```
  If two users simultaneously request the last remaining seats, only one succeeds (`201 Created`) and the competing request receives `409 Conflict` with zero overselling.
- **Immutable Price-Snapshot Ledger:**
  Each booking locks `unit_price` and `total_price` (`ticketPrice * tickets`) at purchase time so subsequent Admin ticket-price updates never alter historical booking totals.
- **Strict Business-Rule Enforcement (Server + DB Constraints):**
  - Case-insensitive unique `eventCode` on create and update (`409 Conflict` on collision).
  - Whole-number `tickets >= 1` and `<= seatsAvailable` (`400` / `409` without mutating seats).
  - Past/started events cannot be booked or cancelled (`400 Bad Request`).
  - Owner-only, single-use booking cancellation that atomically marks the booking `cancelled` and restores its tickets to `seatsAvailable`.
  - Role-based access control: public registration always assigns `user` role; event creation, update, deletion, and seat restocking require `admin` role (`403 Forbidden` otherwise).

---

## Key Architectural & UX Highlights

- **Clean Layered Backend (`routes → controllers → services → repositories → db`):**
  - Thin HTTP controllers, Zod request-body validation (`validateBody`), centralized `AppError` hierarchy (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`), and uniform JSON error responses via `errorHandler`.
  - File-backed SQLite (`node:sqlite` with `WAL` mode, `PRAGMA busy_timeout = 5000`, and `PRAGMA foreign_keys = ON`).
- **Modern Riso-Print Festival Poster React + Tailwind SPA:**
  - **Interactive Curved Amphitheatre Seat Map (`SeatMapPicker`):** 152-seat curved SVG stage map (`Front Orchestra`, `Mezzanine`, `Balcony`) synchronized with each event's live `seatsAvailable` count, keyboard arrow navigation, hover tooltips, `"Find best seats"` contiguous-seat finder, and a **5-minute (`05:00`) countdown hold ring** before confirming.
  - **Quick-Book Stepper & Urgency Indicators:** Event cards feature availability progress bars, `Selling Fast` / `Sold Out` / `Started` status, and a `Book Tickets` button (disabled when sold out or started).
  - **Perforated Digital Passes (`My bookings`):** Sun-yellow tear-away ticket cards with deterministic SVG QR codes (`EC-<id>-<eventCode>`), `Copy ticket ID`, locked booking rate, and two-step pre-event cancellation.
  - **Admin Console:** KPI summary cards (Total Events, Upcoming Events, Available Seats, Sold-Out Events), inline `+ Seats` restocking modal, and full event CRUD table.

---

## Tech Stack & Project Structure

- **Backend:** Node.js `v24`, TypeScript, Express, SQLite (`node:sqlite`), `jsonwebtoken`, `bcryptjs`, `zod`, `vitest`, `supertest`, `@vitest/coverage-v8`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, `lucide-react`, Vitest, React Testing Library

```text
.
├── backend/
│   ├── src/
│   │   ├── controllers/       # AuthController, EventController, BookingController
│   │   ├── db/                # database.ts (WAL + withTransaction), schema.ts, seed.ts
│   │   ├── errors/            # AppError semantic HTTP error hierarchy
│   │   ├── middleware/        # authMiddleware.ts, validate.ts, errorHandler.ts
│   │   ├── repositories/      # UserRepository, EventRepository, BookingRepository
│   │   ├── routes/            # authRoutes.ts, eventRoutes.ts, bookingRoutes.ts
│   │   ├── services/          # AuthService, EventService, BookingService
│   │   ├── types/             # Domain & Express Request types
│   │   ├── utils/             # asyncHandler.ts, params.ts
│   │   ├── app.ts             # Express app factory (DB injected for isolated tests)
│   │   └── server.ts          # HTTP entrypoint
│   └── tests/
│       ├── unit/              # database, errors, authMiddleware, authService, eventService, bookingService
│       └── integration/       # health, auth, events, bookings (incl. parallel concurrency test)
├── frontend/
│   ├── src/
│   │   ├── components/        # Navbar, EventCard, SeatMapPicker, QrCodeSvg, BookTicketsModal, EventFormModal, AddSeatsModal, ErrorBanner
│   │   ├── context/           # AuthContext (JWT + user session persistence)
│   │   ├── pages/             # LoginPage, RegisterPage, EventsDashboardPage, MyBookingsPage, AdminDashboardPage
│   │   ├── services/          # Typed fetch API client
│   │   ├── tests/             # Vitest + React Testing Library component & page tests
│   │   └── utils/             # Currency, date formatting, category styles
├── docs/
│   └── screenshots/           # Live UI screenshots
└── prompts/                   # Raw unedited AI conversation logs (see submission notes)
```

---

## REST API Reference

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check & live SQLite connectivity check |
| `POST` | `/api/auth/register` | Public | Register standard user (`role: "user"`) and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user/admin and return JWT |
| `GET` | `/api/events` | Protected | List all upcoming events chronologically (`?includePast=true` for all) |
| `GET` | `/api/events/search` | Protected | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create new event (rejects duplicate `eventCode` with `409`) |
| `PUT` | `/api/events/:id` | Admin | Update event details (validates `eventCode` uniqueness) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/book` | Protected | Book `{ tickets }` atomically (validates seats, whole integer, upcoming date) |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add `{ seats }` to an event |
| `GET` | `/api/bookings/me` | Protected | View logged-in user's bookings with event details |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel booking pre-event and return tickets to `seatsAvailable` |

---

## Local Setup & Running the Application

### Prerequisites
- **Node.js `>= 22.10`** (tested on **Node.js `v24.9.0`** with built-in `node:sqlite`)
- **npm `>= 10`**

### 1. Clone & Configure Backend
```bash
git clone https://github.com/BatchuMamatha/TDD-Kata-Event-Ticket-Booking-System.git
cd TDD-Kata-Event-Ticket-Booking-System

cd backend
npm install
```

Optional: copy `backend/.env.example` to `backend/.env` if you want to customize `PORT`, `JWT_SECRET`, `DB_PATH`, or `CLIENT_ORIGIN` (sensible defaults are built in for local development):
```env
PORT=5000
JWT_SECRET=dev-super-secret-change-in-production
JWT_EXPIRES_IN=24h
DB_PATH=./data/events.db
CLIENT_ORIGIN=http://localhost:5173
```

Seed the SQLite database with the demo Admin, Demo User, and 5 sample events:
```bash
npm run seed
```

Start the backend API (`http://localhost:5000`):
```bash
npm run dev
```

### 2. Configure & Run Frontend
Open a second terminal from the repository root:
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser. (Vite automatically proxies `/api/*` requests to `http://localhost:5000`.)

### Seeded Demo Accounts
Running `npm run seed` in `backend/` reads `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` from `backend/.env` (or generates random local passwords and prints them in the terminal if omitted):

| Role | Email | Password Source |
| :--- | :--- | :--- |
| **Standard User** | `alex@eventcraft.dev` | `SEED_USER_PASSWORD` in `.env` or printed by `npm run seed` |
| **Admin** | `admin@eventcraft.dev` | `SEED_ADMIN_PASSWORD` in `.env` or printed by `npm run seed` |

*(You can also create a standard account directly from the `/register` screen.)*

---

## Application Screenshots

### Upcoming Events Dashboard & Multi-Facet Search
![Upcoming Events Dashboard](docs/screenshots/upcoming-events.png)

### My Bookings & Digital Pass Actions
![My Bookings Page](docs/screenshots/my-bookings.png)

### Admin Console (KPI Strip, Seat Restocking & Event Management)
![Admin Console](docs/screenshots/admin-console.png)

---

## Test & Coverage Report

All tests run against **real file-backed SQLite databases** (no in-memory DB mocks on integration paths) and **React Testing Library / jsdom** for frontend components.

### Commands
```bash
# Backend typecheck, tests & coverage
npm --prefix backend run typecheck
npm --prefix backend run test:coverage

# Frontend tests & production build
npm --prefix frontend test
npm --prefix frontend run build
```

### Latest Verified Results
- **Backend (`vitest run --coverage`):** **10 test files passed — 39 / 39 tests passed** (`tsc --noEmit`: 0 errors)
  - Unit suites: `errors.test.ts` (1), `database.test.ts` (4), `authMiddleware.test.ts` (4), `authService.test.ts` (4), `eventService.test.ts` (6), `bookingService.test.ts` (5)
  - Integration suites: `health.test.ts` (2), `auth.test.ts` (4), `events.test.ts` (4), `bookings.test.ts` (5, including parallel `Promise.all` overselling prevention)
  - **V8 Coverage Summary:**
    - `src/app.ts`, `src/controllers/*`, `src/routes/*`, `src/errors/*`, `src/db/schema.ts`: **100%**
    - `src/services/*`: **97.48%** (`AuthService`: 100%, `EventService`: 97.36%, `BookingService`: 95.18%)
    - `src/repositories/*`: **95.80%**
    - `src/db/database.ts`: **96.96%**
    - Overall (`All files`, including CLI-only `seed.ts`): **85.20% statements / 97.89% functions**
- **Frontend (`vitest run`):** **5 test files passed — 7 / 7 tests passed** (`SeatMapPicker.test.tsx`, `EventCard.test.tsx`, `BookTicketsModal.test.tsx`, `MyBookingsPage.test.tsx`, `LoginPage.test.tsx`), and `tsc -b && vite build` succeeded cleanly.

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini):** Used as a pair-programming collaborator across planning, TDD implementation, refactoring, and live UI verification.

### How I Used AI
1. **Structured Problem Deconstruction & Specification:** Worked through a 4-step workflow (Deconstruct → Benchmark → Ideate → Validate) to lock down exact REST contracts, edge cases (fractional ticket counts, case-insensitive `eventCode` collisions, past-event guards, and concurrent seat contention), and layered TypeScript architecture before writing code.
2. **Test-Driven Development (`Red → Green → Refactor`):** Generated comprehensive unit and Supertest integration test suites first (`[RED]`), verified they failed, implemented minimal layered code (`[GREEN]`), and refactored duplicated helpers (`ErrorBanner`, `requireAuthenticatedUser`, `assertUniqueEventCode`, `createUserWithRole`) (`[REFACTOR]`)—with every AI-assisted commit tagged with a `Co-authored-by:` trailer.
3. **Frontend Scaffolding & Automated Browser Verification:** Used AI assistance to scaffold the React + Tailwind v4 SPA and verify the live running app end-to-end (Login → Upcoming Events → Ticket Booking → My Bookings → Digital Pass → Admin Console) in a real browser.

### Reflection on Impact
AI significantly accelerated boilerplate setup (Express wiring, Zod schemas, Tailwind layouts, and repetitive test scaffolding), freeing me to focus on **domain invariants and correctness**—such as wrapping SQLite seat deductions in `BEGIN IMMEDIATE` transactions, locking historical ticket prices on booking rows, and preventing client-side role escalation. At the same time, automated tests and `tsc` caught real issues immediately (such as missing Vite `ImportMeta.env` types and ambiguous Testing Library text selectors), reinforcing that AI speed works best when paired with strict TDD and continuous verification.

---

## AI Chat History (`prompts/`)

Per assessment guidelines, the raw, unedited AI session transcript is included in [`prompts/antigravity-session-transcript.jsonl`](prompts/antigravity-session-transcript.jsonl).

---

## License

Copyright (c) 2026 **Batchu Mamatha**. All Rights Reserved. See [LICENSE](LICENSE) for details.
