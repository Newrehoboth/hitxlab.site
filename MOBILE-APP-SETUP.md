# 🎵 HITXLAB Mobile App - Premium Setup Guide

## 📱 Beautiful Native Mobile Experience (BeatStars Style)

This mobile app will have:
- ✨ **Glassmorphism UI** with liquid glass effects
- 🎨 **Dark theme** with gold/red gradients  
- 📱 **iOS & Android** support
- 🔥 **Smooth animations** and transitions
- 💎 **Premium, polished design**

---

## 🚀 Quick Setup

### Step 1: Initialize Project

```bash
cd mobile-app
npx create-expo-app@latest . --template blank-typescript
```

When prompted:
- App name: **hitxlab**
- Use TypeScript: **Yes**

### Step 2: Install All Dependencies

```bash
# Navigation
npm install @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
npx expo install react-native-screens react-native-safe-area-context

# UI & Animations
npm install expo-linear-gradient expo-blur
npm install react-native-reanimated
npm install @shopify/flash-list

# Media & Audio
npm install expo-av
npm install expo-image

# Backend
npm install @supabase/supabase-js axios

# State & Utils
npm install zustand
npm install @expo/vector-icons
npm install expo-haptics
npm install expo-status-bar
```

### Step 3: Update app.json

```json
{
  "expo": {
    "name": "HITXLAB",
    "slug": "hitxlab",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "dark",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#0b0b12"
    },
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.hitxlab.app"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#0b0b12"
      },
      "package": "com.hitxlab.app"
    },
    "plugins": [
      "expo-av",
      [
        "expo-build-properties",
        {
          "ios": {
            "useFrameworks": "static"
          }
        }
      ]
    ]
  }
}
```

---

## 🎨 Design System (BeatStars Inspired)

### Colors
```typescript
const colors = {
  // Backgrounds
  background: '#0b0b12',       // Deep black
  surface: '#13131e',          // Card background
  surfaceLight: '#1a1a2e',     // Elevated cards
  
  // Brand
  primary: '#EF4444',          // Red (like your logo)
  primaryDark: '#DC2626',
  accent: '#F59E0B',           // Gold accent
  
  // Secondary
  teal: '#14b8a6',
  purple: '#8b5cf6',
  
  // Text
  text: '#f0f0f0',
  textMuted: '#9ca3af',
  textDim: '#6b7280',
  
  // UI
  border: 'rgba(255, 255, 255, 0.08)',
  glass: 'rgba(255, 255, 255, 0.05)',
  overlay: 'rgba(0, 0, 0, 0.7)',
}
```

---

## 📁 App Structure

```
mobile-app/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx        # Tab navigator
│   │   ├── index.tsx          # Home/Discover  
│   │   ├── browse.tsx         # Browse beats
│   │   ├── library.tsx        # User library
│   │   └── profile.tsx        # Profile
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── signup.tsx
│   ├── beat/[id].tsx          # Beat detail
│   ├── producer/[id].tsx      # Producer profile
│   └── _layout.tsx
├── components/
│   ├── ui/
│   │   ├── GlassCard.tsx      # Glassmorphism card
│   │   ├── Button.tsx         # Primary button
│   │   ├── GradientButton.tsx # Gradient CTA
│   │   └── SearchBar.tsx      # Search input
│   ├── beat/
│   │   ├── BeatCard.tsx       # Beat item card
│   │   ├── BeatGrid.tsx       # Beat grid layout
│   │   └── WaveformPlayer.tsx # Audio player
│   └── MiniPlayer.tsx         # Bottom player bar
├── lib/
│   ├── supabase.ts            # Supabase client
│   ├── api/
│   │   ├── beats.ts
│   │   ├── auth.ts
│   │   └── producers.ts
│   ├── store/
│   │   ├── auth.ts            # Auth state
│   │   ├── player.ts          # Player state
│   │   └── cart.ts            # Cart state
│   └── utils.ts
├── constants/
│   ├── Colors.ts
│   ├── Layout.ts
│   └── Styles.ts
└── assets/
```

---

## 🎯 Key Screens to Build

### 1. Home/Discover 🏠
- Hero banner with featured beats
- "Trending Now" horizontal scroll
- Genre categories (Afrobeats, Drill, Amapiano, etc.)
- "Top Producers" section
- Personalized recommendations

### 2. Browse/Search 🔍
- Floating glass search bar
- Filter chips (Genre, BPM, Key, Price)
- Grid view of beats with covers
- Audio preview on tap
- Infinite scroll loading

### 3. Beat Detail 📀
- Large cover art with blur background
- Producer info card
- Waveform visualization
- License options (Basic, Premium, Exclusive)
- Add to cart / Buy now buttons
- Related beats

### 4. Library 📚
- Purchased beats grid
- Downloads section
- Playlists
- Cart

### 5. Profile 👤
- Profile header with stats
- Settings
- For producers: Upload, Analytics, Earnings

### 6. Mini Player (Always visible) 🎵
- Bottom sheet that stays on screen
- Beat cover, title, producer
- Play/pause, skip controls
- Add to cart button
- Swipe up for full player

---

## 🔥 Premium UI Components

I'll create these with glassmorphism and smooth animations:

1. **GlassCard** - Blur background, subtle border
2. **GradientButton** - Red-to-gold gradient
3. **BeatCard** - Cover art, play button, price
4. **WaveformPlayer** - Animated waveform
5. **BottomSheet** - Smooth mini player
6. **SearchBar** - Floating glass input
7. **FilterChips** - Horizontal scrolling pills
8. **LoadingSpinner** - Branded animation

---

## 🚀 Run the App

```bash
# Start development server
npx expo start

# Run on iOS
npx expo start --ios

# Run on Android
npx expo start --android

# Clear cache if needed
npx expo start --clear
```

---

## 🔐 Environment Setup

Create `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://jcnritxaulgwdeardfss.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_Cz_Aiqat9O_GHZAkpFrsqQ_ZnSthm-G
EXPO_PUBLIC_SITE_URL=https://hitxlab.com.ng
```

---

## 📱 Next Steps

1. ✅ Run the setup commands above in the `mobile-app/` folder
2. ✅ I'll create all the component files with beautiful UI
3. ✅ Test on both iOS and Android simulators
4. ✅ Build and deploy!

**Let's build something beautiful! 🔥**
