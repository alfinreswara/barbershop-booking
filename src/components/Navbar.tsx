'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Scissors, Menu, User, LogOut, LayoutDashboard, Shield, CalendarCheck } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useState } from 'react';

const publicLinks = [
  { href: '/', label: 'Beranda' },
  { href: '/services', label: 'Layanan' },
  { href: '/barbers', label: 'Barber' },
];

export function Navbar() {
  const { user, loading, signOut } = useAuthContext();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const initials = user?.full_name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '??';

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 text-white">
            <Scissors className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">JEONG</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6">
          {publicLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors hover:text-amber-600 ${
                pathname === link.href ? 'text-amber-600' : 'text-muted-foreground'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          {loading ? null : user ? (
            <>
              <Button asChild variant="default" className="bg-amber-600 hover:bg-amber-700">
                <Link href="/book">
                  <CalendarCheck className="mr-2 h-4 w-4" />
                  Booking Sekarang
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                    <Avatar className="h-9 w-9">
                      {user.avatar_url && (
                        <AvatarImage src={user.avatar_url} alt={user.full_name} className="object-cover" />
                      )}
                      <AvatarFallback className="bg-amber-100 text-amber-800 text-xs font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="text-sm font-medium">{user.full_name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard"><LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard</Link>
                  </DropdownMenuItem>
                  {user.role === 'barber' && (
                    <DropdownMenuItem asChild>
                      <Link href="/barber"><CalendarCheck className="mr-2 h-4 w-4" /> Barber Panel</Link>
                    </DropdownMenuItem>
                  )}
                  {user.role === 'admin' && (
                    <DropdownMenuItem asChild>
                      <Link href="/admin"><Shield className="mr-2 h-4 w-4" /> Admin</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/profile"><User className="mr-2 h-4 w-4" /> Profil</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="text-red-600">
                    <LogOut className="mr-2 h-4 w-4" /> Keluar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/auth/login">Masuk</Link>
              </Button>
              <Button asChild className="bg-amber-600 hover:bg-amber-700">
                <Link href="/auth/register">Daftar</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile Menu */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <nav className="flex flex-col gap-4 mt-8">
              {publicLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`text-lg font-medium ${pathname === link.href ? 'text-amber-600' : ''}`}
                >
                  {link.label}
                </Link>
              ))}
              <hr />
              {user ? (
                <>
                  <Link href="/book" onClick={() => setOpen(false)} className="text-lg font-medium text-amber-600">
                    Booking Sekarang
                  </Link>
                  <Link href="/dashboard" onClick={() => setOpen(false)} className="text-lg font-medium">
                    Dashboard
                  </Link>
                  {user.role === 'barber' && (
                    <Link href="/barber" onClick={() => setOpen(false)} className="text-lg font-medium">
                      Barber Panel
                    </Link>
                  )}
                  {user.role === 'admin' && (
                    <Link href="/admin" onClick={() => setOpen(false)} className="text-lg font-medium">
                      Admin
                    </Link>
                  )}
                  <button onClick={() => { signOut(); setOpen(false); }} className="text-lg font-medium text-red-600 text-left">
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link href="/auth/login" onClick={() => setOpen(false)} className="text-lg font-medium">
                    Masuk
                  </Link>
                  <Link href="/auth/register" onClick={() => setOpen(false)} className="text-lg font-medium text-amber-600">
                    Daftar
                  </Link>
                </>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
