# PocketVault

**Live app: [https://pocket-vault-lac.vercel.app](https://pocket-vault-lac.vercel.app)**

PocketVault helps small business owners plan, track, and protect their money so they can stay profitable and debt-free.

## Screen previews

These exported design screenshots preview key PocketVault screens; they are not captures from a signed-in live session.

| Dashboard | Financial planner | Ledger |
|---|---|---|
| ![Dashboard with Safe Debt Guard status](docs/designs/s6_dashboard_normal_safe.png) | ![Planner with income and expenses](docs/designs/s7_planner_normal_income.png) | ![Owner ledger](docs/designs/s8_ledger_normal_owner.png) |

| Bills | Settings and team |
|---|---|
| ![Owner bills screen](docs/designs/s9_bills_normal_owner.png) | ![Owner settings screen](docs/designs/s10_settings_normal_owner.png) |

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

There is no end-to-end test suite or runner configured on `main` yet. The implementation plan describes Playwright flows, but no Playwright dependency, config, or test files are currently checked in.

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
