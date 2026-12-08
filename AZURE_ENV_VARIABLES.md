# Azure App Service Environment Variables

## Required Environment Variables

### 1. Database Configuration (REQUIRED)
```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
```

**Note:** Use your actual Azure Cosmos DB connection string. The format should be:
- For Cosmos DB: `mongodb://127.0.0.1:27017`
- Make sure to URL-encode special characters in the password (e.g., `&` becomes `%26`, `@` becomes `%40`)

### 2. Application URLs (REQUIRED)
```
FRONTEND_URL=https://ashy-sky-0e1fdde00.6.azurestaticapps.net
BACKEND_URL=https://seahome-net-backend-bmfxgagvbrhbf8eb.japanwest-01.azurewebsites.net
```

### 3. Security (REQUIRED)
```
JWT_SECRET=<PASTE_A_LONG_RANDOM_SECRET_64+_CHARS>
NODE_ENV=production
```

**Note:** Generate a secure JWT secret (at least 64 characters). You can use:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## Optional Environment Variables

### 4. Email Configuration (Required for OTP verification emails)
Use your **SeaHomeNet mailbox SMTP** (Zoho / Google Workspace / Microsoft 365, etc.).

```
SMTP_HOST=your-smtp-host
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-seahomenet-email@example.com
SMTP_PASS=your-smtp-password-or-app-password
SMTP_FROM=SeaHomeNet <no-reply@seahomenet.com>
REPLY_TO=support@seahomenet.com
SUPPORT_EMAIL=support@seahomenet.com
```

**Note:** We use Gmail SMTP by default. If you need different SMTP settings, you would need to modify the backend code.

## Variables Set Automatically by Azure

These are set by Azure App Service automatically - **DO NOT SET THEM MANUALLY**:
- `PORT` - Azure sets this automatically
- `WEBSITE_HOSTNAME` - Azure sets this automatically (used to detect Azure environment)

## Variables NOT Used by Our Backend

The following variables from your list are **NOT used** by our backend:
- ❌ `CLIENT_URL` - We use `FRONTEND_URL` instead
- ❌ `MEETING_CLIENT_URL` - Not used (no video meeting features)
- ❌ `SMTP_HOST` - Not used (hardcoded to Gmail)
- ❌ `SMTP_PORT` - Not used (hardcoded to Gmail)
- ❌ `GOOGLE_CLIENT_ID` - This is for frontend, not backend
- ❌ `SFU_URL`, `TURN_URL`, `TURN_USER`, `TURN_PASS` - Not used (no video features)
- ❌ `SKIP_EMAIL_VERIFICATION` - Not used

## Complete List for Azure Portal

Copy and paste these into Azure Portal → App Service → Configuration → Application settings:

### Required (6 variables):
```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
FRONTEND_URL=https://ashy-sky-0e1fdde00.6.azurestaticapps.net
BACKEND_URL=https://seahome-net-backend-bmfxgagvbrhbf8eb.japanwest-01.azurewebsites.net
JWT_SECRET=<YOUR_64_CHAR_RANDOM_SECRET>
NODE_ENV=production
```

### Optional (fallback if you must use a “service” provider)
If you don’t have `SMTP_HOST`, you can use:

```
SMTP_SERVICE=gmail
SMTP_USER=your-sender@gmail.com
SMTP_PASS=your-app-password
```

## Important Notes

1. **MONGO_URI Format**: Make sure your connection string is properly URL-encoded. Special characters in passwords must be encoded:
   - `&` → `%26`
   - `@` → `%40`
   - `#` → `%23`
   - `%` → `%25`

2. **JWT_SECRET**: Must be a long, random string. Never use default or weak secrets in production.

3. **After Setting Variables**: 
   - Click **Save** at the top
   - **Restart** the App Service
   - Check **Log stream** for any errors

4. **Database Connection**: Ensure your Azure Cosmos DB allows connections from your App Service (check firewall rules if applicable).
