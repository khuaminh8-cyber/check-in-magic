import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, MapPin, Navigation, X, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Room {
  id: string;
  title: string;
  price: number;
  address_detail: string;
  latitude: number;
  longitude: number;
  is_available: boolean;
  distance?: number;
}

interface NearbyMapProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NearbyMap({ open, onOpenChange }: NearbyMapProps) {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyRooms, setNearbyRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);

  useEffect(() => {
    if (open) {
      requestLocation();
    }
  }, [open]);

  const requestLocation = () => {
    setLoading(true);
    setError(null);

    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation({ lat: latitude, lng: longitude });
        await fetchNearbyRooms(latitude, longitude);
        setLoading(false);
      },
      (err) => {
        setError('Không thể lấy vị trí. Vui lòng cho phép truy cập vị trí.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const fetchNearbyRooms = async (lat: number, lng: number) => {
    const { data } = await supabase
      .from('rooms')
      .select('id, title, price, address_detail, latitude, longitude, is_available')
      .eq('is_available', true)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null);

    if (data) {
      // Calculate distance and sort
      const roomsWithDistance = data
        .map((room: any) => ({
          ...room,
          distance: calculateDistance(lat, lng, room.latitude, room.longitude),
        }))
        .sort((a: Room, b: Room) => (a.distance || 0) - (b.distance || 0))
        .slice(0, 20);

      setNearbyRooms(roomsWithDistance);
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const toRad = (deg: number): number => deg * (Math.PI / 180);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
  };

  const formatDistance = (distance: number) => {
    if (distance < 1) {
      return `${Math.round(distance * 1000)}m`;
    }
    return `${distance.toFixed(1)}km`;
  };

  // Simple map visualization using CSS grid
  const getPositionStyle = (room: Room) => {
    if (!userLocation) return {};
    
    const latDiff = room.latitude - userLocation.lat;
    const lngDiff = room.longitude - userLocation.lng;
    
    // Scale to fit in the map container (roughly 10km radius)
    const scale = 300; // pixels per degree (approximate)
    const x = 50 + lngDiff * scale;
    const y = 50 - latDiff * scale;
    
    return {
      left: `${Math.max(5, Math.min(95, x))}%`,
      top: `${Math.max(5, Math.min(95, y))}%`,
    };
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Navigation className="h-5 w-5 text-primary" />
            Tìm kiếm gần đây
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
              <p className="text-muted-foreground">Đang xác định vị trí của bạn...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-destructive mb-4">{error}</p>
              <Button onClick={requestLocation}>Thử lại</Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
              {/* Map visualization */}
              <div className="relative h-[300px] lg:h-[400px] rounded-lg overflow-hidden border-2 border-primary/20" 
                style={{ 
                  background: 'linear-gradient(135deg, hsl(var(--primary) / 0.05) 0%, hsl(var(--secondary) / 0.1) 50%, hsl(var(--accent) / 0.05) 100%)',
                }}>
                {/* Grid overlay for map effect */}
                <div 
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage: `
                      linear-gradient(hsl(var(--primary) / 0.3) 1px, transparent 1px),
                      linear-gradient(90deg, hsl(var(--primary) / 0.3) 1px, transparent 1px)
                    `,
                    backgroundSize: '40px 40px',
                  }}
                />
                
                {/* Radius circles */}
                <div 
                  className="absolute rounded-full border border-primary/20"
                  style={{ 
                    left: '50%', 
                    top: '50%', 
                    transform: 'translate(-50%, -50%)',
                    width: '60%',
                    height: '60%',
                  }}
                />
                <div 
                  className="absolute rounded-full border border-primary/10"
                  style={{ 
                    left: '50%', 
                    top: '50%', 
                    transform: 'translate(-50%, -50%)',
                    width: '85%',
                    height: '85%',
                  }}
                />

                {/* User location marker */}
                <div 
                  className="absolute z-20 flex items-center justify-center"
                  style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
                >
                  <div className="relative">
                    <div className="absolute -inset-2 bg-primary/30 rounded-full animate-ping" />
                    <div className="relative bg-primary text-primary-foreground rounded-full p-2 shadow-lg">
                      <Navigation className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                {/* Room markers */}
                {nearbyRooms.map((room) => (
                  <button
                    key={room.id}
                    className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all hover:scale-110 ${
                      selectedRoom?.id === room.id ? 'scale-125 z-30' : 'z-10'
                    }`}
                    style={getPositionStyle(room)}
                    onClick={() => setSelectedRoom(room)}
                  >
                    <div className={`p-2 rounded-full shadow-lg border-2 ${
                      selectedRoom?.id === room.id 
                        ? 'bg-accent text-accent-foreground border-accent' 
                        : 'bg-card text-primary border-primary/50 hover:border-primary'
                    }`}>
                      <Home className="h-4 w-4" />
                    </div>
                  </button>
                ))}

                {nearbyRooms.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="text-muted-foreground">Không có phòng trọ gần đây có tọa độ</p>
                  </div>
                )}
              </div>

              {/* Room list */}
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground mb-2">
                  {nearbyRooms.length} phòng trọ gần bạn
                </p>
                <ScrollArea className="h-[250px] lg:h-[360px] pr-2">
                  <div className="space-y-2">
                    {nearbyRooms.map((room) => (
                      <div
                        key={room.id}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedRoom?.id === room.id 
                            ? 'border-primary bg-primary/5' 
                            : 'hover:bg-muted border-border'
                        }`}
                        onClick={() => setSelectedRoom(room)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-medium truncate">{room.title}</h4>
                            <p className="text-sm text-muted-foreground truncate">
                              {room.address_detail}
                            </p>
                            <p className="text-sm font-medium text-primary">
                              {formatPrice(room.price)}/tháng
                            </p>
                          </div>
                          <Badge variant="outline" className="flex-shrink-0">
                            <MapPin className="h-3 w-3 mr-1" />
                            {formatDistance(room.distance || 0)}
                          </Badge>
                        </div>
                        <Button asChild size="sm" className="w-full mt-2">
                          <Link to={`/rooms/${room.id}`}>Xem chi tiết</Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
