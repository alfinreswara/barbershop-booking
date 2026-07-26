'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import type { ShopSettings } from '@/types/database';
import { toast } from 'sonner';
import Link from 'next/link';

// `as const` keeps the day keys literal so `${day.key}_open` type-checks as a
// real ShopSettings key instead of widening to `string`.
const days = [
  { key: 'sun', label: 'Minggu' },
  { key: 'mon', label: 'Senin' },
  { key: 'tue', label: 'Selasa' },
  { key: 'wed', label: 'Rabu' },
  { key: 'thu', label: 'Kamis' },
  { key: 'fri', label: 'Jumat' },
  { key: 'sat', label: 'Sabtu' },
] as const;

export default function AdminSettingsPage() {
  // Partial: the row does not exist yet before the first save.
  const [settings, setSettings] = useState<Partial<ShopSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<ShopSettings>('/api/admin/settings').then((r) => {
      if (r.data) setSettings(r.data);
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    if (res.success) {
      toast.success('Pengaturan berhasil disimpan!');
    } else {
      toast.error(res.error?.message || 'Gagal menyimpan');
    }
    setSaving(false);
  };

  const updateField = <K extends keyof ShopSettings>(key: K, value: ShopSettings[K]) => {
    setSettings((s) => ({ ...s, [key]: value }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <Navbar />
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <div className="h-96 bg-muted rounded animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-2xl">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold flex-1">Pengaturan Toko</h1>
          <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Simpan
          </Button>
        </div>

        <div className="space-y-6">
          {/* General */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Umum</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Nama Toko</Label>
                <Input value={settings.shop_name || ''} onChange={(e) => updateField('shop_name', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Alamat</Label>
                <Input value={settings.address || ''} onChange={(e) => updateField('address', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Telepon</Label>
                <Input value={settings.phone || ''} onChange={(e) => updateField('phone', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Buffer Time (menit antar booking)</Label>
                <Input type="number" value={settings.buffer_time_min || 10} onChange={(e) => updateField('buffer_time_min', Number(e.target.value))} />
              </div>
            </CardContent>
          </Card>

          {/* Schedule */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Jadwal Operasional</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {days.map((day) => (
                <div key={day.key} className="flex items-center gap-4 py-2 border-b last:border-0">
                  <div className="w-20">
                    <Label className="font-medium">{day.label}</Label>
                  </div>
                  <Switch
                    checked={settings[`${day.key}_is_open`] ?? false}
                    onCheckedChange={(v) => updateField(`${day.key}_is_open`, v)}
                  />
                  {settings[`${day.key}_is_open`] && (
                    <div className="flex items-center gap-2 flex-1">
                      <Input
                        type="time"
                        value={settings[`${day.key}_open`] || '09:00'}
                        onChange={(e) => updateField(`${day.key}_open`, e.target.value)}
                        className="w-28"
                      />
                      <span className="text-muted-foreground">-</span>
                      <Input
                        type="time"
                        value={settings[`${day.key}_close`] || '21:00'}
                        onChange={(e) => updateField(`${day.key}_close`, e.target.value)}
                        className="w-28"
                      />
                    </div>
                  )}
                  {!settings[`${day.key}_is_open`] && (
                    <span className="text-sm text-muted-foreground">Tutup</span>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
