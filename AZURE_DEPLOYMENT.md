# Azure App Service Deployment Guide

## Required Environment Variables

Set these environment variables in Azure App Service Configuration:

### 1. Database Configuration
```
MONGO_URI=mongodb://127.0.0.1:27017
DB_NAME=seahomenet
```

### 2. Application URLs
```
FRONTEND_URL=https://ashy-sky-0e1fdde00.6.azurestaticapps.net
BACKEND_URL=https://seahome-net-backend-bmfxgagvbrhbf8eb.japanwest-01.azurewebsites.net
```

### 3. Security
```
JWT_SECRET=your-secure-jwt-secret-key-here
NODE_ENV=production
```

### 4. Email Configuration (Optional)
```
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
```

### 5. Port Configuration
**Note:** Azure App Service automatically sets the `PORT` environment variable. The application will use it automatically.

## How to Set Environment Variables in Azure Portal

1. Go to Azure Portal
2. Navigate to your App Service: `seahome-net-backend-bmfxgagvbrhbf8eb`
3. Go to **Configuration** → **Application settings**
4. Click **+ New application setting** for each variable
5. Add all the variables listed above
6. Click **Save** at the top
7. Restart the App Service

## Build and Start Commands

Azure App Service will automatically run:
- Build command: `npm run build`
- Start command: `npm start`

These are configured in `package.json`:
```json
{
  "scripts": {
    "build": "tsc",
    "start": "node dist/server.js"
  }
}
```

## Troubleshooting

### Application Error
If you see "Application Error", check:

1. **Environment Variables**: Make sure all required variables are set
2. **Logs**: Check Application Insights or Log Stream in Azure Portal
3. **Database Connection**: Verify MONGO_URI is correct and accessible
4. **Port Binding**: The server now binds to `0.0.0.0` automatically on Azure

### Check Logs
1. Go to Azure Portal → Your App Service
2. Go to **Log stream** or **Logs** section
3. Look for error messages

### Common Issues

1. **Database Connection Failed**
   - Verify MONGO_URI connection string
   - Check if Azure Cosmos DB allows connections from App Service IP
   - Ensure connection string is URL-encoded properly

2. **CORS Errors**
   - Verify FRONTEND_URL is set correctly
   - Check that the frontend URL is in the allowed origins list

3. **Port Issues**
   - Azure sets PORT automatically - don't override it
   - Server now binds to 0.0.0.0 automatically

## Deployment Checklist

- [ ] All environment variables set in Azure Portal
- [ ] MONGO_URI points to Azure Cosmos DB
- [ ] FRONTEND_URL set to Azure Static Web App URL
- [ ] BACKEND_URL set to Azure App Service URL
- [ ] JWT_SECRET set to a secure random string
- [ ] NODE_ENV set to "production"
- [ ] App Service restarted after setting variables
- [ ] Check logs for any startup errors
