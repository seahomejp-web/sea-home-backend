# Local Development Setup Script for SeaHome Net Backend
# Run this script to set up your local development environment

Write-Host "🏠 Setting up Local Development Environment" -ForegroundColor Green
Write-Host "=============================================" -ForegroundColor Green

# Check if Node.js is installed
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js is not installed. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Check if MongoDB is installed and running
Write-Host "🔍 Checking MongoDB..." -ForegroundColor Blue
try {
    $mongoStatus = Get-Service -Name "MongoDB" -ErrorAction SilentlyContinue
    if ($mongoStatus -and $mongoStatus.Status -eq "Running") {
        Write-Host "✅ MongoDB is running" -ForegroundColor Green
    } else {
        Write-Host "⚠️  MongoDB service not found or not running" -ForegroundColor Yellow
        Write-Host "💡 Please install and start MongoDB manually" -ForegroundColor Cyan
    }
} catch {
    Write-Host "⚠️  Could not check MongoDB status" -ForegroundColor Yellow
}

# Install dependencies
Write-Host "📦 Installing dependencies..." -ForegroundColor Blue
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to install dependencies!" -ForegroundColor Red
    exit 1
}

# Create local environment file if it doesn't exist
if (-not (Test-Path ".env")) {
    Write-Host "📝 Creating local environment file..." -ForegroundColor Blue
    Copy-Item "env.local.example" ".env"
    Write-Host "✅ Created .env file from template" -ForegroundColor Green
    Write-Host "💡 Please update .env with your local configuration" -ForegroundColor Cyan
} else {
    Write-Host "✅ .env file already exists" -ForegroundColor Green
}

# Build the application
Write-Host "🔨 Building the application..." -ForegroundColor Blue
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Local development environment setup completed!" -ForegroundColor Green
Write-Host ""
Write-Host "🚀 To start the development server:" -ForegroundColor Cyan
Write-Host "   npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "🌐 Your local backend will be available at:" -ForegroundColor Cyan
Write-Host "   http://localhost:5000" -ForegroundColor White
Write-Host ""
Write-Host "🔗 API Endpoints:" -ForegroundColor Cyan
Write-Host "   - Base URL: http://localhost:5000/api" -ForegroundColor White
Write-Host "   - Health Check: http://localhost:5000/api/health" -ForegroundColor White
Write-Host ""
Write-Host "📝 Remember to:" -ForegroundColor Yellow
Write-Host "   1. Start MongoDB if not running" -ForegroundColor White
Write-Host "   2. Update .env with your configuration" -ForegroundColor White
Write-Host "   3. Configure your frontend to use http://localhost:5000" -ForegroundColor White
