# 🎵 HITXLAB Mobile App

**Premium iOS & Android App for Beat Marketplace**

## ✨ Features

- 🎨 **Beautiful glassmorphism UI** (like BeatStars)
- 🌙 **Dark theme** with gold/red gradients
- 📱 **Native iOS & Android** support
- 🎵 **Audio preview & waveform** visualization
- 💳 **In-app purchases** with Paystack
- 📊 **Producer dashboard** with analytics
- 🔐 **Secure authentication** with Supabase
- 💎 **Smooth animations** and transitions

---

## 🚀 Quick Start

### 1. Initialize Expo Project

```bash
cd mobile-app
npx create-expo-app@latest . --template blank-typescript
```

### 2. Install Dependencies

```bash
npm install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npx expo install react-native-screens react-native-safe-area-context
npm install expo-linear-gradient expo-blur react-native-reanimated
npm install expo-av expo-image @supabase/supabase-js axios zustand
npm install @expo/vector-icons expo-haptics @shopify/flash-list
```

### 3. Run

```bash
npx expo start
```

Then press:
- `i` for iOS simulator
- `a` for Android emulator

---

## 📱 Screens

1. **Home** - Featured beats, trending, personalized
2. **Browse** - Search, filters, grid view
3. **Library** - Purchased beats, downloads
4. **Profile** - Settings, producer dashboard
5. **Beat Detail** - Waveform, licensing options
6. **Mini Player** - Always-visible bottom player

---

## 🎨 Design

Based on BeatStars aesthetic:
- Dark backgrounds (#0b0b12, #13131e)
- Glass cards with blur effects
- Red (#EF4444) and Gold (#F59E0B) accents
- Rounded corners (16-20px)
- Smooth 300ms transitions

---

## 📦 File Structure

See `SETUP-GUIDE.md` for complete structure.

---

## 🔐 Environment Variables

Create `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://jcnritxaulgwdeardfss.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_Cz_Aiqat9O_GHZAkpFrsqQ_ZnSthm-G
EXPO_PUBLIC_SITE_URL=https://hitxlab.com.ng
```

---

**Ready to build! 🚀**
