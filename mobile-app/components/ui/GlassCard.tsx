import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
  borderRadius?: number;
}

export function GlassCard({ 
  children, 
  style, 
  intensity = 20,
  borderRadius = Layout.radius.lg 
}: GlassCardProps) {
  return (
    <BlurView
      intensity={intensity}
      tint="dark"
      style={[
        styles.container,
        {
          borderRadius,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View style={[styles.inner, { borderRadius }]}>
        {children}
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.glass,
  },
  inner: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
});
