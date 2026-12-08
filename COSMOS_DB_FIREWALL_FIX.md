# Azure Cosmos DB Connection Timeout Fix

## Problem
The logs show: **"Server selection timed out after 5000 ms"**

This means the App Service cannot reach Azure Cosmos DB due to network/firewall restrictions.

## Solution: Enable Firewall Access

### Step 1: Go to Azure Cosmos DB Firewall Settings

1. Go to **Azure Portal** → **Azure Cosmos DB accounts**
2. Click on your Cosmos DB account (the one with `seahome-net.global.mongocluster.cosmos.azure.com`)
3. In the left sidebar, go to **Networking** (or **Firewall and virtual networks**)

### Step 2: Allow Azure Services

1. Find the section **"Firewall"** or **"Network access"**
2. Enable **"Allow access from Azure services"** (this is the most important setting!)
3. This allows all Azure services (including App Services) to connect

### Step 3: Alternative - Add App Service IP (if above doesn't work)

If you need more restrictive access:

1. Go to your **App Service** → **Properties**
2. Find **"Outbound IP addresses"** - copy all the IPs listed
3. Go back to **Cosmos DB** → **Networking**
4. Under **"Firewall rules"**, click **"+ Add my current IP"** or **"+ Add IP range"**
5. Add each outbound IP from your App Service

### Step 4: Save and Restart

1. Click **Save** in Cosmos DB Networking settings
2. Go back to **App Service** → **Overview** → **Restart**
3. Wait 1-2 minutes

### Step 5: Verify Connection

Check the logs again. You should see:
- ✅ `✅ Azure Cosmos DB connected successfully to database: seahomenet`
- ❌ NOT: `❌ Database connection error` or `Server selection timed out`

## Quick Fix (Recommended)

**The easiest solution is to enable "Allow access from Azure services" in Cosmos DB Networking settings.**

This is the most common cause of connection timeouts when using Azure Cosmos DB with Azure App Service.

## Additional Notes

- The connection timeout has been increased from 5 seconds to 30 seconds in the code
- This gives more time for the connection to establish
- But the main issue is firewall access, not timeout duration

## After Fixing

Once firewall access is enabled:
1. Restart the App Service
2. Check logs - should see successful connection
3. Test API endpoints - should return data instead of 503 errors
