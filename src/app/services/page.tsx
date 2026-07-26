'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Scissors, Clock, CalendarCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { Service } from '@/types/database';
import Image from 'next/image';

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Service[]>('/api/services').then((r) => {
      if (r.data) setServices(r.data);
      setLoading(false);
    });
  }, []);

  const categories = [
    'all',
    // Explicit predicate: `filter(Boolean)` does not narrow `string | undefined`
    ...new Set(services.map((s) => s.category).filter((c): c is string => !!c)),
  ];
  const filtered = selectedCategory === 'all'
    ? services
    : services.filter((s) => s.category === selectedCategory);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Header */}
      <section className="bg-gradient-to-br from-stone-900 to-stone-800 text-white py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold">Layanan Kami</h1>
          <p className="text-stone-300 mt-2">Pilih layanan yang kamu butuhkan</p>
        </div>
      </section>

      {/* Filter */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat}
              variant={selectedCategory === cat ? 'default' : 'outline'}
              size="sm"
              className={selectedCategory === cat ? 'bg-amber-600 hover:bg-amber-700' : ''}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat === 'all' ? 'Semua' : cat}
            </Button>
          ))}
        </div>
      </div>

      {/* Services Grid */}
      <section className="container mx-auto px-4 pb-16 flex-1">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-40 bg-muted rounded-t-lg" />
                <CardContent className="p-4 space-y-3">
                  <div className="h-5 bg-muted rounded w-3/4" />
                  <div className="h-4 bg-muted rounded w-full" />
                  <div className="h-6 bg-muted rounded w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((service) => (
              <Card key={service.id} className="group hover:shadow-lg transition-all duration-300 overflow-hidden">
                <div className="relative h-44 bg-gradient-to-br from-amber-100 to-amber-50 flex items-center justify-center">
                  {service.image_url ? (
                    <Image
                      src={service.image_url}
                      alt={service.name}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                      // Images may come from Supabase Storage or any host an
                      // older record points at, so they skip the optimiser
                      // rather than requiring every origin in next.config.
                      unoptimized
                    />
                  ) : (
                    <Scissors className="h-14 w-14 text-amber-600/20 group-hover:text-amber-600/50 transition-colors" />
                  )}
                </div>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold">{service.name}</h3>
                    {service.category && (
                      <Badge variant="secondary" className="text-xs shrink-0">{service.category}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{service.description || 'Layanan barbershop premium'}</p>
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div>
                      <span className="text-xl font-bold text-amber-600">{formatPrice(service.price)}</span>
                    </div>
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <Clock className="h-4 w-4" />{service.duration_min} menit
                    </span>
                  </div>
                  <Button asChild className="w-full bg-amber-600 hover:bg-amber-700">
                    <Link href={`/book?service=${service.id}`}>
                      <CalendarCheck className="mr-2 h-4 w-4" /> Booking
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Scissors className="mx-auto h-12 w-12 mb-4 opacity-30" />
            <p>Tidak ada layanan ditemukan.</p>
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
