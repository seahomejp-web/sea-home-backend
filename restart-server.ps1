# Script to restart the backend server
Write-Host "🛑 Stopping existing Node processes on port 5000..." -ForegroundColor Yellow

# Find and kill processes using port 5000
$processes = Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($pid in $processes) {
    Write-Host "Stopping process $pid..." -ForegroundColor Yellow
    Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
}

Start-Sleep -Seconds 2

Write-Host "🔨 Rebuilding TypeScript..." -ForegroundColor Cyan
npm run build

Write-Host "🚀 Starting server..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD'; npm start" -WindowStyle Normal

Write-Host "✅ Server restart initiated!" -ForegroundColor Green
Write-Host "📝 Check the new PowerShell window for server logs" -ForegroundColor Cyan



