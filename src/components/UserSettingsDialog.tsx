import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { useToast } from '@/hooks/use-toast';
import { Loader2, Copy, Check } from 'lucide-react';

interface UserSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserSettingsDialog({ open, onOpenChange }: UserSettingsDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    display_id: '',
  });

  useEffect(() => {
    if (open && user) {
      fetchData();
    }
  }, [open, user]);

  const fetchData = async () => {
    if (!user) return;
    
    setLoading(true);

    // Fetch profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, phone')
      .eq('user_id', user.id)
      .single();

    // Fetch user settings
    const { data: settings } = await supabase
      .from('user_settings')
      .select('display_id')
      .eq('user_id', user.id)
      .single();

    if (profile) {
      setFormData(prev => ({
        ...prev,
        full_name: profile.full_name || '',
        phone: profile.phone || '',
      }));
    }

    if (settings) {
      setFormData(prev => ({
        ...prev,
        display_id: settings.display_id,
      }));
    } else {
      // Create settings if not exists
      const { data: newId } = await supabase.rpc('generate_display_id');
      const displayId = newId || `TT${Date.now().toString().slice(-6)}`;
      
      await supabase
        .from('user_settings')
        .insert({
          user_id: user.id,
          display_id: displayId,
        });

      setFormData(prev => ({
        ...prev,
        display_id: displayId,
      }));
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!user) return;

    setSaving(true);

    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        full_name: formData.full_name,
        phone: formData.phone,
      })
      .eq('user_id', user.id);

    setSaving(false);

    if (profileError) {
      toast({
        title: 'Lỗi',
        description: 'Không thể lưu thông tin. Vui lòng thử lại.',
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Đã lưu!',
        description: 'Thông tin cá nhân đã được cập nhật.',
      });
      onOpenChange(false);
    }
  };

  const copyId = () => {
    navigator.clipboard.writeText(formData.display_id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: 'Đã sao chép!',
      description: 'ID của bạn đã được sao chép vào clipboard.',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cài đặt thông tin cá nhân</DialogTitle>
          <DialogDescription>
            Cập nhật thông tin của bạn. ID không thể thay đổi.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>ID của bạn</Label>
              <div className="flex gap-2">
                <Input
                  value={formData.display_id}
                  disabled
                  className="bg-muted font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={copyId}
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-secondary" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                ID này dùng để người khác tìm kiếm và nhắn tin cho bạn
              </p>
            </div>

            <div className="space-y-2">
              <Label>Họ và tên</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Nguyễn Văn A"
              />
            </div>

            <div className="space-y-2">
              <Label>Số điện thoại</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="0901234567"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Lưu thay đổi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
