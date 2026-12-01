#!/bin/bash

echo "================================"
echo "HITXLAB Mobile App Build Script"
echo "================================"
echo ""

cd "$(dirname "$0")"

# Check if logged in
echo "Checking Expo login status..."
if ! eas whoami &> /dev/null; then
    echo ""
    echo "⚠️  You need to log in to Expo first!"
    echo ""
    echo "Options:"
    echo "1. If you have an Expo account, run: eas login"
    echo "2. If you don't have an account, create one at: https://expo.dev/signup"
    echo ""
    echo "After logging in, run this script again."
    echo ""
    exit 1
fi

echo "✅ Logged in as: $(eas whoami)"
echo ""

# Start the build
echo "🚀 Starting Android APK build..."
echo "This will take 10-20 minutes. You can close this and check status with: eas build:list"
echo ""

eas build --platform android --profile preview --non-interactive

echo ""
echo "✅ Build submitted! Check progress at: https://expo.dev"
echo ""
echo "When complete, you'll get a download link for the APK file."
echo "You can also check status with: eas build:list"
echo ""
