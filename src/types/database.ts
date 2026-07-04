// Database types matching the Supabase schema

export type UserRole = 'customer' | 'barber' | 'admin';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type NotificationChannel = 'whatsapp' | 'email' | 'push';
export type NotificationStatus = 'sent' | 'failed' | 'pending';

export interface User {
  id: string;
  auth_id: string;
  email: string;
  phone: string | null;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Barber {
  id: string;
  user_id: string | null;
  name: string;
  bio: string | null;
  specialities: string[];
  photo_url: string | null;
  is_active: boolean;
  avg_rating: number;
  total_reviews: number;
  created_at: string;
  updated_at: string;
}

export interface BarberSchedule {
  id: string;
  barber_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_working: boolean;
}

export interface BarberTimeOff {
  id: string;
  barber_id: string;
  date: string;
  reason: string | null;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_min: number;
  category: string | null;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ShopSettings {
  id: string;
  shop_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  buffer_time_min: number;
  mon_open: string | null; mon_close: string | null; mon_is_open: boolean;
  tue_open: string | null; tue_close: string | null; tue_is_open: boolean;
  wed_open: string | null; wed_close: string | null; wed_is_open: boolean;
  thu_open: string | null; thu_close: string | null; thu_is_open: boolean;
  fri_open: string | null; fri_close: string | null; fri_is_open: boolean;
  sat_open: string | null; sat_close: string | null; sat_is_open: boolean;
  sun_open: string | null; sun_close: string | null; sun_is_open: boolean;
  updated_at: string;
}

export interface Booking {
  id: string;
  booking_number: string;
  customer_id: string;
  barber_id: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  total_price: number;
  total_duration: number;
  notes: string | null;
  cancel_reason: string | null;
  cancelled_by: string | null;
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
  service_id: string | null;
  service_name: string;
  price: number;
  duration: number;
}

export interface Review {
  id: string;
  booking_id: string;
  customer_id: string;
  barber_id: string;
  rating: number;
  comment: string | null;
  photo_urls: string[];
  is_visible: boolean;
  created_at: string;
}

export interface NotificationLog {
  id: string;
  booking_id: string | null;
  recipient_id: string | null;
  channel: NotificationChannel;
  type: string;
  status: NotificationStatus;
  payload: Record<string, unknown>;
  sent_at: string;
}

// Joined types for API responses
export interface BookingWithDetails extends Booking {
  customer?: User;
  barber?: Barber;
  services?: BookingService[];
  review?: Review | null;
}

export interface BarberWithSchedule extends Barber {
  schedules?: BarberSchedule[];
  reviews?: Review[];
}

export interface DashboardStats {
  todayBookings: number;
  todayRevenue: number;
  pendingBookings: number;
  completedToday: number;
  totalCustomers: number;
  totalBookings: number;
}

// API response format
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string; details?: Record<string, unknown> } | null;
  meta?: { page?: number; per_page?: number; total?: number };
}

// Day helpers
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
