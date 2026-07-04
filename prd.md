# Product Requirements Document (PRD)
## Barbershop Booking Application
**Version:** 1.0.0  
**Status:** Draft  
**Created:** July 2026  
**Author:** Product Team  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Overview](#2-product-overview)
3. [Goals & Success Metrics](#3-goals--success-metrics)
4. [User Personas](#4-user-personas)
5. [User Stories](#5-user-stories)
6. [Functional Requirements](#6-functional-requirements)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Tech Stack](#8-tech-stack)
9. [System Architecture](#9-system-architecture)
10. [Database Schema](#10-database-schema)
11. [API Design](#11-api-design)
12. [UI/UX Requirements](#12-uiux-requirements)
13. [Automation & Integrations (n8n)](#13-automation--integrations-n8n)
14. [Security Requirements](#14-security-requirements)
15. [Release Milestones](#15-release-milestones)
16. [Out of Scope](#16-out-of-scope)
17. [Glossary](#17-glossary)

---

## 1. Executive Summary

Barbershop Booking Application adalah platform pemesanan jadwal barbershop berbasis web yang memungkinkan pelanggan memesan slot layanan secara online, memilih barber pilihan, dan menerima konfirmasi serta pengingat otomatis. Pemilik barbershop dapat mengelola jadwal, barber, layanan, dan operasional melalui dashboard admin terpusat.

Aplikasi ini dibangun dengan standar industri modern menggunakan Next.js, Supabase, dan otomasi via n8n untuk memastikan pengalaman pengguna yang mulus, notifikasi real-time, dan manajemen operasional yang efisien.

---

## 2. Product Overview

### 2.1 Problem Statement

Barbershop konvensional masih mengandalkan walk-in dan pemesanan via telepon/WhatsApp manual yang:
- Menyebabkan antrean panjang dan waktu tunggu yang tidak pasti.
- Membebani staf admin untuk mengelola jadwal secara manual.
- Berisiko double booking dan konflik jadwal.
- Tidak memberikan visibilitas jadwal kepada pelanggan secara real-time.

### 2.2 Solution

Platform booking online yang menyediakan:
- **Pelanggan:** Booking kapan saja, lihat ketersediaan real-time, pilih barber, kelola reservasi.
- **Barber:** Lihat jadwal harian, update status booking.
- **Admin/Owner:** Dashboard lengkap untuk manajemen bisnis, laporan, dan konfigurasi.

### 2.3 Product Scope

| Komponen | Deskripsi |
|---|---|
| Web App (Customer) | Landing page, katalog layanan, flow booking, profil pelanggan |
| Web App (Admin) | Dashboard manajemen booking, barber, layanan, laporan |
| Automation Layer | n8n workflow untuk notifikasi, reminder, dan integrasi eksternal |
| API Layer | REST API via Next.js API Routes |
| Database | Supabase (PostgreSQL) |

---

## 3. Goals & Success Metrics

### 3.1 Business Goals

- Meningkatkan jumlah booking hingga **40%** dalam 3 bulan pertama.
- Mengurangi no-show rate hingga **< 10%** dengan sistem reminder otomatis.
- Mengurangi waktu admin mengelola jadwal hingga **60%**.
- Meningkatkan kepuasan pelanggan dengan rating rata-rata **≥ 4.5/5**.

### 3.2 Key Performance Indicators (KPI)

| KPI | Target | Timeframe |
|---|---|---|
| Booking Conversion Rate | ≥ 60% (dari page visit ke booking selesai) | 3 bulan |
| No-Show Rate | ≤ 10% | 3 bulan |
| Average Booking Time | ≤ 3 menit | Launch |
| System Uptime | ≥ 99.5% | Ongoing |
| Page Load Time | ≤ 2 detik (LCP) | Launch |
| Notification Delivery Rate | ≥ 98% | Launch |
| Customer Return Rate | ≥ 40% dalam 30 hari | 30 hari |

### 3.3 Success Criteria

- 100% booking tersimpan ke database tanpa error.
- Notifikasi WhatsApp/Email terkirim dalam ≤ 30 detik setelah booking.
- Tidak ada double booking pada slot + barber yang sama.
- Admin dapat melihat laporan harian, mingguan, dan bulanan.

---

## 4. User Personas

### 4.1 Persona 1 — Pelanggan (Customer)

**Nama:** Rizki, 24 tahun  
**Profesi:** Karyawan swasta  
**Behavior:**
- Aktif di smartphone, familiar dengan aplikasi booking online.
- Tidak suka antre lama, lebih suka kepastian waktu.
- Sering cek Instagram barbershop sebelum datang.

**Pain Points:**
- Sering datang ke barbershop tapi harus antre 1–2 jam.
- Tidak bisa booking via telepon karena sibuk saat jam kerja.
- Lupa jadwal potong dan tidak ada pengingat.

**Goals:**
- Booking di waktu luang (malam hari, akhir pekan).
- Pilih barber favorit.
- Mendapat reminder sebelum jadwal tiba.

---

### 4.2 Persona 2 — Barber

**Nama:** Fajar, 28 tahun  
**Profesi:** Barber profesional  
**Behavior:**
- Menggunakan smartphone untuk cek jadwal harian.
- Tidak terlalu tech-savvy, butuh UI yang simpel.

**Pain Points:**
- Sering tidak tahu jadwal hari ini secara real-time.
- Booking mendadak dari pelanggan mengganggu sesi yang sedang berjalan.
- Sulit koordinasi dengan rekan barber soal slot kosong.

**Goals:**
- Lihat jadwal harian di awal hari.
- Dapat notifikasi saat ada booking baru.
- Tandai booking selesai dengan mudah.

---

### 4.3 Persona 3 — Admin / Owner

**Nama:** Dimas, 35 tahun  
**Profesi:** Pemilik barbershop  
**Behavior:**
- Memantau bisnis dari smartphone dan laptop.
- Butuh laporan cepat tanpa harus hitung manual.

**Pain Points:**
- Susah tracking pendapatan harian.
- Tidak tahu barber mana yang paling produktif.
- Pelanggan sering komplain soal antrean tidak terorganisir.

**Goals:**
- Dashboard real-time untuk monitor booking dan pendapatan.
- Manajemen jadwal barber yang fleksibel.
- Laporan performa bisnis mingguan/bulanan.

---

## 5. User Stories

### 5.1 Customer Stories

| ID | User Story | Priority |
|---|---|---|
| C-01 | Sebagai pelanggan, saya ingin melihat daftar layanan beserta harga dan durasi agar saya bisa memilih sesuai kebutuhan. | High |
| C-02 | Sebagai pelanggan, saya ingin melihat barber yang tersedia beserta profil dan spesialisasinya. | High |
| C-03 | Sebagai pelanggan, saya ingin memilih tanggal, jam, dan barber saat booking agar jadwal sesuai preferensi saya. | High |
| C-04 | Sebagai pelanggan, saya ingin melihat slot yang tersedia secara real-time agar tidak terjadi double booking. | High |
| C-05 | Sebagai pelanggan, saya ingin menerima konfirmasi booking via WhatsApp/Email setelah booking berhasil. | High |
| C-06 | Sebagai pelanggan, saya ingin mendapat reminder H-1 dan H-2 jam sebelum jadwal agar saya tidak lupa. | High |
| C-07 | Sebagai pelanggan, saya ingin bisa login dan melihat riwayat booking saya. | High |
| C-08 | Sebagai pelanggan, saya ingin bisa cancel atau reschedule booking minimal 2 jam sebelum jadwal. | Medium |
| C-09 | Sebagai pelanggan, saya ingin memberikan rating dan review setelah sesi selesai. | Medium |
| C-10 | Sebagai pelanggan, saya ingin melihat estimasi waktu tunggu jika datang walk-in. | Low |

### 5.2 Barber Stories

| ID | User Story | Priority |
|---|---|---|
| B-01 | Sebagai barber, saya ingin melihat jadwal booking saya hari ini dalam tampilan yang jelas. | High |
| B-02 | Sebagai barber, saya ingin mendapat notifikasi saat ada booking baru di slot saya. | High |
| B-03 | Sebagai barber, saya ingin menandai booking sebagai "sedang dikerjakan" dan "selesai". | High |
| B-04 | Sebagai barber, saya ingin mengatur hari libur dan jam tidak tersedia saya. | Medium |
| B-05 | Sebagai barber, saya ingin melihat riwayat booking dan total pelanggan yang sudah saya layani. | Low |

### 5.3 Admin Stories

| ID | User Story | Priority |
|---|---|---|
| A-01 | Sebagai admin, saya ingin melihat semua booking hari ini di dashboard secara real-time. | High |
| A-02 | Sebagai admin, saya ingin bisa menambah, edit, dan nonaktifkan layanan. | High |
| A-03 | Sebagai admin, saya ingin mengelola profil barber (tambah, edit, nonaktifkan). | High |
| A-04 | Sebagai admin, saya ingin mengatur jam operasional barbershop per hari. | High |
| A-05 | Sebagai admin, saya ingin bisa override atau cancel booking pelanggan jika diperlukan. | High |
| A-06 | Sebagai admin, saya ingin melihat laporan pendapatan harian, mingguan, dan bulanan. | High |
| A-07 | Sebagai admin, saya ingin melihat barber mana yang paling banyak melayani pelanggan. | Medium |
| A-08 | Sebagai admin, saya ingin mengatur jeda waktu (buffer) antar booking otomatis. | Medium |
| A-09 | Sebagai admin, saya ingin mengekspor data booking ke Excel/CSV. | Medium |
| A-10 | Sebagai admin, saya ingin melihat daftar pelanggan dan riwayat kunjungan mereka. | Medium |

---

## 6. Functional Requirements

### 6.1 Modul Autentikasi

**FR-AUTH-01:** Sistem harus mendukung registrasi via email & password dan OAuth (Google).  
**FR-AUTH-02:** Sistem harus mendukung login berbasis role: `customer`, `barber`, `admin`.  
**FR-AUTH-03:** Sistem harus menyediakan fitur "Forgot Password" via email.  
**FR-AUTH-04:** Session harus expire setelah 7 hari tidak aktif.  
**FR-AUTH-05:** Admin dapat menonaktifkan akun pengguna tanpa menghapus data historis.

---

### 6.2 Modul Layanan (Services)

**FR-SVC-01:** Admin dapat membuat layanan dengan atribut: nama, deskripsi, harga, durasi (menit), kategori, gambar, status (aktif/nonaktif).  
**FR-SVC-02:** Sistem harus menghitung slot yang tersedia berdasarkan durasi layanan yang dipilih.  
**FR-SVC-03:** Pelanggan dapat memilih lebih dari satu layanan dalam satu booking (combo booking).  
**FR-SVC-04:** Sistem harus menjumlahkan total durasi dan harga saat combo booking.  
**FR-SVC-05:** Layanan yang dinonaktifkan tidak muncul di halaman customer.

---

### 6.3 Modul Barber

**FR-BAR-01:** Admin dapat membuat profil barber dengan: nama, foto, bio, spesialisasi, status aktif.  
**FR-BAR-02:** Setiap barber memiliki jadwal mingguan (hari kerja + jam kerja).  
**FR-BAR-03:** Barber dapat mengatur tanggal tidak tersedia (cuti, libur mendadak).  
**FR-BAR-04:** Sistem harus hanya menampilkan barber yang aktif dan tersedia di tanggal yang dipilih pelanggan.  
**FR-BAR-05:** Pelanggan dapat memilih "Barber mana saja" untuk sistem auto-assign barber yang tersedia.

---

### 6.4 Modul Slot & Ketersediaan

**FR-SLOT-01:** Sistem harus generate slot waktu secara otomatis berdasarkan jam operasional dan durasi layanan.  
**FR-SLOT-02:** Slot yang sudah dibooking harus langsung ter-block secara real-time (tidak boleh ada double booking).  
**FR-SLOT-03:** Sistem harus menambahkan buffer time (default: 10 menit) antar booking yang dapat dikonfigurasi admin.  
**FR-SLOT-04:** Slot yang sudah melewati waktu saat ini tidak boleh bisa dipilih.  
**FR-SLOT-05:** Jika booking di-cancel, slot harus otomatis terbuka kembali.  
**FR-SLOT-06:** Sistem harus handle concurrent booking (race condition) — dua pelanggan tidak boleh bisa booking slot yang sama secara bersamaan.

---

### 6.5 Modul Booking

**FR-BOOK-01:** Flow booking terdiri dari 4 langkah: Pilih Layanan → Pilih Barber → Pilih Waktu → Konfirmasi.  
**FR-BOOK-02:** Pelanggan harus login sebelum dapat menyelesaikan booking.  
**FR-BOOK-03:** Sistem harus menampilkan ringkasan booking (layanan, barber, waktu, total harga) sebelum konfirmasi final.  
**FR-BOOK-04:** Setelah booking dikonfirmasi, sistem harus membuat booking record dengan status awal `PENDING`.  
**FR-BOOK-05:** Admin dapat mengubah status booking menjadi `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, atau `CANCELLED`.  
**FR-BOOK-06:** Barber dapat mengubah status booking miliknya menjadi `IN_PROGRESS` dan `COMPLETED`.  
**FR-BOOK-07:** Pelanggan dapat cancel booking dengan status `PENDING` or `CONFIRMED` minimal 2 jam sebelum jadwal.  
**FR-BOOK-08:** Pelanggan dapat reschedule booking maksimal 1 kali per booking.  
**FR-BOOK-09:** Sistem harus menyimpan booking number unik yang bisa digunakan untuk tracking (format: `BB-YYYYMMDD-XXXX`).

**Status Booking State Machine:**
```
PENDING → CONFIRMED → IN_PROGRESS → COMPLETED
    ↓           ↓
CANCELLED   CANCELLED
```

---

### 6.6 Modul Notifikasi

**FR-NOTIF-01:** Notifikasi WhatsApp harus terkirim ke pelanggan saat booking berhasil dibuat.  
**FR-NOTIF-02:** Notifikasi WhatsApp/email harus terkirim ke barber yang bersangkutan saat booking baru masuk.  
**FR-NOTIF-03:** Notifikasi reminder harus terkirim ke pelanggan H-1 hari pukul 09.00.  
**FR-NOTIF-04:** Notifikasi reminder harus terkirim ke pelanggan 2 jam sebelum jadwal.  
**FR-NOTIF-05:** Notifikasi harus terkirim ke pelanggan jika booking di-cancel oleh admin.  
**FR-NOTIF-06:** Notifikasi harus terkirim ke pelanggan jika booking berhasil direschedule.  
**FR-NOTIF-07:** Setelah booking berstatus `COMPLETED`, sistem harus kirim pesan review request ke pelanggan setelah 1 jam.  
**FR-NOTIF-08:** Semua notifikasi harus tersimpan di log untuk audit.

---

### 6.7 Modul Review & Rating

**FR-REV-01:** Pelanggan hanya bisa memberikan review jika booking sudah berstatus `COMPLETED`.  
**FR-REV-02:** Review terdiri dari: rating bintang (1–5), komentar teks (opsional), dan foto (opsional, max 3 foto).  
**FR-REV-03:** Setiap booking hanya bisa diulas sekali.  
**FR-REV-04:** Admin dapat menyembunyikan review yang tidak pantas.  
**FR-REV-05:** Rating rata-rata barber ditampilkan di halaman pemilihan barber.  
**FR-REV-06:** Review yang ditampilkan di halaman publik hanya yang sudah diverifikasi (booking-nya benar-benar terjadi).

---

### 6.8 Modul Admin Dashboard

**FR-ADMIN-01:** Dashboard menampilkan: total booking hari ini, pendapatan hari ini, booking pending, dan booking selesai.  
**FR-ADMIN-02:** Admin dapat melihat kalender booking (harian, mingguan, bulanan) dengan filter per barber.  
**FR-ADMIN-03:** Admin dapat melihat laporan pendapatan dengan filter: periode, layanan, barber.  
**FR-ADMIN-04:** Admin dapat export data booking ke format CSV dan Excel.  
**FR-ADMIN-05:** Admin dapat mengatur jam operasional per hari (termasuk hari libur).  
**FR-ADMIN-06:** Admin dapat mengatur booking buffer time (menit).  
**FR-ADMIN-07:** Admin dapat melihat daftar pelanggan, histori kunjungan, dan total spend.  
**FR-ADMIN-08:** Admin mendapat notifikasi real-time saat ada booking baru masuk (via browser notification).

---

### 6.9 Modul Barber Dashboard

**FR-BAR-DASH-01:** Barber melihat jadwal hari ini dalam format timeline/list yang jelas.  
**FR-BAR-DASH-02:** Barber mendapat notifikasi push saat ada booking baru di slot mereka.  
**FR-BAR-DASH-03:** Barber dapat update status booking: mulai (IN_PROGRESS) dan selesai (COMPLETED).  
**FR-BAR-DASH-04:** Barber dapat mengatur hari tidak tersedia di kalender.  
**FR-BAR-DASH-05:** Barber dapat melihat statistik personal: total pelanggan, rating rata-rata, pendapatan (opsional).

---

## 7. Non-Functional Requirements

### 7.1 Performance

| Requirement | Target |
|---|---|
| Page Load Time (LCP) | ≤ 2 detik |
| Time to Interactive (TTI) | ≤ 3 detik |
| API Response Time (P95) | ≤ 500ms |
| Slot availability check | ≤ 200ms |
| Max concurrent users | ≥ 500 users |
| Database query time | ≤ 100ms (indexed queries) |

### 7.2 Availability & Reliability

- **Uptime:** ≥ 99.5% per bulan (SLA).
- **Backup database:** setiap 24 jam otomatis.
- **Recovery Point Objective (RPO):** ≤ 24 jam.
- **Recovery Time Objective (RTO):** ≤ 4 jam.

### 7.3 Scalability

- Arsitektur harus mampu scale horizontal (stateless API).
- Database harus menggunakan connection pooling (PgBouncer via Supabase).
- Aset statis harus menggunakan CDN.

### 7.4 Usability

- Aplikasi harus responsif (mobile-first) dan berfungsi pada layar mulai dari 320px.
- Flow booking harus bisa diselesaikan dalam ≤ 5 langkah.
- Semua pesan error harus jelas dan actionable.
- Mendukung bahasa Indonesia dan Inggris (i18n-ready).

### 7.5 Accessibility

- Memenuhi standar **WCAG 2.1 Level AA**.
- Semua gambar harus memiliki alt text.
- Form harus memiliki label yang jelas.
- Color contrast ratio ≥ 4.5:1 untuk teks normal.

### 7.6 SEO

- Semua halaman publik harus memiliki meta title, description, dan Open Graph tags.
- Halaman menggunakan SSR atau SSG untuk crawlability.
- URL harus clean dan human-readable.
- Sitemap XML harus ter-generate otomatis.

### 7.7 Browser & Device Support

| Platform | Target |
|---|---|
| Chrome | Versi 2 terakhir |
| Safari | Versi 2 terakhir |
| Firefox | Versi 2 terakhir |
| Mobile Chrome (Android) | Versi 2 terakhir |
| Mobile Safari (iOS) | Versi 2 terakhir |
| Minimum OS | Android 10+, iOS 14+ |

---

## 8. Tech Stack

### 8.1 Frontend

| Teknologi | Versi | Fungsi |
|---|---|---|
| Next.js | 14+ (App Router) | Framework utama |
| TypeScript | 5+ | Type safety |
| Tailwind CSS | 3+ | Styling |
| shadcn/ui | Latest | UI Components |
| Zustand | 4+ | State management |
| React Hook Form | 7+ | Form handling |
| Zod | 3+ | Schema validation |
| date-fns | 3+ | Date manipulation |
| SWR / TanStack Query | Latest | Data fetching & caching |

### 8.2 Backend

| Teknologi | Versi | Fungsi |
|---|---|---|
| Next.js API Routes | 14+ | REST API |
| Supabase | Latest | Database, Auth, Storage, Realtime |
| PostgreSQL | 15+ | Database engine (via Supabase) |
| Supabase Auth | Latest | Autentikasi & otorisasi |
| Supabase Realtime | Latest | Real-time slot updates |
| Supabase Storage | Latest | Upload foto profil & review |

### 8.3 Automation & Integration

| Teknologi | Fungsi |
|---|---|
| n8n (self-hosted) | Workflow automation |
| WhatsApp Business API (via Fonnte / WA.me API) | Notifikasi WhatsApp |
| Nodemailer / Resend | Notifikasi Email |
| Google Calendar API | Sinkronisasi jadwal (opsional) |

### 8.4 DevOps & Infrastructure

| Teknologi | Fungsi |
|---|---|
| Vercel | Hosting Next.js |
| Supabase Cloud | Database & backend services |
| Docker | Containerisasi n8n |
| GitHub Actions | CI/CD pipeline |
| Sentry | Error monitoring |
| Vercel Analytics | Performance monitoring |

---

## 9. System Architecture

### 9.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                         │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐  │
│  │  Customer    │  │  Barber       │  │  Admin       │  │
│  │  Web App     │  │  Dashboard    │  │  Dashboard   │  │
│  └──────┬───────┘  └───────┬───────┘  └──────┬───────┘  │
└─────────┼──────────────────┼─────────────────┼──────────┘
          │                  │                  │
          ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────┐
│                   NEXT.JS API LAYER                      │
│  ┌─────────────┐ ┌─────────────┐ ┌──────────────────┐  │
│  │  /api/auth  │ │  /api/book  │ │  /api/admin      │  │
│  │  /api/users │ │  /api/slots │ │  /api/reports    │  │
│  │  /api/barber│ │  /api/svc   │ │  /api/webhooks   │  │
│  └──────┬──────┘ └──────┬──────┘ └────────┬─────────┘  │
└─────────┼───────────────┼─────────────────┼────────────┘
          │               │                  │
          ▼               ▼                  ▼
┌─────────────────────────────────────────────────────────┐
│                    SUPABASE LAYER                        │
│  ┌───────────┐ ┌────────────┐ ┌────────────────────┐   │
│  │  Auth     │ │  Database  │ │  Realtime          │   │
│  │  (JWT)    │ │  (PG)      │ │  (WebSocket)       │   │
│  └───────────┘ └────────────┘ └────────────────────┘   │
│  ┌───────────┐                                          │
│  │  Storage  │                                          │
│  │  (Photos) │                                          │
└─────────────────────────┬───────────────────────────────┘
                          │ Webhook Trigger
                          ▼
┌─────────────────────────────────────────────────────────┐
│                   N8N AUTOMATION LAYER                   │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Workflow: Booking Created                          │ │
│  │  → Send WhatsApp (Pelanggan + Barber)              │ │
│  │  → Save to Google Sheets (opsional)                │ │
│  └────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Workflow: Booking Reminder (Scheduled)             │ │
│  │  → Check bookings due tomorrow (cron: 09.00)       │ │
│  │  → Send WhatsApp reminder H-1                      │ │
│  └────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Workflow: 2-Hour Reminder (Scheduled)              │ │
│  │  → Check bookings in 2 hours (cron: per 30 menit)  │ │
│  │  → Send WhatsApp reminder                          │ │
│  └────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Workflow: Review Request                           │ │
│  │  → Booking COMPLETED → wait 60 menit               │ │
│  │  → Send review request via WhatsApp                │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

### 9.2 Booking Flow Architecture

```
Customer                Next.js             Supabase              n8n
   │                      │                    │                    │
   │── Select Service ──►│                    │                    │
   │                      │── Check slots ──►│                    │
   │                      │◄─ Available ─────│                    │
   │◄── Show slots ───────│                    │                    │
   │                      │                    │                    │
   │── Select Slot ──────►│                    │                    │
   │── Confirm Booking ──►│                    │                    │
   │                      │── BEGIN TXN ──────►│                    │
   │                      │── Lock slot ──────►│                    │
   │                      │── Create booking ─►│                    │
   │                      │── COMMIT ─────────►│                    │
   │                      │                    │── Trigger webhook ─►│
   │                      │◄─ booking_id ──────│                    │
   │◄── Booking confirmed─│                    │                    │
   │                      │                    │    ┌──── Send WA (Customer)
   │                      │                    │    ├──── Send WA (Barber)
   │                      │                    │    └──── Schedule Reminders
```

---

## 10. Database Schema

### 10.1 Tabel: `users`

```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  phone         VARCHAR(20),
  full_name     VARCHAR(100) NOT NULL,
  avatar_url    TEXT,
  role          VARCHAR(20) NOT NULL DEFAULT 'customer' 
                CHECK (role IN ('customer', 'barber', 'admin')),
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.2 Tabel: `barbers`

```sql
CREATE TABLE barbers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  bio           TEXT,
  specialities  TEXT[],
  photo_url     TEXT,
  is_active     BOOLEAN DEFAULT TRUE,
  avg_rating    NUMERIC(3,2) DEFAULT 0,
  total_reviews INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.3 Tabel: `barber_schedules`

```sql
CREATE TABLE barber_schedules (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id     UUID REFERENCES barbers(id) ON DELETE CASCADE,
  day_of_week   SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  -- 0=Sunday, 1=Monday, ..., 6=Saturday
  start_time    TIME NOT NULL,
  end_time      TIME NOT NULL,
  is_working    BOOLEAN DEFAULT TRUE,
  UNIQUE (barber_id, day_of_week)
);
```

### 10.4 Tabel: `barber_time_off`

```sql
CREATE TABLE barber_time_off (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id     UUID REFERENCES barbers(id) ON DELETE CASCADE,
  date          DATE NOT NULL,
  reason        TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.5 Tabel: `services`

```sql
CREATE TABLE services (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  description   TEXT,
  price         NUMERIC(12,2) NOT NULL,
  duration_min  SMALLINT NOT NULL,
  category      VARCHAR(50),
  image_url     TEXT,
  is_active     BOOLEAN DEFAULT TRUE,
  sort_order    SMALLINT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.6 Tabel: `shop_settings`

```sql
CREATE TABLE shop_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_name       VARCHAR(100) NOT NULL,
  address         TEXT,
  phone           VARCHAR(20),
  email           VARCHAR(255),
  logo_url        TEXT,
  buffer_time_min SMALLINT DEFAULT 10,
  -- Operating hours per day
  mon_open        TIME, mon_close        TIME, mon_is_open BOOLEAN DEFAULT TRUE,
  tue_open        TIME, tue_close        TIME, tue_is_open BOOLEAN DEFAULT TRUE,
  wed_open        TIME, wed_close        TIME, wed_is_open BOOLEAN DEFAULT TRUE,
  thu_open        TIME, thu_close        TIME, thu_is_open BOOLEAN DEFAULT TRUE,
  fri_open        TIME, fri_close        TIME, fri_is_open BOOLEAN DEFAULT TRUE,
  sat_open        TIME, sat_close        TIME, sat_is_open BOOLEAN DEFAULT TRUE,
  sun_open        TIME, sun_close        TIME, sun_is_open BOOLEAN DEFAULT FALSE,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.7 Tabel: `bookings`

```sql
CREATE TABLE bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number  VARCHAR(20) UNIQUE NOT NULL,
  customer_id     UUID REFERENCES users(id),
  barber_id       UUID REFERENCES barbers(id),
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN (
                    'PENDING', 'CONFIRMED', 'IN_PROGRESS', 
                    'COMPLETED', 'CANCELLED', 'NO_SHOW'
                  )),
  total_price     NUMERIC(12,2) NOT NULL,
  total_duration  SMALLINT NOT NULL,
  notes           TEXT,
  cancel_reason   TEXT,
  cancelled_by    UUID REFERENCES users(id),
  reminder_h1_sent  BOOLEAN DEFAULT FALSE,
  reminder_2h_sent  BOOLEAN DEFAULT FALSE,
  review_sent       BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Prevent double booking: same barber cannot have overlapping bookings
CREATE UNIQUE INDEX idx_no_double_booking
  ON bookings (barber_id, start_time)
  WHERE status NOT IN ('CANCELLED', 'NO_SHOW');
```

### 10.8 Tabel: `booking_services`

```sql
CREATE TABLE booking_services (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID REFERENCES bookings(id) ON DELETE CASCADE,
  service_id  UUID REFERENCES services(id),
  price       NUMERIC(12,2) NOT NULL,
  duration    SMALLINT NOT NULL
);
```

### 10.9 Tabel: `reviews`

```sql
CREATE TABLE reviews (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id  UUID REFERENCES bookings(id) UNIQUE,
  customer_id UUID REFERENCES users(id),
  barber_id   UUID REFERENCES barbers(id),
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  photo_urls  TEXT[],
  is_visible  BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.10 Tabel: `notification_logs`

```sql
CREATE TABLE notification_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID REFERENCES bookings(id),
  recipient_id  UUID REFERENCES users(id),
  channel       VARCHAR(20) CHECK (channel IN ('whatsapp', 'email', 'push')),
  type          VARCHAR(50), -- 'booking_confirmed', 'reminder_h1', etc.
  status        VARCHAR(20) CHECK (status IN ('sent', 'failed', 'pending')),
  payload       JSONB,
  sent_at       TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.11 Indexes

```sql
-- Booking queries
CREATE INDEX idx_bookings_customer ON bookings(customer_id);
CREATE INDEX idx_bookings_barber ON bookings(barber_id);
CREATE INDEX idx_bookings_start_time ON bookings(start_time);
CREATE INDEX idx_bookings_status ON bookings(status);

-- Slot availability
CREATE INDEX idx_bookings_barber_date ON bookings(barber_id, DATE(start_time));

-- Reviews
CREATE INDEX idx_reviews_barber ON reviews(barber_id);
```

---

## 11. API Design

### 11.1 Base URL

```
Production: https://yourdomain.com/api
Development: http://localhost:3000/api
```

### 11.2 Authentication

Semua endpoint yang memerlukan autentikasi harus menyertakan header:
```
Authorization: Bearer <supabase_jwt_token>
```

### 11.3 Response Format

```json
{
  "success": true,
  "data": { ... },
  "error": null,
  "meta": {
    "page": 1,
    "per_page": 20,
    "total": 100
  }
}
```

### 11.4 Error Format

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "SLOT_NOT_AVAILABLE",
    "message": "Slot waktu yang dipilih sudah tidak tersedia.",
    "details": {}
  }
}
```

### 11.5 Endpoints

#### AUTH
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| POST | `/api/auth/register` | — | Registrasi customer baru |
| POST | `/api/auth/login` | — | Login |
| POST | `/api/auth/logout` | ✓ | Logout |
| POST | `/api/auth/forgot-password` | — | Request reset password |
| POST | `/api/auth/reset-password` | — | Reset password dengan token |

#### SERVICES
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| GET | `/api/services` | — | List semua layanan aktif |
| GET | `/api/services/:id` | — | Detail layanan |
| POST | `/api/services` | Admin | Buat layanan baru |
| PUT | `/api/services/:id` | Admin | Update layanan |
| DELETE | `/api/services/:id` | Admin | Nonaktifkan layanan |

#### BARBERS
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| GET | `/api/barbers` | — | List barber aktif |
| GET | `/api/barbers/:id` | — | Detail barber + jadwal |
| GET | `/api/barbers/:id/reviews` | — | Reviews barber |
| POST | `/api/barbers` | Admin | Tambah barber |
| PUT | `/api/barbers/:id` | Admin | Update barber |
| POST | `/api/barbers/:id/time-off` | Barber/Admin | Set hari tidak tersedia |

#### SLOTS
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| GET | `/api/slots/available` | — | Cek slot tersedia |

**Query Params untuk `/api/slots/available`:**
```
date=2026-07-15
barber_id=uuid (opsional)
service_ids=uuid1,uuid2
```

**Response:**
```json
{
  "success": true,
  "data": {
    "date": "2026-07-15",
    "slots": [
      {
        "barber_id": "uuid",
        "barber_name": "Fajar",
        "available_times": ["09:00", "09:30", "10:00", ...]
      }
    ]
  }
}
```

#### BOOKINGS
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| POST | `/api/bookings` | Customer | Buat booking baru |
| GET | `/api/bookings` | Admin | List semua booking |
| GET | `/api/bookings/my` | Customer | Booking milik customer |
| GET | `/api/bookings/:id` | ✓ | Detail booking |
| PATCH | `/api/bookings/:id/status` | Admin/Barber | Update status |
| PATCH | `/api/bookings/:id/cancel` | Customer/Admin | Cancel booking |
| PATCH | `/api/bookings/:id/reschedule` | Customer | Reschedule booking |

**Request Body — POST `/api/bookings`:**
```json
{
  "barber_id": "uuid",
  "service_ids": ["uuid1", "uuid2"],
  "start_time": "2026-07-15T09:00:00+07:00",
  "notes": "Minta potongan cepak"
}
```

#### REVIEWS
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| POST | `/api/reviews` | Customer | Buat review |
| GET | `/api/reviews` | — | List reviews publik |
| PATCH | `/api/reviews/:id/visibility` | Admin | Toggle visibilitas |

#### ADMIN
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| GET | `/api/admin/dashboard` | Admin | Data ringkasan dashboard |
| GET | `/api/admin/reports/revenue` | Admin | Laporan pendapatan |
| GET | `/api/admin/reports/bookings` | Admin | Laporan booking |
| GET | `/api/admin/customers` | Admin | List pelanggan |
| PUT | `/api/admin/settings` | Admin | Update pengaturan toko |
| GET | `/api/admin/export/bookings` | Admin | Export CSV/Excel |

#### WEBHOOKS (dari n8n)
| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| POST | `/api/webhooks/n8n` | Secret Key | Receive callback dari n8n |

---

## 12. UI/UX Requirements

### 12.1 Halaman Customer

| Halaman | URL | Deskripsi |
|---|---|---|
| Landing Page | `/` | Hero, layanan unggulan, barber, ulasan, CTA booking |
| Daftar Layanan | `/services` | Grid semua layanan dengan filter kategori |
| Barber List | `/barbers` | Card barber dengan foto, rating, spesialisasi |
| Booking Flow | `/book` | Stepper 4 langkah: Layanan → Barber → Waktu → Konfirmasi |
| Booking Sukses | `/book/success` | Konfirmasi dengan booking number & ringkasan |
| Login | `/auth/login` | Form login + Google OAuth |
| Register | `/auth/register` | Form registrasi |
| Dashboard Customer | `/dashboard` | Riwayat & upcoming booking |
| Detail Booking | `/dashboard/bookings/:id` | Detail booking, status, opsi cancel/reschedule |
| Profil | `/dashboard/profile` | Edit profil, nomor HP |

### 12.2 Halaman Admin

| Halaman | URL | Deskripsi |
|---|---|---|
| Dashboard | `/admin` | Statistik hari ini, upcoming bookings, chart |
| Kalender Booking | `/admin/calendar` | Tampilan kalender dengan semua booking |
| Daftar Booking | `/admin/bookings` | Table booking dengan filter & search |
| Manajemen Barber | `/admin/barbers` | CRUD barber |
| Manajemen Layanan | `/admin/services` | CRUD layanan |
| Pelanggan | `/admin/customers` | List pelanggan + histori |
| Laporan | `/admin/reports` | Chart pendapatan, booking, popularitas |
| Pengaturan | `/admin/settings` | Jam operasional, buffer time, info toko |

### 12.3 Halaman Barber

| Halaman | URL | Deskripsi |
|---|---|---|
| Jadwal Hari Ini | `/barber` | Timeline booking hari ini |
| Kalender | `/barber/calendar` | Kalender booking mingguan |
| Cuti/Off | `/barber/time-off` | Set hari tidak tersedia |
| Statistik | `/barber/stats` | Rating, total pelanggan, dsb |

### 12.4 Prinsip UX Booking Flow

```
Step 1: Pilih Layanan
  - Card layanan dengan harga & durasi
  - Multi-select untuk combo
  - Running total terlihat di bottom bar

Step 2: Pilih Barber  
  - Card barber dengan foto, rating, spesialisasi
  - Opsi "Barber mana saja" (auto-assign)
  - Hanya tampilkan barber yang tersedia di tanggal pilihan

Step 3: Pilih Waktu
  - Date picker (disable tanggal lampau & hari tutup)
  - Grid slot waktu (available=clickable, booked=grey/disabled)
  - Real-time update jika ada slot baru yang dipesan orang lain

Step 4: Konfirmasi
  - Ringkasan lengkap: layanan, barber, waktu, total harga
  - Input notes (opsional)
  - Tombol "Konfirmasi Booking"
  - Loading state saat proses
  - Redirect ke halaman sukses
```

---

## 13. Automation & Integrations (n8n)

### 13.1 Workflow 1: Booking Dikonfirmasi

**Trigger:** Webhook dari `/api/webhooks/n8n` saat booking status = `CONFIRMED`

**Steps:**
1. Receive webhook payload (booking details)
2. Format pesan WhatsApp untuk pelanggan:
   ```
   ✅ Booking Dikonfirmasi!
   
   Halo [Nama], booking kamu sudah dikonfirmasi.
   
   📋 Detail:
   • Layanan: [Layanan]
   • Barber: [Nama Barber]
   • Tanggal: [Tanggal]
   • Jam: [Jam]
   • Total: Rp [Harga]
   
   No. Booking: BB-XXXXXXXXXX
   
   Sampai jumpa! 💈
   ```
3. Kirim WhatsApp ke pelanggan via Fonnte API
4. Format & kirim notifikasi ke barber
5. Log hasil ke `notification_logs`

### 13.2 Workflow 2: Reminder H-1

**Trigger:** Cron `0 9 * * *` (setiap hari pukul 09.00)

**Steps:**
1. Query Supabase: booking yang `start_time` = besok + status `CONFIRMED` + `reminder_h1_sent = false`
2. Untuk setiap booking: kirim WhatsApp reminder ke pelanggan
3. Update `reminder_h1_sent = true`
4. Log hasil

### 13.3 Workflow 3: Reminder 2 Jam Sebelum

**Trigger:** Cron `*/30 * * * *` (setiap 30 menit)

**Steps:**
1. Query Supabase: booking yang `start_time` antara sekarang + 2 jam, status `CONFIRMED`, `reminder_2h_sent = false`
2. Kirim WhatsApp reminder
3. Update `reminder_2h_sent = true`

### 13.4 Workflow 4: Review Request

**Trigger:** Webhook dari API saat booking status diubah ke `COMPLETED`

**Steps:**
1. Tunggu 60 menit (n8n Wait node)
2. Cek apakah booking sudah punya review
3. Jika belum, kirim WhatsApp dengan link review:
   ```
   Terima kasih sudah mengunjungi kami! 🙏
   
   Bagaimana pengalaman kamu dengan [Nama Barber]?
   Berikan rating di sini: [link]
   
   Feedback kamu sangat berarti! ⭐
   ```

### 13.5 Webhook Payload Format

```json
{
  "event": "booking.confirmed",
  "booking": {
    "id": "uuid",
    "booking_number": "BB-20260715-0001",
    "customer": {
      "name": "Rizki",
      "phone": "628123456789",
      "email": "rizki@email.com"
    },
    "barber": {
      "name": "Fajar",
      "phone": "628987654321"
    },
    "services": ["Cukur Reguler", "Cream Bath"],
    "start_time": "2026-07-15T09:00:00+07:00",
    "end_time": "2026-07-15T09:50:00+07:00",
    "total_price": 85000
  }
}
```

---

## 14. Security Requirements

### 14.1 Autentikasi & Otorisasi

- **FR-SEC-01:** Semua API endpoint (kecuali public) harus memvalidasi JWT dari Supabase Auth.
- **FR-SEC-02:** Role-based access control (RBAC) harus diterapkan di semua endpoint Admin dan Barber.
- **FR-SEC-03:** Pelanggan hanya boleh mengakses/modifikasi data miliknya sendiri.
- **FR-SEC-04:** Admin tidak dapat melihat password pengguna.

### 14.2 Input Validation & Sanitization

- **FR-SEC-05:** Semua input dari user harus divalidasi di server (tidak hanya client-side).
- **FR-SEC-06:** Parameterisasi SQL query wajib digunakan (no raw SQL concatenation).
- **FR-SEC-07:** Upload file harus dibatasi: max 5MB per file, hanya tipe image (jpg, png, webp).

### 14.3 API Security

- **FR-SEC-08:** Rate limiting harus diterapkan: max 60 request/menit per IP untuk endpoint publik, 20 request/menit untuk endpoint autentikasi.
- **FR-SEC-09:** Webhook endpoint ke n8n harus dilindungi dengan secret key yang disimpan sebagai environment variable.
- **FR-SEC-10:** CORS harus dikonfigurasi hanya mengizinkan domain yang terdaftar.
- **FR-SEC-11:** Semua response harus menggunakan HTTPS.

### 14.4 Data Privacy

- **FR-SEC-12:** Nomor telepon pelanggan tidak boleh di-expose di endpoint publik.
- **FR-SEC-13:** Data pelanggan tidak boleh dibagikan ke pihak ketiga (kecuali untuk kebutuhan notifikasi).
- **FR-SEC-14:** Log notifikasi tidak boleh menyimpan konten pesan secara penuh jika berisi data sensitif.

### 14.5 Environment Variables

Semua credential harus disimpan sebagai environment variable dan tidak boleh di-commit ke repository:
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
N8N_WEBHOOK_SECRET
N8N_WEBHOOK_URL
FONNTE_API_TOKEN
RESEND_API_KEY
```

---

## 15. Release Milestones

### Phase 1 — MVP (4 minggu)

**Target:** Sistem booking dasar bisa digunakan.

| Week | Deliverables |
|---|---|
| Week 1 | Setup project (Next.js + Supabase + Auth), Database schema, API auth |
| Week 2 | API: services, barbers, slots; Customer: halaman landing & layanan |
| Week 3 | Booking flow (4 steps), API booking, slot locking logic |
| Week 4 | n8n: notifikasi konfirmasi & reminder; Admin: dashboard dasar |

**MVP Feature Checklist:**
- [x] Registrasi & login customer
- [x] Lihat layanan & barber
- [x] Booking dengan pilih waktu & barber
- [x] Notifikasi WhatsApp saat booking
- [x] Reminder H-1 & 2 jam sebelum
- [x] Admin bisa lihat daftar booking
- [x] Admin bisa update status booking

---

### Phase 2 — Core Features (3 minggu)

| Week | Deliverables |
|---|---|
| Week 5 | Customer dashboard (riwayat booking), cancel & reschedule |
| Week 6 | Barber dashboard (jadwal, update status, time-off) |
| Week 7 | Review & rating system, review request via n8n |

---

### Phase 3 — Advanced Features (3 minggu)

| Week | Deliverables |
|---|---|
| Week 8 | Admin reports & analytics, export CSV/Excel |
| Week 9 | Real-time slot update via Supabase Realtime, notifikasi push admin |
| Week 10 | Performance optimization, SEO, accessibility audit, load testing |

---

### Phase 4 — Polish & Launch (2 minggu)

| Week | Deliverables |
|---|---|
| Week 11 | Bug fixing, security audit, penetration testing dasar |
| Week 12 | Staging deployment, UAT (User Acceptance Testing), production launch |

---

## 16. Out of Scope

Fitur-fitur berikut **tidak termasuk** dalam scope versi 1.0 ini:

- **Pembayaran Online** (DP/full payment via Midtrans/Xendit) — akan dipertimbangkan di v2.0.
- **Mobile App** (iOS/Android native) — web app saja untuk v1.0.
- **Multi-cabang** (lebih dari satu lokasi barbershop) — v1.0 hanya untuk 1 lokasi.
- **Loyalty Program / Poin** — akan dipertimbangkan di v2.0.
- **Live Chat** antara pelanggan dan admin/barber.
- **Inventory Management** (stok produk barbershop).
- **Point of Sale (POS)** untuk transaksi kasir.
- **Social Login selain Google** (Apple, Facebook).
- **Antrian Walk-in Digital** (nomor antrean online untuk pelanggan yang datang langsung).

---

## 17. Glossary

| Istilah | Definisi |
|---|---|
| Booking | Reservasi jadwal layanan oleh pelanggan |
| Slot | Satu satuan waktu yang tersedia untuk booking |
| Buffer Time | Jeda waktu antar booking untuk persiapan barber |
| No-Show | Pelanggan yang tidak datang tanpa cancel |
| Reschedule | Perubahan jadwal booking yang sudah ada |
| Webhook | HTTP callback untuk mengirim event ke sistem lain (n8n) |
| n8n | Platform otomasi workflow open-source |
| Supabase | Backend-as-a-Service berbasis PostgreSQL |
| JWT | JSON Web Token, digunakan untuk autentikasi |
| RBAC | Role-Based Access Control, sistem otorisasi berbasis peran |
| LCP | Largest Contentful Paint, metrik performa web |
| SSR | Server-Side Rendering |
| SSG | Static Site Generation |
| WCAG | Web Content Accessibility Guidelines |

---

*Dokumen ini adalah living document dan akan diperbarui seiring perkembangan produk.*  
*Last Updated: July 2026*
