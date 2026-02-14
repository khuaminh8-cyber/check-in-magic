import { useState, useEffect, useMemo } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Header } from '@/components/Header';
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
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { 
  Loader2, Shield, Users, Building2, Mail, 
  XCircle, ArrowRight, Clock, Search, Filter
} from 'lucide-react';

interface UserWithRole {
  id: string;
  email: string;
  created_at: string;
  profile: {
    full_name: string;
    phone: string | null;
  } | null;
  role: string | null;
}

interface Room {
  id: string;
  title: string;
  room_number: string;
  room_code: string;
  price: number;
  province: string;
  district: string;
  is_available: boolean;
  created_at: string;
  landlord_id: string;
  landlord: {
    full_name: string;
  } | null;
}

interface RoomRequest {
  id: string;
  room_id: string;
  tenant_id: string;
  message: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  rooms: {
    title: string;
    room_number: string;
    landlord_id: string;
  };
  tenant: {
    full_name: string;
    phone: string | null;
  };
}

export default function AdminDashboard() {
  const { user, role, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'requests';
  const tenantFilter = searchParams.get('tenant') || '';
  const roomFilter = searchParams.get('room') || '';
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [requests, setRequests] = useState<RoomRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<RoomRequest | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [actionType, setActionType] = useState<'forward' | 'reject'>('forward');
  const [submitting, setSubmitting] = useState(false);

  // Filter states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [roomSearch, setRoomSearch] = useState('');
  const [roomStatusFilter, setRoomStatusFilter] = useState('all');
  const [requestStatusFilter, setRequestStatusFilter] = useState('all');

  // Stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRooms: 0,
    pendingRequests: 0,
  });

  useEffect(() => {
    if (user && role === 'admin') {
      fetchData();
    }
  }, [user, role]);

  const fetchData = async () => {
    setLoading(true);

    // Fetch users with profiles and roles
    const { data: profilesData } = await supabase
      .from('profiles')
      .select(`
        user_id,
        full_name,
        phone
      `);

    const { data: rolesData } = await supabase
      .from('user_roles')
      .select('user_id, role');

    if (profilesData && rolesData) {
      const combined = profilesData.map(p => {
        const userRole = rolesData.find(r => r.user_id === p.user_id);
        return {
          id: p.user_id,
          email: '',
          created_at: '',
          profile: { full_name: p.full_name, phone: p.phone },
          role: userRole?.role || null,
        };
      });
      setUsers(combined);
      setStats(prev => ({ ...prev, totalUsers: combined.length }));
    }

    // Fetch rooms with landlord info
    const { data: roomsData } = await supabase
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: false });

    if (roomsData) {
      // Fetch landlord profiles
      const landlordIds = [...new Set(roomsData.map((r: any) => r.landlord_id))];
      const { data: landlordProfiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', landlordIds);

      const landlordMap = new Map(
        (landlordProfiles || []).map(p => [p.user_id, { full_name: p.full_name }])
      );

      const formatted = roomsData.map((r: any) => ({
        ...r,
        landlord: landlordMap.get(r.landlord_id) || null,
      }));
      setRooms(formatted);
      setStats(prev => ({ ...prev, totalRooms: formatted.length }));
    }

    // Fetch pending requests
   const { data: requestsData, error: requestsError } = await supabase
      .from('room_requests')
     .select(`
       *,
       rooms (title, room_number, landlord_id)
     `)
      .order('created_at', { ascending: false });

   if (requestsData && !requestsError) {
     // Fetch tenant profiles separately using user_id
     const tenantIds = [...new Set(requestsData.map((r: any) => r.tenant_id))];
     const { data: tenantProfiles } = await supabase
       .from('profiles')
       .select('user_id, full_name, phone')
       .in('user_id', tenantIds);

     const profileMap = new Map(
       (tenantProfiles || []).map(p => [p.user_id, { full_name: p.full_name, phone: p.phone }])
     );

     const formatted = requestsData.map((r: any) => ({
       ...r,
       tenant: profileMap.get(r.tenant_id) || { full_name: 'Không xác định', phone: null },
     }));
      setRequests(formatted);
      setStats(prev => ({
        ...prev,
        pendingRequests: formatted.filter((r: any) => r.status === 'pending').length,
      }));
   } else if (requestsError) {
     console.error('Error fetching requests:', requestsError);
    }

    setLoading(false);
  };

  // Filtered data using useMemo
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesSearch = !userSearch || 
        u.profile?.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.profile?.phone?.includes(userSearch);
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredRooms = useMemo(() => {
    return rooms.filter(r => {
      const matchesSearch = !roomSearch || 
        r.title.toLowerCase().includes(roomSearch.toLowerCase()) ||
        r.room_number.toLowerCase().includes(roomSearch.toLowerCase()) ||
        r.room_code?.includes(roomSearch) ||
        r.district?.toLowerCase().includes(roomSearch.toLowerCase());
      const matchesStatus = roomStatusFilter === 'all' || 
        (roomStatusFilter === 'available' && r.is_available) ||
        (roomStatusFilter === 'rented' && !r.is_available);
      return matchesSearch && matchesStatus;
    });
  }, [rooms, roomSearch, roomStatusFilter]);

  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const matchesStatus = requestStatusFilter === 'all' || r.status === requestStatusFilter;
      const matchesTenant = !tenantFilter || r.tenant_id === tenantFilter;
      const matchesRoom = !roomFilter || r.room_id === roomFilter;
      return matchesStatus && matchesTenant && matchesRoom;
    });
  }, [requests, requestStatusFilter, tenantFilter, roomFilter]);

  const handleRequestAction = async () => {
    if (!selectedRequest) return;

    setSubmitting(true);

    const newStatus = actionType === 'forward' ? 'forwarded' : 'rejected';

    const { error } = await supabase
      .from('room_requests')
      .update({
        status: newStatus,
        admin_note: adminNote || null,
      })
      .eq('id', selectedRequest.id);

    setSubmitting(false);

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể cập nhật yêu cầu',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Thành công!',
        description: actionType === 'forward' 
          ? 'Yêu cầu đã được chuyển tiếp đến chủ trọ'
          : 'Yêu cầu đã bị từ chối',
      });
      setActionDialogOpen(false);
      setSelectedRequest(null);
      setAdminNote('');
      fetchData();
    }
  };

  const openActionDialog = (request: RoomRequest, type: 'forward' | 'reject') => {
    setSelectedRequest(request);
    setActionType(type);
    setAdminNote('');
    setActionDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Đang chờ</Badge>;
      case 'forwarded':
        return <Badge className="bg-primary text-primary-foreground"><ArrowRight className="h-3 w-3 mr-1" />Đã chuyển</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Từ chối</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getRoleBadge = (roleValue: string | null) => {
    switch (roleValue) {
      case 'admin':
        return <Badge className="bg-accent text-accent-foreground">Admin</Badge>;
      case 'landlord':
        return <Badge className="bg-primary text-primary-foreground">Chủ trọ</Badge>;
      case 'tenant':
        return <Badge className="bg-secondary text-secondary-foreground">Người thuê</Badge>;
      default:
        return <Badge variant="outline">Không xác định</Badge>;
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

  if (role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">
            Quản lý người dùng, phòng trọ và yêu cầu thuê phòng
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Tổng người dùng</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Tổng phòng trọ</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalRooms}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Yêu cầu chờ xử lý</CardTitle>
              <Mail className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-accent">{stats.pendingRequests}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue={initialTab} className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="requests" className="gap-2">
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Yêu cầu</span> ({filteredRequests.length})
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Người dùng</span> ({filteredUsers.length})
            </TabsTrigger>
            <TabsTrigger value="rooms" className="gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Phòng trọ</span> ({filteredRooms.length})
            </TabsTrigger>
          </TabsList>

          {/* Requests Tab */}
          <TabsContent value="requests">
            {/* Filter Bar */}
            <Card className="mb-4">
              <CardContent className="py-4">
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Filter className="h-4 w-4" />
                    <span className="text-sm font-medium">Lọc:</span>
                  </div>
                  <Select value={requestStatusFilter} onValueChange={setRequestStatusFilter}>
                    <SelectTrigger className="w-full sm:w-40">
                      <SelectValue placeholder="Trạng thái" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="pending">Đang chờ</SelectItem>
                      <SelectItem value="forwarded">Đã chuyển</SelectItem>
                      <SelectItem value="rejected">Từ chối</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredRequests.length > 0 ? (
              <div className="space-y-4">
                {filteredRequests.map((request) => (
                  <Card key={request.id}>
                    <CardHeader>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-lg truncate">{request.rooms.title}</CardTitle>
                          <CardDescription className="truncate">
                            Phòng: {request.rooms.room_number} | Người yêu cầu: {request.tenant?.full_name}
                          </CardDescription>
                        </div>
                        <div className="flex-shrink-0">
                          {getStatusBadge(request.status)}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm mb-4">
                        {request.tenant?.phone && (
                          <p><strong>SĐT:</strong> {request.tenant.phone}</p>
                        )}
                        {request.message && (
                          <p className="break-words"><strong>Tin nhắn:</strong> {request.message}</p>
                        )}
                        {request.admin_note && (
                          <p className="text-primary break-words"><strong>Ghi chú Admin:</strong> {request.admin_note}</p>
                        )}
                        <p className="text-muted-foreground">
                          {new Date(request.created_at).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/rooms/${request.room_id}`)}
                        >
                          <Building2 className="h-4 w-4 mr-1" />
                          Xem phòng
                        </Button>
                        {request.status === 'pending' && (
                          <>
                            <Button 
                              size="sm"
                              onClick={() => openActionDialog(request, 'forward')}
                              className="bg-gradient-primary hover:opacity-90"
                            >
                              <ArrowRight className="h-4 w-4 mr-1" />
                              <span className="hidden xs:inline">Chuyển cho</span> chủ trọ
                            </Button>
                            <Button 
                              size="sm"
                              variant="destructive"
                              onClick={() => openActionDialog(request, 'reject')}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              Từ chối
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Không có yêu cầu nào.</p>
              </div>
            )}
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            {/* Filter Bar */}
            <Card className="mb-4">
              <CardContent className="py-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Tìm theo tên, SĐT..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={userRoleFilter} onValueChange={setUserRoleFilter}>
                    <SelectTrigger className="w-full sm:w-40">
                      <SelectValue placeholder="Vai trò" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="landlord">Chủ trọ</SelectItem>
                      <SelectItem value="tenant">Người thuê</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[150px]">Họ tên</TableHead>
                        <TableHead className="min-w-[120px]">Số điện thoại</TableHead>
                        <TableHead className="min-w-[100px]">Vai trò</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">
                            {user.profile?.full_name || 'N/A'}
                          </TableCell>
                          <TableCell>{user.profile?.phone || 'N/A'}</TableCell>
                          <TableCell>{getRoleBadge(user.role)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            )}
          </TabsContent>

          {/* Rooms Tab */}
          <TabsContent value="rooms">
            {/* Filter Bar */}
            <Card className="mb-4">
              <CardContent className="py-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Tìm theo tiêu đề, số phòng, mã phòng 6 số, khu vực..."
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={roomStatusFilter} onValueChange={setRoomStatusFilter}>
                    <SelectTrigger className="w-full sm:w-40">
                      <SelectValue placeholder="Trạng thái" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="available">Còn phòng</SelectItem>
                      <SelectItem value="rented">Đã thuê</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                         <TableHead className="min-w-[180px]">Tiêu đề</TableHead>
                         <TableHead className="min-w-[80px]">Số phòng</TableHead>
                         <TableHead className="min-w-[90px]">Mã phòng</TableHead>
                         <TableHead className="min-w-[100px]">Giá</TableHead>
                         <TableHead className="min-w-[150px]">Khu vực</TableHead>
                         <TableHead className="min-w-[120px]">Chủ trọ</TableHead>
                         <TableHead className="min-w-[100px]">Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRooms.map((room) => (
                        <TableRow key={room.id}>
                          <TableCell className="font-medium max-w-[200px] truncate">{room.title}</TableCell>
                          <TableCell>{room.room_number}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">{room.room_code}</Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {new Intl.NumberFormat('vi-VN').format(room.price)}đ
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate">{room.district}, {room.province}</TableCell>
                          <TableCell className="max-w-[120px] truncate">{room.landlord?.full_name || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge variant={room.is_available ? "default" : "secondary"}>
                              {room.is_available ? 'Còn phòng' : 'Đã thuê'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Action Dialog */}
      <Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'forward' ? 'Chuyển yêu cầu cho chủ trọ' : 'Từ chối yêu cầu'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'forward' 
                ? 'Thông tin người thuê sẽ được gửi đến chủ trọ.'
                : 'Người thuê sẽ nhận được thông báo từ chối.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Ghi chú (tùy chọn)</Label>
              <Textarea
                placeholder="Thêm ghi chú cho chủ trọ hoặc người thuê..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setActionDialogOpen(false)}>
              Hủy
            </Button>
            <Button 
              onClick={handleRequestAction} 
              disabled={submitting}
              variant={actionType === 'reject' ? 'destructive' : 'default'}
              className={actionType === 'forward' ? 'bg-gradient-primary hover:opacity-90' : ''}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {actionType === 'forward' ? 'Chuyển tiếp' : 'Từ chối'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
