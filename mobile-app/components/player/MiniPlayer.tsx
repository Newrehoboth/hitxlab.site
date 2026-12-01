import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import type { Beat } from '@/lib/api/beats';

interface MiniPlayerProps {
  beat: Beat;
  isPlaying: boolean;
  onPlayPause: () => void;
  onClose: () => void;
  onExpand: () => void;
}

export function MiniPlayer({ beat, isPlaying, onPlayPause, onClose, onExpand }: MiniPlayerProps) {
  const startPrice = beat.licenses?.[0]?.price || 0;

  return (
    <TouchableOpacity onPress={onExpand} activeOpacity={0.9}>
      <LinearGradient
        colors={['rgba(20, 20, 30, 0.98)', 'rgba(30, 30, 45, 0.98)']}
        style={styles.container}
      >
        <Image source={{ uri: beat.cover_url }} style={styles.cover} />
        
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{beat.title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {beat.producer_name} · ₦{startPrice.toLocaleString()}
          </Text>
        </View>

        <TouchableOpacity 
          onPress={onPlayPause} 
          style={styles.playButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons 
            name={isPlaying ? 'pause' : 'play'} 
            size={24} 
            color="#fff" 
          />
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={onClose} 
          style={styles.closeButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={24} color={Colors.textMuted} />
        </TouchableOpacity>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: Layout.spacing.sm,
    borderRadius: Layout.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: Layout.radius.md,
    marginRight: Layout.spacing.md,
  },
  info: {
    flex: 1,
  },
  title: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  playButton: {
    marginRight: Layout.spacing.md,
  },
  closeButton: {
  },
});
