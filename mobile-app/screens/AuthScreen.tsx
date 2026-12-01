import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

interface AuthScreenProps {
  onSuccess: (user: any) => void;
  onClose: () => void;
}

export function AuthScreen({ onSuccess, onClose }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'role'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'artist' | 'producer'>('artist');
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      if (data.user) {
        onSuccess(data.user);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!email || !password || !name) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            role,
          },
        },
      });

      if (error) throw error;
      
      // Create profile
      if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          name,
          email,
          role,
        });

        if (role === 'producer') {
          await supabase.from('producer_profiles').upsert({
            user_id: data.user.id,
            producer_name: name,
            username: name.toLowerCase().replace(/\s+/g, '_'),
          });
        }

        Alert.alert('Success', 'Account created! Please sign in.');
        setMode('signin');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to sign up');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.background, Colors.surface, Colors.background]}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.content}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          <Text style={styles.title}>
            {mode === 'signin' ? 'Welcome Back' : mode === 'signup' ? 'Create Account' : 'Choose Role'}
          </Text>
          <Text style={styles.subtitle}>
            {mode === 'signin' ? 'Sign in to continue' : mode === 'signup' ? 'Join HITXLAB today' : 'What brings you here?'}
          </Text>

          {mode === 'role' ? (
            <View style={styles.roleContainer}>
              <TouchableOpacity
                style={[styles.roleCard, role === 'artist' && styles.roleCardActive]}
                onPress={() => setRole('artist')}
              >
                <Ionicons
                  name="headset"
                  size={48}
                  color={role === 'artist' ? Colors.primary : Colors.textMuted}
                />
                <Text style={[styles.roleTitle, role === 'artist' && styles.roleTextActive]}>
                  Artist
                </Text>
                <Text style={styles.roleDesc}>Buy and license beats</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.roleCard, role === 'producer' && styles.roleCardActive]}
                onPress={() => setRole('producer')}
              >
                <Ionicons
                  name="musical-notes"
                  size={48}
                  color={role === 'producer' ? Colors.primary : Colors.textMuted}
                />
                <Text style={[styles.roleTitle, role === 'producer' && styles.roleTextActive]}>
                  Producer
                </Text>
                <Text style={styles.roleDesc}>Sell your beats</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.continueButton}
                onPress={() => setMode('signup')}
              >
                <LinearGradient
                  colors={[Colors.primary, Colors.primaryDark]}
                  style={styles.buttonGradient}
                >
                  <Text style={styles.buttonText}>Continue</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setMode('signin')}>
                <Text style={styles.link}>Already have an account? Sign in</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {mode === 'signup' && (
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Full Name"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="words"
                />
              )}

              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                placeholderTextColor={Colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
              />

              <TouchableOpacity
                style={styles.submitButton}
                onPress={mode === 'signin' ? handleSignIn : handleSignUp}
                disabled={loading}
              >
                <LinearGradient
                  colors={[Colors.primary, Colors.primaryDark]}
                  style={styles.buttonGradient}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <Text style={styles.buttonText}>
                      {mode === 'signin' ? 'Sign In' : 'Sign Up'}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setMode(mode === 'signin' ? 'role' : 'signin')}
              >
                <Text style={styles.link}>
                  {mode === 'signin'
                    ? "Don't have an account? Sign up"
                    : 'Already have an account? Sign in'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Layout.spacing.xl,
    paddingTop: Layout.spacing.xl,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    flex: 1,
    paddingHorizontal: Layout.spacing.xl,
    paddingTop: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: Layout.fontWeight.bold as any,
    color: Colors.text,
    marginBottom: Layout.spacing.sm,
  },
  subtitle: {
    fontSize: Layout.fontSize.base,
    color: Colors.textMuted,
    marginBottom: 40,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Layout.radius.lg,
    padding: Layout.spacing.lg,
    fontSize: Layout.fontSize.base,
    color: Colors.text,
    marginBottom: Layout.spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  submitButton: {
    borderRadius: Layout.radius.lg,
    overflow: 'hidden',
    marginTop: Layout.spacing.lg,
  },
  buttonGradient: {
    paddingVertical: Layout.spacing.lg,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: Layout.fontSize.lg,
    fontWeight: Layout.fontWeight.bold as any,
    color: Colors.background,
  },
  link: {
    textAlign: 'center',
    marginTop: Layout.spacing.xl,
    fontSize: Layout.fontSize.sm,
    color: Colors.primary,
  },
  roleContainer: {
    gap: Layout.spacing.lg,
  },
  roleCard: {
    backgroundColor: Colors.surface,
    borderRadius: Layout.radius.xl,
    padding: Layout.spacing.xl,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  roleCardActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  roleTitle: {
    fontSize: Layout.fontSize.xl,
    fontWeight: Layout.fontWeight.bold as any,
    color: Colors.text,
    marginTop: Layout.spacing.md,
  },
  roleTextActive: {
    color: Colors.primary,
  },
  roleDesc: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
    marginTop: Layout.spacing.xs,
  },
  continueButton: {
    borderRadius: Layout.radius.lg,
    overflow: 'hidden',
    marginTop: Layout.spacing.lg,
  },
});
