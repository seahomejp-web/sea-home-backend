Write-Host "Starting SeaHome Net Backend..." -ForegroundColor Green
Write-Host ""

# Kill any existing Node.js processes
Write-Host "Cleaning up existing processes..." -ForegroundColor Yellow
Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Wait a moment for processes to terminate
Start-Sleep -Seconds 3

# Check if port 5000 is free
Write-Host "Checking port 5000..." -ForegroundColor Yellow
$portCheck = netstat -ano | Select-String ":5000"
if ($portCheck) {
    Write-Host "Port 5000 is still in use. Killing processes..." -ForegroundColor Red
    $portCheck | ForEach-Object {
        $pid = ($_ -split '\s+')[-1]
        if ($pid -match '^\d+$') {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
        }
    }
    Start-Sleep -Seconds 2
}

# Start the backend
Write-Host "Starting backend server..." -ForegroundColor Green
npm run dev