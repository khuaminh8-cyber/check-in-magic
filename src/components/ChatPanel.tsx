import { useState, useEffect, useRef, useCallback } from 'react';
import type * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useMessages, Conversation } from '@/hooks/useMessages';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { PaymentBoxDialog } from '@/components/PaymentBoxDialog';
import { PaymentCard } from '@/components/PaymentCard';
import {
  MessageCircle,
  X,
  Search,
  Send,
  ArrowLeft,
  ArrowDown,
  User,
  Loader2,
  ImagePlus,
  CreditCard,
  Eye,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaymentRequest {
  id: string;
  sender_id: string;
  receiver_id: string;
  bank_name: string;
  account_number: string;
  account_holder: string;
  due_day: number;
  amount: number | null;
  note: string | null;
  status: string;
  receipt_url: string | null;
  qr_url?: string | null;
}

interface ChatPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialUserId?: string;
  initialMessage?: string;
}

export function ChatPanel({ open, onOpenChange, initialUserId, initialMessage }: ChatPanelProps) {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const {
    conversations,
    messages,
    selectedUserId,
    setSelectedUserId,
    loading,
    fetchMessages,
    sendMessage,
    searchUsers,
    clearMessages,
  } = useMessages();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ user_id: string; full_name: string; display_id: string }[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedUserInfo, setSelectedUserInfo] = useState<{ full_name: string; display_id: string } | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Payment box state
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);

  const isAdmin = role === 'admin';

  // Fetch payment requests for current conversation
  const fetchPayments = useCallback(async () => {
    if (!user || !selectedUserId) return;
    const { data } = await supabase
      .from('payment_requests')
      .select('*')
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${selectedUserId}),and(sender_id.eq.${selectedUserId},receiver_id.eq.${user.id})`)
      .order('created_at', { ascending: true });
    setPayments((data as PaymentRequest[]) || []);
  }, [user, selectedUserId]);

  useEffect(() => {
    if (open && selectedUserId) fetchPayments();
  }, [open, selectedUserId, fetchPayments]);



  // Handle initial user and message - runs when chat opens with initialUserId
  useEffect(() => {
    const initializeChat = async () => {
      if (open && initialUserId && !isInitializing) {
        setIsInitializing(true);
        setSelectedUserId(initialUserId);
        
        // Fetch messages for this user
        await fetchMessages(initialUserId);
        
        // Find user info from conversations first
        const conv = conversations.find(c => c.user_id === initialUserId);
        if (conv) {
          setSelectedUserInfo({ full_name: conv.full_name, display_id: conv.display_id });
        } else {
          // Fetch user info directly if not in conversations
          const [{ data: profile }, { data: settings }] = await Promise.all([
            supabase
              .from('profiles')
              .select('full_name')
              .eq('user_id', initialUserId)
              .single(),
            supabase
              .from('user_settings')
              .select('display_id')
              .eq('user_id', initialUserId)
              .single(),
          ]);

          setSelectedUserInfo({
            full_name: profile?.full_name || 'Admin',
            display_id: settings?.display_id || 'N/A',
          });
        }

        
        if (initialMessage) {
          setNewMessage(initialMessage);
        }
        
        setIsInitializing(false);
      }
    };
    
    initializeChat();
  }, [open, initialUserId]);

  // Reset state when chat closes
  useEffect(() => {
    if (!open) {
      if (!initialUserId) {
        setSelectedUserId(null);
        setSelectedUserInfo(null);
        clearMessages();
      }
      setSearchQuery('');
      setSearchResults([]);
    }
  }, [open, initialUserId]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Search handler
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim()) {
        const results = await searchUsers(searchQuery);
        setSearchResults(results);
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, searchUsers]);

  const handleSelectConversation = async (conv: Conversation) => {
    setSelectedUserId(conv.user_id);
    setSelectedUserInfo({ full_name: conv.full_name, display_id: conv.display_id });
    await fetchMessages(conv.user_id);
    setSearchQuery('');
    setSearchResults([]);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'auto' }), 100);
  };

  const handleSelectSearchResult = async (result: { user_id: string; full_name: string; display_id: string }) => {
    setSelectedUserId(result.user_id);
    setSelectedUserInfo({ full_name: result.full_name, display_id: result.display_id });
    await fetchMessages(result.user_id);
    setSearchQuery('');
    setSearchResults([]);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'auto' }), 100);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedUserId) return;

    setSending(true);
    await sendMessage(selectedUserId, newMessage.trim());
    setNewMessage('');
    setSending(false);
  };

  const isImageUrl = (text: string) => {
    const t = text.trim();
    return (
      /^https?:\/\/.+/i.test(t) &&
      /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(t)
    );
  };

  const handlePickImage = () => {
    if (!selectedUserId) return;
    imageInputRef.current?.click();
  };

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // allow re-selecting the same file
    e.target.value = '';

    if (!file || !selectedUserId || !user) return;

    try {
      setUploadingImage(true);

      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const filePath = `chat/${user.id}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('room-media')
        .upload(filePath, file, { contentType: file.type, upsert: false });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('room-media').getPublicUrl(filePath);
      const publicUrl = data.publicUrl;

      await sendMessage(selectedUserId, publicUrl);
    } catch (err) {
      console.error('Upload image failed', err);
      toast({
        title: 'Không thể tải ảnh',
        description: 'Vui lòng thử lại.',
        variant: 'destructive',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleBack = () => {
    setSelectedUserId(null);
    setSelectedUserInfo(null);
    clearMessages();
  };


  if (!open) return null;

  return (
    <div className="fixed top-16 right-4 z-50 w-[360px] max-w-[calc(100vw-2rem)] h-[500px] max-h-[calc(100vh-5rem)] bg-card rounded-xl shadow-2xl border-2 border-primary/20 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b bg-gradient-primary text-primary-foreground">
        <div className="flex items-center gap-2">
          {selectedUserId && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={handleBack}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <MessageCircle className="h-5 w-5" />
          <span className="font-semibold">
            {selectedUserInfo ? selectedUserInfo.full_name : 'Tin nhắn'}
          </span>
          {selectedUserInfo && (
            <Badge variant="secondary" className="text-xs">
              {selectedUserInfo.display_id}
            </Badge>
          )}
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/20"
          onClick={() => onOpenChange(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {!selectedUserId ? (
        // Conversation list view
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Search */}
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Tìm theo tên hoặc ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* Search results or conversations */}
          <ScrollArea className="flex-1">
            {searchQuery && searchResults.length > 0 ? (
              <div className="p-2">
                <p className="text-xs text-muted-foreground px-2 mb-2">Kết quả tìm kiếm</p>
                {searchResults.map((result) => (
                  <button
                    key={result.user_id}
                    className="w-full p-3 flex items-center gap-3 hover:bg-muted rounded-lg transition-colors"
                    onClick={() => handleSelectSearchResult(result)}
                  >
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="font-medium">{result.full_name}</p>
                      <p className="text-xs text-muted-foreground">{result.display_id}</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : conversations.length > 0 ? (
              <div className="p-2">
                {conversations.map((conv) => (
                  <button
                    key={conv.user_id}
                    className="w-full p-3 flex items-center gap-3 hover:bg-muted rounded-lg transition-colors"
                    onClick={() => handleSelectConversation(conv)}
                  >
                    <div className="relative">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      {conv.unread_count > 0 && (
                        <span className="absolute -top-1 -right-1 h-5 w-5 bg-accent text-accent-foreground text-xs rounded-full flex items-center justify-center">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{conv.full_name}</p>
                        <span className="text-xs text-muted-foreground">{conv.display_id}</span>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{conv.last_message}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(conv.last_message_time).toLocaleDateString('vi-VN')}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <MessageCircle className="h-12 w-12 mb-4 opacity-50" />
                <p>Chưa có tin nhắn nào</p>
                <p className="text-sm">Tìm kiếm để bắt đầu trò chuyện</p>
              </div>
            )}
          </ScrollArea>
        </div>
      ) : (
        // Chat view
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Pinned payment box icon at top */}
          {payments.length > 0 && (
            <div className="px-3 py-2 border-b flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs"
                onClick={() => {
                  const cards = document.querySelectorAll('[data-payment-card]');
                  const last = cards[cards.length - 1];
                  last?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <CreditCard className="h-3 w-3 text-primary" />
                Hộp thanh toán ({payments.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs"
                onClick={() => {
                  messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <ArrowDown className="h-3 w-3" />
                Tin nhắn mới nhất
              </Button>
            </div>
          )}

          {/* Messages + Payment cards */}
          <ScrollArea className="flex-1 p-3">
            <div className="space-y-3">
              {/* Pinned payment cards at top */}
              {payments.length > 0 && (
                <div id="payment-cards-section" className="space-y-3">
                  {payments.map((p) => (
                    <div key={p.id} data-payment-card>
                      <PaymentCard
                        payment={p}
                        onRefresh={fetchPayments}
                        onConsult={() => setNewMessage('Tôi cần tư vấn thêm về thanh toán.')}
                      />
                    </div>
                  ))}
                </div>
              )}

              {messages.map((msg) => {
                const mine = msg.sender_id === user?.id;
                const image = isImageUrl(msg.content);
                const isRentalRequest = msg.content.includes('🏠 YÊU CẦU THUÊ PHÒNG');
                // Extract room_id from message if it's a rental request
                const roomId = msg.room_id;

                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex",
                      mine ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] rounded-2xl px-4 py-2",
                        mine
                          ? "bg-gradient-primary text-primary-foreground rounded-br-sm"
                          : "bg-muted rounded-bl-sm"
                      )}
                    >
                      {image ? (
                        <a
                          href={msg.content}
                          target="_blank"
                          rel="noreferrer"
                          className="block"
                          title="Mở ảnh"
                        >
                          <img
                            src={msg.content}
                            alt="Ảnh"
                            loading="lazy"
                            className="max-w-full rounded-lg"
                          />
                        </a>
                      ) : (
                        <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                      )}
                      {/* Admin: View room request button */}
                      {isAdmin && isRentalRequest && roomId && (
                         <Button
                          size="sm"
                          variant="secondary"
                          className="mt-2 gap-1 text-xs"
                          onClick={() => {
                            onOpenChange(false);
                            window.location.href = `/admin?tab=requests&tenant=${msg.sender_id}${roomId ? `&room=${roomId}` : ''}`;
                          }}
                        >
                          <Eye className="h-3 w-3" />
                          Xem yêu cầu
                        </Button>
                      )}
                      <p
                        className={cn(
                          "text-[10px] mt-1",
                          mine ? "text-primary-foreground/70" : "text-muted-foreground"
                        )}
                      >
                        {new Date(msg.created_at).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-3 border-t bg-muted/30">
            <div className="flex gap-2 items-center">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelected}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handlePickImage}
                disabled={!selectedUserId || uploadingImage}
                className="h-10 w-10"
                title="Tải ảnh từ thiết bị"
              >
                {uploadingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
              </Button>

              {/* Admin payment box button */}
              {isAdmin && selectedUserId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setPaymentDialogOpen(true)}
                  className="h-10 w-10"
                  title="Gửi hộp thanh toán"
                >
                  <CreditCard className="h-4 w-4" />
                </Button>
              )}

              <Input
                placeholder="Nhập tin nhắn..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                className="flex-1"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || sending}
                className="bg-gradient-primary hover:opacity-90"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Payment dialog for admin */}
      {isAdmin && selectedUserId && user && (
        <PaymentBoxDialog
          open={paymentDialogOpen}
          onOpenChange={setPaymentDialogOpen}
          receiverId={selectedUserId}
          senderId={user.id}
          onSuccess={() => fetchPayments()}
        />
      )}
    </div>
  );
}

