# Azure Cosmos DB Connection Troubleshooting

## Current Issue
Firewall is enabled but connection still fails with timeout errors.

## Step-by-Step Troubleshooting

### 1. Verify Firewall Settings (Double Check)

1. Go to **Azure Portal** → **Azure Cosmos DB accounts**
2. Click on your Cosmos DB account
3. Go to **Networking** (or **Firewall and virtual networks**)
4. Verify these settings:
   - ✅ **"Allow access from Azure services"** is **ENABLED** (checked)
   - ✅ **"Public network access"** should be **"All networks"** OR **"Selected networks"** with Azure services enabled
   - If using "Selected networks", make sure the checkbox for Azure services is checked

### 2. Get App Service Outbound IPs and Add to Firewall

If "Allow access from Azure services" doesn't work, add specific IPs:

1. Go to **App Service** → **Properties**
2. Find **"Outbound IP addresses"** - copy all IPs listed
3. Go back to **Cosmos DB** → **Networking** → **Firewall**
4. Under **"Firewall rules"**, click **"+ Add IP range"**
5. Add each outbound IP from your App Service (one at a time)
6. Click **Save**

### 3. Verify Connection String Format

Your connection string should be:
```
mongodb://127.0.0.1:27017
```

**Important checks:**
- ✅ Password is URL-encoded: `Sa%26%4012345` (not `Sa&@12345`)
- ✅ `tls=true` is present
- ✅ `authMechanism=SCRAM-SHA-256` is present
- ✅ `retrywrites=false` is present

### 4. Try Alternative Connection String Format

Sometimes Cosmos DB needs the database name in the connection string:

**Option A (Current):**
```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
```

**Option B (Try this if Option A doesn't work):**
```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
```

Note: In Option B, `/seahomenet` is added before the `?` in the connection string.

### 5. Verify Database Credentials

1. Go to **Azure Portal** → **Cosmos DB** → Your account
2. Go to **Connection strings** or **Keys**
3. Verify:
   - Username matches: `seahomenet`
   - Password matches (before URL encoding): `Sa&@12345`
   - Host matches: `seahome-net.global.mongocluster.cosmos.azure.com`

### 6. Check Cosmos DB Status

1. Go to **Azure Portal** → **Cosmos DB** → Your account
2. Check **Overview** for any warnings or issues
3. Verify the account status is **"Online"**

### 7. Network Propagation Time

After enabling firewall:
- Wait **5-10 minutes** for changes to propagate
- Restart the App Service after waiting
- Check logs again

### 8. Test Connection from Azure Portal

1. Go to **Cosmos DB** → **Data Explorer**
2. Try to connect and browse collections
3. If this works, the issue is network/firewall related
4. If this doesn't work, there's an issue with the Cosmos DB account itself

### 9. Check App Service Network Restrictions

1. Go to **App Service** → **Networking**
2. Check if there are any **Outbound traffic restrictions**
3. Make sure outbound traffic to Cosmos DB is allowed

### 10. Alternative: Use Private Endpoint (Advanced)

If public network access is restricted, you might need to:
1. Set up a **Private Endpoint** for Cosmos DB
2. Configure **Virtual Network** integration
3. This is more complex and usually not needed if "Allow Azure services" is enabled

## Quick Test

After making changes, test the connection:

1. Restart App Service
2. Check Log stream
3. Look for: `✅ Azure Cosmos DB connected successfully`
4. If still failing, try the alternative connection string format (Option B)

## Common Issues

### Issue: "Server selection timed out"
- **Cause:** Firewall blocking or network issue
- **Fix:** Enable "Allow access from Azure services" + wait 5-10 minutes + restart

### Issue: "Authentication failed"
- **Cause:** Wrong username/password or URL encoding issue
- **Fix:** Verify credentials and URL encoding in connection string

### Issue: "Connection refused"
- **Cause:** Firewall blocking specific IPs
- **Fix:** Add App Service outbound IPs to firewall rules

## Still Not Working?

If none of the above works:
1. Try creating a new Cosmos DB account in the same region
2. Copy data to the new account
3. Update connection string
4. This is a last resort but sometimes resolves persistent connection issues
