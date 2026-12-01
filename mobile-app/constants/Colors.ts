// HITXLAB Mobile App - Color System
// Premium dark theme inspired by BeatStars

export const Colors = {
  // Backgrounds
  background: '#0b0b12',       // Deep black background
  surface: '#13131e',          // Card/surface background
  surfaceLight: '#1a1a2e',     // Elevated surfaces
  surfaceHover: '#222235',     // Hover/active state
  
  // Brand Colors
  primary: '#EF4444',          // HITXLAB Red
  primaryDark: '#DC2626',      // Darker red
  primaryLight: '#F87171',     // Lighter red
  
  accent: '#F59E0B',           // Gold accent
  accentDark: '#D97706',
  accentLight: '#FBBF24',
  
  // Secondary Colors
  teal: '#14b8a6',
  tealDark: '#0d9488',
  
  purple: '#8b5cf6',
  purpleDark: '#7c3aed',
  
  // Text
  text: '#f0f0f0',             // Primary text
  textMuted: '#9ca3af',        // Secondary text
  textDim: '#6b7280',          // Tertiary text
  textDisabled: '#4b5563',     // Disabled text
  
  // UI Elements
  border: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.12)',
  
  glass: 'rgba(255, 255, 255, 0.05)',
  glassHover: 'rgba(255, 255, 255, 0.08)',
  
  overlay: 'rgba(0, 0, 0, 0.7)',
  overlayLight: 'rgba(0, 0, 255, 0.5)',
  
  // Status
  success: '#10b981',
  successDark: '#059669',
  
  error: '#ef4444',
  errorDark: '#dc2626',
  
  warning: '#f59e0b',
  warningDark: '#d97706',
  
  info: '#3b82f6',
  infoDark: '#2563eb',
  
  // Gradients
  gradients: {
    primary: ['#EF4444', '#DC2626'],
    accent: ['#F59E0B', '#D97706'],
    teal: ['#14b8a6', '#0d9488'],
    purple: ['#8b5cf6', '#7c3aed'],
    gold: ['#FBBF24', '#F59E0B', '#DC2626'], // Gold to red
  },
};

export type ColorName = keyof typeof Colors;
