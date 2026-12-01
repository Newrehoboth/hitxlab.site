import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

interface ProfileScreenProps {
  userId: string;
  userRole: 'artist' | 'producer';
  onLogout: () => void;
}

interface Beat {
  id: string;
  title: string;
  cover_url: string;
  price: number;
  plays: number;
}

export function ProfileScreen({ userId, userRole, onLogout }: ProfileScreenProps) {
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Profile data
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [instagram, setInstagram] = useState('');
  const [twitter, setTwitter] = useState('');
  const [website, setWebsite] = useState('');
  
  // Stats
  const [beatsCount, setBeatsCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  
  // User's beats
  const [userBeats, setUserBeats] = useState<Beat[]>([]);

  useEffect(() => {
    console.log('ProfileScreen mounted with userId:', userId, 'role:', userRole);
    loadProfile();
  }, [userId]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      console.log('=== LOADING PROFILE ===');
      console.log('UserId:', userId);
      console.log('UserRole:', userRole);
      
      // Get user email
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      console.log('Auth user:', user?.email, 'Error:', userError);
      
      if (user) {
        setEmail(user.email || '');
      }
      
      // Always try to load producer profile (user might be a producer regardless of metadata)
      console.log('Querying producer_profiles for user_id:', userId);
      const { data: profileData, error: profileError } = await supabase
        .from('producer_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      console.log('Profile query result:', {
        data: profileData,
        error: profileError,
        hasData: !!profileData
      });

      if (profileData) {
        console.log('Setting profile data:', {
          name: profileData.producer_name,
          bio: profileData.bio,
          hasAvatar: !!profileData.avatar_url
        });
        
        setName(profileData.producer_name || 'Producer');
        setBio(profileData.bio || '');
        setInstagram(profileData.instagram || '');
        setTwitter(profileData.twitter || '');
        setWebsite(profileData.website || '');
        
        // Use avatar URL directly (no signed URL needed - it's stored as full URL)
        if (profileData.avatar_url) {
          console.log('Setting avatar URL:', profileData.avatar_url.substring(0, 50) + '...');
          setAvatarUrl(profileData.avatar_url);
        } else if (profileData.logo_url) {
          console.log('Using logo URL as avatar');
          setAvatarUrl(profileData.logo_url);
        }
      } else {
        // No profile found - create a default one automatically
        console.log('No profile found, creating default profile');
        
        // Get email from user to use as default name
        const defaultName = user?.email?.split('@')[0] || 'Producer';
        setName(defaultName);
        
        // Auto-create profile in background
        try {
          const { error: insertError } = await supabase
            .from('producer_profiles')
            .insert({
              user_id: userId,
              producer_name: defaultName,
              bio: '',
            });
          
          if (insertError) {
            console.error('Failed to create default profile:', insertError);
          } else {
            console.log('Default profile created successfully');
          }
        } catch (createError) {
          console.error('Error creating profile:', createError);
        }
      }

      // Get beats (try regardless of userRole)
      console.log('Querying beats for producer_id:', userId);
      const { data: beats, error: beatsError } = await supabase
        .from('beats')
        .select('id, title, cover_url')
        .eq('producer_id', userId)
        .eq('published', true)
        .order('created_at', { ascending: false })
        .limit(20);
      
      console.log('Beats query result:', {
        count: beats?.length || 0,
        error: beatsError,
        sampleTitle: beats?.[0]?.title
      });
      
      if (beats && beats.length > 0) {
        console.log('Processing', beats.length, 'beats...');
        
        // Get signed URLs for beat covers
        const beatsWithUrls = await Promise.all(
          beats.map(async (beat) => {
            let coverUrl = '';
            if (beat.cover_url) {
              try {
                const { data: signedData } = await supabase.storage
                  .from('beat-covers')
                  .createSignedUrl(beat.cover_url, 60 * 60 * 24 * 365);
                coverUrl = signedData?.signedUrl || '';
              } catch (err) {
                console.error('Beat cover URL error:', err);
              }
            }
            
            return {
              id: beat.id,
              title: beat.title,
              cover_url: coverUrl,
              price: 25000,
              plays: 0,
            };
          })
        );
        
        console.log('Processed beats:', beatsWithUrls.length, 'Setting state...');
        setUserBeats(beatsWithUrls);
        setBeatsCount(beatsWithUrls.length);
        console.log('State updated - beatsCount:', beatsWithUrls.length);
      } else {
        console.log('No beats found, setting empty array');
        setUserBeats([]);
        setBeatsCount(0);
      }

      // Get followers - simplified query
      console.log('Querying followers...');
      try {
        const { count: followers, error: followersError } = await supabase
          .from('producer_followers')
          .select('*', { count: 'exact', head: true })
          .eq('producer_id', userId);
        
        console.log('Followers:', followers, 'Error:', followersError);
        setFollowersCount(followers || 0);
      } catch (followersErr) {
        console.error('Followers error:', followersErr);
        setFollowersCount(0);
      }
      
      // Get following
      console.log('Querying following...');
      try {
        const { count: following, error: followingError } = await supabase
          .from('producer_followers')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', userId);
        
        console.log('Following:', following, 'Error:', followingError);
        setFollowingCount(following || 0);
      } catch (followingErr) {
        console.error('Following error:', followingErr);
        setFollowingCount(0);
      }
      
      console.log('=== PROFILE LOAD COMPLETE ===');
    } catch (error) {
      console.error('=== PROFILE LOAD ERROR ===', error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const response = await fetch(result.assets[0].uri);
      const blob = await response.blob();
      const reader = new FileReader();
      
      reader.onloadend = () => {
        setAvatarUrl(reader.result as string);
      };
      
      reader.readAsDataURL(blob);
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('producer_profiles')
        .upsert({
          user_id: userId,
          producer_name: name,
          bio: bio,
          avatar_url: avatarUrl,
          instagram: instagram,
          twitter: twitter,
          website: website,
        }, { onConflict: 'user_id' });

      if (error) throw error;
      
      setEditing(false);
      Alert.alert('Success', 'Profile updated');
      loadProfile(); // Reload to show updated data
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            onLogout();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#FFF" />
      </View>
    );
  }

  if (editing) {
    return (
      <View style={styles.container}>
        <ScrollView>
          {/* Header */}
          <View style={styles.editHeader}>
            <TouchableOpacity onPress={() => setEditing(false)}>
              <Ionicons name="close" size={24} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.editTitle}>Edit Profile</Text>
            <TouchableOpacity onPress={saveProfile} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.doneButton}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Avatar */}
          <TouchableOpacity style={styles.avatarEdit} onPress={pickImage}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarLarge} />
            ) : (
              <View style={[styles.avatarLarge, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={40} color="#666" />
              </View>
            )}
            <View style={styles.cameraButton}>
              <Ionicons name="camera" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                style={styles.fieldInput}
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Email (read-only)</Text>
              <TextInput
                style={[styles.fieldInput, styles.disabledInput]}
                value={email}
                editable={false}
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Bio</Text>
              <TextInput
                style={[styles.fieldInput, styles.textArea]}
                value={bio}
                onChangeText={setBio}
                placeholder="Tell us about yourself"
                placeholderTextColor="#666"
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Website</Text>
              <TextInput
                style={styles.fieldInput}
                value={website}
                onChangeText={setWebsite}
                placeholder="https://yoursite.com"
                placeholderTextColor="#666"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Instagram</Text>
              <TextInput
                style={styles.fieldInput}
                value={instagram}
                onChangeText={setInstagram}
                placeholder="@username"
                placeholderTextColor="#666"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Twitter</Text>
              <TextInput
                style={styles.fieldInput}
                value={twitter}
                onChangeText={setTwitter}
                placeholder="@username"
                placeholderTextColor="#666"
                autoCapitalize="none"
              />
            </View>

            {/* Action Buttons */}
            <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
              <Ionicons name="log-out-outline" size={20} color="#FFF" />
              <Text style={styles.logoutButtonText}>Log Out</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
              <Ionicons name="trash-outline" size={20} color="#FF4444" />
              <Text style={styles.deleteButtonText}>Delete Account</Text>
            </TouchableOpacity>
            
            <View style={{ height: 200 }} />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView>
        {/* Profile Info */}
        <View style={styles.profileSection}>
          <View style={styles.avatarContainer}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={40} color="#666" />
              </View>
            )}
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{beatsCount}</Text>
              <Text style={styles.statLabel}>Beats</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{followersCount}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{followingCount}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
          </View>
        </View>

        <Text style={styles.name}>{name || 'Your Name'}</Text>
        {bio ? <Text style={styles.bio}>{bio}</Text> : null}

        {/* Social Icons */}
        <View style={styles.socialIcons}>
          {instagram && (
            <View style={styles.socialIcon}>
              <Ionicons name="logo-instagram" size={20} color="#E4405F" />
            </View>
          )}
          {twitter && (
            <View style={styles.socialIcon}>
              <Ionicons name="logo-twitter" size={20} color="#1DA1F2" />
            </View>
          )}
          {website && (
            <View style={styles.socialIcon}>
              <Ionicons name="link" size={20} color="#FFF" />
            </View>
          )}
        </View>

        {/* Edit Button */}
        <TouchableOpacity style={styles.editButton} onPress={() => setEditing(true)}>
          <Text style={styles.editButtonText}>Edit</Text>
        </TouchableOpacity>

        {/* Tabs */}
        <View style={styles.tabs}>
          <View style={[styles.tab, styles.tabActive]}>
            <Text style={[styles.tabText, styles.tabTextActive]}>Public</Text>
          </View>
          <View style={styles.tab}>
            <Text style={styles.tabText}>Private</Text>
          </View>
        </View>

        {/* Beats Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Beats</Text>
            {beatsCount > 4 && (
              <TouchableOpacity>
                <Text style={styles.seeAll}>See all</Text>
              </TouchableOpacity>
            )}
          </View>
          {userBeats.length === 0 ? (
            <Text style={styles.emptyText}>No beats yet</Text>
          ) : (
            <FlatList
              data={userBeats}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.beatsList}
              renderItem={({ item }) => (
                <View style={styles.beatCard}>
                  {item.cover_url ? (
                    <Image 
                      source={{ uri: item.cover_url }} 
                      style={styles.beatCover}
                      onError={(e) => console.log('Beat cover load error:', e.nativeEvent.error)}
                    />
                  ) : (
                    <View style={[styles.beatCover, styles.beatCoverPlaceholder]}>
                      <Ionicons name="musical-notes" size={32} color="#666" />
                    </View>
                  )}
                  <Text style={styles.beatTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.beatPrice}>₦{item.price.toLocaleString()}</Text>
                </View>
              )}
            />
          )}
        </View>

        {/* Sample Packs Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Sample Packs</Text>
          </View>
          <Text style={styles.emptyText}>No sample packs yet</Text>
        </View>
        
        <View style={{ height: 250 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    paddingTop: 50,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    marginRight: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarPlaceholder: {
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stats: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#999',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  bio: {
    fontSize: 14,
    color: '#FFF',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  socialIcons: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  socialIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButton: {
    marginHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFF',
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 24,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#FFF',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: '#FFF',
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  seeAll: {
    fontSize: 14,
    color: '#FFD700',
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 24,
  },
  
  // Edit Mode
  editHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  editTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  doneButton: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0A84FF',
  },
  avatarEdit: {
    alignSelf: 'center',
    marginVertical: 24,
    position: 'relative',
  },
  avatarLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  cameraButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0A84FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  form: {
    paddingHorizontal: 16,
  },
  field: {
    marginBottom: 24,
  },
  fieldLabel: {
    fontSize: 13,
    color: '#999',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  disabledInput: {
    opacity: 0.5,
  },
  beatsList: {
    paddingHorizontal: 16,
  },
  beatCard: {
    width: 140,
    marginRight: 12,
  },
  beatCover: {
    width: 140,
    height: 140,
    borderRadius: 8,
    backgroundColor: '#1A1A1A',
    marginBottom: 8,
  },
  beatCoverPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  beatTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 4,
  },
  beatPrice: {
    fontSize: 13,
    color: '#999',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    marginTop: 24,
    gap: 8,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF4444',
  },
});
