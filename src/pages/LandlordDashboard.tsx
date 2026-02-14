import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { MediaUpload } from '@/components/MediaUpload';
import { PriceInput } from '@/components/PriceInput';
import { AmenitiesSelector } from '@/components/AmenitiesSelector';
import { LocationCapture } from '@/components/LocationCapture';
import { useSavedProfile } from '@/components/ProfileSettingsDialog';
import { ChatPanel } from '@/components/ChatPanel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useMessages } from '@/hooks/useMessages';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Building2, Mail, MapPin, Phone, DollarSign, Maximize, UserCircle, Edit, MessageCircle, Eye } from 'lucide-react';

interface Room {
  id: string;
  title: string;
  room_number: string;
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
  created_at: string;
}

interface ForwardedRequest {
  id: string;
  room_id: string;
  message: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  tenant: {
    full_name: string;
    phone: string | null;
  };
  room_info?: {
    title: string;
    room_number: string;
    price: number;
    address_detail: string;
  };
}

interface FormData {
  title: string;
  room_number: string;
  description: string;
  price: string;
  area: string;
  phone: string;
  address: string;
}

const initialFormData: FormData = {
  title: '',
  room_number: '',
  description: '',
  price: '',
  area: '',
  phone: '',
  address: '',
};

export default function LandlordDashboard() {
  const { user, role, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { getSavedProfile } = useSavedProfile();
  const { findAdminUser } = useMessages();
  const [myRooms, setMyRooms] = useState<Room[]>([]);
  const [forwardedRequests, setForwardedRequests] = useState<ForwardedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRequestDetail, setSelectedRequestDetail] = useState<ForwardedRequest | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatUserId, setChatUserId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadedVideos, setUploadedVideos] = useState<string[]>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (user && role === 'landlord') {
      fetchData();
    }
  }, [user, role]);

  const fetchData = async () => {
    setLoading(true);

    // Fetch my rooms
    const { data: rooms } = await supabase
      .from('rooms')
      .select('*')
      .eq('landlord_id', user?.id)
      .order('created_at', { ascending: false });

    if (rooms) {
      setMyRooms(rooms as Room[]);
    }

    // Fetch forwarded requests with tenant profiles
    const { data: requests, error: requestsError } = await supabase
      .from('room_requests')
      .select(`
        *,
        rooms!inner (id, title, room_number, landlord_id, price, address_detail)
      `)
      .eq('status', 'forwarded');

    if (requests && !requestsError) {
      // Filter by landlord_id manually since the join filter doesn't work well
      const myRequests = requests.filter((r: any) => r.rooms.landlord_id === user?.id);
      
      // Fetch tenant profiles separately
      const tenantIds = [...new Set(myRequests.map((r: any) => r.tenant_id))];
      const { data: tenantProfiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, phone')
        .in('user_id', tenantIds);

      const profileMap = new Map(
        (tenantProfiles || []).map(p => [p.user_id, { full_name: p.full_name, phone: p.phone }])
      );

      const formattedRequests = myRequests.map((r: any) => ({
        ...r,
        tenant: profileMap.get(r.tenant_id) || { full_name: 'Không xác định', phone: null },
        room_info: {
          title: r.rooms.title,
          room_number: r.rooms.room_number,
          price: r.rooms.price,
          address_detail: r.rooms.address_detail,
        },
      }));
      setForwardedRequests(formattedRequests);
    } else if (requestsError) {
      console.error('Error fetching forwarded requests:', requestsError);
    }

    setLoading(false);
  };

  const handleViewRequest = (request: ForwardedRequest) => {
    setSelectedRequestDetail(request);
    setDetailDialogOpen(true);
  };

  const handleMessageAdmin = async () => {
    const adminId = await findAdminUser();
    if (adminId) {
      // Close dialog first to avoid UI conflicts
      setDetailDialogOpen(false);
      // Set chat user ID and open chat
      setChatUserId(adminId);
      setChatOpen(true);
    } else {
      toast({
        title: 'Lỗi',
        description: 'Không tìm thấy Admin. Vui lòng thử lại sau.',
        variant: 'destructive',
      });
    }
  };

  const handleAutoFillProfile = async () => {
    const profile = await getSavedProfile();
    if (profile) {
      setFormData(prev => ({
        ...prev,
        phone: profile.phone || prev.phone,
        address: profile.address || prev.address,
      }));
      toast({
        title: 'Đã điền thông tin!',
        description: 'Thông tin cá nhân đã được điền tự động.',
      });
    } else {
      toast({
        title: 'Chưa có thông tin',
        description: 'Vui lòng cập nhật thông tin cá nhân trong phần Cài đặt.',
        variant: 'destructive',
      });
    }
  };

  const validateForm = (): boolean => {
    if (!formData.title || !formData.room_number || !formData.price || !formData.phone || !formData.address) {
      toast({
        title: 'Thiếu thông tin',
        description: 'Vui lòng điền đầy đủ các trường bắt buộc',
        variant: 'destructive',
      });
      return false;
    }

    if (!location) {
      toast({
        title: 'Thiếu vị trí',
        description: 'Vui lòng bật định vị để lấy tọa độ phòng trọ',
        variant: 'destructive',
      });
      return false;
    }

    return true;
  };

  const handleAddRoom = async () => {
    if (!validateForm()) return;

    setSubmitting(true);

    const { error } = await supabase.from('rooms').insert({
      landlord_id: user?.id,
      title: formData.title,
      room_number: formData.room_number,
      room_code: '', // auto-generated by trigger
      description: formData.description || null,
      price: parseFloat(formData.price),
      area: formData.area ? parseFloat(formData.area) : null,
      province: '',
      district: '',
      ward: '',
      address_detail: formData.address,
      phone: formData.phone,
      amenities: amenities.length > 0 ? amenities : null,
      images: uploadedImages.length > 0 ? uploadedImages : null,
      videos: uploadedVideos.length > 0 ? uploadedVideos : null,
      latitude: location?.lat || null,
      longitude: location?.lng || null,
    });

    setSubmitting(false);

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể thêm phòng. Vui lòng thử lại.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Thành công!',
        description: 'Phòng trọ đã được thêm.',
      });
      setAddDialogOpen(false);
      resetForm();
      fetchData();
    }
  };

  const handleEditRoom = (room: Room) => {
    if (!room.is_available) {
      toast({
        title: 'Không thể chỉnh sửa',
        description: 'Không thể chỉnh sửa phòng đã có người thuê',
        variant: 'destructive',
      });
      return;
    }

    setEditingRoom(room);
    setFormData({
      title: room.title,
      room_number: room.room_number,
      description: room.description || '',
      price: room.price.toString(),
      area: room.area?.toString() || '',
      phone: room.phone,
      address: room.address_detail,
    });
    setAmenities(room.amenities || []);
    setUploadedImages(room.images || []);
    setUploadedVideos(room.videos || []);
    setLocation(room.latitude && room.longitude ? { lat: room.latitude, lng: room.longitude } : null);
    setEditDialogOpen(true);
  };

  const handleUpdateRoom = async () => {
    if (!editingRoom) return;
    
    if (!formData.title || !formData.room_number || !formData.price || !formData.phone || !formData.address) {
      toast({
        title: 'Thiếu thông tin',
        description: 'Vui lòng điền đầy đủ các trường bắt buộc',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);

    const { error } = await supabase
      .from('rooms')
      .update({
        title: formData.title,
        room_number: formData.room_number,
        description: formData.description || null,
        price: parseFloat(formData.price),
        area: formData.area ? parseFloat(formData.area) : null,
        address_detail: formData.address,
        phone: formData.phone,
        amenities: amenities.length > 0 ? amenities : null,
        images: uploadedImages.length > 0 ? uploadedImages : null,
        videos: uploadedVideos.length > 0 ? uploadedVideos : null,
        latitude: location?.lat || editingRoom.latitude,
        longitude: location?.lng || editingRoom.longitude,
      })
      .eq('id', editingRoom.id);

    setSubmitting(false);

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể cập nhật phòng. Vui lòng thử lại.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Thành công!',
        description: 'Phòng trọ đã được cập nhật.',
      });
      setEditDialogOpen(false);
      setEditingRoom(null);
      resetForm();
      fetchData();
    }
  };

  const resetForm = () => {
    setFormData(initialFormData);
    setAmenities([]);
    setUploadedImages([]);
    setUploadedVideos([]);
    setLocation(null);
  };

  const toggleRoomAvailability = async (roomId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('rooms')
      .update({ is_available: !currentStatus })
      .eq('id', roomId);

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể cập nhật trạng thái phòng',
        variant: 'destructive',
      });
    } else {
      fetchData();
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (role !== 'landlord') {
    return <Navigate to="/" replace />;
  }

  const RoomFormContent = ({ isEdit = false }: { isEdit?: boolean }) => (
    <>
      {/* Auto-fill button */}
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAutoFillProfile}
          className="gap-2"
        >
          <UserCircle className="h-4 w-4" />
          Lấy thông tin cá nhân
        </Button>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Tiêu đề *</Label>
            <Input
              placeholder="VD: Phòng trọ giá rẻ Quận 1"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Số phòng *</Label>
            <Input
              placeholder="VD: P101"
              value={formData.room_number}
              onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Mô tả</Label>
          <Textarea
            placeholder="Mô tả chi tiết về phòng..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PriceInput
            value={formData.price}
            onChange={(value) => setFormData({ ...formData, price: value })}
            required
          />
          <div className="space-y-2">
            <Label>Diện tích (m²)</Label>
            <Input
              type="number"
              placeholder="VD: 20"
              value={formData.area}
              onChange={(e) => setFormData({ ...formData, area: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Địa chỉ *</Label>
          <Input
            placeholder="VD: 123 Đường ABC, Phường X, Quận Y, TP.HCM"
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label>Số điện thoại liên hệ *</Label>
          <Input
            placeholder="VD: 0901234567"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />
        </div>

        {/* Location Capture */}
        <LocationCapture
          onLocationCaptured={(lat, lng) => setLocation({ lat, lng })}
          currentLocation={location}
          required={!isEdit}
        />

        <AmenitiesSelector
          value={amenities}
          onChange={setAmenities}
        />

        <MediaUpload
          label="Ảnh phòng"
          accept="image/*"
          type="image"
          onUploadComplete={setUploadedImages}
          existingUrls={uploadedImages}
        />

        <MediaUpload
          label="Video phòng"
          accept="video/*"
          type="video"
          onUploadComplete={setUploadedVideos}
          existingUrls={uploadedVideos}
        />
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Dashboard Chủ trọ</h1>
            <p className="text-muted-foreground">
              Quản lý phòng trọ và xem yêu cầu từ Admin
            </p>
          </div>
          <Dialog open={addDialogOpen} onOpenChange={(open) => {
            setAddDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-primary hover:opacity-90">
                <Plus className="h-4 w-4 mr-2" />
                Thêm phòng
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Thêm phòng trọ mới</DialogTitle>
                <DialogDescription>
                  Điền thông tin chi tiết về phòng trọ của bạn
                </DialogDescription>
              </DialogHeader>
              
              <RoomFormContent />

              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                  Hủy
                </Button>
                <Button onClick={handleAddRoom} disabled={submitting} className="bg-gradient-primary hover:opacity-90">
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Thêm phòng
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={(open) => {
          setEditDialogOpen(open);
          if (!open) {
            setEditingRoom(null);
            resetForm();
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Chỉnh sửa phòng trọ</DialogTitle>
              <DialogDescription>
                Cập nhật thông tin phòng trọ của bạn
              </DialogDescription>
            </DialogHeader>
            
            <RoomFormContent isEdit />

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Hủy
              </Button>
              <Button onClick={handleUpdateRoom} disabled={submitting} className="bg-gradient-primary hover:opacity-90">
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Cập nhật
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Tabs defaultValue="rooms" className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="rooms" className="gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Phòng của tôi</span> ({myRooms.length})
            </TabsTrigger>
            <TabsTrigger value="requests" className="gap-2">
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Yêu cầu từ Admin</span> ({forwardedRequests.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="rooms">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : myRooms.length > 0 ? (
              <div className="grid gap-4">
                {myRooms.map((room) => (
                  <Card key={room.id}>
                    <CardHeader>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="flex flex-wrap items-center gap-2">
                            <span className="truncate">{room.title}</span>
                            <Badge variant={room.is_available ? "default" : "secondary"}>
                              {room.is_available ? 'Còn phòng' : 'Đã thuê'}
                            </Badge>
                          </CardTitle>
                          <CardDescription>Phòng: {room.room_number}</CardDescription>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          {room.is_available && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditRoom(room)}
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Sửa
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleRoomAvailability(room.id, room.is_available)}
                          >
                            {room.is_available ? 'Đánh dấu đã thuê' : 'Đánh dấu còn phòng'}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-primary flex-shrink-0" />
                          <span className="truncate">{new Intl.NumberFormat('vi-VN').format(room.price)}đ/tháng</span>
                        </div>
                        {room.area && (
                          <div className="flex items-center gap-2">
                            <Maximize className="h-4 w-4 text-primary flex-shrink-0" />
                            <span>{room.area} m²</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-primary flex-shrink-0" />
                          <span>{room.phone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-primary flex-shrink-0" />
                          <span className="truncate">{room.address_detail || `${room.district}, ${room.province}`}</span>
                        </div>
                      </div>
                      
                      {/* Show amenities */}
                      {room.amenities && room.amenities.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1">
                          {room.amenities.map((amenity, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {amenity}
                            </Badge>
                          ))}
                        </div>
                      )}
                      
                      {/* Show uploaded images preview */}
                      {room.images && room.images.length > 0 && (
                        <div className="mt-4">
                          <p className="text-sm text-muted-foreground mb-2">Ảnh: {room.images.length}</p>
                          <div className="flex gap-2 overflow-x-auto pb-2">
                            {room.images.slice(0, 4).map((img, idx) => (
                              <img 
                                key={idx} 
                                src={img} 
                                alt={`Room ${idx + 1}`}
                                className="h-16 w-16 object-cover rounded-md flex-shrink-0"
                              />
                            ))}
                            {room.images.length > 4 && (
                              <div className="h-16 w-16 bg-muted rounded-md flex items-center justify-center text-sm text-muted-foreground flex-shrink-0">
                                +{room.images.length - 4}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">
                  Bạn chưa có phòng trọ nào. Hãy thêm phòng đầu tiên!
                </p>
                <Button onClick={() => setAddDialogOpen(true)} className="bg-gradient-primary hover:opacity-90">
                  <Plus className="h-4 w-4 mr-2" />
                  Thêm phòng
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="requests">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : forwardedRequests.length > 0 ? (
              <div className="space-y-4">
                {forwardedRequests.map((request) => (
                  <Card key={request.id}>
                    <CardHeader>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-lg">Yêu cầu thuê phòng</CardTitle>
                          <CardDescription>
                            Từ: {request.tenant?.full_name || 'N/A'} | Phòng: {request.room_info?.room_number}
                          </CardDescription>
                        </div>
                        <Button
                          onClick={() => handleViewRequest(request)}
                          className="bg-gradient-primary hover:opacity-90"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Xem yêu cầu
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        {request.room_info && (
                          <div className="p-3 bg-muted rounded-lg">
                            <p className="font-medium">{request.room_info.title}</p>
                            <p className="text-primary font-semibold">
                              {new Intl.NumberFormat('vi-VN').format(request.room_info.price)}đ/tháng
                            </p>
                          </div>
                        )}
                        <p className="text-muted-foreground">
                          Nhận lúc: {new Date(request.created_at).toLocaleString('vi-VN')}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Chưa có yêu cầu nào từ Admin.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Request Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Chi tiết yêu cầu thuê phòng</DialogTitle>
          </DialogHeader>
          
          {selectedRequestDetail && (
            <div className="space-y-4">
              {/* Room Info */}
              {selectedRequestDetail.room_info && (
                <div className="p-4 bg-muted rounded-lg space-y-2">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-primary" />
                    Thông tin phòng trọ
                  </h4>
                  <p className="font-medium">{selectedRequestDetail.room_info.title}</p>
                  <p className="text-sm">Số phòng: {selectedRequestDetail.room_info.room_number}</p>
                  <div className="inline-block bg-gradient-primary text-primary-foreground px-3 py-1 rounded-md">
                    <span className="font-bold">
                      {new Intl.NumberFormat('vi-VN').format(selectedRequestDetail.room_info.price)}đ
                    </span>
                    <span className="text-sm opacity-90">/tháng</span>
                  </div>
                  {selectedRequestDetail.room_info.address_detail && (
                    <p className="text-sm flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                      {selectedRequestDetail.room_info.address_detail}
                    </p>
                  )}
                </div>
              )}

              {/* Tenant Info */}
              <div className="p-4 border rounded-lg space-y-2">
                <h4 className="font-semibold">Thông tin người thuê</h4>
                <p><strong>Họ tên:</strong> {selectedRequestDetail.tenant?.full_name}</p>
                {selectedRequestDetail.tenant?.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-primary" />
                    {selectedRequestDetail.tenant.phone}
                  </p>
                )}
                {selectedRequestDetail.message && (
                  <p className="text-sm"><strong>Lời nhắn:</strong> {selectedRequestDetail.message}</p>
                )}
              </div>

              {/* Admin Note */}
              {selectedRequestDetail.admin_note && (
                <div className="p-3 bg-primary/10 rounded-lg">
                  <p className="text-sm text-primary"><strong>Ghi chú từ Admin:</strong> {selectedRequestDetail.admin_note}</p>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Nhận lúc: {new Date(selectedRequestDetail.created_at).toLocaleString('vi-VN')}
              </p>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setDetailDialogOpen(false)}>
              Đóng
            </Button>
            <Button onClick={handleMessageAdmin} className="bg-gradient-primary hover:opacity-90">
              <MessageCircle className="h-4 w-4 mr-2" />
              Nhắn tin Admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Chat Panel */}
      <ChatPanel 
        open={chatOpen} 
        onOpenChange={setChatOpen}
        initialUserId={chatUserId || undefined}
      />
    </div>
  );
}
