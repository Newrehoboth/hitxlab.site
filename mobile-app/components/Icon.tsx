import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface IconProps {
  name: keyof typeof Ionicons.glyphMap;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 24, color = '#FFF' }: IconProps) {
  try {
    return <Ionicons name={name} size={size} color={color} />;
  } catch (error) {
    // Fallback to Unicode symbols if icon font fails to load
    const fallbackIcons: Record<string, string> = {
      'home': '🏠',
      'home-outline': '🏠',
      'search': '🔍',
      'search-outline': '🔍',
      'add-circle': '➕',
      'add-circle-outline': '➕',
      'chatbubbles': '💬',
      'chatbubbles-outline': '💬',
      'person': '👤',
      'person-outline': '👤',
      'play': '▶️',
      'play-outline': '▶',
      'pause': '⏸',
      'pause-outline': '⏸',
      'notifications': '🔔',
      'notifications-outline': '🔔',
      'arrow-back': '←',
      'arrow-back-outline': '←',
      'close': '✕',
      'close-outline': '✕',
      'heart': '❤️',
      'heart-outline': '♡',
      'cart': '🛒',
      'cart-outline': '🛒',
      'download': '⬇',
      'download-outline': '⬇',
      'share': '⤴',
      'share-outline': '⤴',
      'musical-notes': '🎵',
      'musical-notes-outline': '🎵',
      'chevron-back': '‹',
      'chevron-forward': '›',
      'ellipsis-horizontal': '•••',
    };

    const fallback = fallbackIcons[name] || '•';
    
    return (
      <Text style={[styles.fallbackIcon, { fontSize: size, color }]}>
        {fallback}
      </Text>
    );
  }
}

const styles = StyleSheet.create({
  fallbackIcon: {
    textAlign: 'center',
    includeFontPadding: false,
  },
});
