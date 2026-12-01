import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2; // 2 columns with padding

interface BeatCardProps {
  id: string;
  title: string;
  producer: string;
  producerVerified?: boolean;
  coverUrl?: string;
  licenses?: Array<{ price: number; isNegotiable?: boolean }>;
  bpm?: number;
  genre?: string;
  onPress: () => void;
  onPlayPress: () => void;
}

export function BeatCard({
  title,
  producer,
  producerVerified,
  coverUrl,
  licenses,
  bpm,
  genre,
  onPress,
  onPlayPress,
}: BeatCardProps) {
  const handlePlayPress = (e: any) => {
    e.stopPropagation();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPlayPress();
  };

  // Get the starting price from licenses array
  const startPrice = licenses?.[0]?.price || 0;
  const isNegotiable = licenses?.[0]?.isNegotiable || false;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={styles.container}
    >
      {/* Cover Image */}
      <View style={styles.imageContainer}>
        {coverUrl ? (
          <Image source={{ uri: coverUrl }} style={styles.image} />
        ) : (
          <LinearGradient
            colors={['#1a1a2e', '#0b0b12']}
            style={styles.imagePlaceholder}
          >
            <Ionicons name="musical-notes" size={40} color={Colors.textMuted} />
          </LinearGradient>
        )}
        
        {/* Overlay gradient */}
        <LinearGradient
          colors={['transparent', 'rgba(0, 0, 0, 0.8)']}
          style={styles.imageOverlay}
        />
        
        {/* Play Button */}
        <TouchableOpacity
          onPress={handlePlayPress}
          style={styles.playButton}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={Colors.gradients.primary}
            style={styles.playButtonGradient}
          >
            <Ionicons name="play" size={20} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
        
        {/* Genre Badge */}
        {genre && (
          <View style={styles.genreBadge}>
            <Text style={styles.genreText}>{genre}</Text>
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.producerRow}>
          <Text style={styles.producer} numberOfLines={1}>
            {producer}
          </Text>
          {producerVerified && (
            <Ionicons name="checkmark-circle" size={14} color="#14b8a6" />
          )}
        </View>
        
        <View style={styles.footer}>
          <Text style={styles.price}>
            {isNegotiable ? 'Negotiable' : `₦${startPrice.toLocaleString()}`}
          </Text>
          {bpm && (
            <Text style={styles.bpm}>{bpm} BPM</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    marginBottom: Layout.spacing.lg,
  },
  imageContainer: {
    width: '100%',
    height: CARD_WIDTH * 1.1,
    borderRadius: Layout.radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
  },
  playButton: {
    position: 'absolute',
    bottom: Layout.spacing.md,
    right: Layout.spacing.md,
    borderRadius: Layout.radius.full,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  playButtonGradient: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genreBadge: {
    position: 'absolute',
    top: Layout.spacing.sm,
    left: Layout.spacing.sm,
    paddingHorizontal: Layout.spacing.sm,
    paddingVertical: 4,
    backgroundColor: Colors.glass,
    borderRadius: Layout.radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  genreText: {
    fontSize: 10,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  info: {
    paddingTop: Layout.spacing.sm,
  },
  title: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  producerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Layout.spacing.xs,
  },
  producer: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.accent,
  },
  bpm: {
    fontSize: Layout.fontSize.xs,
    color: Colors.textDim,
    fontWeight: Layout.fontWeight.medium,
  },
});
