import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Phone, Maximize, DollarSign } from 'lucide-react';
import { Link } from 'react-router-dom';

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

interface RoomCardProps {
  room: Room;
  showActions?: boolean;
  onSendRequest?: (roomId: string) => void;
}

export function RoomCard({ room, showActions = true, onSendRequest }: RoomCardProps) {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const defaultImage = 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=400&h=300&fit=crop';

  return (
    <Card className="card-hover overflow-hidden group">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img
          src={room.images?.[0] || defaultImage}
          alt={room.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <Badge 
          className={`absolute top-3 right-3 ${room.is_available ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'}`}
        >
          {room.is_available ? 'Còn phòng' : 'Đã thuê'}
        </Badge>
        {/* Price with gradient background */}
        <div className="absolute bottom-3 left-3">
          <div className="bg-gradient-primary text-primary-foreground px-4 py-2 rounded-lg shadow-lg backdrop-blur-sm">
            <p className="text-lg font-bold">{formatPrice(room.price)}<span className="text-sm font-normal opacity-90">/tháng</span></p>
          </div>
        </div>
      </div>
      
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold line-clamp-1 mb-2">{room.title}</h3>
        <p className="text-sm text-muted-foreground mb-1">Phòng: {room.room_number}</p>
        
        <div className="flex items-start gap-2 text-sm text-muted-foreground mb-2">
          <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0 text-primary" />
          <span className="line-clamp-2">
            {room.address_detail}, {room.ward}, {room.district}, {room.province}
          </span>
        </div>
        
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {room.area && (
            <div className="flex items-center gap-1">
              <Maximize className="h-4 w-4 text-primary" />
              <span>{room.area} m²</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Phone className="h-4 w-4 text-primary" />
            <span>{room.phone}</span>
          </div>
        </div>
      </CardContent>
      
      {showActions && (
        <CardFooter className="p-4 pt-0 flex gap-2">
          <Button asChild variant="outline" className="flex-1">
            <Link to={`/rooms/${room.id}`}>Xem chi tiết</Link>
          </Button>
          {onSendRequest && room.is_available && (
            <Button 
              onClick={() => onSendRequest(room.id)}
              className="flex-1 bg-gradient-primary hover:opacity-90"
            >
              Gửi yêu cầu
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
