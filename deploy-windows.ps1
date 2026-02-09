# PowerShell Deployment Script for Flowqet
# This script prepares your project for Hostinger deployment

Write-Host "🚀 Flowqet Deployment Preparation" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# Check if .env exists
if (-not (Test-Path ".env")) {
    Write-Host "📝 Creating .env file..." -ForegroundColor Yellow
    $apiUrl = Read-Host "Enter your API URL (e.g., https://flowqet.crafttori.com/api)"
    if ([string]::IsNullOrWhiteSpace($apiUrl)) {
        $apiUrl = "https://flowqet.crafttori.com/api"
    }
    "VITE_API_URL=$apiUrl" | Out-File -FilePath ".env" -Encoding UTF8
    Write-Host "✅ .env file created" -ForegroundColor Green
} else {
    Write-Host "✅ .env file exists" -ForegroundColor Green
}

# Install dependencies
Write-Host ""
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to install dependencies!" -ForegroundColor Red
    exit 1
}

# Build the project
Write-Host ""
Write-Host "🔨 Building project..." -ForegroundColor Yellow
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    exit 1
}

# Check if build was successful
if (Test-Path "dist") {
    Write-Host ""
    Write-Host "✅ Build successful!" -ForegroundColor Green
    Write-Host ""
    Write-Host "📋 Next Steps:" -ForegroundColor Cyan
    Write-Host "1. Upload contents of 'dist' folder to public_html/" -ForegroundColor White
    Write-Host "2. Upload 'database' folder files to public_html/api/" -ForegroundColor White
    Write-Host "3. Upload '.htaccess' to public_html/" -ForegroundColor White
    Write-Host "4. Upload 'api/.htaccess' to public_html/api/" -ForegroundColor White
    Write-Host "5. Create .env file in public_html/api/ with database credentials" -ForegroundColor White
    Write-Host "6. Import database using phpMyAdmin" -ForegroundColor White
    Write-Host ""
    Write-Host "📁 Files to upload:" -ForegroundColor Cyan
    Write-Host "   - dist/* → public_html/" -ForegroundColor White
    Write-Host "   - database/index.php → public_html/api/" -ForegroundColor White
    Write-Host "   - database/config.php → public_html/api/" -ForegroundColor White
    Write-Host "   - database/auth.php → public_html/api/" -ForegroundColor White
    Write-Host "   - database/validators.php → public_html/api/" -ForegroundColor White
    Write-Host "   - database/email_service.php → public_html/api/" -ForegroundColor White
    Write-Host "   - .htaccess → public_html/" -ForegroundColor White
    Write-Host "   - api/.htaccess → public_html/api/" -ForegroundColor White
    Write-Host ""
    Write-Host "✨ Preparation complete!" -ForegroundColor Green
} else {
    Write-Host "❌ Build failed! dist folder not found." -ForegroundColor Red
    exit 1
}









