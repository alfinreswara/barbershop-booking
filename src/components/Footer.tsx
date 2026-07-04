import { Scissors } from 'lucide-react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t bg-muted/50">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 text-white">
                <Scissors className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold">JEONG Barbershop</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Pengalaman potong rambut premium dengan barber profesional.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-semibold mb-3">Menu</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/" className="hover:text-amber-600">Beranda</Link></li>
              <li><Link href="/services" className="hover:text-amber-600">Layanan</Link></li>
              <li><Link href="/barbers" className="hover:text-amber-600">Barber</Link></li>
              <li><Link href="/book" className="hover:text-amber-600">Booking</Link></li>
            </ul>
          </div>

          {/* Info */}
          <div>
            <h4 className="font-semibold mb-3">Informasi</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>📍 Jl. Sudirman No. 123</li>
              <li>📞 08123456789</li>
              <li>✉️ hello@jeongbarbershop.com</li>
            </ul>
          </div>

          {/* Hours */}
          <div>
            <h4 className="font-semibold mb-3">Jam Operasional</h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>Senin - Jumat: 09:00 - 21:00</li>
              <li>Sabtu: 09:00 - 22:00</li>
              <li>Minggu: Tutup</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} JEONG Barbershop. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
