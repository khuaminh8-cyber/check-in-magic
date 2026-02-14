import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, X } from 'lucide-react';

interface QrFullscreenDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  alt?: string;
}

export function QrFullscreenDialog({ open, onOpenChange, imageUrl, alt = 'QR' }: QrFullscreenDialogProps) {
  const handleDownload = async () => {
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qr-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(imageUrl, '_blank');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] p-2 flex flex-col items-center justify-center">
        <div className="absolute top-2 right-2 flex gap-2 z-10">
          <Button size="icon" variant="secondary" onClick={handleDownload} title="Tải về">
            <Download className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="secondary" onClick={() => onOpenChange(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <img
          src={imageUrl}
          alt={alt}
          className="max-w-full max-h-[80vh] object-contain rounded"
        />
      </DialogContent>
    </Dialog>
  );
}
