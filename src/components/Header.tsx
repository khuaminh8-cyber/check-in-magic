import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { useMessages } from '@/hooks/useMessages';
import { ChatPanel } from '@/components/ChatPanel';
import { UserSettingsDialog } from '@/components/UserSettingsDialog';
import { Home, User, LogOut, Shield, Building2, Search, Settings, MessageCircle, Menu, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { supabase } from '@/integrations/supabase/client';

export function Header() {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userInfo, setUserInfo] = useState<{ full_name: string; display_id: string } | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch user info
  useEffect(() => {
    if (user) {
      fetchUserInfo();
      fetchUnreadCount();
    } else {
      setUserInfo(null);
      setUnreadCount(0);
    }
  }, [user]);

  const fetchUserInfo = async () => {
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('user_id', user.id)
      .single();

    let displayId = 'N/A';
    const { data: settings } = await supabase
      .from('user_settings')
      .select('display_id')
      .eq('user_id', user.id)
      .single();

    if (settings) {
      displayId = settings.display_id;
    } else {
      // Create settings if not exists
      const { data: newId } = await supabase.rpc('generate_display_id');
      const newDisplayId = newId || `TT${Date.now().toString().slice(-6)}`;
      
      await supabase
        .from('user_settings')
        .insert({
          user_id: user.id,
          display_id: newDisplayId,
        });
      
      displayId = newDisplayId;
    }

    setUserInfo({
      full_name: profile?.full_name || 'Người dùng',
      display_id: displayId,
    });
  };

  const fetchUnreadCount = async () => {
    if (!user) return;

    const { count } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', user.id)
      .eq('is_read', false);

    setUnreadCount(count || 0);
  };

  // Subscribe to new messages
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('header-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        () => {
          fetchUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const getDashboardLink = () => {
    switch (role) {
      case 'admin':
        return '/admin';
      case 'landlord':
        return '/landlord';
      case 'tenant':
        return '/tenant';
      default:
        return '/';
    }
  };

  const getRoleLabel = () => {
    switch (role) {
      case 'admin':
        return 'Admin';
      case 'landlord':
        return 'Chủ trọ';
      case 'tenant':
        return 'Người thuê';
      default:
        return '';
    }
  };

  const NavLinks = ({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) => (
    <>
      <Link 
        to="/" 
        className={`${mobile ? 'flex items-center gap-3 p-3 rounded-lg hover:bg-muted' : 'text-sm font-medium text-muted-foreground hover:text-foreground transition-colors'}`}
        onClick={onNavigate}
      >
        {mobile && <Home className="h-5 w-5 text-primary" />}
        Trang chủ
      </Link>
      <Link 
        to="/rooms" 
        className={`${mobile ? 'flex items-center gap-3 p-3 rounded-lg hover:bg-muted' : 'text-sm font-medium text-muted-foreground hover:text-foreground transition-colors'}`}
        onClick={onNavigate}
      >
        {mobile && <Search className="h-5 w-5 text-primary" />}
        Tìm phòng
      </Link>
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/80 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between">
          {/* Logo and User Info */}
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary">
                <Home className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-gradient">TìmTrọ</span>
            </Link>

            {/* User Info - Below logo on left */}
            {user && userInfo && (
              <div className="hidden sm:flex flex-col text-sm border-l pl-4 ml-2">
                <span className="font-medium truncate max-w-[120px]">{userInfo.full_name}</span>
                <span className="text-xs text-muted-foreground font-mono">{userInfo.display_id}</span>
              </div>
            )}
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            <NavLinks />
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {/* Chat Button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  onClick={() => setChatOpen(!chatOpen)}
                >
                  <MessageCircle className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-5 w-5 bg-accent text-accent-foreground text-xs rounded-full flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Button>

                {/* User Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <span className="hidden sm:inline text-sm">{getRoleLabel()}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-popover">
                    {/* Mobile user info */}
                    {userInfo && (
                      <div className="px-2 py-2 sm:hidden">
                        <p className="font-medium">{userInfo.full_name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{userInfo.display_id}</p>
                      </div>
                    )}
                    <DropdownMenuSeparator className="sm:hidden" />
                    
                    <DropdownMenuItem asChild>
                      <Link to={getDashboardLink()} className="flex items-center gap-2 cursor-pointer">
                        {role === 'admin' && <Shield className="h-4 w-4" />}
                        {role === 'landlord' && <Building2 className="h-4 w-4" />}
                        {role === 'tenant' && <Search className="h-4 w-4" />}
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    
                    <DropdownMenuSeparator />
                    <DropdownMenuItem 
                      onClick={() => setSettingsOpen(true)}
                      className="cursor-pointer"
                    >
                      <Settings className="h-4 w-4 mr-2" />
                      Cài đặt thông tin
                    </DropdownMenuItem>
                    
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-destructive cursor-pointer">
                      <LogOut className="h-4 w-4 mr-2" />
                      Đăng xuất
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Mobile Menu */}
                <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="md:hidden">
                      <Menu className="h-5 w-5" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="right" className="w-72">
                    <SheetHeader>
                      <SheetTitle className="text-left">Menu</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6 space-y-2">
                      <NavLinks mobile onNavigate={() => setMobileMenuOpen(false)} />
                      <Link 
                        to={getDashboardLink()}
                        className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        {role === 'admin' && <Shield className="h-5 w-5 text-primary" />}
                        {role === 'landlord' && <Building2 className="h-5 w-5 text-primary" />}
                        {role === 'tenant' && <Search className="h-5 w-5 text-primary" />}
                        Dashboard
                      </Link>
                    </div>
                  </SheetContent>
                </Sheet>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="ghost" asChild>
                  <Link to="/auth">Đăng nhập</Link>
                </Button>
                <Button asChild className="bg-gradient-primary hover:opacity-90">
                  <Link to="/auth?mode=signup">Đăng ký</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Chat Panel */}
      <ChatPanel open={chatOpen} onOpenChange={setChatOpen} />

      {/* User Settings Dialog */}
      <UserSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
