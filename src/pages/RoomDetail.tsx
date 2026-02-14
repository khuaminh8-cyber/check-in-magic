import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link, Navigate, useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { ChatPanel } from '@/components/ChatPanel';
import { ImageFullscreenViewer } from '@/components/ImageFullscreenViewer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useMessages } from '@/hooks/useMessages';
import { useToast } from '@/hooks/use-toast';
import { 
  ArrowLeft, MapPin, Phone, Maximize, 
  Loader2, ChevronLeft, ChevronRight, Play, X, MessageCircle
} from 'lucide-react';

interface Room {
  id: string;
  title: string;
  room_number: string;
  room_code: string;
  description: string | null;
  price: number;
  area: number | null;
  province: string;
  district: string;
  ward: string;
  address_detail: string;
  phone: string;
  amenities: string[] | null;
  images: string[] | null;
  videos: string[] | null;
  is_available: boolean;
  latitude: number | null;
  longitude: number | null;
}

export default function RoomDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [showFullscreenImages, setShowFullscreenImages] = useState(false);

  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [requestName, setRequestName] = useState('');
  const [requestPhone, setRequestPhone] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  
  // Chat panel state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatAdminId, setChatAdminId] = useState<string | null>(null);

  const { user, role } = useAuth();
  const { toast } = useToast();
  const { sendMessage, findAdminUser } = useMessages();

  useEffect(() => {
    if (id) {
      fetchRoom();
    }
  }, [id]);

  // Pre-fill user info
  useEffect(() => {
    if (user && requestDialogOpen) {
      fetchUserProfile();
    }
  }, [user, requestDialogOpen]);

  const fetchRoom = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      setNotFound(true);
    } else {
      setRoom(data as Room);
    }
    setLoading(false);
  };

  const fetchUserProfile = async () => {
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, phone')
      .eq('user_id', user.id)
      .single();

    if (profile) {
      setRequestName(profile.full_name || '');
      setRequestPhone(profile.phone || '');
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const allImages = room?.images || [];
  const allVideos = room?.videos || [];

  const handlePrevImage = () => {
    setCurrentMediaIndex((prev) => 
      prev === 0 ? allImages.length - 1 : prev - 1
    );
  };

  const handleNextImage = () => {
    setCurrentMediaIndex((prev) => 
      prev === allImages.length - 1 ? 0 : prev + 1
    );
  };

  const handleSendRequest = () => {
    if (!user) {
      toast({
        title: 'Vui lòng đăng nhập',
        description: 'Bạn cần đăng nhập để gửi yêu cầu thuê phòng',
        variant: 'destructive',
      });
      return;
    }

    if (role !== 'tenant') {
      toast({
        title: 'Không có quyền',
        description: 'Chỉ người tìm trọ mới có thể gửi yêu cầu',
        variant: 'destructive',
      });
      return;
    }

    setRequestDialogOpen(true);
  };

  const submitRequest = async () => {
    if (!room || !user) return;

    if (!requestName.trim() || !requestPhone.trim()) {
      toast({
        title: 'Thiếu thông tin',
        description: 'Vui lòng nhập đầy đủ họ tên và số điện thoại',
        variant: 'destructive',
      });
      return;
    }

    setSendingRequest(true);

    // Update profile with provided info
    await supabase
      .from('profiles')
      .update({
        full_name: requestName,
        phone: requestPhone,
      })
      .eq('user_id', user.id);

    // Create room request
    const { error } = await supabase.from('room_requests').insert({
      room_id: room.id,
      tenant_id: user.id,
      message: requestMessage,
    });

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể gửi yêu cầu. Vui lòng thử lại.',
        variant: 'destructive',
      });
      setSendingRequest(false);
      return;
    }

    // Find admin and send auto-message
    const adminId = await findAdminUser();
    
    if (adminId) {
      const fullAddress = [room.address_detail, room.ward, room.district, room.province]
        .filter(Boolean)
        .join(', ');

      const autoMessage = `🏠 YÊU CẦU THUÊ PHÒNG

📋 Thông tin phòng:
- Tiêu đề: ${room.title}
- Số phòng: ${room.room_number}
- Mã phòng: ${room.room_code}
- Giá: ${formatPrice(room.price)}/tháng
${room.area ? `- Diện tích: ${room.area} m²` : ''}
- Địa chỉ: ${fullAddress}

👤 Thông tin người thuê:
- Họ tên: ${requestName}
- SĐT: ${requestPhone}
${requestMessage ? `\n💬 Lời nhắn: ${requestMessage}` : ''}

Tôi muốn thuê phòng này, xin Admin xem xét và liên hệ lại với tôi.`;

      // Send message first
      await sendMessage(adminId, autoMessage, room.id);
      
      // Close dialog and show toast
      setSendingRequest(false);
      setRequestDialogOpen(false);
      setRequestMessage('');
      
      toast({
        title: 'Thành công!',
        description: 'Yêu cầu của bạn đã được gửi. Đang mở tin nhắn...',
      });
      
      // Set admin ID and open chat panel immediately
      setChatAdminId(adminId);
      setChatOpen(true);
    } else {
      setSendingRequest(false);
      setRequestDialogOpen(false);
      setRequestMessage('');
      
      toast({
        title: 'Thành công!',
        description: 'Yêu cầu của bạn đã được gửi.',
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !room) {
    return <Navigate to="/rooms" replace />;
  }

  const fullAddress = [room.address_detail, room.ward, room.district, room.province]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container py-8">
        {/* Back button */}
        <Button asChild variant="ghost" className="mb-4">
          <Link to="/rooms">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Quay lại danh sách
          </Link>
        </Button>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Image Gallery */}
          <div className="space-y-4">
            {allImages.length > 0 ? (
              <>
                <div 
                  className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted cursor-pointer"
                  onClick={() => setShowFullscreenImages(true)}
                >
                  <img
                    src={allImages[currentMediaIndex]}
                    alt={room.title}
                    className="h-full w-full object-cover"
                  />
                  {allImages.length > 1 && (
                    <>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="absolute left-2 top-1/2 -translate-y-1/2"
                        onClick={(e) => { e.stopPropagation(); handlePrevImage(); }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2"
                        onClick={(e) => { e.stopPropagation(); handleNextImage(); }}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-background/80 px-2 py-1 rounded text-sm">
                        {currentMediaIndex + 1} / {allImages.length}
                      </div>
                    </>
                  )}
                </div>

                {/* Thumbnails */}
                {allImages.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {allImages.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentMediaIndex(idx)}
                        className={`flex-shrink-0 h-16 w-16 rounded-lg overflow-hidden border-2 transition-colors ${
                          idx === currentMediaIndex ? 'border-primary' : 'border-transparent'
                        }`}
                      >
                        <img src={img} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="aspect-[4/3] rounded-xl bg-muted flex items-center justify-center">
                <p className="text-muted-foreground">Chưa có ảnh</p>
              </div>
            )}

            {/* Videos */}
            {allVideos.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-medium">Video ({allVideos.length})</h3>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {allVideos.map((video, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedVideoIndex(idx);
                        setShowVideoModal(true);
                      }}
                      className="flex-shrink-0 h-20 w-32 rounded-lg overflow-hidden bg-muted relative hover:opacity-80 transition-opacity"
                    >
                      <video
                        src={video}
                        muted
                        preload="metadata"
                        className="h-full w-full object-cover"
                        onLoadedData={(e) => {
                          const v = e.currentTarget;
                          v.currentTime = 1;
                        }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Play className="h-6 w-6 text-white" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Room Info */}
          <div className="space-y-6">
            <div>
              <div className="flex items-start justify-between gap-4 mb-2">
                <h1 className="text-2xl font-bold">{room.title}</h1>
                <Badge variant={room.is_available ? "default" : "secondary"}>
                  {room.is_available ? 'Còn phòng' : 'Đã thuê'}
                </Badge>
              </div>
              <p className="text-muted-foreground">Phòng: {room.room_number} | Mã phòng: <span className="font-mono font-semibold">{room.room_code}</span></p>
            </div>

            {/* Price with nice background */}
            <div className="inline-block">
              <div className="bg-gradient-primary text-primary-foreground px-6 py-3 rounded-xl shadow-lg">
                <span className="text-3xl font-bold">{formatPrice(room.price)}</span>
                <span className="text-lg opacity-90">/tháng</span>
              </div>
            </div>

            <Card>
              <CardContent className="p-4 space-y-3">
                {room.area && (
                  <div className="flex items-center gap-3">
                    <Maximize className="h-5 w-5 text-primary" />
                    <span>Diện tích: {room.area} m²</span>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                  <span>{fullAddress || 'Chưa có địa chỉ'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-primary" />
                  <span>{room.phone}</span>
                </div>
              </CardContent>
            </Card>

            {room.description && (
              <div>
                <h3 className="font-semibold mb-2">Mô tả</h3>
                <p className="text-muted-foreground whitespace-pre-wrap">{room.description}</p>
              </div>
            )}

            {room.amenities && room.amenities.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Tiện ích</h3>
                <div className="flex flex-wrap gap-2">
                  {room.amenities.map((amenity, idx) => (
                    <Badge key={idx} variant="outline">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {room.is_available && (
              <Button 
                onClick={handleSendRequest}
                className="w-full bg-gradient-primary hover:opacity-90"
                size="lg"
              >
                <MessageCircle className="h-5 w-5 mr-2" />
                Gửi yêu cầu thuê phòng
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Video Modal */}
      <Dialog open={showVideoModal} onOpenChange={setShowVideoModal}>
        <DialogContent className="max-w-4xl p-0 max-h-[90vh] overflow-hidden">
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 z-10 bg-background/80 hover:bg-background"
            onClick={() => setShowVideoModal(false)}
          >
            <X className="h-4 w-4" />
          </Button>
          {allVideos[selectedVideoIndex] && (
            <video
              src={allVideos[selectedVideoIndex]}
              controls
              autoPlay
              className="w-full max-h-[85vh] object-contain rounded-lg"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Request Dialog - With Personal Info */}
      <Dialog open={requestDialogOpen} onOpenChange={setRequestDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi yêu cầu thuê phòng</DialogTitle>
            <DialogDescription>
              Nhập thông tin cá nhân để Admin có thể liên hệ với bạn.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Họ và tên *</Label>
              <Input
                id="name"
                placeholder="Nguyễn Văn A"
                value={requestName}
                onChange={(e) => setRequestName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Số điện thoại *</Label>
              <Input
                id="phone"
                placeholder="0901234567"
                value={requestPhone}
                onChange={(e) => setRequestPhone(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">Lời nhắn (tùy chọn)</Label>
              <Textarea
                id="message"
                placeholder="Giới thiệu về bản thân, thời gian muốn thuê..."
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequestDialogOpen(false)}>
              Hủy
            </Button>
            <Button 
              onClick={submitRequest} 
              disabled={sendingRequest}
              className="bg-gradient-primary hover:opacity-90"
            >
              {sendingRequest && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Gửi yêu cầu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fullscreen Image Viewer */}
      <ImageFullscreenViewer
        images={allImages}
        initialIndex={currentMediaIndex}
        open={showFullscreenImages}
        onOpenChange={setShowFullscreenImages}
      />

      {/* Chat Panel */}
      <ChatPanel 
        open={chatOpen} 
        onOpenChange={setChatOpen}
        initialUserId={chatAdminId || undefined}
      />
    </div>
  );
}
