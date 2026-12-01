import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Text, ActivityIndicator, SafeAreaView, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Font from 'expo-font';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import { fetchTrendingBeats, fetchNewestBeats, Beat } from '@/lib/api/beats';
import { TabNavigator } from '@/navigation/TabNavigator';
import { MiniPlayer } from '@/components/player/MiniPlayer';
import { FullPlayer } from '@/components/player/FullPlayer';
import { BottomContainer } from '@/components/BottomContainer';
import { HomeScreen } from '@/screens/HomeScreen';
import { ProducerScreen } from '@/screens/ProducerScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { UploadBeatScreen } from '@/screens/UploadBeatScreen';
import { AuthScreen } from '@/screens/AuthScreen';
import { ChatScreen } from '@/screens/ChatScreen';
import { BrowseScreen } from '@/screens/BrowseScreen';
import { useAudioPlayer } from '@/hooks/useAudioPlayer';
import { supabase } from '@/lib/supabase';

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'browse' | 'upload' | 'chat' | 'profile'>('home');
  const [recentBeats, setRecentBeats] = useState<Beat[]>([]);
  const [topBeats, setTopBeats] = useState<Beat[]>([]);
  const [loading, setLoading] = useState(true);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showUploadScreen, setShowUploadScreen] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  
  // Audio player state
  const {
    playBeat,
    togglePlayPause,
    stop,
    isPlaying,
    position,
    duration,
    currentBeat,
    isLoading: audioLoading,
  } = useAudioPlayer();
  
  const [showFullPlayer, setShowFullPlayer] = useState(false);
  
  // Producer view state
  const [showProducerScreen, setShowProducerScreen] = useState(false);
  const [selectedProducer, setSelectedProducer] = useState<any>(null);
  const [producerBeats, setProducerBeats] = useState<Beat[]>([]);

  // Load beats from database
  const loadBeats = async () => {
    try {
      const [newest, trending] = await Promise.all([
        fetchNewestBeats(20),
        fetchTrendingBeats(20)
      ]);
      
      console.log('Recent beats loaded:', newest.length);
      if (newest.length > 0) {
        console.log('Sample recent beat:', {
          title: newest[0].title,
          audio_url: newest[0].audio_url ? 'Present' : 'MISSING',
          audio_url_length: newest[0].audio_url?.length,
          producer_avatar: newest[0].producer_avatar ? 'Present' : 'Missing',
        });
      }
      console.log('Trending beats loaded:', trending.length);
      if (trending.length > 0) {
        console.log('Sample trending beat:', {
          title: trending[0].title,
          audio_url: trending[0].audio_url ? 'Present' : 'MISSING',
          audio_url_length: trending[0].audio_url?.length,
          producer_avatar: trending[0].producer_avatar ? 'Present' : 'Missing',
        });
      }
      
      setRecentBeats(newest);
      setTopBeats(trending);
    } catch (error) {
      console.error('Failed to load beats:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function prepare() {
      try {
        // Preload fonts
        await Font.loadAsync({
          ...Ionicons.font,
        });
        setFontsLoaded(true);
      } catch (e) {
        console.warn('Font loading error:', e);
        setFontsLoaded(true); // Continue anyway
      }
    }
    
    prepare();
    loadBeats();
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    } catch (error) {
      console.error('Auth check failed:', error);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setActiveTab('home');
  };

  const handleBeatPress = (beat: Beat) => {
    console.log('Opening producer screen for:', beat.producer_name);
    console.log('Producer avatar URL:', beat.producer_avatar);
    
    // Open producer screen
    setSelectedProducer({
      id: beat.producer_id,
      name: beat.producer_name,
      verified: beat.producer_verified,
      avatar_url: beat.producer_avatar,
      is_top_seller: beat.producer_verified,
    });
    
    // Filter beats by this producer - use Set to remove duplicates by ID
    const allBeats = [...recentBeats, ...topBeats];
    const uniqueBeatsMap = new Map();
    allBeats.forEach(b => {
      if (b.producer_id === beat.producer_id) {
        uniqueBeatsMap.set(b.id, b);
      }
    });
    const uniqueBeats = Array.from(uniqueBeatsMap.values());
    
    setProducerBeats(uniqueBeats.length > 0 ? uniqueBeats : [beat]);
    setShowProducerScreen(true);
  };

  const handlePlayPress = async (beat: Beat) => {
    await playBeat(beat);
  };

  const handlePlayPause = async () => {
    await togglePlayPause();
  };

  const handleCloseMiniPlayer = async () => {
    await stop();
  };

  const handleExpandPlayer = () => {
    setShowFullPlayer(true);
  };

  const handleAddToCart = (beat: Beat) => {
    console.log('Add to cart:', beat.title);
    // TODO: Implement cart functionality
  };

  if (loading || !fontsLoaded) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <LinearGradient
          colors={[Colors.background, Colors.surface, Colors.background]}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Background Gradient */}
      <LinearGradient
        colors={[Colors.background, Colors.surface, Colors.background]}
        style={StyleSheet.absoluteFill}
      />

      {/* Main Content */}
      <View style={styles.mainContent}>
        {showProducerScreen ? (
          <ProducerScreen
            producer={selectedProducer}
            beats={producerBeats}
            onBack={() => setShowProducerScreen(false)}
            onBeatPress={(beat) => {
              handlePlayPress(beat);
              setShowFullPlayer(true);
            }}
            onAddToCart={handleAddToCart}
          />
        ) : (
          <>
            {/* Header with Notification Bell */}
            {activeTab === 'browse' && (
              <View style={styles.appHeader}>
                <Text style={styles.appHeaderTitle}>Browse Beats</Text>
                <TouchableOpacity 
                  style={styles.notificationButton}
                  onPress={() => {
                    // TODO: Navigate to notifications screen
                    console.log('Open notifications');
                  }}
                >
                  <Ionicons name="notifications" size={26} color="#FFF" />
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>3</Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}
            
            {activeTab === 'home' && (
              <HomeScreen
                recentBeats={recentBeats}
                topBeats={topBeats}
                onBeatPress={handleBeatPress}
                onPlayPress={handlePlayPress}
              />
            )}
            {activeTab === 'browse' && (
              <BrowseScreen
                onBeatPress={handleBeatPress}
                onPlayPress={handlePlayPress}
              />
            )}
            {activeTab === 'upload' && user && (
              <UploadBeatScreen
                userId={user.id}
                onClose={() => setActiveTab('home')}
                onSuccess={() => {
                  setActiveTab('home');
                  loadBeats();
                }}
              />
            )}
            {activeTab === 'upload' && !user && (
              <View style={styles.comingSoon}>
                <Text style={styles.comingSoonText}>Sign in to upload beats</Text>
                <TouchableOpacity
                  style={styles.signInButton}
                  onPress={() => setShowAuthScreen(true)}
                >
                  <Text style={styles.signInButtonText}>Sign In</Text>
                </TouchableOpacity>
              </View>
            )}
            {activeTab === 'chat' && user && (
              <ChatScreen userId={user.id} />
            )}
            {activeTab === 'chat' && !user && (
              <View style={styles.comingSoon}>
                <Text style={styles.comingSoonText}>Sign in to chat</Text>
                <TouchableOpacity
                  style={styles.signInButton}
                  onPress={() => setShowAuthScreen(true)}
                >
                  <Text style={styles.signInButtonText}>Sign In</Text>
                </TouchableOpacity>
              </View>
            )}
            {activeTab === 'profile' && user && (
              <ProfileScreen
                userId={user.id}
                userRole={user.user_metadata?.role || 'artist'}
                onLogout={handleLogout}
              />
            )}
            {activeTab === 'profile' && !user && (
              <View style={styles.comingSoon}>
                <Text style={styles.comingSoonText}>Sign in to view profile</Text>
                <TouchableOpacity
                  style={styles.signInButton}
                  onPress={() => setShowAuthScreen(true)}
                >
                  <Text style={styles.signInButtonText}>Sign In</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </View>

      {/* Bottom Container with Glass Background - Houses both Mini Player and Navigation */}
      {!showProducerScreen && (
        <BottomContainer>
          {/* Mini Player - shows when audio is playing */}
          {currentBeat && !showFullPlayer && (
            <MiniPlayer
              beat={currentBeat}
              isPlaying={isPlaying}
              onPlayPause={handlePlayPause}
              onClose={handleCloseMiniPlayer}
              onExpand={handleExpandPlayer}
            />
          )}

          {/* Tab Navigation */}
          <TabNavigator activeTab={activeTab} onTabChange={setActiveTab} />
        </BottomContainer>
      )}

      {/* Full Player Modal */}
      {currentBeat && (
        <FullPlayer
          visible={showFullPlayer}
          beat={currentBeat}
          isPlaying={isPlaying}
          position={position}
          duration={duration || currentBeat.duration || 180}
          onPlayPause={handlePlayPause}
          onClose={() => setShowFullPlayer(false)}
          onAddToCart={() => handleAddToCart(currentBeat)}
        />
      )}

      {/* Upload Screen Modal */}
      {showUploadScreen && user && (
        <View style={StyleSheet.absoluteFill}>
          <UploadBeatScreen
            userId={user.id}
            onClose={() => setShowUploadScreen(false)}
            onSuccess={() => {
              setShowUploadScreen(false);
              loadBeats();
            }}
          />
        </View>
      )}

      {/* Auth Screen Modal */}
      {showAuthScreen && (
        <View style={StyleSheet.absoluteFill}>
          <AuthScreen
            onSuccess={(user) => {
              setUser(user);
              setShowAuthScreen(false);
            }}
            onClose={() => setShowAuthScreen(false)}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainContent: {
    flex: 1,
  },
  comingSoon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonText: {
    fontSize: Layout.fontSize.xl,
    fontWeight: Layout.fontWeight.semibold,
    color: Colors.textMuted,
    marginBottom: Layout.spacing.lg,
  },
  signInButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: Layout.radius.lg,
  },
  signInButtonText: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.bold,
    color: Colors.background,
  },
  appHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
  },
  appHeaderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFF',
  },
  notificationButton: {
    position: 'relative',
    padding: 4,
  },
  notificationBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#FF4444',
    borderRadius: 10,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFF',
  },
});
