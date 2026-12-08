# Cosmos DB Setup Guide for Agent Collections

This guide explains how to ensure Memory Notes and Agent Tasks are properly saved to Azure Cosmos DB in production.

## Issue

Memory Notes and Agent Tasks may not appear in the online/production environment because:
1. Collections may not exist in Cosmos DB
2. Indexes may not be properly configured for Cosmos DB
3. Composite indexes need to be created in Azure Portal (not just via Mongoose)

## Solution

### 1. Initialize Collections

Run the initialization script to create collections and indexes:

```bash
npm run init:agent
```

This script will:
- Create `memorynotes` collection
- Create `agenttasks` collection
- Create single-field indexes (works automatically with Cosmos DB)
- Provide instructions for creating composite indexes in Azure Portal

### 2. Create Composite Indexes in Azure Portal

Cosmos DB requires composite indexes to be created explicitly in the Azure Portal. Follow these steps:

#### For MemoryNote Collection:

1. Go to Azure Portal → Your Cosmos DB Account
2. Navigate to **Data Explorer**
3. Select your database (`seahomenet`)
4. Select the `memorynotes` collection
5. Go to **Settings** → **Indexing Policy**
6. Add these composite indexes:

```json
{
  "compositeIndexes": [
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/date", "order": "descending" }
    ],
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/createdAt", "order": "descending" }
    ]
  ]
}
```

#### For AgentTask Collection:

1. Select the `agenttasks` collection
2. Go to **Settings** → **Indexing Policy**
3. Add these composite indexes:

```json
{
  "compositeIndexes": [
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/dueDate", "order": "descending" }
    ],
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/status", "order": "ascending" }
    ],
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/type", "order": "ascending" }
    ],
    [
      { "path": "/agentId", "order": "ascending" },
      { "path": "/createdAt", "order": "descending" }
    ]
  ]
}
```

### 3. Verify Connection

Check that the backend is connecting to Cosmos DB:

```bash
# Check backend logs
# Should see:
# "🌐 Connecting to Azure Cosmos DB..."
# "✅ Azure Cosmos DB connected successfully"
```

### 4. Verify Environment Variable

Ensure `AZURE_COSMOS_DB_CONNECTION_STRING` is set in Azure App Service:

1. Go to Azure Portal → Your App Service
2. Navigate to **Configuration** → **Application settings**
3. Verify `AZURE_COSMOS_DB_CONNECTION_STRING` is set
4. If using Key Vault, ensure the secret is accessible

### 5. Test Data Saving

After setup, test by:
1. Creating a memory note in the calendar
2. Check Azure Portal → Cosmos DB → Data Explorer
3. Verify the document appears in `memorynotes` collection

## Troubleshooting

### Data Not Appearing

1. **Check Logs**: Look for database connection errors in App Service logs
2. **Verify Collection Names**: Cosmos DB uses lowercase collection names (`memorynotes`, `agenttasks`)
3. **Check Indexes**: Ensure composite indexes are created in Azure Portal
4. **Verify agentId Format**: Check that agentId is stored correctly (should be ObjectId)

### Query Issues

If queries return empty results:
1. Check that `agentId` in the query matches the format stored in Cosmos DB
2. Verify the `$or` query is working (Cosmos DB supports it)
3. Check that indexes are properly configured

### Connection Issues

If connection fails:
1. Verify `AZURE_COSMOS_DB_CONNECTION_STRING` is correct
2. Check network connectivity from App Service to Cosmos DB
3. Verify Cosmos DB firewall allows App Service IP

## Notes

- Cosmos DB uses MongoDB API, so Mongoose works the same way
- Collection names are automatically lowercased and pluralized by Mongoose
- Single-field indexes work automatically
- Composite indexes MUST be created in Azure Portal for Cosmos DB
- The initialization script will guide you on which indexes to create








