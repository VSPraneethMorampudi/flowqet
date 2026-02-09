#!/bin/bash
# Deployment Script for Flowqet
# This script helps prepare files for Hostinger deployment

echo "🚀 Flowqet Deployment Preparation"
echo "=================================="

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    echo "VITE_API_URL=https://flowqet.crafttori.com/api" > .env
    echo "✅ .env file created"
else
    echo "✅ .env file exists"
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Build the project
echo ""
echo "🔨 Building project..."
npm run build

# Check if build was successful
if [ -d "dist" ]; then
    echo ""
    echo "✅ Build successful!"
    echo ""
    echo "📋 Next Steps:"
    echo "1. Upload contents of 'dist' folder to public_html/"
    echo "2. Upload 'database' folder files to public_html/api/"
    echo "3. Upload '.htaccess' to public_html/"
    echo "4. Import database using phpMyAdmin"
    echo ""
    echo "📁 Files to upload:"
    echo "   - dist/* → public_html/"
    echo "   - database/config.php → public_html/api/"
    echo "   - database/api.php → public_html/api/"
    echo "   - database/email_service.php → public_html/api/"
    echo "   - .htaccess → public_html/"
    echo "   - api/.htaccess → public_html/api/"
else
    echo "❌ Build failed! Please check for errors."
    exit 1
fi

echo ""
echo "✨ Preparation complete!"











