# QualityPulse

**Report in 60 seconds. Fix it for good.**

A free, open-source incident reporting and quality indicator tracker for hospitals. Staff
report incidents and near-misses from a phone, the quality team tracks root-cause actions
to closure, and monthly indicators are calculated from simple counts. Screens are in
English and Hindi.

It is not approved by or linked to NABH or any accreditation body.

**Live demo:** https://qualitypulse-omega.vercel.app (invented data, sign-in details on the
login page, resets every night). Do not enter real incidents or patient details.

## What it does

- **Report form** opened by a ward QR poster, with no sign-in. Reports can be anonymous:
  no name, contact or IP address is stored.
- **Triage and investigation:** assign an owner, tag contributing factors, five whys,
  root cause.
- **Corrective and preventive actions** with owners, due dates, overdue lists and
  verification before closure.
- **Indicators** with monthly entry, run charts, and control limits once there are 12
  months of data.
- **Scorecards, reports, CSV export** and a printable monthly meeting pack.
- **Audit log** and nightly encrypted backups.

> The indicator definitions are starter definitions. Confirm them against your
> accreditation body's current standards before using them for submission.

## Install

You need Git, Docker (Docker Desktop on Windows) and about 2 GB of RAM.

```sh
git clone https://github.com/Vikash-Prajapat-dev/qualitypulse.git
cd qualitypulse
cp .env.example .env        # then edit .env
docker compose up -d
docker compose exec app npx prisma db seed
```

Before the last two commands, edit `.env`:

| Setting | What to put |
| --- | --- |
| `POSTGRES_PASSWORD` | A long password, letters and digits only |
| `AUTH_SECRET` | 32 random characters or more |
| `BACKUP_PASSPHRASE` | A long passphrase. **Keep a copy off this computer** |
| `APP_URL` | The address phones will use, e.g. `http://192.168.1.10:3012` |
| `SEED_DEMO` | `false` for a real hospital, `true` to try it with invented data |

**Set `SEED_DEMO` before seeding.** Incident reports can never be deleted, so invented
ones would stay for good.

Open http://localhost:3012. [ADMIN_GUIDE.md](ADMIN_GUIDE.md) covers the first sign-in,
setting up staff, backups and restoring.

## Develop

Needs Node.js 22 and Docker.

```sh
cp .env.example .env               # set the passwords; DATABASE_URL must match
npm install
docker compose up -d db
npx prisma migrate deploy
npx prisma db seed
npm run dev                        # http://localhost:3012
```

Stop the `app` container first if it is running, because both use port 3012.

### Tests

```sh
npm run typecheck
npm test                           # unit and API tests, no database needed
```

The browser tests add records, so run them against a freshly seeded throwaway database,
never one you want to keep. Set `SEED_PASSWORD` to the password it was seeded with and
`REPORT_LIMIT_PER_HOUR=100` for the server.

```sh
npx playwright install chromium
npm run test:e2e
```

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs all of this,
plus a clean Docker install with a backup and restore.

## Public demo

Set `DEMO_MODE=true`, `AUTH_SECRET`, `CRON_SECRET` (a long random string) and
`DATABASE_URL` on Vercel. Run `npx prisma migrate deploy` once, then the seed with
`DEMO_MODE=true`, against that database. The demo shows a warning banner and its sign-in
details, locks user accounts, keeps no photos, and resets every night.

**Never put real incidents on the public demo.**

## Built with

Next.js 15, TypeScript, Tailwind CSS, Prisma, PostgreSQL 16, Auth.js, next-intl, Zod,
Recharts, Vitest, Playwright and Docker Compose. Choices that the specification left open
are recorded in [DECISIONS.md](DECISIONS.md).

## Licence

[MIT](LICENSE)
