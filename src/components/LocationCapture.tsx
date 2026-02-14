import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { MapPin, Loader2, Check, Navigation } from 'lucide-react';

interface LocationCaptureProps {
  onLocationCaptured: (lat: number, lng: number) => void;
  currentLocation?: { lat: number; lng: number } | null;
  required?: boolean;
}

export function LocationCapture({ 
  onLocationCaptured, 
  currentLocation,
  required = true 
}: LocationCaptureProps) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const captureLocation = () => {
    setLoading(true);

    if (!navigator.geolocation) {
      toast({
        title: 'Lỗi',
        description: 'Trình duyệt không hỗ trợ định vị',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        onLocationCaptured(latitude, longitude);
        toast({
          title: 'Đã lấy vị trí!',
          description: `Tọa độ: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
        });
        setLoading(false);
      },
      (err) => {
        let message = 'Không thể lấy vị trí';
        if (err.code === 1) {
          message = 'Vui lòng cho phép truy cập vị trí trong cài đặt trình duyệt';
        } else if (err.code === 2) {
          message = 'Không thể xác định vị trí';
        } else if (err.code === 3) {
          message = 'Hết thời gian chờ';
        }
        toast({
          title: 'Lỗi định vị',
          description: message,
          variant: 'destructive',
        });
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">
            Vị trí phòng trọ {required && <span className="text-destructive">*</span>}
          </span>
        </div>
        {currentLocation && (
          <Badge variant="secondary" className="gap-1">
            <Check className="h-3 w-3" />
            Đã có tọa độ
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant={currentLocation ? "outline" : "default"}
          onClick={captureLocation}
          disabled={loading}
          className={!currentLocation ? "bg-gradient-primary hover:opacity-90" : ""}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Navigation className="h-4 w-4 mr-2" />
          )}
          {currentLocation ? 'Cập nhật vị trí' : 'Bật định vị'}
        </Button>
      </div>

      {currentLocation && (
        <p className="text-xs text-muted-foreground">
          Tọa độ: {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
        </p>
      )}

      {required && !currentLocation && (
        <p className="text-xs text-destructive">
          Bắt buộc phải bật định vị để lấy tọa độ phòng trọ
        </p>
      )}
    </div>
  );
}
