'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiRequest } from '@/lib/api';
import { Film, LogOut, Menu, X, ChevronDown, Settings } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import { PageTransition } from '@/components/ui/motion';
import { cn } from '@/lib/utils';

const navLinks = [
  { name: 'Beranda & Katalog', href: '/customer/dashboard' },
  { name: 'Izin & Riwayat', href: '/customer/grants' },
];

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeGrantsCount, setActiveGrantsCount] = useState<number>(0);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'customer') {
        router.replace('/admin/dashboard');
      }
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (user?.role === 'customer') {
      apiRequest('/api/grants/my?page=1&limit=50')
        .then((res) => {
          const list = Array.isArray(res?.data) ? res.data : [];
          setActiveGrantsCount(list.filter((g: any) => g.status === 'active').length);
        })
        .catch(() => {});
    }
  }, [user, pathname]);

  if (isLoading || !user || user.role !== 'customer') {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0B1120]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#8B5CF6] border-t-transparent" />
      </div>
    );
  }

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div data-theme="customer" className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col font-sans">
      <header className="sticky top-0 z-40 bg-[#0B1120]/95 backdrop-blur border-b border-[#293548]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/customer/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#8B5CF6]">
                <Film className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold tracking-tight text-[#F8FAFC] text-sm">
                MEDIATAMA
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1.5">
              {navLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  (link.href === '/customer/dashboard' && pathname.startsWith('/customer/watch'));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-[#151E30] text-[#F8FAFC] font-semibold border border-[#293548]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#151E30]/60'
                    )}
                  >
                    <span>{link.name}</span>
                    {link.href === '/customer/grants' && activeGrantsCount > 0 && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#22C55E]/20 px-1.5 text-[11px] font-semibold text-[#22C55E] tabular-nums">
                        {activeGrantsCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden md:flex items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 rounded-full border border-[#293548] bg-[#151E30] pl-1.5 pr-3 py-1 hover:bg-[#1E293B] transition-colors">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#8B5CF6] text-[11px] font-semibold text-white">
                    {initials}
                  </div>
                  <span className="text-xs font-medium text-[#F8FAFC]">{user.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 rounded-[10px] border-[#293548] bg-[#151E30] text-[#F8FAFC] p-1.5 shadow-xl"
              >
                <DropdownMenuLabel className="px-2.5 py-2">
                  <p className="text-xs font-semibold text-[#F8FAFC]">{user.name}</p>
                  <p className="text-[11px] font-normal text-[#94A3B8] truncate">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-[#293548]" />
                <DropdownMenuItem asChild>
                  <Link
                    href="/customer/profile"
                    className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#F8FAFC] rounded-[6px] cursor-pointer hover:bg-[#1E293B] focus:bg-[#1E293B]"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#94A3B8]" />
                    <span>Pengaturan Profil</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => logout()}
                  className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#EF4444] rounded-[6px] cursor-pointer hover:bg-[#EF4444]/10 focus:bg-[#EF4444]/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-[8px] border border-[#293548] bg-[#151E30] text-[#94A3B8] hover:text-[#F8FAFC]"
              aria-label="Menu navigasi"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden overflow-hidden border-t border-[#293548] bg-[#151E30] px-4 py-3 space-y-1.5"
            >
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center justify-between px-3 py-2.5 rounded-[8px] text-xs font-medium',
                      isActive
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B]'
                    )}
                  >
                    <span>{link.name}</span>
                    {link.href === '/customer/grants' && activeGrantsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold">
                        {activeGrantsCount}
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                href="/customer/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 rounded-[8px] text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B]"
              >
                Pengaturan Profil
              </Link>
              <div className="pt-3 mt-2 border-t border-[#293548] flex items-center justify-between text-xs px-1">
                <div>
                  <p className="font-medium text-[#F8FAFC]">{user.name}</p>
                  <p className="text-[11px] text-[#94A3B8] font-mono">{user.email}</p>
                </div>
                <button
                  onClick={() => logout()}
                  className="text-xs text-[#EF4444] hover:underline font-medium"
                >
                  Keluar
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-8">
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>
    </div>
  );
}
