import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions, Modal } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import type { Beat } from '@/lib/api/beats';

const { width, height } = Dimensions.get('window');

interface FullPlayerProps {
  visible: boolean;
  beat: Beat;
  isPlaying: boolean;
  position: number;
  duration: number;
  onPlayPause: () => void;
  onClose: () => void;
  onAddToCart: () => void;
  onSeek?: (seconds: number) => void;
}

export function FullPlayer({ 
  visible, 
  beat, 
  isPlaying,
  position,
  duration,
  onPlayPause, 
  onClose,
  onAddToCart,
  onSeek,
}: FullPlayerProps) {
  const startPrice = beat.licenses?.[0]?.price || 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        {/* Touchable overlay to close modal when tapping outside */}
        <TouchableOpacity 
          style={styles.overlayTouchable} 
          activeOpacity={1} 
          onPress={onClose}
        />
        
        <View style={styles.container}>
          {/* Background with Cover Image */}
          <Image 
            source={{ uri: beat.cover_url }} 
            style={styles.backgroundImage}
            blurRadius={50}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.8)', 'rgba(0,0,0,0.95)']}
            style={styles.gradientOverlay}
          />

          {/* Content */}
          <View style={styles.content}>
            {/* Drag Handle */}
            <View style={styles.dragHandle} />

            {/* Cover Art */}
            <Image 
              source={{ uri: beat.cover_url }} 
              style={styles.coverArt}
            />

            {/* Beat Info */}
            <View style={styles.infoSection}>
              <Text style={styles.beatTitle}>{beat.title}</Text>
              <Text style={styles.producer}>{beat.producer_name} · ₦{startPrice.toLocaleString()}</Text>
            </View>

            {/* Actions */}
            <View style={styles.topActions}>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="heart-outline" size={28} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconButton}>
                <Ionicons name="ellipsis-horizontal" size={28} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Progress Bar */}
            <View style={styles.progressSection}>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${(position / duration) * 100}%` }]} />
                <View style={[styles.progressThumb, { left: `${(position / duration) * 100}%` }]} />
              </View>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatTime(position)}</Text>
                <Text style={styles.timeText}>-{formatTime(duration - position)}</Text>
              </View>
            </View>

            {/* Playback Controls */}
            <View style={styles.controls}>
              <TouchableOpacity style={styles.controlButton}>
                <Ionicons name="refresh" size={28} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.controlButton}>
                <Ionicons name="play-skip-back" size={32} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.playPauseButton} 
                onPress={onPlayPause}
              >
                <Ionicons 
                  name={isPlaying ? 'pause' : 'play'} 
                  size={36} 
                  color="#000" 
                />
              </TouchableOpacity>

              <TouchableOpacity style={styles.controlButton}>
                <Ionicons name="play-skip-forward" size={32} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.controlButton}>
                <Ionicons name="list" size={28} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Add to Cart Button */}
            <TouchableOpacity 
              style={styles.addToCartButton}
              onPress={onAddToCart}
            >
              <Text style={styles.addToCartText}>+ Add to cart</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  overlayTouchable: {
    flex: 1,
  },
  container: {
    height: height * 0.92,
    backgroundColor: '#000',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width,
    height: height * 0.92,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  content: {
    flex: 1,
    paddingTop: Layout.spacing['2xl'],
    paddingHorizontal: Layout.spacing.xl,
    alignItems: 'center',
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    marginBottom: Layout.spacing.xl,
  },
  coverArt: {
    width: width * 0.75,
    height: width * 0.75,
    borderRadius: Layout.radius.xl,
    marginBottom: Layout.spacing['2xl'],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  infoSection: {
    alignItems: 'center',
    marginBottom: Layout.spacing.lg,
  },
  beatTitle: {
    fontSize: Layout.fontSize['2xl'],
    fontWeight: Layout.fontWeight.bold,
    color: '#fff',
    marginBottom: Layout.spacing.xs,
  },
  producer: {
    fontSize: Layout.fontSize.base,
    color: 'rgba(255,255,255,0.7)',
  },
  topActions: {
    flexDirection: 'row',
    gap: Layout.spacing.xl,
    marginBottom: Layout.spacing['2xl'],
  },
  iconButton: {
    padding: Layout.spacing.sm,
  },
  progressSection: {
    width: '100%',
    marginBottom: Layout.spacing.xl,
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    position: 'relative',
    marginBottom: Layout.spacing.md,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  progressThumb: {
    position: 'absolute',
    top: -6,
    width: 16,
    height: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginLeft: -8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.spacing.sm,
  },
  timeText: {
    fontSize: Layout.fontSize.sm,
    color: 'rgba(255,255,255,0.7)',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Layout.spacing.xl,
    marginBottom: Layout.spacing['3xl'],
  },
  controlButton: {
    padding: Layout.spacing.sm,
  },
  playPauseButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addToCartButton: {
    width: '80%',
    paddingVertical: Layout.spacing.lg,
    borderRadius: Layout.radius.full,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    marginTop: 'auto',
    marginBottom: Layout.spacing['2xl'],
  },
  addToCartText: {
    fontSize: Layout.fontSize.lg,
    fontWeight: Layout.fontWeight.semibold,
    color: '#fff',
  },
});
