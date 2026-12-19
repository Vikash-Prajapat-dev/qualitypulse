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

## Open for later phases

- **Phase 5:** department scorecards need "incidents per 1,000 patient days", but the
  data model has no per-department monthly patient days. A small table or an
  indicator per department will be needed.
- **Redaction:** spec section 8 lets the quality coordinator redact free text, with the
  change logged. Not built yet; no phase lists it.
