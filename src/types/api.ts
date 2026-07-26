/**
 * API request/response types
 */

import { Booking, BookingService, BarberSchedule, Review, Barber, User } from './database';

// Generic API Response Wrapper
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  } | null;
  meta?: {
    pagination?: {
      page: number;
      per_page: number;
      total: number;
    };
  };
}

// Error Response
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// Booking Request
export interface CreateBookingRequest {
  barber_id: string; // UUID or 'any' for auto-assign
  service_ids: string[]; // Array of service UUIDs
  start_time: string; // ISO 8601 datetime
  notes?: string;
}

export interface BookingResponse extends Booking {
  customer?: User;
  barber?: Barber;
  booking_services?: BookingService[];
}

/**
 * Booking as the list endpoints actually return it. Supabase names embedded
 * relations after the *table*, so the joins arrive as `users` / `barbers` /
 * `booking_services`, not `customer` / `barber`.
 */
export interface BookingWithRelations extends Booking {
  users?: Pick<User, 'full_name' | 'email' | 'phone' | 'avatar_url'> | null;
  barbers?: Pick<Barber, 'name' | 'photo_url'> | null;
  booking_services?: BookingService[];
  /** Only populated where the query selects it (e.g. /api/bookings/my) */
  reviews?: { id: string }[];
}

/** Barber row with its weekly schedule eager-loaded (/api/barbers). */
export interface BarberWithSchedules extends Barber {
  barber_schedules?: BarberSchedule[];
  /** Linked operator account. Only embedded for admin callers. */
  users?: Pick<User, 'id' | 'email' | 'full_name'> | null;
}

/** Review row joined with its author (/api/reviews). */
export interface ReviewWithCustomer extends Review {
  users?: Pick<User, 'full_name' | 'avatar_url'> | null;
}

/** Aggregate booking stats attached to each customer row. */
export interface CustomerStats {
  total_bookings: number;
  total_spend: number;
  completed: number;
}

/** Customer row plus aggregate booking stats (/api/admin/customers). */
export interface CustomerWithStats extends User {
  stats: CustomerStats;
}

// Service Request
export interface CreateServiceRequest {
  name: string;
  description?: string;
  price: number;
  duration_min: number;
  category?: string;
  image_url?: string;
}

export interface UpdateServiceRequest extends Partial<CreateServiceRequest> {
  is_active?: boolean;
}

// Barber Request
export interface CreateBarberRequest {
  name: string;
  bio?: string;
  specialities?: string[];
  schedules?: BarberScheduleInput[];
}

export interface UpdateBarberRequest extends Partial<CreateBarberRequest> {
  is_active?: boolean;
}

export interface BarberScheduleInput {
  day_of_week: number; // 0-6
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  is_working: boolean;
}

// Auth Request
export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

// Review Request
export interface CreateReviewRequest {
  booking_id: string;
  rating: number; // 1-5
  comment?: string;
  photo_urls?: string[];
}

// Slot availability query
export interface SlotAvailabilityQuery {
  date: string; // YYYY-MM-DD
  barber_id?: string; // optional, if 'any' then show all barbers
  service_ids: string[]; // required
}

export interface SlotAvailability {
  date: string;
  slots: {
    barber_id: string;
    barber_name: string;
    available_times: string[]; // HH:MM format
  }[];
}

// Admin Dashboard — GET /api/admin/dashboard
export interface AdminDashboardResponse {
  todayBookings: number;
  todayRevenue: number;
  pendingBookings: number;
  completedToday: number;
  totalCustomers: number;
  totalBookings: number;
  recentBookings: BookingWithRelations[];
}

// Revenue Report
export interface RevenueReportQuery {
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  groupBy?: 'day' | 'week' | 'month';
  barber_id?: string;
  service_id?: string;
}

export interface RevenueChartPoint {
  /** Bucket key: YYYY-MM-DD for daily/weekly, YYYY-MM for monthly */
  date: string;
  revenue: number;
  bookings: number;
}

export interface RevenueByService {
  name: string;
  revenue: number;
  count: number;
}

export interface RevenueByBarber {
  barber_id: string;
  name: string;
  revenue: number;
  count: number;
}

/** GET /api/admin/reports/revenue */
export interface RevenueReportResponse {
  period: 'daily' | 'weekly' | 'monthly';
  from: string;
  to: string;
  totalRevenue: number;
  totalBookings: number;
  chartData: RevenueChartPoint[];
  topServices: RevenueByService[];
  topBarbers: RevenueByBarber[];
}
