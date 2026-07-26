/**
 * Centralized database entity types
 * Keep this in sync with Supabase schema
 */

export interface User {
  id: string;
  /** Supabase auth.users id — used for session ↔ profile join */
  auth_id: string;
  email: string;
  phone?: string | null;
  full_name: string;
  avatar_url?: string | null;
  role: 'customer' | 'barber' | 'admin';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Barber {
  id: string;
  user_id: string;
  name: string;
  bio?: string;
  specialities: string[];
  photo_url?: string;
  is_active: boolean;
  avg_rating: number;
  total_reviews: number;
  barber_schedules?: BarberSchedule[];
  created_at: string;
  updated_at: string;
}

export interface BarberSchedule {
  id: string;
  barber_id: string;
  day_of_week: number; // 0-6 (Sunday-Saturday)
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  is_working: boolean;
}

export interface BarberTimeOff {
  id: string;
  barber_id: string;
  date: string; // YYYY-MM-DD
  reason?: string;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  price: number;
  duration_min: number;
  category?: string;
  image_url?: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface Booking {
  id: string;
  booking_number: string;
  customer_id: string;
  barber_id: string;
  start_time: string; // ISO 8601 timestamp
  end_time: string; // ISO 8601 timestamp
  status: BookingStatus;
  total_price: number;
  total_duration: number; // minutes
  notes?: string;
  cancel_reason?: string;
  cancelled_by?: string;
  reschedule_count: number;
  reminder_h1_sent: boolean;
  reminder_2h_sent: boolean;
  review_sent: boolean;
  created_at: string;
  updated_at: string;
}

export interface BookingService {
  id: string;
  booking_id: string;
  service_id: string;
  /** Name snapshot taken at booking time — services can be renamed later */
  service_name: string;
  price: number;
  duration: number; // minutes
  service?: Service; // eager loaded
}

export interface Review {
  id: string;
  booking_id: string;
  customer_id: string;
  barber_id: string;
  rating: number; // 1-5
  comment?: string;
  photo_urls?: string[];
  is_visible: boolean;
  created_at: string;
}

export interface ShopSettings {
  id: string;
  shop_name: string;
  address?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  buffer_time_min: number;
  // Operating hours - key format: '{day}_open', '{day}_close', '{day}_is_open'
  mon_open?: string;
  mon_close?: string;
  mon_is_open: boolean;
  tue_open?: string;
  tue_close?: string;
  tue_is_open: boolean;
  wed_open?: string;
  wed_close?: string;
  wed_is_open: boolean;
  thu_open?: string;
  thu_close?: string;
  thu_is_open: boolean;
  fri_open?: string;
  fri_close?: string;
  fri_is_open: boolean;
  sat_open?: string;
  sat_close?: string;
  sat_is_open: boolean;
  sun_open?: string;
  sun_close?: string;
  sun_is_open: boolean;
  updated_at: string;
}

export interface NotificationLog {
  id: string;
  booking_id?: string;
  recipient_id: string;
  channel: 'whatsapp' | 'email' | 'push';
  type: string; // 'booking_confirmed', 'reminder_h1', etc.
  status: 'sent' | 'failed' | 'pending';
  payload: Record<string, unknown>;
  sent_at: string;
}
