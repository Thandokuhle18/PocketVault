# PocketVault

**Live app: [https://pocket-vault-lac.vercel.app](https://pocket-vault-lac.vercel.app)**

PocketVault helps small business owners plan, track, and protect their money so they can stay profitable and debt-free.

## Screen previews

Screenshots of PocketVault captured from a signed-in live session.

| Dashboard | Ledger | Bills |
|---|---|---|
| ![Dashboard with cash on hand and approval alert](docs/screenshots/dashboard.png) | ![Owner ledger with transactions](docs/screenshots/ledger.png) | ![Bills screen with overdue bills](docs/screenshots/bills.png) |

| Planner | Approvals |
|---|---|
| ![Financial planner with monthly expense estimates](docs/screenshots/planner.png) | ![Approval queue with one pending transaction](docs/screenshots/approvals.png) |

## Test accounts

The seed script creates these test accounts for a dedicated test Supabase project:

| Email | Role |
|---|---|
| `zodwa@example.com` | Owner |
| `lwazi@example.com` | Staff |
| `pieter@example.com` | Owner of a separate business |

Set a private `SEED_PASSWORD` for these accounts when seeding. Passwords and service-role keys are not stored in this repository. Do not use the seed script against a production project.

## Tech stack

- React 18, TypeScript, Vite 5, and React Router
- Tailwind CSS
- Supabase Auth and PostgreSQL with Row-Level Security
- Vitest and Testing Library
- GitHub Actions and Vercel
- Node.js 20 and npm

## Set up locally

You need Node.js 20 with npm. Docker Desktop is needed for the local Supabase database and database tests.

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/Thandokuhle18/PocketVault.git
   cd PocketVault
   npm ci
   ```

2. Copy the environment template:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   In `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for your Supabase project. To create the test accounts, also set `SUPABASE_SERVICE_ROLE_KEY` and a private `SEED_PASSWORD`. Keep `.env.local` private; never put the service-role key in browser code or commit it.

3. To run against local Supabase, start the local services and use the URL and publishable key it reports:

   ```sh
   npx supabase start
   npx supabase status
   ```

4. Optionally seed the three test accounts and sample data into your dedicated test project:

   ```sh
   npm run seed
   ```

## Run the app

```sh
npm run dev
```

Vite prints the local address, usually `http://localhost:5173`. To create and preview a production build, run `npm run build` and then `npm run preview`.

## Run tests

### Unit and component tests

```sh
npm test
```

This runs the current Vitest suite.

### Database tests

Start Docker Desktop and the local Supabase services, then run:

```sh
npx supabase start
npx supabase test db
```

Docker is required to run the database suite locally. GitHub Actions runs the database test command automatically once the database-test workflow is on `main`. PR #43 is currently still open, so the workflow and test file have not reached `main` yet.

### End-to-end tests

End-to-end tests use Playwright with Chromium against the local Supabase stack only. Use Node.js 22 or later and have Docker Desktop running. Start Supabase, install Chromium once, then run:

```sh
npm run supabase:start
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` reads the local API URL and keys from `npx supabase status`, seeds the local test accounts and sample data with `scripts/seed.mjs`, then starts the Vite dev server and runs the browser flows. It rejects a non-local Supabase URL. The tests cover an Owner adding a transaction, paying a bill, and approving a transaction submitted by Staff. CI follows the same local-only flow.

## Project structure

```text
src/
  App.tsx                 Routes and access guards
  pages/                  Welcome, auth, setup, dashboard, planner, ledger, bills, settings
  lib/                    Supabase client and business-rule helpers with unit tests
supabase/
  migrations/             Database schema, RLS policies, functions, and triggers
  seed/                   Supabase seed directory
scripts/
  seed.mjs                Creates test accounts and sample data
docs/
  PRD.md                  Product requirements
  designs/                Screen captures and design reference
.github/workflows/        GitHub Actions CI
```

## Project documents

- [Product Requirements Document](docs/PRD.md)
- [Implementation Plan](IMPLEMENTATION_PLAN.md)
- [Business Brief](BUSINESS.md)
- [Screen design references](docs/designs/README.md)
