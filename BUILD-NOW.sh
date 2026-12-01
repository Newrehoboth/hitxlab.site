#!/bin/bash

echo "========================================"
echo "HITXLAB Mobile App - BUILD & DOWNLOAD"
echo "========================================"
echo ""

# Navigate to mobile app directory
cd "$(dirname "$0")/mobile-app" || exit 1

echo "📱 Building Android APK for download..."
echo ""
echo "This will take 10-20 minutes."
echo "You can close this terminal and check status later with: eas build:list"
echo ""
echo "Press Enter to start building..."
read

# Check if EAS CLI is installed
if ! command -v eas &> /dev/null; then
    echo ""
    echo "❌ EAS CLI not found. Installing..."
    echo ""
    npm install -g eas-cli
    echo ""
    echo "✅ EAS CLI installed!"
    echo ""
fi

# Check if logged in
if ! eas whoami &> /dev/null; then
    echo ""
    echo "🔐 Please login to Expo:"
    echo ""
    eas login
    echo ""
fi

echo ""
echo "🚀 Starting build..."
echo ""

# Start the build
eas build --platform android --profile preview

echo ""
echo "========================================"
echo "✅ BUILD SUBMITTED!"
echo "========================================"
echo ""
echo "What to do next:"
echo ""
echo "1. Wait for build to complete (you'll get an email)"
echo "2. Click the download link in the terminal or email"
echo "3. Download the .apk file"
echo "4. Send it to your phone via WhatsApp/Email/Drive"
echo "5. Install on your Android phone"
echo ""
echo "Check build status anytime with:"
echo "  eas build:list"
echo ""
echo "Or visit: https://expo.dev"
echo ""
