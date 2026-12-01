# Build and Share HITXLAB Mobile App

## Prerequisites
1. Install EAS CLI globally:
   ```bash
   npm install -g eas-cli
   ```

2. Login to Expo (create free account if needed):
   ```bash
   eas login
   ```

---

## Option 1: Build APK for Android (Easiest for Testing)

### Step 1: Build APK
```bash
cd mobile-app
eas build --platform android --profile preview
```

This will:
- Take 10-20 minutes
- Create an APK file you can download
- Give you a download link

### Step 2: Download and Share
1. When build completes, you'll get a download URL
2. Download the `.apk` file
3. Send to your phone/client via:
   - WhatsApp
   - Email
   - Google Drive
   - Dropbox

### Step 3: Install on Android
1. Open the APK file on Android phone
2. Allow "Install from Unknown Sources" if prompted
3. Install and open the app

---

## Option 2: Use Expo Go (Fastest - No Build Needed)

### For Testing Only (Not Production)

1. Install Expo Go app on your phone:
   - Android: https://play.google.com/store/apps/details?id=host.exp.exponent
   - iOS: https://apps.apple.com/app/expo-go/id982107779

2. Start the development server:
   ```bash
   cd mobile-app
   npm start
   ```

3. Scan the QR code with:
   - Android: Expo Go app
   - iOS: Camera app (opens in Expo Go)

**Note:** Expo Go has limitations - some native features may not work. Use this only for quick testing.

---

## Option 3: Build Production APK (For Release)

```bash
cd mobile-app
eas build --platform android --profile production
```

This creates a production-ready APK you can:
- Upload to Google Play Store
- Or share directly with users

---

## Option 4: Build iOS App (For iPhone)

**Requirements:**
- Apple Developer Account ($99/year)
- Mac computer (for some steps)

```bash
cd mobile-app
eas build --platform ios --profile preview
```

This creates an IPA file for iOS testing.

---

## Quick Testing Method (Recommended for Now)

### For Android Phone:
```bash
cd mobile-app
eas build --platform android --profile preview
```
Wait 10-20 mins → Download APK → Send to client

### For Quick Local Testing:
```bash
cd mobile-app
npm start
```
Scan QR with Expo Go app

---

## Troubleshooting

### "eas: command not found"
```bash
npm install -g eas-cli
```

### Build fails
1. Make sure you're logged in: `eas whoami`
2. Check you have internet connection
3. Try again - sometimes builds timeout

### App won't install on Android
1. Enable "Install from Unknown Sources" in phone settings
2. Make sure APK downloaded completely
3. Try transferring via different method

---

## Next Steps After Testing

1. **For Android Store:**
   - Build with `--profile production`
   - Create Google Play Developer account ($25 one-time)
   - Upload to Play Store

2. **For iOS Store:**
   - Need Apple Developer account ($99/year)
   - Build IPA with EAS
   - Submit via App Store Connect

---

## Current App Status

✅ All screens working
✅ Authentication
✅ Browse beats
✅ Profile with beats display
✅ Upload functionality
✅ Chat/messaging
✅ Audio player
✅ Clean UI (no gradients, minimal design)

Ready for testing!
