# Operations runbook

How to keep Roost running, find out when it isn't, and recover. Written for the beta; update it as the setup changes.

## What runs where

| Piece | Where | Notes |
| --- | --- | --- |
| Website and API | Vercel | Every push to `main` deploys to production. |
| Database | Postgres (Neon via Vercel, or another provider) | `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (migrations). |
| Photos and logos | Vercel Blob | `BLOB_READ_WRITE_TOKEN`. Files are public URLs. |
| Email | Resend | `RESEND_API_KEY`, `EMAIL_FROM`. `ADMIN_EMAIL` gets applications and dealer requests. |
| Scheduled jobs | Vercel Cron (`vercel.json`) | Need `CRON_SECRET`. |

## Monitoring

- **Uptime:** point an uptime monitor (for example UptimeRobot, Better Stack or Vercel's own checks) at `https://<your-domain>/api/health` every 1–5 minutes. It returns `200 {"ok":true,"db":"ok"}` when the site and database answer, and `503` when the database doesn't. Alert by email or text.
- **Errors:** every server error is in Vercel → Project → Logs. Roost also stores a short copy (no query strings, so no tokens) in the `ErrorLog` table, shown under **Admin → System** with failed emails, failed or partial imports and failed photo copies.
- **Emails:** every email attempt (lead, invitation, password reset, alert, ops) is recorded in `EmailLog` with success or the provider's error. Leads are saved before the email is sent, so a failed email never loses a lead; the dealer sees a notice on their dashboard.
- **Imports:** every CSV import is recorded in `ImportLog` (dealer → Upload → History, and Admin → System). A failed import doesn't delete anything; rows already saved stay saved, and units are only marked sold when the dealer ticks "this is my complete inventory" and the file passes the safety check.
- **Audit log:** account, status, moderation, featured-placement, staff and password changes, sign-ins and failed admin logins are in **Admin → Audit log**. Entries are never edited by the app.

Check Admin → System weekly during the beta, and after every deploy.

## Backups

Roost doesn't make its own database backups; the database provider does. Before launch, confirm in the provider's dashboard:

1. **Point-in-time restore (PITR)** is on, with at least 7 days of history (Neon: Settings → "History retention"; on Vercel's free Neon plan this is short, so consider upgrading for launch).
2. Take a **manual snapshot or branch** before risky changes (large imports, migrations that change data).
3. For an off-provider copy, run a weekly `pg_dump` from a trusted machine and keep it somewhere private:

   ```bash
   pg_dump "$DATABASE_URL_UNPOOLED" --format=custom --no-owner --file roost-$(date +%F).dump
   ```

   The dump contains buyer contact details: store it encrypted, limit who can read it, and delete old ones.

Photos in Vercel Blob are not versioned. A deleted listing's photos may remain in Blob; nothing deletes Blob files automatically.

## Restore

**Whole database to an earlier time** (provider PITR):

1. Put a notice up if needed, then in the provider's dashboard restore or branch to the chosen time. Prefer restoring into a **new branch/database** first.
2. Check the restored copy (log in as a test dealer against a preview deployment pointed at it).
3. Point production at it: update `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in Vercel → Settings → Environment Variables, then redeploy.
4. Anything written after the restore point is lost; compare the `AuditLog` and `Lead` tables in the old database to recover recent leads if needed.

**From a `pg_dump` file** into an empty database:

```bash
pg_restore --no-owner --dbname "$NEW_DATABASE_URL" roost-2027-01-15.dump
```

Then run `npx prisma migrate deploy` against it if the dump is older than the current code, and switch the environment variables as above.

Practise a restore into a scratch database once before launch, and note how long it took.

## Deploys and rollback

- **Rollback:** Vercel → Deployments → pick the last good deployment → **Instant Rollback** (or "Promote to Production"). This takes seconds and doesn't touch the database.
- **Database migrations** run during the build (`scripts/migrate-if-db.mjs`). Because rollback doesn't undo migrations, migrations must be **additive** (expand, then contract): add new columns and tables in one release; remove old ones only in a later release once no deployed code uses them. The old `Listing.featured` column is kept for this reason.
- If a migration itself is broken, fix forward with a new migration; don't edit migrations that have already run.
- After any deploy: open the home page, a listing, `/api/health`, the dealer login and Admin → System.

## Accounts and access

- **Dealer status** (Admin → Dealers → dealer): only Approved, Beta and Active can log in and show listings. Setting Inactive or Suspended logs out the dealer and all their staff at once, hides their listings and ends featured placements.
- **Invitations** are single-use links valid for 7 days; **password resets** are valid for 1 hour. Both are stored only as hashes. If email isn't working, admin sees the link to pass on directly.
- **Sessions** last 14 days for dealers (7 for admin) and end when the password changes.
- **Rate limits** (stored in the database, so they apply across servers): dealer login locks after 8 wrong passwords per email or 30 per network in 15 minutes (successful logins never count); admin login after 10 wrong passwords per network in 15 minutes; password reset requests 3 per email per hour; public forms a few per network per 10 minutes; photo uploads 600 per dealer per hour. Limits fail open if the database is unreachable (the site stays usable).
- **Admin password:** `ADMIN_PASSWORD` in Vercel. Change it if anyone who knew it leaves, and redeploy.

## Known limits

- Search loads all live listings to rank and rate them, then sends 20 per page. That's fine to a few thousand listings; past roughly 10,000, move filtering into the database.
- Email delivery depends on Resend and the sending domain's DNS (SPF/DKIM). Check Resend's dashboard if failed emails appear.

## Running the closed beta

- **Invite a dealer:** Admin → Dealers → Add dealer (the invite box is ticked by default). The link lasts 7 days and works once. The dealer's page shows whether it's been sent, opened, accepted, expired or replaced. "Resend" makes a new link and cancels the old one. Some email virus scanners open links automatically, so "opened" means the link was visited, not that a person read it.
- **Beta stages** (Admin → Beta) are worked out from real data: invited → opened → registered / profile incomplete → inventory uploaded → first listing published → active. A dealer shows as "inactive" if Roost switched them off or they haven't used the portal in 30 days. "Rejected" is a status you set on the dealer's page; it removes their access.
- **Dashboard filters:** invited, onboarding incomplete, no published inventory, inventory but no leads, recent leads, import failures, inactive. There are also panels for open bugs, common feedback topics and failed imports.
- **Triage** (Admin → Requests): dealer feedback and help sorted by priority, then newest. Set the status, category, priority and an internal note; dealers see only the status. To put a feature idea on the dealer voting board, give it a title of your own and tick "Show on voting board". The dealer's own message and name are never shown there. Use "Duplicate of" to merge repeats: votes move across, and the duplicate's dealership counts as a vote.
- **Screenshots** on feedback are kept in the database, not at a public link. Only admins, the sender, and the dealership's owner and managers can open them. The limit is 2 MB, and only PNG, JPG or WebP are accepted (the file's contents are checked, not just its name).
- **Announcements** (Admin → Announcements): choose who gets it (all, new, has inventory, hasn't published, or chosen dealers) and how (email to each dealership's login email, an in-app banner, or both). The form shows how many dealers it will reach before you send, and a double-click sends it only once. Email failures are counted and also appear under System. "Stop showing" ends a banner early; emails already sent can't be recalled.
