'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api-client';
import { ImageUpload } from '@/components/ImageUpload';

export default function ProfilePage() {
  const { user, refetch } = useAuthContext();
  // `null` means "not edited yet" — the field then shows the loaded profile.
  // Syncing this from `user` in an effect would clobber in-progress edits when
  // the auth context refetches.
  const [fullNameEdit, setFullNameEdit] = useState<string | null>(null);
  const [phoneEdit, setPhoneEdit] = useState<string | null>(null);
  const [avatarEdit, setAvatarEdit] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fullName = fullNameEdit ?? user?.full_name ?? '';
  const phone = phoneEdit ?? user?.phone ?? '';
  const avatarUrl = avatarEdit ?? user?.avatar_url ?? '';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Goes through the API rather than writing to `users` directly: the
      // browser holds the public anon key, and a direct write is only as
      // narrow as the table's column grants.
      const res = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName, phone, avatar_url: avatarUrl }),
      });

      if (res.success) {
        toast.success('Profil berhasil diperbarui!');
        refetch();
      } else {
        toast.error(res.error?.message || 'Gagal menyimpan perubahan');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-lg">
        <h1 className="text-2xl font-bold mb-6">Edit Profil</h1>

        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleSave} className="space-y-4">
              <ImageUpload
                label="Foto Profil"
                kind="avatar"
                value={avatarUrl}
                onChange={setAvatarEdit}
              />
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={user?.email || ''} disabled className="bg-muted" />
                <p className="text-xs text-muted-foreground">Email tidak bisa diubah</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fullName">Nama Lengkap</Label>
                <Input id="fullName" value={fullName} onChange={(e) => setFullNameEdit(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">No. Telepon (WhatsApp)</Label>
                <Input id="phone" value={phone} onChange={(e) => setPhoneEdit(e.target.value)} placeholder="08123456789" />
              </div>
              <Button type="submit" className="w-full bg-amber-600 hover:bg-amber-700" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Simpan Perubahan
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
}
