import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { RoomCard } from '@/components/RoomCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Search, MapPin, Building2, Users, Shield, ArrowRight, Sparkles } from 'lucide-react';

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

export default function Index() {
  const [featuredRooms, setFeaturedRooms] = useState<Room[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchFeaturedRooms();
  }, []);

  const fetchFeaturedRooms = async () => {
    const { data } = await supabase
      .from('rooms')
      .select('*')
      .eq('is_available', true)
      .order('created_at', { ascending: false })
      .limit(12); // Fetch more for scrollable area
    
    if (data) {
      setFeaturedRooms(data as Room[]);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/rooms?search=${encodeURIComponent(searchQuery)}`);
  };

  const handleRoomClick = (roomId: string) => {
    if (authLoading) return;
    
    if (user) {
      navigate(`/rooms/${roomId}`);
    } else {
      setSelectedRoomId(roomId);
      setLoginDialogOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/5 py-16 lg:py-24">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%2309b5d4%22%20fill-opacity%3D%220.05%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-50"></div>
        
        <div className="container relative">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm text-primary">
              <Sparkles className="h-4 w-4" />
              <span>Nền tảng tìm trọ #1 Việt Nam</span>
            </div>
            
            <h1 className="mb-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Tìm <span className="text-gradient">phòng trọ</span> phù hợp
              <br />trong tầm tay bạn
            </h1>
            
            <p className="mb-8 text-lg text-muted-foreground sm:text-xl">
              Kết nối hàng ngàn chủ trọ và người thuê trọ trên khắp Việt Nam.
              Tìm kiếm dễ dàng, an toàn và nhanh chóng.
            </p>

            <form onSubmit={handleSearch} className="mx-auto flex max-w-xl gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Tìm theo địa chỉ..."
                  className="h-12 pl-10 pr-4"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" className="bg-gradient-primary hover:opacity-90 h-12 px-6">
                Tìm kiếm
              </Button>
            </form>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <span>63 tỉnh thành</span>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-secondary" />
                <span>1000+ phòng trọ</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                <span>5000+ người dùng</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Rooms Section - Right below search */}
      {featuredRooms.length > 0 && (
        <section className="py-8 bg-muted/30">
          <div className="container">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold mb-1">Phòng trọ gợi ý</h2>
                <p className="text-sm text-muted-foreground">Khám phá những phòng trọ mới nhất</p>
              </div>
              <Button asChild variant="outline" size="sm" className="hidden sm:flex">
                <Link to="/rooms">
                  Xem tất cả <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>

            {/* Scrollable room grid - 4 rows max height */}
            <ScrollArea className="h-[calc(4*220px+3*24px)] pr-4">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {featuredRooms.map((room) => (
                  <div key={room.id} onClick={() => handleRoomClick(room.id)} className="cursor-pointer">
                    <RoomCard room={room} showActions={false} />
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="mt-6 text-center sm:hidden">
              <Button asChild>
                <Link to="/rooms">
                  Xem tất cả <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Features Section */}
      <section className="py-16 lg:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Tại sao chọn TìmTrọ?</h2>
            <p className="text-muted-foreground">
              Chúng tôi mang đến trải nghiệm tìm trọ tốt nhất cho bạn
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <div className="group rounded-2xl bg-card p-8 card-hover">
              <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Search className="h-7 w-7" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">Tìm kiếm thông minh</h3>
              <p className="text-muted-foreground">
                Bộ lọc chi tiết theo địa chỉ, giá cả giúp bạn tìm phòng phù hợp nhất.
              </p>
            </div>

            <div className="group rounded-2xl bg-card p-8 card-hover">
              <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/20 text-secondary transition-colors group-hover:bg-secondary group-hover:text-secondary-foreground">
                <Shield className="h-7 w-7" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">An toàn & Tin cậy</h3>
              <p className="text-muted-foreground">
                Mọi yêu cầu đều được Admin xác minh và chuyển tiếp đảm bảo an toàn cho cả hai bên.
              </p>
            </div>

            <div className="group rounded-2xl bg-card p-8 card-hover">
              <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-accent/20 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                <Building2 className="h-7 w-7" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">Đa dạng lựa chọn</h3>
              <p className="text-muted-foreground">
                Hàng ngàn phòng trọ từ khắp 63 tỉnh thành với đầy đủ thông tin và hình ảnh.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 lg:py-20">
        <div className="container">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-primary p-8 lg:p-16">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%22100%22%20height%3D%22100%22%20viewBox%3D%220%200%20100%20100%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cpath%20d%3D%22M11%2018c3.866%200%207-3.134%207-7s-3.134-7-7-7-7%203.134-7%207%203.134%207%207%207zm48%2025c3.866%200%207-3.134%207-7s-3.134-7-7-7-7%203.134-7%207%203.134%207%207%207zm-43-7c1.657%200%203-1.343%203-3s-1.343-3-3-3-3%201.343-3%203%201.343%203%203%203zm63%2031c1.657%200%203-1.343%203-3s-1.343-3-3-3-3%201.343-3%203%201.343%203%203%203zM34%2090c1.657%200%203-1.343%203-3s-1.343-3-3-3-3%201.343-3%203%201.343%203%203%203zm56-76c1.657%200%203-1.343%203-3s-1.343-3-3-3-3%201.343-3%203%201.343%203%203%203zM12%2086c2.21%200%204-1.79%204-4s-1.79-4-4-4-4%201.79-4%204%201.79%204%204%204zm28-65c2.21%200%204-1.79%204-4s-1.79-4-4-4-4%201.79-4%204%201.79%204%204%204zm23-11c2.76%200%205-2.24%205-5s-2.24-5-5-5-5%202.24-5%205%202.24%205%205%205zm-6%2060c2.21%200%204-1.79%204-4s-1.79-4-4-4-4%201.79-4%204%201.79%204%204%204zm29%2022c2.76%200%205-2.24%205-5s-2.24-5-5-5-5%202.24-5%205%202.24%205%205%205zM32%2063c2.76%200%205-2.24%205-5s-2.24-5-5-5-5%202.24-5%205%202.24%205%205%205zm57-13c2.76%200%205-2.24%205-5s-2.24-5-5-5-5%202.24-5%205%202.24%205%205%205zm-9-21c1.105%200%202-.895%202-2s-.895-2-2-2-2%20.895-2%202%20.895%202%202%202zM60%2091c1.105%200%202-.895%202-2s-.895-2-2-2-2%20.895-2%202%20.895%202%202%202zM35%2041c1.105%200%202-.895%202-2s-.895-2-2-2-2%20.895-2%202%20.895%202%202%202zM12%2060c1.105%200%202-.895%202-2s-.895-2-2-2-2%20.895-2%202%20.895%202%202%202z%22%20fill%3D%22%23ffffff%22%20fill-opacity%3D%220.1%22%20fill-rule%3D%22evenodd%22%2F%3E%3C%2Fsvg%3E')] opacity-30"></div>
            
            <div className="relative mx-auto max-w-2xl text-center text-primary-foreground">
              <h2 className="mb-4 text-3xl font-bold lg:text-4xl">
                Sẵn sàng tìm phòng trọ?
              </h2>
              <p className="mb-8 text-lg opacity-90">
                Đăng ký ngay hôm nay để bắt đầu tìm kiếm hoặc đăng tin cho thuê phòng của bạn.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                  <Link to="/auth?mode=signup">
                    Đăng ký miễn phí
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground/10">
                  <Link to="/rooms">
                    Khám phá ngay
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card py-12">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary">
                <Building2 className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-semibold">TìmTrọ</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 TìmTrọ. Tất cả quyền được bảo lưu.
            </p>
          </div>
        </div>
      </footer>

      {/* Login Dialog */}
      <Dialog open={loginDialogOpen} onOpenChange={setLoginDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đăng nhập để xem chi tiết</DialogTitle>
            <DialogDescription>
              Bạn cần đăng nhập để xem chi tiết phòng trọ. Nếu chưa có tài khoản, hãy đăng ký ngay!
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setLoginDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/auth?mode=signup')}
            >
              Đăng ký ngay
            </Button>
            <Button
              onClick={() => navigate('/auth')}
              className="bg-gradient-primary hover:opacity-90"
            >
              Đăng nhập
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
