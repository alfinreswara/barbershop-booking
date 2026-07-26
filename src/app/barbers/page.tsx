'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Star, CalendarCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import type { BarberWithSchedules } from '@/types/api';

const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function BarbersPage() {
  const [barbers, setBarbers] = useState<BarberWithSchedules[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<BarberWithSchedules[]>('/api/barbers').then((r) => {
      if (r.data) setBarbers(r.data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <section className="bg-gradient-to-br from-stone-900 to-stone-800 text-white py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold">Tim Barber Kami</h1>
          <p className="text-stone-300 mt-2">Barber profesional siap melayani kamu</p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 flex-1">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-8 space-y-4">
                  <div className="mx-auto w-28 h-28 rounded-full bg-muted" />
                  <div className="h-6 bg-muted rounded w-1/2 mx-auto" />
                  <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {barbers.map((barber) => {
              const workDays = (barber.barber_schedules || [])
                .filter((s) => s.is_working)
                .sort((a, b) => a.day_of_week - b.day_of_week);

              return (
                <Card key={barber.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
                    <Avatar className="h-28 w-28">
                      {barber.photo_url && (
                        <AvatarImage src={barber.photo_url} alt={barber.name} className="object-cover" />
                      )}
                      <AvatarFallback className="bg-amber-100 text-amber-800 text-3xl font-bold">
                        {barber.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="text-xl font-semibold">{barber.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{barber.bio || 'Barber profesional'}</p>
                    </div>

                    <div className="flex items-center gap-1 text-amber-500">
                      <Star className="h-5 w-5 fill-current" />
                      <span className="font-semibold">
                        {barber.avg_rating?.toFixed(1) || '0.0'}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        ({barber.total_reviews || 0} ulasan)
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 justify-center">
                      {(barber.specialities || []).map((s: string) => (
                        <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                      ))}
                    </div>

                    {workDays.length > 0 && (
                      <div className="text-xs text-muted-foreground space-y-0.5 w-full">
                        <p className="font-medium text-foreground mb-1">Jadwal:</p>
                        {workDays.map((s) => (
                          <p key={s.day_of_week}>
                            {dayNames[s.day_of_week]}: {s.start_time?.slice(0, 5)} - {s.end_time?.slice(0, 5)}
                          </p>
                        ))}
                      </div>
                    )}

                    <Button asChild className="w-full bg-amber-600 hover:bg-amber-700 mt-2">
                      <Link href={`/book?barber=${barber.id}`}>
                        <CalendarCheck className="mr-2 h-4 w-4" /> Booking dengan {barber.name.split(' ')[0]}
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
