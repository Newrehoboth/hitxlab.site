import React, { useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import type { Beat } from '@/lib/api/beats';

const { width } = Dimensions.get('window');

interface Producer {
  id: string;
  name: string;
  avatar_url?: string;
  country?: string;
  verified?: boolean;
  is_top_seller?: boolean;
  total_tracks?: number;
  total_albums?: number;
  total_followers?: number;
}

interface ProducerScreenProps {
  producer: Producer;
  beats: Beat[];
  onBack: () => void;
  onBeatPress: (beat: Beat) => void;
  onAddToCart: (beat: Beat) => void;
}

export function ProducerScreen({ producer, beats, onBack, onBeatPress, onAddToCart }: ProducerScreenProps) {
  const [activeTab, setActiveTab] = useState<'tracks' | 'albums' | 'reviews' | 'contacts'>('tracks');

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Beatmaker's Profile</Text>
        <TouchableOpacity style={styles.menuButton}>
          <Ionicons name="ellipsis-horizontal" size={28} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Producer Info - Horizontal Layout */}
        <View style={styles.producerSection}>
          {/* Avatar on the left */}
          <Image 
            source={{ 
              uri: producer.avatar_url || beats[0]?.producer_avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(producer.name)}&size=200&background=FF6B35&color=fff`
            }} 
            style={styles.avatar}
            onError={(e) => {
              console.log('Avatar load error for', producer.name);
              console.log('Tried to load:', producer.avatar_url || beats[0]?.producer_avatar);
            }}
            onLoad={() => {
              console.log('Avatar loaded successfully for', producer.name);
            }}
          />

          {/* Producer info on the right */}
          <View style={styles.producerInfoRight}>
            {producer.is_top_seller && (
              <View style={styles.topSellerBadge}>
                <Text style={styles.badgeText}>PRO SELLER</Text>
              </View>
            )}
            
            <View style={styles.producerNameRow}>
              <Text style={styles.producerName}>{producer.name}</Text>
              {producer.verified && (
                <Ionicons name="checkmark-circle" size={20} color="#14b8a6" />
              )}
            </View>
            
            <Text style={styles.country}>{producer.country || 'Nigeria'}</Text>

            {/* Stats in a row */}
            <View style={styles.stats}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{producer.total_tracks || beats.length}</Text>
                <Text style={styles.statLabel}>Tracks</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{producer.total_albums || 0}</Text>
                <Text style={styles.statLabel}>Albums</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{producer.total_followers ? `${(producer.total_followers / 1000).toFixed(0)}K` : '0'}</Text>
                <Text style={styles.statLabel}>Subscribers</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.subscribeButton}>
            <LinearGradient
              colors={Colors.gradients.gold}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.subscribeGradient}
            >
              <Text style={styles.subscribeText}>Subscribe</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.chatButton}>
            <Text style={styles.chatText}>Start a chat</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'tracks' && styles.activeTab]}
            onPress={() => setActiveTab('tracks')}
          >
            <Text style={[styles.tabText, activeTab === 'tracks' && styles.activeTabText]}>
              Tracks
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'albums' && styles.activeTab]}
            onPress={() => setActiveTab('albums')}
          >
            <Text style={[styles.tabText, activeTab === 'albums' && styles.activeTabText]}>
              Albums
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'reviews' && styles.activeTab]}
            onPress={() => setActiveTab('reviews')}
          >
            <Text style={[styles.tabText, activeTab === 'reviews' && styles.activeTabText]}>
              Reviews
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'contacts' && styles.activeTab]}
            onPress={() => setActiveTab('contacts')}
          >
            <Text style={[styles.tabText, activeTab === 'contacts' && styles.activeTabText]}>
              Contacts
            </Text>
          </TouchableOpacity>
        </View>

        {/* Beat List */}
        {activeTab === 'tracks' && (
          <View style={styles.beatList}>
            {(beats || []).map((beat) => {
              if (!beat || !beat.id) return null;
              const startPrice = beat.licenses?.[0]?.price || 0;
              return (
                <TouchableOpacity 
                  key={beat.id} 
                  style={styles.beatItem}
                  onPress={() => onBeatPress(beat)}
                >
                  <Image 
                    source={{ uri: beat.cover_url }} 
                    style={styles.beatCover}
                  />
                  <View style={styles.beatInfo}>
                    <Text style={styles.beatTitle} numberOfLines={1}>
                      {beat.title}
                    </Text>
                    <Text style={styles.beatDetails}>
                      {beat.producer_name} · ₦{startPrice.toLocaleString()}
                    </Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.cartButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      onAddToCart(beat);
                    }}
                  >
                    <Ionicons name="cart-outline" size={24} color={Colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.moreButton}>
                    <Ionicons name="ellipsis-horizontal" size={24} color={Colors.textMuted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {activeTab === 'albums' && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No albums yet</Text>
          </View>
        )}

        {activeTab === 'reviews' && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No reviews yet</Text>
          </View>
        )}

        {activeTab === 'contacts' && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Contact information not available</Text>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.lg,
    paddingTop: Layout.statusBarHeight + Layout.spacing.sm,
    paddingBottom: Layout.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    padding: Layout.spacing.xs,
  },
  headerTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
  },
  menuButton: {
    padding: Layout.spacing.xs,
  },
  content: {
    flex: 1,
  },
  producerSection: {
    flexDirection: 'row',
    paddingVertical: Layout.spacing.xl,
    paddingHorizontal: Layout.spacing.lg,
    gap: Layout.spacing.lg,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.surface,
  },
  producerInfoRight: {
    flex: 1,
    justifyContent: 'center',
  },
  topSellerBadge: {
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 4,
    borderRadius: Layout.radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.accent,
    alignSelf: 'flex-start',
    marginBottom: Layout.spacing.xs,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.accent,
    letterSpacing: 1,
  },
  producerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.spacing.xs,
    marginBottom: 4,
  },
  producerName: {
    fontSize: Layout.fontSize.xl,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.text,
  },
  country: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
    marginBottom: Layout.spacing.md,
  },
  stats: {
    flexDirection: 'row',
    gap: Layout.spacing.xl,
  },
  statItem: {
    alignItems: 'flex-start',
  },
  statNumber: {
    fontSize: Layout.fontSize.xl,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.text,
  },
  statLabel: {
    fontSize: Layout.fontSize.xs,
    color: Colors.textMuted,
    marginTop: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Layout.spacing.md,
    paddingHorizontal: Layout.spacing.lg,
    marginBottom: Layout.spacing.xl,
  },
  subscribeButton: {
    flex: 1,
    borderRadius: Layout.radius.lg,
    overflow: 'hidden',
  },
  subscribeGradient: {
    paddingVertical: Layout.spacing.md,
    alignItems: 'center',
  },
  subscribeText: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.bold,
    color: '#000',
  },
  chatButton: {
    flex: 1,
    paddingVertical: Layout.spacing.md,
    borderRadius: Layout.radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  chatText: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.text,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: Layout.spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: Layout.spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: Colors.accent,
  },
  tabText: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.medium,
    color: Colors.textMuted,
  },
  activeTabText: {
    color: Colors.text,
    fontWeight: Layout.fontWeight.semibold,
  },
  beatList: {
    paddingTop: Layout.spacing.md,
  },
  beatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.lg,
    paddingVertical: Layout.spacing.md,
  },
  beatCover: {
    width: 60,
    height: 60,
    borderRadius: Layout.radius.md,
    marginRight: Layout.spacing.md,
    backgroundColor: Colors.surface,
  },
  beatInfo: {
    flex: 1,
  },
  beatTitle: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
    marginBottom: 4,
  },
  beatDetails: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  cartButton: {
    padding: Layout.spacing.sm,
    marginRight: Layout.spacing.sm,
  },
  moreButton: {
    padding: Layout.spacing.sm,
  },
  emptyState: {
    paddingVertical: Layout.spacing['4xl'],
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Layout.fontSize.base,
    color: Colors.textMuted,
  },
});
