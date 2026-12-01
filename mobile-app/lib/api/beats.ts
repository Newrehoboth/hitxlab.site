import { supabase } from '../supabase';

export interface License {
  id: string;
  type: string;
  name: string;
  price: number;
  isNegotiable?: boolean;
}

export interface Beat {
  id: string;
  title: string;
  producer_id: string;
  producer_name: string;
  producer_username?: string;
  producer_verified?: boolean;
  producer_avatar?: string;
  cover_url: string;
  audio_url: string;
  bpm: number;
  key: string;
  genre: string;
  plays: number;
  licenses: License[];
  created_at: string;
  duration: number;
  tags: string[];
  mood?: string;
  description?: string;
}

/**
 * Generate signed URL for storage bucket
 */
async function getSignedUrl(bucket: string, path: string | null): Promise<string> {
  if (!path) return '';
  
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 60 * 60 * 24 * 365); // 1 year
    
    if (error) {
      console.error(`Error getting signed URL for ${bucket}/${path}:`, error);
      return '';
    }
    
    return data?.signedUrl || '';
  } catch (error) {
    console.error(`Exception getting signed URL:`, error);
    return '';
  }
}

/**
 * Fetch trending/featured beats from the platform
 */
export async function fetchTrendingBeats(limit = 20): Promise<Beat[]> {
  try {
    // First try with the FK join
    let { data, error } = await supabase
      .from('beats')
      .select('*, producer_profiles!beats_producer_id_fkey(producer_name, username, avatar_url)')
      .eq('published', true)
      .order('plays', { ascending: false })
      .limit(limit);

    // If FK join fails, do manual join
    if (error) {
      console.log('FK join failed, doing manual join:', error);
      const { data: beatsData } = await supabase
        .from('beats')
        .select('*')
        .eq('published', true)
        .order('plays', { ascending: false })
        .limit(limit);
      
      if (!beatsData || beatsData.length === 0) return [];
      
      // Get unique producer IDs
      const producerIds = Array.from(new Set(beatsData.map((b: any) => b.producer_id)));
      
      // Fetch producer profiles
      const { data: profiles } = await supabase
        .from('producer_profiles')
        .select('user_id, producer_name, username, avatar_url')
        .in('user_id', producerIds);
      
      console.log('Loaded profiles:', profiles?.length, 'for', producerIds.length, 'producers');
      
      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
      data = beatsData.map((beat: any) => ({
        ...beat,
        producer_profiles: profileMap.get(beat.producer_id) || null,
      }));
    }

    if (!data || data.length === 0) return [];

    // Transform beats with signed URLs
    const beatsWithUrls = await Promise.all(
      data.map(async (beat: any) => {
        const profile = beat.producer_profiles;
        
        // Handle avatar URL - check if it's a data URI first
        let avatarUrlPromise: Promise<string>;
        if (profile?.avatar_url) {
          if (profile.avatar_url.startsWith('data:')) {
            // It's a data URI, use as-is
            avatarUrlPromise = Promise.resolve(profile.avatar_url);
          } else {
            // It's a storage path, get signed URL
            avatarUrlPromise = getSignedUrl('avatars', profile.avatar_url);
          }
        } else {
          avatarUrlPromise = Promise.resolve('');
        }
        
        const [coverUrl, audioUrl, avatarUrl] = await Promise.all([
          getSignedUrl('beat-covers', beat.cover_url),
          getSignedUrl('beat-audio', beat.audio_url),
          avatarUrlPromise,
        ]);

        return {
          id: beat.id,
          title: beat.title,
          producer_id: beat.producer_id,
          producer_name: profile?.producer_name || 'Unknown Producer',
          producer_username: profile?.username || '',
          producer_verified: false,
          producer_avatar: avatarUrl,
          cover_url: coverUrl,
          audio_url: audioUrl,
          bpm: beat.bpm,
          key: beat.key,
          genre: beat.genre,
          plays: beat.plays,
          licenses: beat.licenses as License[],
          created_at: beat.created_at,
          duration: beat.duration,
          tags: beat.tags || [],
          mood: beat.mood,
          description: beat.description,
        };
      })
    );

    return beatsWithUrls;
  } catch (error) {
    console.error('Error fetching trending beats:', error);
    return [];
  }
}

/**
 * Fetch newest beats
 */
export async function fetchNewestBeats(limit = 20): Promise<Beat[]> {
  try {
    // First try with the FK join
    let { data, error } = await supabase
      .from('beats')
      .select('*, producer_profiles!beats_producer_id_fkey(producer_name, username, avatar_url)')
      .eq('published', true)
      .order('created_at', { ascending: false })
      .limit(limit);

    // If FK join fails, do manual join
    if (error) {
      console.log('FK join failed for newest beats, doing manual join:', error);
      const { data: beatsData } = await supabase
        .from('beats')
        .select('*')
        .eq('published', true)
        .order('created_at', { ascending: false})
        .limit(limit);
      
      if (!beatsData || beatsData.length === 0) return [];
      
      // Get unique producer IDs
      const producerIds = Array.from(new Set(beatsData.map((b: any) => b.producer_id)));
      
      // Fetch producer profiles
      const { data: profiles } = await supabase
        .from('producer_profiles')
        .select('user_id, producer_name, username, avatar_url')
        .in('user_id', producerIds);
      
      console.log('Loaded profiles for newest:', profiles?.length, 'for', producerIds.length, 'producers');
      
      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
      data = beatsData.map((beat: any) => ({
        ...beat,
        producer_profiles: profileMap.get(beat.producer_id) || null,
      }));
    }

    if (!data || data.length === 0) return [];

    // Transform beats with signed URLs
    const beatsWithUrls = await Promise.all(
      data.map(async (beat: any) => {
        const profile = beat.producer_profiles;
        
        // Handle avatar URL - check if it's a data URI first
        let avatarUrlPromise: Promise<string>;
        if (profile?.avatar_url) {
          if (profile.avatar_url.startsWith('data:')) {
            // It's a data URI, use as-is
            avatarUrlPromise = Promise.resolve(profile.avatar_url);
          } else {
            // It's a storage path, get signed URL
            avatarUrlPromise = getSignedUrl('avatars', profile.avatar_url);
          }
        } else {
          avatarUrlPromise = Promise.resolve('');
        }
        
        const [coverUrl, audioUrl, avatarUrl] = await Promise.all([
          getSignedUrl('beat-covers', beat.cover_url),
          getSignedUrl('beat-audio', beat.audio_url),
          avatarUrlPromise,
        ]);

        return {
          id: beat.id,
          title: beat.title,
          producer_id: beat.producer_id,
          producer_name: profile?.producer_name || 'Unknown Producer',
          producer_username: profile?.username || '',
          producer_verified: false,
          producer_avatar: avatarUrl,
          cover_url: coverUrl,
          audio_url: audioUrl,
          bpm: beat.bpm,
          key: beat.key,
          genre: beat.genre,
          plays: beat.plays,
          licenses: beat.licenses as License[],
          created_at: beat.created_at,
          duration: beat.duration,
          tags: beat.tags || [],
          mood: beat.mood,
          description: beat.description,
        };
      })
    );

    return beatsWithUrls;
  } catch (error) {
    console.error('Error fetching newest beats:', error);
    return [];
  }
}
