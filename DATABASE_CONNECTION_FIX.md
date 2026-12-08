# Database Connection Fix Guide

## Problem
The backend is returning **503 Service Unavailable** errors because it cannot connect to Azure Cosmos DB.

## Root Cause
The `MONGO_URI` environment variable is either:
1. Not set in Azure App Service
2. Set incorrectly (wrong format or URL encoding)
3. Database credentials are incorrect
4. Network/firewall blocking the connection

## Solution

### Step 1: Verify Environment Variables in Azure Portal

1. Go to **Azure Portal** → **App Services** → **seahome-net-backend-bmfxgagvbrhbf8eb**
2. Navigate to **Configuration** → **Application settings**
3. Verify these variables exist:

```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
JWT_SECRET=<your-64-char-secret>
NODE_ENV=production
FRONTEND_URL=https://ashy-sky-0e1fdde00.6.azurestaticapps.net
BACKEND_URL=https://seahome-net-backend-bmfxgagvbrhbf8eb.japanwest-01.azurewebsites.net
```

### Step 2: Check URL Encoding

**Important:** Special characters in the password must be URL-encoded:
- `&` → `%26`
- `@` → `%40`
- `#` → `%23`
- `%` → `%25`

Example: If your password is `Sa&@12345`, it should be `Sa%26%4012345` in the connection string.

### Step 3: Verify Database Credentials

1. Go to **Azure Portal** → **Azure Cosmos DB** → Your Cosmos DB account
2. Navigate to **Connection strings** or **Keys**
3. Copy the **Primary Connection String** or **MongoDB connection string**
4. Verify the username and password match what's in your `MONGO_URI`

### Step 4: Check Firewall Rules

1. Go to **Azure Portal** → **Azure Cosmos DB** → Your Cosmos DB account
2. Navigate to **Networking** or **Firewall and virtual networks**
3. Ensure **Allow access from Azure services** is enabled
4. Or add your App Service's outbound IP addresses to the allowed list

### Step 5: Restart App Service

After updating environment variables:
1. Click **Save** at the top of the Configuration page
2. Go to **Overview** → Click **Restart**
3. Wait for the restart to complete (1-2 minutes)

### Step 6: Check Logs

1. Go to **Azure Portal** → **App Services** → Your App Service
2. Navigate to **Log stream** or **Logs**
3. Look for:
   - `✅ Azure Cosmos DB connected successfully` (success)
   - `❌ Database connection error` (failure)
   - Connection timeout errors

## Testing the Connection

After restart, test:
1. `https://your-app-service.azurewebsites.net/api/apartments/public` - Should return apartments (or empty array)
2. `https://your-app-service.azurewebsites.net/health` - Should return "OK"

## Common Issues

### Issue 1: "Database connection unavailable"
**Solution:** Check `MONGO_URI` is set correctly and restart the App Service.

### Issue 2: "Authentication failed"
**Solution:** Verify username and password in the connection string are correct.

### Issue 3: "Connection timeout"
**Solution:** 
- Check firewall rules allow Azure services
- Verify the Cosmos DB account is in the same region as App Service (recommended)
- Increase timeout in connection string: `&serverSelectionTimeoutMS=10000`

### Issue 4: "Invalid connection string format"
**Solution:** 
- Ensure proper URL encoding
- Check for missing `?` before query parameters
- Verify `tls=true` and `authMechanism=SCRAM-SHA-256` are present

## Quick Fix Command (Azure CLI)

If you have Azure CLI installed, you can set the environment variable:

```bash
az webapp config appsettings set \
  --name seahome-net-backend-bmfxgagvbrhbf8eb \
  --resource-group <your-resource-group> \
  --settings MONGO_URI="mongodb://127.0.0.1:27017"
```

## After Fixing

Once the database connection is working:
- ✅ `/api/furniture` will return furniture items (or empty array)
- ✅ `/api/blog-posts` will return blog posts (or empty array)
- ✅ `/api/testimonials` will return testimonials (or empty array)
- ✅ `/api/auth/register` will allow user registration
- ✅ No more 503 errors

The frontend has been updated to handle 503 errors gracefully and will show empty states instead of crashing.
