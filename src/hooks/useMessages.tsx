import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  room_id: string | null;
  is_read: boolean;
  created_at: string;
  sender?: {
    full_name: string;
    display_id: string;
  };
  receiver?: {
    full_name: string;
    display_id: string;
  };
}

export interface Conversation {
  user_id: string;
  full_name: string;
  display_id: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
}

export interface UserSettings {
  user_id: string;
  display_id: string;
  avatar_url: string | null;
}

export function useMessages() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);

  // Fetch or create user settings
  const fetchUserSettings = useCallback(async () => {
    if (!user) return;

    const { data: existing } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (existing) {
      setUserSettings(existing);
    } else {
      // Create new user settings with generated ID
      const { data: newId } = await supabase.rpc('generate_display_id');
      
      const { data: newSettings, error } = await supabase
        .from('user_settings')
        .insert({
          user_id: user.id,
          display_id: newId || `TT${Date.now().toString().slice(-6)}`,
        })
        .select()
        .single();

      if (newSettings && !error) {
        setUserSettings(newSettings);
      }
    }
  }, [user]);

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    if (!user) return;

    setLoading(true);

    // Get all messages involving current user
    const { data: allMessages } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (!allMessages) {
      setLoading(false);
      return;
    }

    // Group by conversation partner
    const conversationMap = new Map<string, {
      messages: typeof allMessages;
      unread_count: number;
    }>();

    allMessages.forEach(msg => {
      const partnerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
      
      if (!conversationMap.has(partnerId)) {
        conversationMap.set(partnerId, { messages: [], unread_count: 0 });
      }
      
      conversationMap.get(partnerId)!.messages.push(msg);
      
      if (!msg.is_read && msg.receiver_id === user.id) {
        conversationMap.get(partnerId)!.unread_count++;
      }
    });

    // Fetch user info for each conversation partner
    const partnerIds = Array.from(conversationMap.keys());
    
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .in('user_id', partnerIds);

    const { data: settings } = await supabase
      .from('user_settings')
      .select('user_id, display_id')
      .in('user_id', partnerIds);

    const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
    const settingsMap = new Map(settings?.map(s => [s.user_id, s.display_id]) || []);

    const convos: Conversation[] = partnerIds.map(partnerId => {
      const data = conversationMap.get(partnerId)!;
      const lastMsg = data.messages[0];
      
      return {
        user_id: partnerId,
        full_name: profileMap.get(partnerId) || 'Người dùng',
        display_id: settingsMap.get(partnerId) || 'N/A',
        last_message: lastMsg.content,
        last_message_time: lastMsg.created_at,
        unread_count: data.unread_count,
      };
    });

    setConversations(convos.sort((a, b) => 
      new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime()
    ));
    
    setLoading(false);
  }, [user]);

  // Fetch messages for a specific conversation
  const fetchMessages = useCallback(async (partnerId: string) => {
    if (!user) return;

    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${user.id})`)
      .order('created_at', { ascending: true });

    if (data) {
      setMessages(data);
      
      // Mark as read
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('sender_id', partnerId)
        .eq('receiver_id', user.id)
        .eq('is_read', false);
    }
  }, [user]);

  // Send message
  const sendMessage = useCallback(async (receiverId: string, content: string, roomId?: string) => {
    if (!user) return null;

    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: user.id,
        receiver_id: receiverId,
        content,
        room_id: roomId || null,
      })
      .select()
      .single();

    if (data && !error) {
      // Don't add to state here - realtime subscription will handle it
      fetchConversations();
      return data;
    }
    
    return null;
  }, [user, fetchConversations]);

  // Find admin user (RLS-safe via backend function)
  const findAdminUser = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_admin_user_id');
    if (error) return null;
    return data || null;
  }, []);


  // Search users
  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) return [];

    const { data: profileResults } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .ilike('full_name', `%${query}%`)
      .limit(10);

    const { data: settingsResults } = await supabase
      .from('user_settings')
      .select('user_id, display_id')
      .ilike('display_id', `%${query}%`)
      .limit(10);

    const userIds = new Set([
      ...(profileResults?.map(p => p.user_id) || []),
      ...(settingsResults?.map(s => s.user_id) || []),
    ]);

    const results: { user_id: string; full_name: string; display_id: string }[] = [];

    for (const userId of userIds) {
      if (userId === user?.id) continue;
      
      const profile = profileResults?.find(p => p.user_id === userId);
      const settings = settingsResults?.find(s => s.user_id === userId);

      if (profile || settings) {
        // Fetch missing data
        let fullName = profile?.full_name;
        let displayId = settings?.display_id;

        if (!fullName) {
          const { data } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('user_id', userId)
            .single();
          fullName = data?.full_name || 'Người dùng';
        }

        if (!displayId) {
          const { data } = await supabase
            .from('user_settings')
            .select('display_id')
            .eq('user_id', userId)
            .single();
          displayId = data?.display_id || 'N/A';
        }

        results.push({ user_id: userId, full_name: fullName, display_id: displayId });
      }
    }

    return results;
  }, [user]);

  // Subscribe to new messages
  useEffect(() => {
    if (!user) return;

    fetchUserSettings();
    fetchConversations();

    const channel = supabase
      .channel('messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMessage = payload.new as Message;
          
          if (newMessage.sender_id === user.id || newMessage.receiver_id === user.id) {
            if (selectedUserId && 
                (newMessage.sender_id === selectedUserId || newMessage.receiver_id === selectedUserId)) {
              setMessages(prev => {
                // Prevent duplicates
                if (prev.some(m => m.id === newMessage.id)) return prev;
                return [...prev, newMessage];
              });
            }
            fetchConversations();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, selectedUserId, fetchUserSettings, fetchConversations]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    conversations,
    messages,
    selectedUserId,
    setSelectedUserId,
    loading,
    userSettings,
    fetchMessages,
    sendMessage,
    findAdminUser,
    searchUsers,
    fetchConversations,
    clearMessages,
  };
}
