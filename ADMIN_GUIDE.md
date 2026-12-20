# QualityPulse admin guide

For the person who installs QualityPulse and looks after it at a hospital. Install it
first, using the steps in [README.md](README.md). Run the commands below from the
`qualitypulse` folder.

## 1. Before real use

- In `.env`, `SEED_DEMO=false` must have been set **before** seeding. If you seeded the
  invented demo data, start again (section 9). Incident reports can never be deleted.
- Set `APP_URL` to this computer's network address, such as `http://192.168.1.10:3012`,
  then run `docker compose up -d`. Ask whoever runs the network to keep that address fixed.
- Allow port 3012 through this computer's firewall, for the hospital network only.
- **Do not open it to the internet.** It is made to run inside the hospital. Over plain
  `http://`, passwords cross the network unencrypted; ask your IT person to put HTTPS in
  front of it.
- So that it starts again after a restart, switch on "Start Docker Desktop when you sign
  in" (Windows) and make sure someone signs in, or use a Linux server.

## 2. First sign-in

The seed prints a password once (or uses `SEED_PASSWORD`). Sign in as `9000000001`.

1. **Departments:** add each ward and unit.
2. **Users:** add your own admin account with your real phone number. Sign out, sign in
   with it, and switch off the `9000000001` account.
3. **Users:** add the quality coordinator, department heads (each needs a department) and
   management.
4. **Incident types:** switch off any you do not use, and add your own.
5. **Indicators:** check each definition and target against your accreditation body's
   current standards, and change them.

Staff who only report incidents need no account.

## 3. Who can do what

| Role | Can do |
| --- | --- |
| Anyone, no sign-in | Report an incident |
| Quality coordinator | Triage, assign, investigate, add and verify actions, enter monthly numbers, scorecards, reports, CSV, QR poster |
| Department head | Their own department's incidents and actions; mark their own actions done |
| Management | Read incidents, run charts, scorecards and reports |
| Admin | Departments, incident types, indicators, users, audit log, QR poster |

Admins do not see incidents. Someone who does both jobs needs two accounts. Only the
quality coordinator sees who reported an incident.

## 4. Put up the poster

Sign in as admin or quality coordinator, open **QR poster** and print it. Scan one copy
with a phone on the hospital Wi-Fi before putting them up. If it does not open, check
`APP_URL` and the firewall.

## 5. How an incident moves

New → Triaged → Investigating → Action pending → Verifying → Closed

- From **Investigating** onwards it needs an owner.
- Actions are added while it is **Investigating** or **Action pending**.
- It cannot move to **Verifying** with an open action, or with no action at all.
- It closes only when every action is verified, with a note on how it was checked.

## 6. Each month

The quality coordinator opens **Run charts** → **Enter monthly numbers** and enters each
indicator's two counts and each department's patient days. Then open **Reports** →
**Monthly meeting pack** and print it for the quality meeting.

## 7. Backups

The `backup` service writes an encrypted copy of the database into the `backups` folder
each night after 02:00 and keeps 14 days.

- **Keep `BACKUP_PASSPHRASE` somewhere away from this computer.** Without it the backups
  cannot be read, by you or anyone.
- **Copy the `backups` folder to another device** every week. A disk failure would
  otherwise take the database and its backups together.
- Check that it is working: `docker compose ps` should show `backup` as healthy.
- Back up now: `docker compose exec backup backup now`

## 8. Restore a backup

This loads the backup into a new database first, so nothing is lost if it fails. Use a file
name from the `backups` folder.

```sh
docker compose stop app backup
docker compose run --rm --no-deps backup restore qualitypulse-2026-01-31.sql.gz.gpg qualitypulse_restore
```

If it says `Restored into database`, swap the two databases and start again:

```sh
docker compose exec db psql -U qualitypulse -d postgres -c "ALTER DATABASE qualitypulse RENAME TO qualitypulse_old"
docker compose exec db psql -U qualitypulse -d postgres -c "ALTER DATABASE qualitypulse_restore RENAME TO qualitypulse"
docker compose up -d
```

The previous data stays in `qualitypulse_old`. On a new computer, copy the backup file into
`backups`, use the same `BACKUP_PASSPHRASE`, run `docker compose up -d` once, then follow
the steps above.

## 9. Start again (erases everything)

This deletes **every record on this computer**. Use it only to clear a trial before real
use.

```sh
docker compose down -v
```

Move the old files out of `backups`, edit `.env`, then install again.

## 10. Forgotten passwords

An admin resets anyone else's password on the **Users** screen. Resetting it signs that
person out. Five wrong tries lock a number for 15 minutes.

If **no admin** can sign in, open the database:

```sh
docker compose exec db psql -U qualitypulse
```

Then paste this, with your own phone number and a new password of 8 characters or more.
Type `\q` to leave. Change the password again on the Users screen afterwards.

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
UPDATE "User" SET password_hash = crypt('NewPassword123', gen_salt('bf', 12)), active = true
WHERE phone = '9000000001';
```

## 11. Update

Take a backup, then:

```sh
docker compose exec backup backup now
git pull
docker compose up -d --build
```

Database changes are applied when the app starts.

## 12. If something is wrong

| Problem | What to do |
| --- | --- |
| Page does not open | `docker compose ps`, then `docker compose logs app` |
| Phones cannot open it | Same Wi-Fi? Firewall open for port 3012? `APP_URL` correct? |
| "Too many reports from this device" | Behind Docker Desktop or a shared router, many phones can look like one. Raise `REPORT_LIMIT_PER_HOUR` in `.env`, then `docker compose up -d` |
| `backup` is unhealthy | `docker compose logs backup` |
| Changed `POSTGRES_PASSWORD` and it stopped | The database keeps the password it was created with. Put the old one back |

## 13. Privacy

Under India's Digital Personal Data Protection Act 2023 the hospital is responsible for the
personal data it collects. Tell staff not to write names in reports.

QualityPulse does not yet have a way to remove text from a report. If a name or other
personal detail has been written into one, it stays there. Restrict access accordingly and
get advice before relying on it for a data removal request.
