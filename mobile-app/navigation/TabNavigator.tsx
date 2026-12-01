import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';

interface TabNavigatorProps {
  activeTab: 'home' | 'browse' | 'upload' | 'chat' | 'profile';
  onTabChange: (tab: 'home' | 'browse' | 'upload' | 'chat' | 'profile') => void;
}

export function TabNavigator({ activeTab, onTabChange }: TabNavigatorProps) {
  return (
    <View style={styles.container}>
      <TouchableOpacity 
        style={styles.tab} 
        onPress={() => onTabChange('home')}
      >
        <Ionicons 
          name={activeTab === 'home' ? 'home' : 'home-outline'} 
          size={22} 
          color={activeTab === 'home' ? Colors.accent : '#999'} 
        />
        <Text style={[styles.label, activeTab === 'home' && styles.activeLabel]}>Home</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.tab} 
        onPress={() => onTabChange('browse')}
      >
        <Ionicons 
          name={activeTab === 'browse' ? 'search' : 'search-outline'} 
          size={22} 
          color={activeTab === 'browse' ? Colors.accent : '#999'} 
        />
        <Text style={[styles.label, activeTab === 'browse' && styles.activeLabel]}>Browse</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.tab} 
        onPress={() => onTabChange('upload')}
      >
        <Ionicons 
          name={activeTab === 'upload' ? 'cloud-upload' : 'cloud-upload-outline'} 
          size={24} 
          color={activeTab === 'upload' ? Colors.primary : '#999'} 
        />
        <Text style={[styles.label, activeTab === 'upload' && styles.activeLabel]}>Upload</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.tab} 
        onPress={() => onTabChange('chat')}
      >
        <Ionicons 
          name={activeTab === 'chat' ? 'chatbubbles' : 'chatbubbles-outline'} 
          size={22} 
          color={activeTab === 'chat' ? Colors.accent : '#999'} 
        />
        <Text style={[styles.label, activeTab === 'chat' && styles.activeLabel]}>Chat</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={styles.tab} 
        onPress={() => onTabChange('profile')}
      >
        <Ionicons 
          name={activeTab === 'profile' ? 'person' : 'person-outline'} 
          size={22} 
          color={activeTab === 'profile' ? Colors.accent : '#999'} 
        />
        <Text style={[styles.label, activeTab === 'profile' && styles.activeLabel]}>Profile</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignSelf: 'center',
    width: '85%',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 10,
    color: '#999',
    fontWeight: '500',
    marginTop: 1,
  },
  activeLabel: {
    color: Colors.accent,
    fontWeight: '600',
  },
});
