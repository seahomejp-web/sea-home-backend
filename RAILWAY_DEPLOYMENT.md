# Deploy the backend to Railway

This repository includes `railway.json`, which builds the TypeScript source (`npm ci --include=dev && npm run build`), runs `node dist/server.js`, and uses `/health` for Railway healthchecks.

## Required Railway Variables

Add these in your Railway service's **Variables** tab:

- `NODE_ENV=production`
- `JWT_SECRET=<generate a strong 32+ character random string>` (for example: `openssl rand -hex 32`)
- `MONGO_URI=<your MongoDB Atlas / Cosmos DB URI>` **or** reference a Railway MongoDB service via `MONGO_URL=${{MongoDB.MONGO_URL}}`
- `DB_NAME=sea-home-net-db` (optional if your MongoDB URI already includes the database name)
- `FRONTEND_URL=https://seahomenet.com` (your deployed frontend origin)

## Optional Variables

- `CORS_ORIGINS`: comma-separated list of additional allowed frontend origins (e.g. `https://preview.example.com,https://admin.seahomenet.com`).
- `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_SERVICE`, `SMTP_FROM`: SMTP credentials for OTP and marketing emails.
- `GOOGLE_SHEETS_WEBHOOK_URL`, `GOOGLE_SHEETS_WEBHOOK_SECRET`: optional Google Sheets client sync.
- `UPLOADS_DIR`: custom directory for uploaded files. If you attach a **Railway Volume** (e.g. mounted at `/data`), `RAILWAY_VOLUME_MOUNT_PATH` is automatically detected and uploads are stored in `<mount>/uploads`.

> **Note:** Do not hardcode `PORT`; Railway injects `PORT` and `RAILWAY_PUBLIC_DOMAIN` automatically.

## Verify Deployment

After Railway finishes deploying, open:

- `https://<your-railway-domain>/health` → returns `OK`
- `https://<your-railway-domain>/api/health` → returns JSON with environment, URLs, and MongoDB connection status (`readyState: 1` when connected)
