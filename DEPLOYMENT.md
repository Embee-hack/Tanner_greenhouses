# Deploy Tanner Greenhouse as one Node service

One Express process serves the built React site, browser routes, `/api` and
`/uploads`. It also runs the enabled reminder jobs. The existing Neon database
can stay in place when changing app hosts.

## Automatic deployment to the Tanner Droplet

Push a release-ready commit to `main`. GitHub Actions builds the site, tests the
web server against a temporary PostgreSQL database and publishes a release for
that commit. The Droplet checks every two minutes and restarts Tanner after
the release is ready. It restores the previous version if the website or API
health check fails.

The installer in `deploy/droplet.sh` uses the existing `tanner.service`,
`/etc/tanner/tanner.env`, and the persistent uploads directory. Run it once
as root with the `install` argument. Check the most recent installation with
`journalctl -u tanner-release.service -n 30 --no-pager` and the active release
with `readlink -f /opt/tanner-deploy/current`. After a failed health check,
push a fix, or clear `/opt/tanner-deploy/failed` to retry the same commit
once the underlying issue is fixed. For schema changes, commit a new SQL migration with the updated Prisma
schema. GitHub tests the migrations on PostgreSQL. On the Droplet the installer
runs pending Prisma migrations before switching Tanner to the new release.
The first run compares an existing untracked database to the original or debt-enabled
schema before recording its history. A mismatch stops the release for review.

Keep migrations compatible with the running version. For example, add a new
column first, switch the app to it, then retire the old column in a later
release after checking the data and a recoverable database backup. Reverting
the app leaves applied SQL in place. If Neon requires a direct connection for
DDL, set `MIGRATION_DATABASE_URL` in `/etc/tanner/tanner.env`.

## Configure a managed web service

1. Connect the repository root to a Node web service. Install dependencies with
   `npm ci --include=dev` and build with `npm run build`. On a host that installs
   dependencies automatically, use `npm run build` as the build command and
   make development dependencies available during the build.
2. Start the service with `npm start`. This uses the existing `prisma db push`
   startup workflow. Use the host-provided `PORT`; the local default is 3001.
3. Supply the existing `DATABASE_URL`, `JWT_SECRET` and any customized `JWT_TTL`.
   Set `PUBLIC_BASE_URL` and `CLIENT_ORIGIN` to the public HTTPS origin.
   Leave `VITE_API_BASE_URL` unset at build time so the browser calls its own origin.
4. Attach persistent storage and set `UPLOADS_DIR` to its absolute mount path,
   for example `/data/uploads` if mounted there. Copy existing files into that
   directory with their original filenames.
5. Carry over enabled reminder and SMTP settings from the existing service.
   Run one always-on instance for the in-process schedulers. During a migration,
   enable reminders on the new instance after disabling them on the old one.

## Switch an existing deployment

1. Before redeploying the old API or changing hosts, copy its available uploads.
   Existing records can contain absolute upload URLs. If changing domains, keep
   the old upload hostname working or update those stored links and verify them.
2. Deploy the release to the new host. On Render, sync the existing Blueprint
   to update its Node service. The Blueprint defines a single service.
3. Open the new URL, sign in, refresh a nested page, check `/api/health`, and
   verify an existing image and a new upload. Point any custom domain to the
   verified service and retest on that domain.
4. Retire the old static site after the cutover. Render keeps a service when its
   definition is removed from a Blueprint. Sync the Blueprint before deleting
   the old site from the dashboard. If moving off Render entirely, retire the
   old API once traffic, stored upload links and reminders use the new host.

## First admin setup

On first launch with an empty DB:
1. Open frontend URL.
2. App shows setup screen.
3. Create first admin account (email/password).
4. Login and continue normally.

Additional users can then be created from the `Users` page by an admin and assigned either:
- `admin`
- `farm_manager`

## Data model

Storage is split into:
- `User` table for auth/users.
- `EntityRecord` table for app entities (`Greenhouse`, `CropCycle`, `HarvestRecord`, etc.) as JSON records.

This keeps existing frontend behavior while staying independent from Base44.

## Gmail setup

For Gmail SMTP to work:
1. Enable 2-Step Verification on the Gmail account.
2. Generate an App Password in Google Account security settings.
3. Use that App Password as `SMTP_PASS` (not your normal Gmail password).

Optional verification endpoints (admin auth required):
- `POST /api/reminders/test-email` to verify SMTP delivery.
- `POST /api/reminders/run` to manually run upcoming-event reminder checks (`{"dry_run": true}` supported).
