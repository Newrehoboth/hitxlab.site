import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { Layout } from '@/constants/Layout';

interface BottomContainerProps {
  children: React.ReactNode;
}

export function BottomContainer({ children }: BottomContainerProps) {
  return (
    <View style={styles.wrapper}>
      <BlurView intensity={80} tint="dark" style={styles.glassContainer}>
        <View style={styles.contentWrapper}>
          {children}
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  glassContainer: {
    paddingTop: Layout.spacing.md,
    paddingBottom: Layout.spacing.md,
    paddingHorizontal: Layout.spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
      },
      android: {
        elevation: 20,
      },
    }),
  },
  contentWrapper: {
    gap: Layout.spacing.md,
  },
});
