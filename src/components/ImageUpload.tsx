'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Upload, X } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { toast } from 'sonner';

type UploadKind = 'barber' | 'service' | 'avatar';

interface ImageUploadProps {
  label: string;
  kind: UploadKind;
  value: string;
  onChange: (url: string) => void;
  /** Square preview suits avatars and barber portraits; wide suits services. */
  shape?: 'square' | 'wide';
}

/**
 * Picks a file, uploads it through /api/uploads, and hands back the public URL.
 *
 * The URL field stays visible and editable: images hosted elsewhere were the
 * only option before uploads existed, and records already hold such URLs.
 */
export function ImageUpload({
  label,
  kind,
  value,
  onChange,
  shape = 'square',
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('kind', kind);

      const res = await apiFetch<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: form,
      });

      if (res.success && res.data) {
        onChange(res.data.url);
        toast.success('Gambar diunggah');
      } else {
        toast.error(res.error?.message || 'Gagal mengunggah gambar');
      }
    } catch {
      toast.error('Gagal mengunggah gambar');
    } finally {
      setUploading(false);
      // Cleared so re-picking the same file still fires onChange.
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>

      <div className="flex items-start gap-3">
        {value ? (
          <div
            className={`relative overflow-hidden rounded-md border bg-muted shrink-0 ${
              shape === 'square' ? 'h-20 w-20' : 'h-20 w-32'
            }`}
          >
            <Image
              src={value}
              alt=""
              fill
              sizes="128px"
              className="object-cover"
              // Images can live on Supabase Storage or any host a previous
              // record pointed at, so they bypass the optimiser rather than
              // requiring every origin in next.config.
              unoptimized
            />
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
              aria-label="Hapus gambar"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div
            className={`flex items-center justify-center rounded-md border border-dashed bg-muted/40 text-muted-foreground shrink-0 ${
              shape === 'square' ? 'h-20 w-20' : 'h-20 w-32'
            }`}
          >
            <Upload className="h-5 w-5 opacity-50" />
          </div>
        )}

        <div className="flex-1 space-y-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Mengunggah…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-3.5 w-3.5" /> Pilih gambar
              </>
            )}
          </Button>

          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="atau tempel URL gambar"
            className="text-xs"
          />
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      <p className="text-xs text-muted-foreground">JPEG, PNG, atau WebP. Maksimal 2MB.</p>
    </div>
  );
}
