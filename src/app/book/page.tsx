'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Calendar } from '@/components/ui/calendar';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import {
  Scissors, Check, Star, Clock, ArrowLeft, ArrowRight, Loader2, CalendarCheck, Users,
} from 'lucide-react';
import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { Service, Booking } from '@/types/database';
import type { BarberWithSchedules, SlotAvailability } from '@/types/api';
import { toast } from 'sonner';
import { format, addDays, isBefore, startOfDay } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

const STEPS = ['Layanan', 'Barber', 'Jadwal', 'Konfirmasi'];

function BookingFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [step, setStep] = useState(0);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<BarberWithSchedules[]>([]);
  // Prefilled from ?service=/?barber= on first render — deriving this in an
  // effect would setState during mount and cascade an extra render.
  const [selectedServices, setSelectedServices] = useState<string[]>(() => {
    const serviceId = searchParams.get('service');
    return serviceId ? [serviceId] : [];
  });
  const [selectedBarber, setSelectedBarber] = useState<string>(
    () => searchParams.get('barber') ?? ''
  );
  const [anyBarber, setAnyBarber] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<SlotAvailability['slots']>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load data
  useEffect(() => {
    apiFetch<Service[]>('/api/services').then((r) => r.data && setServices(r.data));
    apiFetch<BarberWithSchedules[]>('/api/barbers').then((r) => r.data && setBarbers(r.data));
  }, []);

  // Fetch available slots when date or barber changes
  const fetchSlots = useCallback(async () => {
    if (!selectedDate || selectedServices.length === 0) return;

    setLoadingSlots(true);
    setSelectedTime('');
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const barberId = anyBarber ? '' : selectedBarber;
    const url = `/api/slots/available?date=${dateStr}&service_ids=${selectedServices.join(',')}&barber_id=${barberId}`;
    const res = await apiFetch<SlotAvailability>(url);
    setSlots(res.data?.slots ?? []);
    setLoadingSlots(false);
  }, [selectedDate, selectedBarber, selectedServices, anyBarber]);

  useEffect(() => {
    if (step !== 2 || !selectedDate) return;
    void (async () => {
      await fetchSlots();
    })();
  }, [step, selectedDate, fetchSlots]);

  const selectedServiceData = services.filter((s) => selectedServices.includes(s.id));
  const totalPrice = selectedServiceData.reduce((sum, s) => sum + Number(s.price), 0);
  const totalDuration = selectedServiceData.reduce((sum, s) => sum + s.duration_min, 0);
  const selectedBarberData = barbers.find((b) => b.id === selectedBarber);

  const canNext = () => {
    if (step === 0) return selectedServices.length > 0;
    if (step === 1) return selectedBarber || anyBarber;
    if (step === 2) return selectedTime && selectedDate;
    return true;
  };

  // For "any barber": pick the first barber that has the selected time
  const resolveBarber = () => {
    if (!anyBarber) return selectedBarber;
    for (const s of slots) {
      if (s.available_times.includes(selectedTime)) return s.barber_id;
    }
    return '';
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    const barberId = resolveBarber();
    if (!barberId) {
      toast.error('Barber tidak ditemukan');
      setSubmitting(false);
      return;
    }

    const startTime = `${format(selectedDate!, 'yyyy-MM-dd')}T${selectedTime}:00+07:00`;

    const res = await apiFetch<Booking>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        barber_id: barberId,
        service_ids: selectedServices,
        start_time: startTime,
        notes: notes || undefined,
      }),
    });

    if (res.success && res.data) {
      toast.success('Booking berhasil!');
      router.push(`/book/success?id=${res.data.id}`);
    } else {
      toast.error(res.error?.message || 'Gagal membuat booking');
    }
    setSubmitting(false);
  };

  const toggleService = (id: string) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  // All available times merged (for "any barber")
  const allTimes = anyBarber
    ? [...new Set(slots.flatMap((s) => s.available_times))].sort()
    : slots.find((s) => s.barber_id === selectedBarber)?.available_times || [];

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />

      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        {/* Stepper */}
        <div className="flex items-center justify-center mb-8">
          {STEPS.map((label, i) => (
            <div key={label} className="flex items-center">
              <div className={`flex items-center gap-2 ${i <= step ? 'text-amber-600' : 'text-muted-foreground'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                  i < step ? 'bg-amber-600 text-white' : i === step ? 'border-2 border-amber-600 text-amber-600' : 'border-2 border-muted-foreground/30'
                }`}>
                  {i < step ? <Check className="h-4 w-4" /> : i + 1}
                </div>
                <span className="hidden sm:inline text-sm font-medium">{label}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`w-8 sm:w-16 h-0.5 mx-2 ${i < step ? 'bg-amber-600' : 'bg-muted-foreground/20'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step 0: Services */}
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Pilih Layanan</h2>
            <p className="text-muted-foreground">Kamu bisa pilih lebih dari satu layanan</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {services.map((service) => {
                const selected = selectedServices.includes(service.id);
                return (
                  <Card
                    key={service.id}
                    className={`cursor-pointer transition-all ${selected ? 'ring-2 ring-amber-600 bg-amber-50' : 'hover:shadow-md'}`}
                    onClick={() => toggleService(service.id)}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${selected ? 'bg-amber-600 text-white' : 'bg-muted'}`}>
                        {selected ? <Check className="h-5 w-5" /> : <Scissors className="h-5 w-5 text-muted-foreground" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold">{service.name}</h3>
                          {service.category && <Badge variant="outline" className="text-xs">{service.category}</Badge>}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span className="font-medium text-amber-600">{formatPrice(service.price)}</span>
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{service.duration_min} mnt</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            {selectedServices.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center justify-between">
                <div>
                  <span className="text-sm text-muted-foreground">{selectedServices.length} layanan dipilih</span>
                  <p className="font-semibold text-amber-800">{formatPrice(totalPrice)} · {totalDuration} menit</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 1: Barber */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Pilih Barber</h2>
            <p className="text-muted-foreground">Pilih barber favorit atau biarkan kami pilihkan</p>

            {/* Any Barber Option */}
            <Card
              className={`cursor-pointer transition-all ${anyBarber ? 'ring-2 ring-amber-600 bg-amber-50' : 'hover:shadow-md'}`}
              onClick={() => { setAnyBarber(true); setSelectedBarber(''); }}
            >
              <CardContent className="p-4 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${anyBarber ? 'bg-amber-600 text-white' : 'bg-muted'}`}>
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Barber Mana Saja</h3>
                  <p className="text-sm text-muted-foreground">Kami pilihkan barber yang tersedia</p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {barbers.map((barber) => {
                const selected = !anyBarber && selectedBarber === barber.id;
                return (
                  <Card
                    key={barber.id}
                    className={`cursor-pointer transition-all ${selected ? 'ring-2 ring-amber-600 bg-amber-50' : 'hover:shadow-md'}`}
                    onClick={() => { setSelectedBarber(barber.id); setAnyBarber(false); }}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <Avatar className="h-14 w-14">
                        {barber.photo_url && (
                          <AvatarImage src={barber.photo_url} alt={barber.name} className="object-cover" />
                        )}
                        <AvatarFallback className={`text-lg font-bold ${selected ? 'bg-amber-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
                          {barber.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <h3 className="font-semibold">{barber.name}</h3>
                        <div className="flex items-center gap-1 text-amber-500 text-sm">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {barber.avg_rating?.toFixed(1) || '0.0'} ({barber.total_reviews || 0})
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(barber.specialities || []).slice(0, 2).map((s: string) => (
                            <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Schedule */}
        {step === 2 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Pilih Jadwal</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Calendar */}
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-3">Pilih Tanggal</h3>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={(date) => isBefore(date, startOfDay(new Date())) || isBefore(addDays(new Date(), 30), date)}
                    className="rounded-md border"
                  />
                </CardContent>
              </Card>

              {/* Time Slots */}
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-3">
                    Pilih Waktu
                    {selectedDate && (
                      <span className="text-sm font-normal text-muted-foreground ml-2">
                        {format(selectedDate, 'dd MMMM yyyy', { locale: localeId })}
                      </span>
                    )}
                  </h3>
                  {!selectedDate ? (
                    <p className="text-sm text-muted-foreground py-8 text-center">Pilih tanggal dulu</p>
                  ) : loadingSlots ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
                    </div>
                  ) : allTimes.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-8 text-center">
                      Tidak ada slot tersedia pada tanggal ini
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-80 overflow-y-auto">
                      {allTimes.map((time: string) => (
                        <Button
                          key={time}
                          variant={selectedTime === time ? 'default' : 'outline'}
                          size="sm"
                          className={selectedTime === time ? 'bg-amber-600 hover:bg-amber-700' : ''}
                          onClick={() => setSelectedTime(time)}
                        >
                          {time}
                        </Button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation */}
        {step === 3 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Konfirmasi Booking</h2>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Layanan</h3>
                  {selectedServiceData.map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-1">
                      <span>{s.name}</span>
                      <span className="text-sm text-muted-foreground">{formatPrice(s.price)}</span>
                    </div>
                  ))}
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="text-amber-600">{formatPrice(totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Durasi</span>
                  <span>{totalDuration} menit</span>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">Barber</h3>
                    <p className="font-medium">
                      {anyBarber ? 'Barber Mana Saja' : selectedBarberData?.name || '-'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">Jadwal</h3>
                    <p className="font-medium">
                      {selectedDate && format(selectedDate, 'dd MMM yyyy', { locale: localeId })} · {selectedTime}
                    </p>
                  </div>
                </div>
                <Separator />
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Catatan (opsional)</h3>
                  <Textarea
                    placeholder="Ada request khusus? Tulis di sini..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8">
          <Button
            variant="outline"
            onClick={() => setStep((s) => s - 1)}
            disabled={step === 0}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
          </Button>

          {step < 3 ? (
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => setStep((s) => s + 1)}
              disabled={!canNext()}
            >
              Lanjut <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memproses...</>
              ) : (
                <><CalendarCheck className="mr-2 h-4 w-4" /> Konfirmasi Booking</>
              )}
            </Button>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense>
      <BookingFlow />
    </Suspense>
  );
}
