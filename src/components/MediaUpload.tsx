import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, X, Image, Video } from 'lucide-react';

interface MediaUploadProps {
  label: string;
  accept: string;
  multiple?: boolean;
  onUploadComplete: (urls: string[]) => void;
  existingUrls?: string[];
  type: 'image' | 'video';
}

export function MediaUpload({ 
  label, 
  accept, 
  multiple = true, 
  onUploadComplete, 
  existingUrls = [],
  type 
}: MediaUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>(existingUrls);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const newUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${type}s/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('room-media')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          console.error('Upload error:', uploadError);
          toast({
            title: 'Lỗi tải lên',
            description: `Không thể tải ${file.name}: ${uploadError.message}`,
            variant: 'destructive',
          });
          continue;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('room-media')
          .getPublicUrl(filePath);

        newUrls.push(publicUrl);
      }

      const allUrls = [...uploadedUrls, ...newUrls];
      setUploadedUrls(allUrls);
      onUploadComplete(allUrls);

      if (newUrls.length > 0) {
        toast({
          title: 'Thành công!',
          description: `Đã tải lên ${newUrls.length} ${type === 'image' ? 'ảnh' : 'video'}`,
        });
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Lỗi',
        description: 'Có lỗi xảy ra khi tải tệp',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeUrl = (urlToRemove: string) => {
    const newUrls = uploadedUrls.filter(url => url !== urlToRemove);
    setUploadedUrls(newUrls);
    onUploadComplete(newUrls);
  };

  const Icon = type === 'image' ? Image : Video;

  return (
    <div className="space-y-3">
      <Label>{label}</Label>
      
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="gap-2"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {uploading ? 'Đang tải...' : `Tải ${type === 'image' ? 'ảnh' : 'video'}`}
        </Button>
        
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {uploadedUrls.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {uploadedUrls.map((url, index) => (
            <div 
              key={index} 
              className="relative group rounded-lg overflow-hidden border bg-muted"
            >
              {type === 'image' ? (
                <img 
                  src={url} 
                  alt={`Upload ${index + 1}`}
                  className="w-full h-24 object-cover"
                />
              ) : (
                <div className="w-full h-24 flex items-center justify-center bg-muted">
                  <Video className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <button
                type="button"
                onClick={() => removeUrl(url)}
                className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {type === 'image' 
          ? 'Hỗ trợ ảnh chất lượng cao: JPG, PNG, WebP, HEIC' 
          : 'Hỗ trợ: MP4, WebM (tối đa 100MB/video)'}
      </p>
    </div>
  );
}
