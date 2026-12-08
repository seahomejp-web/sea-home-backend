# SeaHome Net Backend Configuration Guide

## 🌐 **Current Setup**

### **Azure Environment:**
- **Backend URL**: https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net
- **Frontend URL**: https://ambitious-ground-0534e6700.1.azurestaticapps.net
- **API Base URL**: https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api

### **Local Environment:**
- **Backend URL**: http://localhost:5000
- **Frontend URL**: http://localhost:3000
- **API Base URL**: http://localhost:5000/api

## 🔧 **Environment Configuration**

The backend now uses a centralized configuration system that automatically detects whether it's running locally or in Azure.

### **Configuration File**: `src/config/environment.config.ts`

This file contains:
- **Local Development Settings**: MongoDB, local ports, development URLs
- **Azure Production Settings**: Cosmos DB, Azure ports, production URLs
- **Automatic Detection**: Detects environment based on Azure variables

## 🚀 **Quick Start**

### **Local Development:**
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### **Azure Deployment:**
```powershell
# Deploy to Azure
.\deploy-to-azure.ps1
```

## 🔗 **API Endpoints**

### **Health Check:**
- **Local**: http://localhost:5000/api/health
- **Azure**: https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api/health

### **Authentication:**
- **Local**: http://localhost:5000/api/auth/login
- **Azure**: https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api/auth/login

### **Apartments:**
- **Local**: http://localhost:5000/api/apartments
- **Azure**: https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api/apartments

## 🔧 **Frontend Configuration**

### **Environment Variables for Frontend:**

#### **Local Development (.env.local):**
```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=ws://localhost:5000
NODE_ENV=development
```

#### **Azure Production (.env.production):**
```env
REACT_APP_API_URL=https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api
REACT_APP_SOCKET_URL=wss://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net
NODE_ENV=production
```

## 🧪 **Testing the Connection**

### **1. Test Health Endpoint:**
```bash
# Local
curl http://localhost:5000/api/health

# Azure
curl https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net/api/health
```

### **2. Test from Frontend:**
- **Local**: Open http://localhost:3000
- **Azure**: Open https://ambitious-ground-0534e6700.1.azurestaticapps.net

### **3. Check CORS:**
The backend is configured to accept requests from:
- http://localhost:3000 (local development)
- https://ambitious-ground-0534e6700.1.azurestaticapps.net (Azure frontend)
- https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net (Azure backend)

## 🔍 **Troubleshooting**

### **Common Issues:**

#### **1. CORS Errors:**
- Check if the frontend URL is in the allowed origins
- Verify the backend is running
- Check browser console for specific error messages

#### **2. Database Connection:**
- **Local**: Ensure MongoDB is running on localhost:27017
- **Azure**: Check Azure Cosmos DB connection string in environment variables

#### **3. Socket.IO Connection:**
- **Local**: Use `ws://localhost:5000`
- **Azure**: Use `wss://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net`

#### **4. Environment Detection:**
The system automatically detects the environment based on:
- Presence of `AZURE_COSMOS_DB_CONNECTION_STRING`
- `NODE_ENV` variable
- Azure-specific environment variables

## 📊 **Monitoring**

### **Health Check Response:**
```json
{
  "status": "OK",
  "message": "SeaHome Net Backend is running",
  "environment": "development|production",
  "frontendUrl": "http://localhost:3000|https://ambitious-ground-0534e6700.1.azurestaticapps.net",
  "backendUrl": "http://localhost:5000|https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net",
  "database": "Local MongoDB|Azure Cosmos DB",
  "timestamp": "2025-08-17T01:30:00.000Z",
  "version": "1.0.0"
}
```

## 🔄 **Deployment Process**

### **Local Development:**
1. Start MongoDB locally
2. Run `npm run dev`
3. Backend available at http://localhost:5000

### **Azure Deployment:**
1. Run `.\deploy-to-azure.ps1`
2. Backend deployed to https://sh-net-backend-czcgbqg3daevhwff.japanwest-01.azurewebsites.net
3. Frontend connects automatically

## 📝 **Environment Variables**

### **Required for Azure:**
- `AZURE_COSMOS_DB_CONNECTION_STRING`: Cosmos DB connection
- `JWT_SECRET`: Authentication secret
- `FRONTEND_URL`: Frontend URL for CORS
- `BACKEND_URL`: Backend URL for CORS

### **Optional:**
- `SMTP_USER`: Email configuration
- `SMTP_PASS`: Email configuration
- `AZURE_STORAGE_CONNECTION_STRING`: File storage

## 🎉 **Success Indicators**

✅ Backend responds to health check
✅ Frontend can connect to backend APIs
✅ No CORS errors in browser console
✅ Database operations work
✅ Socket.IO real-time communication works
✅ File uploads work (if applicable)

## 📞 **Support**

If you encounter issues:
1. Check the health endpoint for configuration details
2. Verify environment variables are set correctly
3. Test endpoints individually
4. Check Azure App Service logs
5. Review this configuration guide
