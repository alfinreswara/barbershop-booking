'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ArrowLeft, Plus, Pencil, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import type { BarberWithSchedules } from '@/types/api';
import { toast } from 'sonner';
import Link from 'next/link';
import { ImageUpload } from '@/components/ImageUpload';

export default function AdminBarbersPage() {
  const [barbers, setBarbers] = useState<BarberWithSchedules[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const emptyForm = {
    name: '',
    bio: '',
    specialities: '' as string,
    photo_url: '',
    account_email: '',
    is_active: true,
  };
  const [form, setForm] = useState(emptyForm);

  const fetchBarbers = useCallback(async () => {
    const res = await apiFetch<BarberWithSchedules[]>('/api/barbers');
    if (res.data) setBarbers(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await fetchBarbers();
    })();
  }, [fetchBarbers]);

  const handleSave = async () => {
    if (!form.name) { toast.error('Nama wajib diisi'); return; }

    const specialities = form.specialities.split(',').map((s) => s.trim()).filter(Boolean);
    const payload = {
      name: form.name,
      bio: form.bio,
      specialities,
      photo_url: form.photo_url.trim(),
      // Always sent, including empty, so clearing the field unlinks the account.
      account_email: form.account_email.trim(),
    };

    const res = editId
      ? await apiFetch(`/api/barbers/${editId}`, {
          method: 'PUT',
          body: JSON.stringify({ ...payload, is_active: form.is_active }),
        })
      : await apiFetch('/api/barbers', { method: 'POST', body: JSON.stringify(payload) });

    if (res.success) {
      toast.success(editId ? 'Barber diupdate' : 'Barber ditambahkan');
      fetchBarbers();
      setDialogOpen(false);
    } else {
      toast.error(res.error?.message || 'Gagal');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold flex-1">Kelola Barber</h1>
          <Button className="bg-amber-600 hover:bg-amber-700" onClick={() => { setEditId(''); setForm(emptyForm); setDialogOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> Tambah Barber
          </Button>
        </div>

        <div className="grid gap-4">
          {loading &&
            [1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4 h-24" />
              </Card>
            ))}
          {!loading && barbers.length === 0 && (
            <Card>
              <CardContent className="p-12 text-center text-muted-foreground">
                Belum ada barber.
              </CardContent>
            </Card>
          )}
          {barbers.map((barber) => (
            <Card key={barber.id}>
              <CardContent className="p-4 flex items-center gap-4">
                <Avatar className="h-14 w-14">
                  {barber.photo_url && <AvatarImage src={barber.photo_url} alt={barber.name} />}
                  <AvatarFallback className="bg-amber-100 text-amber-800 text-lg font-bold">
                    {barber.name?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{barber.name}</h3>
                    {!barber.is_active && <Badge variant="outline" className="text-xs text-red-500">Nonaktif</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">{barber.bio || '-'}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-sm text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {barber.avg_rating?.toFixed(1)} ({barber.total_reviews})
                    </span>
                    <div className="flex gap-1">
                      {(barber.specialities || []).map((s) => (
                        <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => {
                  setEditId(barber.id);
                  setForm({
                    name: barber.name,
                    bio: barber.bio || '',
                    specialities: (barber.specialities || []).join(', '),
                    photo_url: barber.photo_url || '',
                    account_email: barber.users?.email || '',
                    is_active: barber.is_active,
                  });
                  setDialogOpen(true);
                }}>
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? 'Edit Barber' : 'Tambah Barber'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nama *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Bio</Label>
                <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={2} />
              </div>
              <div className="space-y-2">
                <Label>Spesialisasi (pisahkan koma)</Label>
                <Input value={form.specialities} onChange={(e) => setForm({ ...form, specialities: e.target.value })} placeholder="Fade, Pompadour, Beard" />
              </div>
              <ImageUpload
                label="Foto"
                kind="barber"
                value={form.photo_url}
                onChange={(url) => setForm({ ...form, photo_url: url })}
              />
              <div className="space-y-2">
                <Label>Email akun barber</Label>
                <Input
                  type="email"
                  value={form.account_email}
                  onChange={(e) => setForm({ ...form, account_email: e.target.value })}
                  placeholder="barber@email.com"
                />
                <p className="text-xs text-muted-foreground">
                  Akun harus sudah terdaftar. Menghubungkannya membuat akun itu bisa membuka
                  panel /barber dan melihat jadwalnya. Kosongkan untuk memutus tautan.
                </p>
              </div>
              {editId && (
                <div className="flex items-center justify-between">
                  <Label>Aktif</Label>
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                </div>
              )}
            </div>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Batal</Button></DialogClose>
              <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleSave}>Simpan</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
