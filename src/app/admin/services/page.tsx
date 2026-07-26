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
import { ArrowLeft, Plus, Pencil, Clock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { Service } from '@/types/database';
import { toast } from 'sonner';
import Link from 'next/link';
import { ImageUpload } from '@/components/ImageUpload';
import Image from 'next/image';

/** Price/duration are strings while editing so the inputs stay controlled. */
type ServiceForm = {
  name: string;
  description: string;
  price: string | number;
  duration_min: string | number;
  category: string;
  image_url: string;
  is_active: boolean;
  sort_order: number;
};

const emptyService: ServiceForm = { name: '', description: '', price: '', duration_min: '', category: '', image_url: '', is_active: true, sort_order: 0 };

export default function AdminServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<ServiceForm>(emptyService);
  const [editId, setEditId] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);

  const fetchServices = useCallback(async () => {
    const res = await apiFetch<Service[]>('/api/services');
    if (res.data) setServices(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await fetchServices();
    })();
  }, [fetchServices]);

  const handleSave = async () => {
    if (!form.name || !form.price || !form.duration_min) {
      toast.error('Nama, harga, dan durasi wajib diisi');
      return;
    }

    const payload = { ...form, price: Number(form.price), duration_min: Number(form.duration_min) };

    if (editId) {
      const res = await apiFetch('/api/services', {
        method: 'PUT',
        body: JSON.stringify({ id: editId, ...payload }),
      });
      if (res.success) {
        toast.success('Layanan berhasil diupdate');
        fetchServices();
        setDialogOpen(false);
      } else {
        toast.error(res.error?.message || 'Gagal update');
      }
    } else {
      const res = await apiFetch('/api/services', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        toast.success('Layanan berhasil ditambahkan');
        fetchServices();
        setDialogOpen(false);
      } else {
        toast.error(res.error?.message || 'Gagal menambahkan');
      }
    }
  };

  const openEdit = (service: Service) => {
    setEditId(service.id);
    setForm({
      name: service.name,
      description: service.description || '',
      price: service.price,
      duration_min: service.duration_min,
      category: service.category || '',
      image_url: service.image_url || '',
      is_active: service.is_active,
      sort_order: service.sort_order || 0,
    });
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditId('');
    setForm(emptyService);
    setDialogOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold flex-1">Kelola Layanan</h1>
          <Button className="bg-amber-600 hover:bg-amber-700" onClick={openNew}>
            <Plus className="mr-2 h-4 w-4" /> Tambah Layanan
          </Button>
        </div>

        <div className="grid gap-4">
          {loading &&
            [1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4 h-20" />
              </Card>
            ))}
          {!loading && services.length === 0 && (
            <Card>
              <CardContent className="p-12 text-center text-muted-foreground">
                Belum ada layanan.
              </CardContent>
            </Card>
          )}
          {services.map((service) => (
            <Card key={service.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center justify-between gap-4">
                {service.image_url && (
                  <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-md border">
                    <Image
                      src={service.image_url}
                      alt={service.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{service.name}</h3>
                    {service.category && <Badge variant="secondary" className="text-xs">{service.category}</Badge>}
                    {!service.is_active && <Badge variant="outline" className="text-xs text-red-500">Nonaktif</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{service.description}</p>
                  <div className="flex items-center gap-4 mt-2 text-sm">
                    <span className="font-medium text-amber-600">{formatPrice(service.price)}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />{service.duration_min} menit
                    </span>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openEdit(service)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Form Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editId ? 'Edit Layanan' : 'Tambah Layanan'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nama Layanan *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Haircut Regular" />
              </div>
              <div className="space-y-2">
                <Label>Deskripsi</Label>
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Deskripsi layanan" rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Harga (IDR) *</Label>
                  <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="50000" />
                </div>
                <div className="space-y-2">
                  <Label>Durasi (menit) *</Label>
                  <Input type="number" value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} placeholder="30" />
                </div>
              </div>
              <ImageUpload
                label="Gambar"
                kind="service"
                shape="wide"
                value={form.image_url}
                onChange={(url) => setForm({ ...form, image_url: url })}
              />
              <div className="space-y-2">
                <Label>Kategori</Label>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Contoh: Potong Rambut" />
              </div>
              {editId && (
                <div className="flex items-center justify-between">
                  <Label>Aktif</Label>
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                </div>
              )}
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Batal</Button>
              </DialogClose>
              <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleSave}>Simpan</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
