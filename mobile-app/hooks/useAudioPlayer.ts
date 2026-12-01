import { useState, useEffect, useRef } from 'react';
import { Audio } from 'expo-av';
import type { Beat } from '@/lib/api/beats';

export function useAudioPlayer() {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentBeat, setCurrentBeat] = useState<Beat | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Configure audio mode
  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
    });
  }, []);

  // Update playback status
  const onPlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setPosition(status.positionMillis / 1000);
      setDuration(status.durationMillis ? status.durationMillis / 1000 : 0);
      setIsPlaying(status.isPlaying);
      
      // Log playback progress occasionally
      if (Math.floor(status.positionMillis / 1000) % 5 === 0) {
        console.log('Playback status:', {
          position: Math.floor(status.positionMillis / 1000),
          duration: Math.floor(status.durationMillis / 1000),
          isPlaying: status.isPlaying,
        });
      }
      
      // Handle playback end
      if (status.didJustFinish) {
        console.log('Playback finished');
        setIsPlaying(false);
        setPosition(0);
      }
    } else if (status.error) {
      console.error('Playback error:', status.error);
    }
  };

  // Play a beat
  const playBeat = async (beat: Beat) => {
    try {
      console.log('=== PLAY BEAT CALLED ===');
      console.log('Beat:', beat.title);
      console.log('Audio URL:', beat.audio_url);
      console.log('Current beat:', currentBeat?.title);
      
      setIsLoading(true);
      
      // If same beat, just toggle play/pause
      if (currentBeat?.id === beat.id && sound) {
        console.log('Same beat - toggling playback');
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
          if (status.isPlaying) {
            console.log('Pausing...');
            await sound.pauseAsync();
          } else {
            console.log('Resuming...');
            await sound.playAsync();
          }
          setIsLoading(false);
          return;
        }
      }

      // Stop current sound if any
      if (sound) {
        console.log('Unloading previous sound');
        await sound.unloadAsync();
      }

      // Validate audio URL
      if (!beat.audio_url || beat.audio_url.trim() === '') {
        console.error('ERROR: No audio URL provided for beat:', beat.title);
        setIsLoading(false);
        setIsPlaying(false);
        return;
      }

      // Load new sound
      console.log('Loading new audio from:', beat.audio_url);
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: beat.audio_url },
        { shouldPlay: true },
        onPlaybackStatusUpdate
      );

      console.log('Audio loaded successfully!');
      setSound(newSound);
      setCurrentBeat(beat);
      setIsPlaying(true);
      setIsLoading(false);
    } catch (error) {
      console.error('=== ERROR PLAYING AUDIO ===');
      console.error('Error details:', error);
      console.error('Beat title:', beat.title);
      console.error('Audio URL:', beat.audio_url);
      setIsLoading(false);
      setIsPlaying(false);
    }
  };

  // Pause playback
  const pause = async () => {
    if (sound) {
      try {
        await sound.pauseAsync();
        setIsPlaying(false);
      } catch (error) {
        console.error('Error pausing:', error);
      }
    }
  };

  // Resume playback
  const resume = async () => {
    if (sound) {
      try {
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
          await sound.playAsync();
          setIsPlaying(true);
        }
      } catch (error) {
        console.error('Error resuming:', error);
      }
    }
  };

  // Toggle play/pause
  const togglePlayPause = async () => {
    if (!sound) return;
    
    try {
      const status = await sound.getStatusAsync();
      if (status.isLoaded) {
        if (status.isPlaying) {
          await sound.pauseAsync();
          setIsPlaying(false);
        } else {
          await sound.playAsync();
          setIsPlaying(true);
        }
      }
    } catch (error) {
      console.error('Error toggling play/pause:', error);
    }
  };

  // Stop and unload
  const stop = async () => {
    if (sound) {
      try {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
        setCurrentBeat(null);
        setIsPlaying(false);
        setPosition(0);
        setDuration(0);
      } catch (error) {
        console.error('Error stopping:', error);
      }
    }
  };

  // Seek to position
  const seekTo = async (seconds: number) => {
    if (sound) {
      try {
        await sound.setPositionAsync(seconds * 1000);
      } catch (error) {
        console.error('Error seeking:', error);
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  return {
    playBeat,
    pause,
    resume,
    togglePlayPause,
    stop,
    seekTo,
    isPlaying,
    position,
    duration,
    currentBeat,
    isLoading,
  };
}
