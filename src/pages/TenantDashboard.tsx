import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { RoomCard } from '@/components/RoomCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Search, Clock, CheckCircle, XCircle, ArrowRight } from 'lucide-react';

interface Room {
  id: string;
  title: string;
  room_number: string;
  price: number;
  area: number | null;
  province: string;
  district: string;
  ward: string;
  address_detail: string;
  phone: string;
  images: string[] | null;
  is_available: boolean;
}

interface RoomRequest {
  id: string;
  room_id: string;
  message: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  rooms: Room;
}

export default function TenantDashboard() {
  const { user, role, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [suggestedRooms, setSuggestedRooms] = useState<Room[]>([]);
  const [myRequests, setMyRequests] = useState<RoomRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && role === 'tenant') {
      fetchData();
    }
  }, [user, role]);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch random suggested rooms
    const { data: rooms } = await supabase
      .from('rooms')
      .select('*')
      .eq('is_available', true)
      .limit(6);

    if (rooms) {
      // Shuffle the rooms for randomness
      const shuffled = [...rooms].sort(() => Math.random() - 0.5);
      setSuggestedRooms(shuffled as Room[]);
    }

    // Fetch my requests
    const { data: requests, error } = await supabase
      .from('room_requests')
      .select(`
        *,
        rooms (*)
      `)
      .eq('tenant_id', user?.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể tải danh sách yêu cầu',
        variant: 'destructive',
      });
    } else {
      setMyRequests(requests as RoomRequest[]);
    }

    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Đang chờ</Badge>;
      case 'approved':
        return <Badge className="bg-secondary text-secondary-foreground"><CheckCircle className="h-3 w-3 mr-1" />Đã duyệt</Badge>;
      case 'forwarded':
        return <Badge className="bg-primary text-primary-foreground"><ArrowRight className="h-3 w-3 mr-1" />Đã gửi chủ trọ</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Từ chối</Badge>;
      default:
        return <Badge>{status}</Badge>;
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

  if (role !== 'tenant') {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Dashboard Người tìm trọ</h1>
          <p className="text-muted-foreground">
            Quản lý yêu cầu và khám phá phòng trọ phù hợp
          </p>
        </div>

        <Tabs defaultValue="suggestions" className="space-y-6">
          <TabsList>
            <TabsTrigger value="suggestions" className="gap-2">
              <Search className="h-4 w-4" />
              Gợi ý cho bạn
            </TabsTrigger>
            <TabsTrigger value="requests" className="gap-2">
              <Clock className="h-4 w-4" />
              Yêu cầu của tôi ({myRequests.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="suggestions">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : suggestedRooms.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {suggestedRooms.map((room) => (
                  <RoomCard key={room.id} room={room} showActions={true} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Search className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Chưa có phòng trọ nào. Hãy quay lại sau!
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="requests">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : myRequests.length > 0 ? (
              <div className="space-y-4">
                {myRequests.map((request) => (
                  <Card key={request.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{request.rooms.title}</CardTitle>
                          <CardDescription>
                            {request.rooms.address_detail}, {request.rooms.ward}, {request.rooms.district}
                          </CardDescription>
                        </div>
                        {getStatusBadge(request.status)}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <p><strong>Giá:</strong> {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(request.rooms.price)}/tháng</p>
                        {request.message && (
                          <p><strong>Tin nhắn của bạn:</strong> {request.message}</p>
                        )}
                        {request.admin_note && (
                          <p className="text-primary"><strong>Ghi chú từ Admin:</strong> {request.admin_note}</p>
                        )}
                        <p className="text-muted-foreground">
                          Gửi lúc: {new Date(request.created_at).toLocaleString('vi-VN')}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Bạn chưa gửi yêu cầu thuê phòng nào.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
