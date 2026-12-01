import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';

const GENRES = ['All', 'Afrobeats', 'Amapiano', 'Trap', 'Drill', 'R&B', 'Boom Bap'];
const MOODS = ['All', 'Dark', 'Sad', 'Aggressive', 'Chill', 'Ethereal'];

interface Beat {
  id: string;
  title: string;
  cover_url: string;
  producer_name: string;
  price: number;
  genre: string;
  mood: string;
  bpm: number;
}

interface BrowseScreenProps {
  onBeatPress: (beat: Beat) => void;
  onPlayPress: (beat: Beat) => void;
}

export function BrowseScreen({ onBeatPress, onPlayPress }: BrowseScreenProps) {
  const [loading, setLoading] = useState(true);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [filteredBeats, setFilteredBeats] = useState<Beat[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedMood, setSelectedMood] = useState('All');
  const [minBpm, setMinBpm] = useState('');
  const [maxBpm, setMaxBpm] = useState('');

  useEffect(() => {
    loadBeats();
  }, []);

  useEffect(() => {
    filterBeats();
  }, [beats, searchQuery, selectedGenre, selectedMood, minBpm, maxBpm]);

  const loadBeats = async () => {
    try {
      const { data, error } = await supabase
        .from('beats')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      console.log('Beats loaded:', data?.length);

      // Get all unique producer IDs
      const producerIds = [...new Set(data?.map(b => b.producer_id) || [])];
      
      // Fetch producer profiles
      const { data: profiles } = await supabase
        .from('producer_profiles')
        .select('user_id, producer_name')
        .in('user_id', producerIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.producer_name]));

      // Transform beats with signed URLs
      const beatsWithUrls = await Promise.all(
        (data || []).map(async (beat) => {
          // Get signed URL for cover image
          let coverUrl = '';
          if (beat.cover_url) {
            const { data: signedData } = await supabase.storage
              .from('beat-covers')
              .createSignedUrl(beat.cover_url, 60 * 60 * 24 * 365); // 1 year
            coverUrl = signedData?.signedUrl || '';
          }

          return {
            id: beat.id,
            title: beat.title,
            cover_url: coverUrl,
            producer_name: profileMap.get(beat.producer_id) || 'Unknown',
            price: 25000,
            genre: beat.genre || 'Afrobeats',
            mood: beat.mood || 'Dark',
            bpm: beat.bpm || 140,
          };
        })
      );

      console.log('Formatted beats:', beatsWithUrls.length);
      console.log('Sample beat URL:', beatsWithUrls[0]?.cover_url);
      setBeats(beatsWithUrls);
      setFilteredBeats(beatsWithUrls);
    } catch (error) {
      console.error('Error loading beats:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterBeats = () => {
    let filtered = beats;

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(beat =>
        beat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        beat.producer_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Genre filter
    if (selectedGenre !== 'All') {
      filtered = filtered.filter(beat => beat.genre === selectedGenre);
    }

    // Mood filter
    if (selectedMood !== 'All') {
      filtered = filtered.filter(beat => beat.mood === selectedMood);
    }

    // BPM filter
    if (minBpm) {
      filtered = filtered.filter(beat => beat.bpm >= parseInt(minBpm));
    }
    if (maxBpm) {
      filtered = filtered.filter(beat => beat.bpm <= parseInt(maxBpm));
    }

    setFilteredBeats(filtered);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#FFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search beats or producers..."
            placeholderTextColor="#666"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>

        {/* Genre Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Genre</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingRight: 16 }}
          >
            {GENRES.map((genre) => (
              <TouchableOpacity
                key={genre}
                style={[styles.filterChip, selectedGenre === genre && styles.filterChipActive]}
                onPress={() => setSelectedGenre(genre)}
              >
                <Text style={[styles.filterChipText, selectedGenre === genre && styles.filterChipTextActive]}>
                  {genre}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Mood Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>Mood</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingRight: 16 }}
          >
            {MOODS.map((mood) => (
              <TouchableOpacity
                key={mood}
                style={[styles.filterChip, selectedMood === mood && styles.filterChipActive]}
                onPress={() => setSelectedMood(mood)}
              >
                <Text style={[styles.filterChipText, selectedMood === mood && styles.filterChipTextActive]}>
                  {mood}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* BPM Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.filterTitle}>BPM Range</Text>
          <View style={styles.bpmContainer}>
            <TextInput
              style={styles.bpmInput}
              value={minBpm}
              onChangeText={setMinBpm}
              placeholder="Min"
              placeholderTextColor="#666"
              keyboardType="numeric"
            />
            <Text style={styles.bpmSeparator}>-</Text>
            <TextInput
              style={styles.bpmInput}
              value={maxBpm}
              onChangeText={setMaxBpm}
              placeholder="Max"
              placeholderTextColor="#666"
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* Results Count */}
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsText}>{filteredBeats.length} beats found</Text>
          {(selectedGenre !== 'All' || selectedMood !== 'All' || minBpm || maxBpm) && (
            <TouchableOpacity
              onPress={() => {
                setSelectedGenre('All');
                setSelectedMood('All');
                setMinBpm('');
                setMaxBpm('');
              }}
            >
              <Text style={styles.clearFilters}>Clear filters</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Beat List - 2 columns grid */}
        <View style={styles.beatList}>
          {filteredBeats.map((beat, index) => (
            <TouchableOpacity
              key={beat.id}
              style={[
                styles.beatCard,
                index % 2 === 0 ? styles.beatCardLeft : styles.beatCardRight
              ]}
              onPress={() => onBeatPress(beat)}
            >
              <Image 
                source={{ uri: beat.cover_url }} 
                style={styles.beatCover}
                onError={(e) => {
                  console.log('Image load error:', beat.cover_url);
                }}
              />
              <TouchableOpacity
                style={styles.playButton}
                onPress={(e) => {
                  e.stopPropagation();
                  onPlayPress(beat);
                }}
              >
                <Ionicons name="play" size={20} color="#000" />
              </TouchableOpacity>
              <View style={styles.beatInfo}>
                <Text style={styles.beatTitle} numberOfLines={1}>{beat.title}</Text>
                <Text style={styles.beatProducer} numberOfLines={1}>{beat.producer_name}</Text>
                <View style={styles.beatMeta}>
                  <Text style={styles.beatMetaText}>{beat.genre}</Text>
                  <Text style={styles.beatMetaText}>•</Text>
                  <Text style={styles.beatMetaText}>{beat.bpm} BPM</Text>
                </View>
                <Text style={styles.beatPrice}>₦{beat.price.toLocaleString()}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 200 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#FFF',
  },
  filterSection: {
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  filterTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    marginRight: 12,
    marginBottom: 8,
  },
  filterChipActive: {
    backgroundColor: '#FFF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#000',
  },
  bpmContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  bpmInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
    textAlign: 'center',
  },
  bpmSeparator: {
    fontSize: 16,
    color: '#666',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  resultsText: {
    fontSize: 14,
    color: '#999',
  },
  clearFilters: {
    fontSize: 14,
    color: '#FF4444',
    fontWeight: '600',
  },
  beatList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
  },
  beatCard: {
    width: '50%',
    marginBottom: 16,
  },
  beatCardLeft: {
    paddingRight: 6,
  },
  beatCardRight: {
    paddingLeft: 6,
  },
  beatCover: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#1A1A1A',
  },
  playButton: {
    position: 'absolute',
    bottom: 90,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  beatInfo: {
    marginTop: 8,
  },
  beatTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 2,
  },
  beatProducer: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  beatMeta: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  beatMetaText: {
    fontSize: 10,
    color: '#666',
  },
  beatPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFD700',
  },
});
