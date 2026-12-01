import React from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import type { Beat } from '@/lib/api/beats';

const { width } = Dimensions.get('window');
const ALBUM_SIZE = width * 0.35;

interface HomeScreenProps {
  recentBeats: Beat[];
  topBeats: Beat[];
  onBeatPress: (beat: Beat) => void;
  onPlayPress: (beat: Beat) => void;
}

export function HomeScreen({ recentBeats, topBeats, onBeatPress, onPlayPress }: HomeScreenProps) {
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Browse</Text>
      </View>

      {/* Recent Releases */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Releases</Text>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {recentBeats.slice(0, 10).map((beat) => (
            <TouchableOpacity 
              key={beat.id} 
              style={styles.albumItem}
              onPress={() => onBeatPress(beat)}
            >
              <Image 
                source={{ uri: beat.cover_url }} 
                style={styles.albumCover}
              />
              <Text style={styles.albumTitle} numberOfLines={1}>
                {beat.title}
              </Text>
              <Text style={styles.albumArtist} numberOfLines={1}>
                {beat.producer_name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Top Beats */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Top Beats</Text>
          <TouchableOpacity>
            <Text style={styles.viewAll}>View all</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.beatList}>
          {topBeats.slice(0, 20).map((beat, index) => {
            const startPrice = beat.licenses?.[0]?.price || 0;
            return (
              <TouchableOpacity 
                key={beat.id} 
                style={styles.beatItem}
                onPress={() => onBeatPress(beat)}
              >
                <View style={styles.beatLeft}>
                  <Text style={styles.beatNumber}>{index + 1}</Text>
                  <Image 
                    source={{ uri: beat.cover_url }} 
                    style={styles.beatCover}
                  />
                  <View style={styles.beatInfo}>
                    <Text style={styles.beatTitle} numberOfLines={1}>
                      {beat.title}
                    </Text>
                    <Text style={styles.beatProducer} numberOfLines={1}>
                      {beat.producer_name}
                    </Text>
                  </View>
                </View>

                <View style={styles.beatRight}>
                  <Text style={styles.beatPrice}>₦{startPrice.toLocaleString()}</Text>
                  <TouchableOpacity 
                    onPress={(e) => {
                      e.stopPropagation();
                      onPlayPress(beat);
                    }}
                    style={styles.playIconButton}
                  >
                    <Ionicons name="play" size={16} color={Colors.text} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={{ height: 140 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Layout.spacing.lg,
    paddingTop: Layout.statusBarHeight + Layout.spacing.md,
    paddingBottom: Layout.spacing.xl,
  },
  headerTitle: {
    fontSize: Layout.fontSize['3xl'],
    fontWeight: Layout.fontWeight.extrabold,
    color: Colors.text,
  },
  section: {
    marginBottom: Layout.spacing['3xl'],
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.lg,
    marginBottom: Layout.spacing.md,
  },
  sectionTitle: {
    fontSize: Layout.fontSize.xl,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.text,
    paddingHorizontal: Layout.spacing.lg,
    marginBottom: Layout.spacing.md,
  },
  viewAll: {
    fontSize: Layout.fontSize.sm,
    color: Colors.primary,
    fontWeight: Layout.fontWeight.semibold,
  },
  horizontalList: {
    paddingHorizontal: Layout.spacing.lg,
    gap: Layout.spacing.md,
  },
  albumItem: {
    width: ALBUM_SIZE,
  },
  albumCover: {
    width: ALBUM_SIZE,
    height: ALBUM_SIZE,
    borderRadius: Layout.radius.md,
    marginBottom: Layout.spacing.sm,
    backgroundColor: Colors.surface,
  },
  albumTitle: {
    fontSize: Layout.fontSize.sm,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  albumArtist: {
    fontSize: Layout.fontSize.xs,
    color: Colors.textMuted,
  },
  beatList: {
    paddingHorizontal: Layout.spacing.lg,
  },
  beatItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Layout.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  beatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  beatNumber: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.textMuted,
    width: 30,
  },
  beatCover: {
    width: 50,
    height: 50,
    borderRadius: Layout.radius.sm,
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
    marginBottom: 2,
  },
  beatProducer: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  beatRight: {
    alignItems: 'flex-end',
    gap: Layout.spacing.xs,
  },
  beatPrice: {
    fontSize: Layout.fontSize.sm,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.accent,
  },
  playIconButton: {
    padding: 4,
  },
});
