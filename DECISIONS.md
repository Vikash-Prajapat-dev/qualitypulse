# Decisions

Points the project specification left open, and what was chosen. "Spec section N" refers to
that specification, which is not part of this repository.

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

## Phase 2

12. **Auth.js v5** is still published as a beta (`next-auth@5.0.0-beta.32`); it is the
    version built for the App Router, so it is pinned.
13. **Secure cookies** are set when the app is served over HTTPS. A hospital LAN at
    `http://server:3012` cannot use them; put HTTPS in front to meet spec section 8.
14. **Sessions** last 12 hours and are checked against the database on each request, so
    deactivating a user or resetting a password takes effect at once.
15. **Login limit:** 5 wrong tries per phone number, then 15 minutes' wait. Someone who
    knows a staff number can lock it for that time. The count resets on restart.
16. **No self-service password change.** An admin resets passwords.
17. **Departments** can be added and renamed, not deleted. Incident types and users are
    switched off instead of deleted.
18. **Severity scale** is fixed in code, with names and descriptions in `messages/`. The
    descriptions are plain-language starters, not an official classification.
19. **Indicator import** adds missing definitions from `indicators.json` and never
    overwrites edited ones. The file is built into the app, so rebuild after editing it.
20. **Admin screens use server actions.** REST routes exist where spec section 7 lists
    them (auth, indicators).

## Phase 3

21. **Status moves** go one step forward: New, Triaged, Investigating, Action pending,
    Verifying, Closed. Steps back: Action pending to Investigating, Verifying to Action
    pending (check failed), Closed to Investigating (reopen). Investigating onward needs
    an owner.
22. **No closing without a checked action.** Verifying needs at least one action and none
    open; Closed needs every action verified. An incident with no corrective action cannot
    be closed.
23. **Department heads** can move their own department's incidents between Investigating,
    Action pending and Verifying. Triage, assignment, failing a check, closing and
    reopening are for the quality coordinator. Spec sections 2 and 7 read differently
    here; this is the narrower reading that still lets a head update their incidents.
24. **Admins cannot see incidents**, following the roles in spec sections 2 and 7. Give a
    person who does both jobs a second, quality coordinator account.
25. **Who reported** (name and contact) is shown to the quality coordinator only.
26. **Owner** must be a quality coordinator or the head of the incident's department.
27. **Photos** are shrunk on the phone, then stripped of all metadata (location, device,
    time) by the server, which accepts JPEG only, up to 1 MB. They are stored in the
    database so the nightly backup covers them.
28. **Report limit** is 5 per network address per hour (`REPORT_LIMIT_PER_HOUR`). The
    address is held in memory only. Behind Docker Desktop or a shared router, many phones
    can look like one address, so a hospital may need to raise it (checked on this PC: the
    app saw Docker's internal address, not the caller's). Without a reverse
    proxy the address can also be forged.
29. **Patient ID** must contain a digit and no spaces, to keep names out. The description
    is free text, so the form asks people not to write names.
30. **"Due this week"** means today and the next six days. Dates are India time.

## Phase 4

31. **Who does what with actions.** The quality coordinator adds, edits, verifies and
    reopens. A department head can only mark their own action done. Spec section 7 could
    be read as letting a head create actions; this is the narrower reading, as in 23.
32. **Action owners** are quality coordinators or any department head, since the fix is
    often another department's job. That head sees the action and its incident number,
    but not the incident.
33. **When actions can be added:** while Investigating or Action pending. Reopening an
    action while the incident is Verifying sends it back to Action pending.
34. **Closing** needs every action verified, each with a note on how it was checked. The
    database enforces the note and the done date. The same person may own and verify an
    action, because a small hospital may have one quality coordinator.
35. **Actions are not deleted.** To drop a wrong one, edit it, or mark it done and verify
    it with a note saying why.
36. **Investigation** can be saved from Triaged until the incident is closed. Nothing in
    it is compulsory for closing.
37. **Timeline** comes from the audit log. It leaves out the "created" entry, whose actor
    is the reporter.
38. **Reminder list** is a screen to read or print. Nothing is sent by SMS or email.

## Phase 5: indicators, scorecards, reports and backups

39. **Patient days:** the spec's data model has no per-department patient days, so there
    is a small table for them, entered on the monthly numbers screen.
40. **Months** are calendar months in Indian time. An incident belongs to the month it
    happened, not the month it was reported.
41. **Run charts** show the last 24 months up to the newest figure. A missing month is a
    gap, not zero. Control limits are mean plus and minus 3 sample standard deviations,
    with the lower limit never below zero.
42. **Off target** compares the latest entered month with the target.
43. **Reports:** "days to close" runs from report to closure, for incidents closed in
    the period. "Actions that fell due" counts actions with a due date in the period, up
    to today; done on time means done on or before that date.
44. **Scorecards** show overdue actions as of today, whichever month is chosen. Only the
    quality team and management see scorecards and reports.
45. **CSV export** never includes the reporter, their contact or the patient reference.
    The description and root cause are included only for the quality team, not admins.
    Cells that a spreadsheet would run as a formula are made harmless. Each export is
    logged.
46. **Audit log viewer** is for admins only. It does not show who reported an incident,
    or what an incident change contained.
47. **Backups:** the `backup` service writes an encrypted `pg_dump` to `backups/` each
    night after 02:00 Indian time and keeps 14 days. It waits for the app to be healthy,
    and takes its first backup at once. Keep BACKUP_PASSPHRASE somewhere safe: without
    it the files cannot be read. Copy them off the PC too.
48. **Restoring** always goes into a new database, so it cannot overwrite the live one:
    `docker compose run --rm backup restore <file name> qualitypulse_restore`
49. **Meeting pack** opens on the last finished month, unless a month is picked on the
    reports screen.

## Phase 6: landing page, demo mode, Hindi and installable app

50. **Landing page links:** the GitHub address comes from `REPO_URL`. "Try the live demo"
    signs in on the demo itself; elsewhere it shows only if `DEMO_URL` is set.
51. **Demo mode** shows a banner and the sign-in details. So that one visitor cannot
    spoil it for the next, user accounts cannot be added or changed, and photos are
    not kept. The seed uses a public password when `DEMO_MODE=true`.
52. **Nightly reset** empties every table and seeds again. It needs all three of
    `DEMO_MODE=true`, `CRON_SECRET`, and a database that was seeded as a demo, so it
    cannot wipe a hospital's records. Vercel Cron calls it at 02:00 Indian time.
53. **Hindi names:** built-in departments, incident types and indicators are translated
    on screen. Names a hospital types or changes are shown as typed. The CSV stays in
    English.
54. **Installable app:** it opens on the report form. Nothing but an offline notice is
    cached. Browsers allow installing only over HTTPS or on localhost, so on a plain
    `http://` hospital address the QR code and a home-screen shortcut are the way in.
55. **QR poster** is for admins and the quality team, in both languages, and points at
    `APP_URL/report`.

## Phase 7: tests, CI and guides

56. **Dependency advisories** (rechecked, see 11): `postcss`, `effect` and `deepmerge-ts`
    are pinned to patched versions with `overrides` in package.json. `npm audit` then
    reports none. Remove the overrides when Next and Prisma ship these themselves.
57. **Browser tests do not retry**, because they add records. CI runs them once against a
    freshly seeded database, and fails if the seed password is missing.
58. **Forgotten admin password** is reset in the database (ADMIN_GUIDE section 10). There
    is no screen for it.

## Open for later phases

- **Redaction:** spec section 8 lets the quality coordinator redact free text, with the
  change logged. Not built yet; no phase lists it.
