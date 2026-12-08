# SeaHome Net Backend Deployment Guide

This guide covers deployment for both Azure and local development environments.

## 🌐 Azure Deployment

### Prerequisites
- Azure CLI installed and logged in
- Azure subscription with appropriate permissions
- Node.js 18+ installed

### Quick Deployment

1. **Clone and navigate to the project:**
   ```bash
   cd seahome-net-backend
   ```

2. **Run the deployment script:**
   ```bash
   # For Linux/Mac
   chmod +x deploy.sh
   ./deploy.sh
   
   # For Windows PowerShell
   .\deploy-azure.ps1
   ```

### Manual Azure Deployment

1. **Build the application:**
   ```bash
   npm run build
   ```

2. **Create deployment package:**
   ```bash
   cd dist
   zip -r ../dist.zip .
   cd ..
   ```

3. **Deploy to Azure:**
   ```bash
   az webapp deployment source config-zip \
     --resource-group seahome-net-rg \
     --name seahome-net-backend \
     --src dist.zip
   ```

### Azure Configuration

The backend is configured to work with your Azure Static Web App:
- **Frontend URL**: https://ambitious-ground-0534e6700.1.azurestaticapps.net
- **Backend URL**: https://seahome-net-backend.azurewebsites.net

### Environment Variables (Azure)

Key environment variables are configured in `azure-settings.json`:
- `FRONTEND_URL`: Points to your Static Web App
- `AZURE_COSMOS_DB_CONNECTION_STRING`: Database connection
- `JWT_SECRET`: Authentication secret
- `AZURE_STORAGE_CONNECTION_STRING`: File storage

## 🏠 Local Development

### Prerequisites
- Node.js 18+ installed
- MongoDB installed and running locally
- Git installed

### Quick Setup

1. **Run the local setup script:**
   ```powershell
   .\setup-local.ps1
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```

### Manual Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create environment file:**
   ```bash
   cp env.local.example .env
   ```

3. **Update .env with your configuration:**
   ```env
   NODE_ENV=development
   PORT=5000
   HOST=localhost
   MONGO_URI=mongodb://localhost:27017/sea-home-net
   JWT_SECRET=your-local-secret-key
   FRONTEND_URL=http://localhost:3000
   ```

4. **Build and start:**
   ```bash
   npm run build
   npm run dev
   ```

## 🔗 API Endpoints

### Base URLs
- **Azure**: https://seahome-net-backend.azurewebsites.net/api
- **Local**: http://localhost:5000/api

### Key Endpoints
- `GET /api/health` - Health check
- `POST /api/auth/login` - User authentication
- `GET /api/apartments` - List apartments
- `POST /api/appointments` - Create appointments
- `GET /api/users` - User management

## 🔧 Configuration

### CORS Settings
The backend is configured to accept requests from:
- http://localhost:3000 (local development)
- https://ambitious-ground-0534e6700.1.azurestaticapps.net (Azure Static Web App)
- https://seahome-net.azurestaticapps.net (legacy)

### Database Configuration
- **Local**: MongoDB on localhost:27017
- **Azure**: Azure Cosmos DB with MongoDB API

### Socket.IO
Real-time communication is enabled for:
- Chat functionality
- Notifications
- Live updates

## 🚀 Deployment Scripts

### Available Scripts
- `deploy.sh` - Linux/Mac Azure deployment
- `deploy-azure.ps1` - Windows Azure deployment
- `setup-local.ps1` - Local development setup

### Build Scripts
- `npm run build` - TypeScript compilation
- `npm run dev` - Development server with hot reload
- `npm start` - Production server

## 🔍 Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**
   - Ensure MongoDB is running locally
   - Check connection string in .env
   - Verify network connectivity for Azure

2. **CORS Errors**
   - Verify frontend URL in CORS configuration
   - Check environment variables
   - Ensure proper headers are sent

3. **Build Failures**
   - Check TypeScript errors
   - Verify all dependencies are installed
   - Ensure Node.js version compatibility

4. **Azure Deployment Issues**
   - Verify Azure CLI login
   - Check resource group permissions
   - Ensure App Service Plan exists

### Logs and Monitoring

- **Local**: Check console output
- **Azure**: Use Azure Portal > App Service > Logs
- **Database**: Monitor connection status in logs

## 📞 Support

For deployment issues:
1. Check the logs for error messages
2. Verify all prerequisites are met
3. Ensure environment variables are correctly set
4. Test endpoints with Postman collection

## 🔄 Updates and Maintenance

### Updating the Backend
1. Make code changes
2. Test locally with `npm run dev`
3. Build with `npm run build`
4. Deploy using deployment scripts

### Environment Updates
- Update `azure-settings.json` for Azure changes
- Update `.env` for local changes
- Restart services after configuration changes
