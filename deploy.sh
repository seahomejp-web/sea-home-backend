#!/bin/bash

# SeaHome Net Backend Deployment Script
# Supports both Azure and local deployment

set -e

echo "🚀 SeaHome Net Backend Deployment Script"
echo "========================================"

# Check if Azure CLI is installed
if ! command -v az &> /dev/null; then
    echo "❌ Azure CLI is not installed. Please install it first."
    exit 1
fi

# Check if logged in to Azure
if ! az account show &> /dev/null; then
    echo "🔐 Please log in to Azure..."
    az login
fi

# Configuration
RESOURCE_GROUP="seahome-net-rg"
APP_SERVICE_NAME="seahome-net-backend"
LOCATION="Japan West"
PLAN_NAME="seahome-net-plan"
FRONTEND_URL="https://ambitious-ground-0534e6700.1.azurestaticapps.net"

echo "📦 Building the application..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Build failed!"
    exit 1
fi

echo "✅ Build completed successfully!"

# Create deployment package
echo "📦 Creating deployment package..."
cd dist
zip -r ../dist.zip .
cd ..

# Create resource group if it doesn't exist
echo "🏗️  Creating resource group..."
az group create --name $RESOURCE_GROUP --location $LOCATION --output none

# Create App Service Plan
echo "📋 Creating App Service Plan..."
az appservice plan create --name $PLAN_NAME --resource-group $RESOURCE_GROUP --location $LOCATION --sku B1 --is-linux --output none

# Create Web App
echo "🌐 Creating Web App..."
az webapp create --name $APP_SERVICE_NAME --resource-group $RESOURCE_GROUP --plan $PLAN_NAME --runtime "NODE|18-lts" --output none

# Update Azure settings with new frontend URL
echo "⚙️  Updating Azure settings..."
jq 'map(if .name == "FRONTEND_URL" then .value = "'$FRONTEND_URL'" else . end)' azure-settings.json > azure-settings-updated.json

# Configure environment variables
echo "⚙️  Configuring environment variables..."
az webapp config appsettings set --name $APP_SERVICE_NAME --resource-group $RESOURCE_GROUP --settings @azure-settings-updated.json --output none

# Deploy the application
echo "🚀 Deploying application..."
az webapp deployment source config-zip --resource-group $RESOURCE_GROUP --name $APP_SERVICE_NAME --src dist.zip --output none

# Clean up
rm -f dist.zip azure-settings-updated.json

echo "✅ Deployment completed successfully!"
echo "🌐 Your backend is available at: https://$APP_SERVICE_NAME.azurewebsites.net"
echo "🎨 Your frontend is available at: $FRONTEND_URL"
echo ""
echo "🔗 API Endpoints:"
echo "   - Base URL: https://$APP_SERVICE_NAME.azurewebsites.net/api"
echo "   - Health Check: https://$APP_SERVICE_NAME.azurewebsites.net/api/health"
echo ""
echo "📝 Next steps:"
echo "   1. Update your frontend to use the new backend URL"
echo "   2. Test the API endpoints"
echo "   3. Configure CORS if needed"
