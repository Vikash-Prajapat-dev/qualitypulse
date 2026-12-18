# Decisions

Points the spec left open, and what was chosen.

## Phase 1

1. **Seeding a real hospital.** The spec runs `prisma db seed` on the hospital PC and
   seeds 60 invented incidents, but incidents can never be deleted. The default is
   still the demo data; `SEED_DEMO=false` seeds only incident types, starter
   indicators and one admin. The seed does nothing if any user already exists.
2. **Seed password.** No fixed default password. `SEED_PASSWORD` is used if set,
   otherwise a random one is printed once.
3. **Never deleted, enforced in the database.** A trigger blocks `DELETE` on incidents
   and the audit log. A check constraint stops an anonymous incident holding a
   reporter id or contact. The "delete on request" wording in spec section 8 will be
   met by redacting personal fields (logged), not by removing reports.
4. **Health check is public.** `/api/health` is the one API route with no role check,
   because Docker calls it. It returns only up or down.
5. **Backup container** is added in Phase 5, when backups are built.
6. **Auth.js** is added in Phase 2 with sign-in.
7. **Indicator targets** in `indicators.json` are placeholders, not standards.
8. **Language** is chosen by cookie, so URLs (and the printed QR code) stay the same.
9. **Database port** is published on 127.0.0.1 only, for local development. It
   defaults to 5461 (`DB_PORT`), not 5432, to avoid clashing with other databases.

10. **Lockfile** is generated with npm 10 (`npx npm@10 install`), because `npm ci` on the
    Node 22 image rejects the one npm 11 writes.
11. **npm audit** (Phase 1) reports advisories in `postcss` (inside Next 15) and `effect`
    (inside the Prisma CLI). Both handle only this project's own files. The offered fixes are
    major upgrades outside the required stack; recheck in Phase 7.

## Open for later phases

- **Phase 5:** department scorecards need "incidents per 1,000 patient days", but the
  data model has no per-department monthly patient days. A small table or an
  indicator per department will be needed.
