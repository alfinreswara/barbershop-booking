'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import Link from 'next/link';
import {
  Scissors,
  CalendarCheck,
  Star,
  Clock,
  Users,
  ChevronRight,
  Sparkles,
  Shield,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { Service } from '@/types/database';
import type { BarberWithSchedules, ReviewWithCustomer } from '@/types/api';

export default function HomePage() {
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<BarberWithSchedules[]>([]);
  const [reviews, setReviews] = useState<ReviewWithCustomer[]>([]);

  useEffect(() => {
    apiFetch<Service[]>('/api/services').then((r) => r.data && setServices(r.data));
    apiFetch<BarberWithSchedules[]>('/api/barbers').then((r) => r.data && setBarbers(r.data));
    apiFetch<ReviewWithCustomer[]>('/api/reviews').then(
      (r) => r.data && setReviews(r.data.slice(0, 6))
    );
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <section className="relative bg-gradient-to-br from-amber-900 via-stone-900 to-stone-950 text-white">
        <div className="absolute inset-0 bg-[url('/barber-pattern.svg')] opacity-5" />
        <div className="container mx-auto px-4 py-20 md:py-32 relative">
          <div className="max-w-2xl space-y-6">
            <Badge variant="secondary" className="bg-amber-600/20 text-amber-300 border-amber-600/30">
              <Sparkles className="mr-1 h-3 w-3" /> Booking Online #1
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight">
              Tampil Keren,
              <br />
              <span className="text-amber-400">Tanpa Antre.</span>
            </h1>
            <p className="text-lg text-stone-300 max-w-lg">
              Booking potong rambut online di JEONG Barbershop. Pilih barber favorit, jadwal yang pas,
              dan nikmati pengalaman premium.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-amber-600 hover:bg-amber-700 text-base">
                <Link href="/book">
                  <CalendarCheck className="mr-2 h-5 w-5" />
                  Booking Sekarang
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-stone-600 text-white hover:bg-stone-800 text-base">
                <Link href="/services">Lihat Layanan</Link>
              </Button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-16 max-w-lg">
            {[
              { icon: Users, label: 'Pelanggan', value: '2,500+' },
              { icon: Star, label: 'Rating', value: '4.9 ★' },
              { icon: Scissors, label: 'Tahun', value: '5+' },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <stat.icon className="h-5 w-5 mx-auto mb-1 text-amber-400" />
                <p className="text-xl font-bold">{stat.value}</p>
                <p className="text-xs text-stone-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Us */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Kenapa JEONG?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: CalendarCheck,
                title: 'Booking Online',
                desc: 'Pilih waktu yang pas, booking dari mana saja. Tanpa antre, tanpa ribet.',
              },
              {
                icon: Shield,
                title: 'Barber Profesional',
                desc: 'Tim barber berpengalaman dengan sertifikasi. Hasil potong selalu maksimal.',
              },
              {
                icon: Timer,
                title: 'Tepat Waktu',
                desc: 'Sistem slot yang rapi memastikan kamu dilayani tepat waktu.',
              },
            ].map((item) => (
              <Card key={item.title} className="border-0 shadow-md hover:shadow-lg transition-shadow">
                <CardContent className="p-6 text-center space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
                    <item.icon className="h-6 w-6 text-amber-600" />
                  </div>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Services Preview */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold">Layanan Kami</h2>
            <Button asChild variant="ghost" className="text-amber-600">
              <Link href="/services">Lihat Semua <ChevronRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {services.slice(0, 4).map((service) => (
              <Card key={service.id} className="group hover:shadow-lg transition-all duration-300 overflow-hidden">
                <div className="h-40 bg-gradient-to-br from-amber-100 to-amber-50 flex items-center justify-center">
                  <Scissors className="h-12 w-12 text-amber-600/30 group-hover:text-amber-600/60 transition-colors" />
                </div>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <h3 className="font-semibold">{service.name}</h3>
                    {service.category && (
                      <Badge variant="secondary" className="text-xs">{service.category}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{service.description}</p>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-lg font-bold text-amber-600">{formatPrice(service.price)}</span>
                    <span className="text-xs text-muted-foreground flex items-center">
                      <Clock className="mr-1 h-3 w-3" />{service.duration_min} menit
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Barbers Preview */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold">Tim Barber</h2>
            <Button asChild variant="ghost" className="text-amber-600">
              <Link href="/barbers">Lihat Semua <ChevronRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {barbers.slice(0, 3).map((barber) => (
              <Card key={barber.id} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-6 flex flex-col items-center text-center space-y-3">
                  <Avatar className="h-24 w-24">
                    <AvatarFallback className="bg-amber-100 text-amber-800 text-2xl font-bold">
                      {barber.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <h3 className="text-lg font-semibold">{barber.name}</h3>
                  <p className="text-sm text-muted-foreground">{barber.bio || 'Barber profesional'}</p>
                  <div className="flex items-center gap-1 text-amber-500">
                    <Star className="h-4 w-4 fill-current" />
                    <span className="text-sm font-medium">
                      {barber.avg_rating?.toFixed(1) || '0.0'} ({barber.total_reviews || 0})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {(barber.specialities || []).slice(0, 3).map((s: string) => (
                      <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-8">Kata Pelanggan</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.map((review) => (
                <Card key={review.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs bg-amber-100 text-amber-800">
                          {review.users?.full_name?.[0] || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{review.users?.full_name || 'Anonymous'}</p>
                        <div className="flex text-amber-500">
                          {Array.from({ length: review.rating }).map((_, i) => (
                            <Star key={i} className="h-3 w-3 fill-current" />
                          ))}
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{review.comment}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="py-20 bg-gradient-to-r from-amber-600 to-amber-700 text-white">
        <div className="container mx-auto px-4 text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-bold">Siap Tampil Keren?</h2>
          <p className="text-amber-100 max-w-md mx-auto">
            Booking sekarang dan rasakan pengalaman barbershop premium.
          </p>
          <Button asChild size="lg" className="bg-white text-amber-700 hover:bg-amber-50 text-base">
            <Link href="/book">
              <CalendarCheck className="mr-2 h-5 w-5" />
              Booking Sekarang
            </Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
