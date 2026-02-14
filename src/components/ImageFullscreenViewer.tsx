import { useState, useRef, useCallback } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface ImageFullscreenViewerProps {
  images: string[];
  initialIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ImageFullscreenViewer({ images, initialIndex, open, onOpenChange }: ImageFullscreenViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  // Reset index when opening
  const handleOpenChange = useCallback((val: boolean) => {
    if (val) setCurrentIndex(initialIndex);
    onOpenChange(val);
  }, [initialIndex, onOpenChange]);

  const goNext = () => setCurrentIndex((i) => (i >= images.length - 1 ? 0 : i + 1));
  const goPrev = () => setCurrentIndex((i) => (i <= 0 ? images.length - 1 : i - 1));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) goNext();
      else goPrev();
    }
  };

  if (!images.length) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] w-[90vw] h-[90vh] p-0 border-none bg-black/95 rounded-xl [&>button]:hidden">
        {/* Close button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-3 top-3 z-50 text-white hover:bg-white/20 rounded-full"
          onClick={() => onOpenChange(false)}
        >
          <X className="h-6 w-6" />
        </Button>

        {/* Counter */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 text-white/80 text-sm bg-black/50 px-3 py-1 rounded-full">
          {currentIndex + 1} / {images.length}
        </div>

        {/* Image area with swipe */}
        <div
          className="flex items-center justify-center w-full h-full select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <img
            src={images[currentIndex]}
            alt=""
            className="max-w-full max-h-full object-contain"
            draggable={false}
          />
        </div>

        {/* Desktop nav buttons */}
        {images.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 rounded-full h-10 w-10 hidden sm:flex"
              onClick={goPrev}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 rounded-full h-10 w-10 hidden sm:flex"
              onClick={goNext}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
