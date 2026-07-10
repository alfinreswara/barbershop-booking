/**
 * API request/response types
 */

import { Booking, BookingService, Review, Service, Barber, User } from './database';

// Generic API Response Wrapper
export interface ApiResponse<T = any> {
  success: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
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
  details?: Record<string, any>;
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

// Admin Dashboard
export interface AdminDashboardResponse {
  todayBookings: number;
  todayRevenue: number;
  pendingBookings: number;
  totalCustomers: number;
  recentBookings: BookingResponse[];
}

// Revenue Report
export interface RevenueReportQuery {
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  groupBy?: 'day' | 'week' | 'month';
  barber_id?: string;
  service_id?: string;
}

export interface RevenueReportItem {
  period: string;
  total_revenue: number;
  total_bookings: number;
  avg_booking_value: number;
  breakdown?: {
    service_id: string;
    service_name: string;
    revenue: number;
    count: number;
  }[];
}
