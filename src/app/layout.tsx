import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { Toaster } from '@/components/ui/sonner';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'JEONG Barbershop - Booking Online',
  description: 'Booking potong rambut online di JEONG Barbershop. Pilih barber favorit, jadwal yang pas, tanpa antre!',
  openGraph: {
    title: 'JEONG Barbershop - Booking Online',
    description: 'Booking potong rambut online. Pilih barber favorit, jadwal yang pas, tanpa antre!',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={inter.className}>
        <AuthProvider>
          {children}
          <Toaster position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
