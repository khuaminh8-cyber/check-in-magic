import { useState, useRef, useEffect } from 'react';
import type * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Loader2, CreditCard, Upload, X, Save } from 'lucide-react';

interface PaymentBoxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receiverId: string;
  senderId: string;
  onSuccess?: (paymentId: string) => void;
}

const SAVED_PAYMENT_INFO_KEY = 'admin_saved_payment_info';

interface SavedPaymentInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  dueDay: string;
  qrUrl?: string;
}

export function PaymentBoxDialog({
  open,
  onOpenChange,
  receiverId,
  senderId,
  onSuccess,
}: PaymentBoxDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrPreview, setQrPreview] = useState<string | null>(null);
  const [savedQrUrl, setSavedQrUrl] = useState<string | null>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);

  // Load saved info on open
  useEffect(() => {
    if (open) {
      try {
        const saved = localStorage.getItem(SAVED_PAYMENT_INFO_KEY);
        if (saved) {
          const info: SavedPaymentInfo = JSON.parse(saved);
          setBankName(info.bankName || '');
          setAccountNumber(info.accountNumber || '');
          setAccountHolder(info.accountHolder || '');
          setDueDay(info.dueDay || '');
          if (info.qrUrl) {
            setSavedQrUrl(info.qrUrl);
            setQrPreview(info.qrUrl);
          }
        }
      } catch {}
    }
  }, [open]);

  const resetForm = () => {
    setBankName('');
    setAccountNumber('');
    setAccountHolder('');
    setDueDay('');
    setAmount('');
    setNote('');
    setQrFile(null);
    setQrPreview(null);
    setSavedQrUrl(null);
  };

  const handleSaveInfo = () => {
    const info: SavedPaymentInfo = {
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      accountHolder: accountHolder.trim(),
      dueDay: dueDay.trim(),
    };
    // If there's a previously saved QR URL, keep it
    if (savedQrUrl) {
      info.qrUrl = savedQrUrl;
    }
    localStorage.setItem(SAVED_PAYMENT_INFO_KEY, JSON.stringify(info));
    toast({ title: 'Đã lưu thông tin thanh toán!' });
  };

  const handleQrSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrFile(file);
    const reader = new FileReader();
    reader.onload = () => setQrPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim() || !dueDay.trim()) {
      toast({
        title: 'Thiếu thông tin',
        description: 'Vui lòng nhập đủ thông tin ngân hàng và ngày thanh toán.',
        variant: 'destructive',
      });
      return;
    }

    const dueDayNum = parseInt(dueDay, 10);
    if (isNaN(dueDayNum) || dueDayNum < 1 || dueDayNum > 31) {
      toast({
        title: 'Ngày không hợp lệ',
        description: 'Ngày thanh toán phải từ 1 đến 31.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);

    let qrUrl: string | null = savedQrUrl;
    if (qrFile) {
      const ext = (qrFile.name.split('.').pop() || 'png').toLowerCase();
      const path = `qr/${senderId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('room-media')
        .upload(path, qrFile, { contentType: qrFile.type });
      if (uploadErr) {
        console.error('QR upload error', uploadErr);
      } else {
        const { data } = supabase.storage.from('room-media').getPublicUrl(path);
        qrUrl = data.publicUrl;
        // Save QR URL for future use
        try {
          const saved = localStorage.getItem(SAVED_PAYMENT_INFO_KEY);
          if (saved) {
            const info = JSON.parse(saved);
            info.qrUrl = qrUrl;
            localStorage.setItem(SAVED_PAYMENT_INFO_KEY, JSON.stringify(info));
          }
        } catch {}
      }
    }

    const { data, error } = await supabase
      .from('payment_requests')
      .insert({
        sender_id: senderId,
        receiver_id: receiverId,
        bank_name: bankName.trim(),
        account_number: accountNumber.trim(),
        account_holder: accountHolder.trim(),
        due_day: dueDayNum,
        amount: amount ? parseFloat(amount) : null,
        note: note.trim() || null,
        qr_url: qrUrl,
      })
      .select('id')
      .single();

    setLoading(false);

    if (error) {
      console.error('Error creating payment request', error);
      toast({
        title: 'Lỗi',
        description: 'Không thể gửi hộp thanh toán. Vui lòng thử lại.',
        variant: 'destructive',
      });
      return;
    }

    toast({ title: 'Đã gửi hộp thanh toán!' });
    resetForm();
    onOpenChange(false);
    onSuccess?.(data.id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Tạo hộp thanh toán
          </DialogTitle>
          <DialogDescription>
            Nhập thông tin ngân hàng để gửi cho người nhận.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Tên ngân hàng *</Label>
            <Input
              placeholder="VD: Vietcombank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Số tài khoản *</Label>
            <Input
              placeholder="VD: 123456789012"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Tên chủ tài khoản *</Label>
            <Input
              placeholder="VD: NGUYEN VAN A"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Ngày thanh toán mỗi tháng *</Label>
            <Input
              type="number"
              min={1}
              max={31}
              placeholder="VD: 5 (ngày 5 hàng tháng)"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Số tiền (tuỳ chọn)</Label>
            <Input
              type="number"
              placeholder="VD: 3000000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Ghi chú (tuỳ chọn)</Label>
            <Textarea
              placeholder="Thêm ghi chú..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
            />
          </div>
          {/* QR Upload */}
          <div className="space-y-2">
            <Label>Mã QR chuyển khoản (tuỳ chọn)</Label>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleQrSelect}
            />
            {qrPreview ? (
              <div className="relative inline-block">
                <img src={qrPreview} alt="QR preview" className="max-h-32 rounded border" />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute -top-2 -right-2 h-6 w-6 bg-destructive text-destructive-foreground rounded-full"
                  onClick={() => { setQrFile(null); setQrPreview(null); }}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => qrInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-1" />
                Tải QR từ thiết bị
              </Button>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="secondary" onClick={handleSaveInfo} disabled={loading} className="gap-1">
            <Save className="h-4 w-4" />
            Lưu thông tin
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Huỷ
            </Button>
            <Button onClick={handleSubmit} disabled={loading} className="bg-gradient-primary">
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Gửi hộp thanh toán
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
