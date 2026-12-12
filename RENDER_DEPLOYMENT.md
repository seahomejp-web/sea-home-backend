# Deploy the backend to Render

This repository is configured as a Render Node web service. The Blueprint builds the TypeScript source, starts `npm start`, checks `/health`, and mounts a persistent disk for uploaded images.

## Deploy

1. Push this repository to GitHub and connect it to Render.
2. In Render, choose **New → Blueprint** and select this repository. Render reads `render.yaml` from the repository root.
3. Set the prompted values:
   - `MONGO_URI`: the connection URI for the production MongoDB or Cosmos DB Mongo API.
   - `DB_NAME`: the database name.
   - `FRONTEND_URL`: the frontend's exact origin, including `https://` and without a path or trailing slash.
4. Review the service and disk before applying the Blueprint. Render generates `JWT_SECRET` for the service.
5. After the first deploy, check `https://<service>.onrender.com/health` and `https://<service>.onrender.com/api/health`.

The Blueprint places the service in Singapore, close to the app's Japan audience. Render does not let you change a service's region after creation, so choose the region deliberately if your database is hosted elsewhere.

The service uses the `starter` plan because Render persistent disks require a paid web service. The 1 GB disk is mounted at `/var/data`; the backend writes and serves uploads from `/var/data/uploads`. Keep the disk attached and keep `UPLOADS_DIR` pointed there to preserve uploaded images across deploys. A service with a persistent disk runs as one instance and can have brief downtime during deploys.

## Environment variables

Required production values are checked during startup. The Blueprint prompts for `MONGO_URI`, `DB_NAME`, and `FRONTEND_URL`, and generates `JWT_SECRET`. Render supplies `PORT`; do not set a fixed port. `UPLOADS_DIR` is set by the Blueprint.

For email delivery, add the provider's SMTP settings in the Render Dashboard as needed: `SMTP_USER`, `SMTP_PASS`, and, when required, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_SERVICE`, and `SMTP_FROM`. Render's Free web services block outbound SMTP ports 25, 465, and 587; this Blueprint uses a paid service, but a transactional email provider/API is still the more reliable production option.

If the database has an IP allowlist, allow the Render service's outbound connections according to the database provider's guidance. Keep credentials and secrets in Render environment settings; do not commit `.env` files.
