import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

interface ChatScreenProps {
  userId: string;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  created_at: string;
  sender_name: string;
  receiver_name: string;
}

interface Conversation {
  user_id: string;
  user_name: string;
  last_message: string;
  unread: number;
}

export function ChatScreen({ userId }: ChatScreenProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadConversations();
    const interval = setInterval(loadConversations, 3000);
    return () => clearInterval(interval);
  }, [userId]);

  useEffect(() => {
    if (selectedChat) {
      loadMessages(selectedChat);
      const interval = setInterval(() => loadMessages(selectedChat), 2000);
      return () => clearInterval(interval);
    }
  }, [selectedChat]);

  const loadConversations = async () => {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Group by conversation
      const convMap = new Map<string, Conversation>();
      
      for (const msg of data || []) {
        const otherId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
        if (!convMap.has(otherId)) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', otherId)
            .single();

          convMap.set(otherId, {
            user_id: otherId,
            user_name: profile?.name || 'User',
            last_message: msg.body,
            unread: 0,
          });
        }
      }

      setConversations(Array.from(convMap.values()));
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (otherUserId: string) => {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Get user names
      const userIds = new Set<string>();
      data?.forEach(m => {
        userIds.add(m.sender_id);
        userIds.add(m.receiver_id);
      });

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, name')
        .in('id', Array.from(userIds));

      const profileMap = new Map(profiles?.map(p => [p.id, p.name]));

      const enriched = data?.map(m => ({
        ...m,
        sender_name: profileMap.get(m.sender_id) || 'User',
        receiver_name: profileMap.get(m.receiver_id) || 'User',
      })) || [];

      setMessages(enriched);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const sendMessage = async () => {
    if (!messageText.trim() || !selectedChat) return;

    setSending(true);
    try {
      const { error } = await supabase.from('direct_messages').insert({
        sender_id: userId,
        receiver_id: selectedChat,
        body: messageText.trim(),
      });

      if (error) throw error;

      setMessageText('');
      loadMessages(selectedChat);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (selectedChat) {
    const otherUser = conversations.find(c => c.user_id === selectedChat);

    return (
      <View style={styles.container}>
        <LinearGradient
          colors={[Colors.background, Colors.surface, Colors.background]}
          style={StyleSheet.absoluteFill}
        />

        {/* Chat Header */}
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={() => setSelectedChat(null)} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.chatHeaderTitle}>{otherUser?.user_name}</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Messages */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.chatContainer}
          keyboardVerticalOffset={100}
        >
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            renderItem={({ item }) => (
              <View
                style={[
                  styles.messageBubble,
                  item.sender_id === userId ? styles.myMessage : styles.theirMessage,
                ]}
              >
                <Text style={styles.messageText}>{item.body}</Text>
                <Text style={styles.messageTime}>
                  {new Date(item.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            )}
          />

          {/* Input */}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.messageInput}
              value={messageText}
              onChangeText={setMessageText}
              placeholder="Type a message..."
              placeholderTextColor={Colors.textMuted}
              multiline
            />
            <TouchableOpacity
              style={styles.sendButton}
              onPress={sendMessage}
              disabled={sending || !messageText.trim()}
            >
              {sending ? (
                <ActivityIndicator size="small" color={Colors.background} />
              ) : (
                <Ionicons name="send" size={20} color={Colors.background} />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.background, Colors.surface, Colors.background]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
        <Text style={styles.subtitle}>Chat with producers and artists</Text>
      </View>

      {/* Conversations List */}
      {conversations.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="chatbubbles-outline" size={64} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No conversations yet</Text>
          <Text style={styles.emptySubtext}>
            Visit a producer's profile to start chatting
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.user_id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.conversationCard}
              onPress={() => setSelectedChat(item.user_id)}
            >
              <View style={styles.avatar}>
                <Ionicons name="person" size={24} color={Colors.textMuted} />
              </View>
              <View style={styles.conversationInfo}>
                <Text style={styles.conversationName}>{item.user_name}</Text>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {item.last_message}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: Layout.spacing.xl,
    paddingTop: 50,
    paddingBottom: Layout.spacing.lg,
  },
  title: {
    fontSize: 28,
    fontWeight: Layout.fontWeight.bold as any,
    color: Colors.text,
    marginBottom: Layout.spacing.xs,
  },
  subtitle: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  list: {
    paddingHorizontal: Layout.spacing.xl,
  },
  conversationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Layout.radius.lg,
    padding: Layout.spacing.md,
    marginBottom: Layout.spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Layout.spacing.md,
  },
  conversationInfo: {
    flex: 1,
  },
  conversationName: {
    fontSize: Layout.fontSize.base,
    fontWeight: Layout.fontWeight.semibold as any,
    color: Colors.text,
    marginBottom: 4,
  },
  lastMessage: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.xl,
  },
  emptyText: {
    fontSize: Layout.fontSize.lg,
    fontWeight: Layout.fontWeight.semibold as any,
    color: Colors.text,
    marginTop: Layout.spacing.lg,
  },
  emptySubtext: {
    fontSize: Layout.fontSize.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Layout.spacing.sm,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.spacing.xl,
    paddingTop: 50,
    paddingBottom: Layout.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatHeaderTitle: {
    fontSize: Layout.fontSize.lg,
    fontWeight: Layout.fontWeight.bold as any,
    color: Colors.text,
  },
  chatContainer: {
    flex: 1,
  },
  messagesList: {
    padding: Layout.spacing.xl,
  },
  messageBubble: {
    maxWidth: '75%',
    padding: Layout.spacing.md,
    borderRadius: Layout.radius.lg,
    marginBottom: Layout.spacing.md,
  },
  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor: Colors.primary,
  },
  theirMessage: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.surface,
  },
  messageText: {
    fontSize: Layout.fontSize.base,
    color: Colors.text,
    marginBottom: 4,
  },
  messageTime: {
    fontSize: Layout.fontSize.xs,
    color: Colors.textMuted,
    textAlign: 'right',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Layout.spacing.xl,
    paddingVertical: Layout.spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  messageInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: Layout.radius.lg,
    padding: Layout.spacing.md,
    fontSize: Layout.fontSize.base,
    color: Colors.text,
    maxHeight: 100,
    marginRight: Layout.spacing.md,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
