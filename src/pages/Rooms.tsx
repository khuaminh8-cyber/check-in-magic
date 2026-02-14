import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Header } from '@/components/Header';
import { RoomCard } from '@/components/RoomCard';
import { PriceInput } from '@/components/PriceInput';
import { NearbyMap } from '@/components/NearbyMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Filter, X, Loader2, Search, MapPin, Navigation } from 'lucide-react';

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

export default function Rooms() {
  const [searchParams] = useSearchParams();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [addressSearch, setAddressSearch] = useState('');
  const [showNearbyMap, setShowNearbyMap] = useState(false);

  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);

  const { user, role } = useAuth();
  const { toast } = useToast();

  // Function to calculate address similarity score
  const calculateSimilarity = (room: Room, searchTerm: string): number => {
    if (!searchTerm) return 0;
    
    const search = searchTerm.toLowerCase();
    const fullAddress = `${room.address_detail} ${room.ward} ${room.district} ${room.province}`.toLowerCase();
    const title = room.title.toLowerCase();
    
    let score = 0;
    
    // Exact match gets highest score
    if (fullAddress.includes(search)) score += 100;
    if (title.includes(search)) score += 50;
    
    // Word matching
    const searchWords = search.split(/\s+/);
    searchWords.forEach(word => {
      if (word.length > 1) {
        if (fullAddress.includes(word)) score += 10;
        if (title.includes(word)) score += 5;
      }
    });
    
    return score;
  };

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('rooms')
      .select('*')
      .eq('is_available', true)
      .order('created_at', { ascending: false });

    // Apply price filters
    const minPriceNum = parseInt(minPrice);
    const maxPriceNum = parseInt(maxPrice);
    
    if (!isNaN(minPriceNum) && minPriceNum > 0) {
      query = query.gte('price', minPriceNum);
    }
    if (!isNaN(maxPriceNum) && maxPriceNum > 0) {
      query = query.lte('price', maxPriceNum);
    }

    const { data, error } = await query;

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể tải danh sách phòng',
        variant: 'destructive',
      });
      setRooms([]);
    } else {
      setRooms(data as Room[]);
    }
    setLoading(false);
  }, [minPrice, maxPrice, toast]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  // Get search query from URL params and pre-fill address input
  const urlSearchQuery = searchParams.get('search') || '';
  
  useEffect(() => {
    if (urlSearchQuery && !addressSearch) {
      setAddressSearch(urlSearchQuery);
    }
  }, [urlSearchQuery]);
  
  // Combine URL search and local address search
  const activeSearch = addressSearch || urlSearchQuery;

  // Filter and sort rooms by address similarity
  const filteredRooms = useMemo(() => {
    if (!activeSearch) return rooms;
    
    return rooms
      .map(room => ({
        room,
        score: calculateSimilarity(room, activeSearch)
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(item => item.room);
  }, [rooms, activeSearch]);

  const handleSendRequest = (roomId: string) => {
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

    setSelectedRoomId(roomId);
    setRequestDialogOpen(true);
  };

  const submitRequest = async () => {
    if (!selectedRoomId || !user) return;

    setSendingRequest(true);
    const { error } = await supabase.from('room_requests').insert({
      room_id: selectedRoomId,
      tenant_id: user.id,
      message: requestMessage,
    });

    setSendingRequest(false);

    if (error) {
      toast({
        title: 'Lỗi',
        description: 'Không thể gửi yêu cầu. Vui lòng thử lại.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Thành công!',
        description: 'Yêu cầu của bạn đã được gửi đến Admin để xem xét.',
      });
      setRequestDialogOpen(false);
      setRequestMessage('');
      setSelectedRoomId(null);
    }
  };

  const clearFilters = () => {
    setAddressSearch('');
    setMinPrice('');
    setMaxPrice('');
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Tìm phòng trọ</h1>
            <p className="text-muted-foreground">
              {filteredRooms.length} phòng trọ được tìm thấy
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowNearbyMap(true)}
              className="gap-2"
            >
              <Navigation className="h-4 w-4" />
              <span className="hidden sm:inline">Tìm kiếm gần đây</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="md:hidden"
            >
              {showFilters ? <X className="h-4 w-4 mr-2" /> : <Filter className="h-4 w-4 mr-2" />}
              Bộ lọc
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-4">
          {/* Filters Sidebar */}
          <div className={`${showFilters ? 'block' : 'hidden'} md:block lg:col-span-1`}>
            <Card className="sticky top-24">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Filter className="h-5 w-5" />
                  Bộ lọc tìm kiếm
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Address Search */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Địa chỉ
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nhập địa chỉ tìm kiếm..."
                      value={addressSearch}
                      onChange={(e) => setAddressSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Phòng gần địa chỉ nhất sẽ hiện đầu tiên
                  </p>
                </div>

                {/* Price Range - Input fields */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Khoảng giá</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <PriceInput
                      value={minPrice}
                      onChange={setMinPrice}
                      label=""
                      placeholder="Từ"
                    />
                    <PriceInput
                      value={maxPrice}
                      onChange={setMaxPrice}
                      label=""
                      placeholder="Đến"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <Button onClick={fetchRooms} className="w-full bg-gradient-primary hover:opacity-90">
                    Áp dụng bộ lọc
                  </Button>
                  <Button variant="outline" onClick={clearFilters} className="w-full">
                    Xóa bộ lọc
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Room Grid */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredRooms.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filteredRooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    showActions={true}
                    onSendRequest={handleSendRequest}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">
                  Không tìm thấy phòng trọ nào phù hợp với tiêu chí của bạn.
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={clearFilters}
                >
                  Xóa bộ lọc
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Nearby Map Dialog */}
      <NearbyMap open={showNearbyMap} onOpenChange={setShowNearbyMap} />

      {/* Request Dialog */}
      <Dialog open={requestDialogOpen} onOpenChange={setRequestDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gửi yêu cầu thuê phòng</DialogTitle>
            <DialogDescription>
              Yêu cầu của bạn sẽ được gửi đến Admin để xem xét. Nếu phù hợp, Admin sẽ chuyển tiếp thông tin của bạn đến chủ trọ.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="message">Tin nhắn (tùy chọn)</Label>
              <Textarea
                id="message"
                placeholder="Giới thiệu về bản thân, thời gian muốn thuê..."
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                rows={4}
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
    </div>
  );
}
