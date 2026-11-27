'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiRequest } from '@/lib/api';
import {
  LayoutDashboard,
  Users,
  Film,
  Key,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { PageTransition } from '@/components/ui/motion';
import { cn } from '@/lib/utils';

const navItems = [
  { name: 'Dasbor', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Akses & Izin', href: '/admin/requests', icon: Key },
  { name: 'Kelola Video', href: '/admin/videos', icon: Film },
  { name: 'Pelanggan', href: '/admin/customers', icon: Users },
  { name: 'Log Aktivitas', href: '/admin/logs', icon: ScrollText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'admin') {
        router.replace('/customer/dashboard');
      }
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (user?.role === 'admin') {
      apiRequest('/api/admin/stats')
        .then((res) => setPendingCount(res?.data?.totalPendingRequests || 0))
        .catch(() => {});
    }
  }, [user, pathname]);

  if (isLoading || !user || user.role !== 'admin') {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
      </div>
    );
  }

  const getPageLabel = () => {
    if (pathname.startsWith('/admin/profile')) return 'Pengaturan Profil';
    if (pathname.startsWith('/admin/grants')) return 'Akses & Izin';
    return navItems.find((item) => pathname.startsWith(item.href))?.name || 'Dasbor';
  };

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div data-theme="admin" className="h-screen overflow-hidden bg-[#F8FAFC] text-[#0F172A] flex font-sans">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F172A]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar (#0B1120) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-60 bg-[#0B1120] text-white flex flex-col transition-transform duration-150 ease-in-out lg:static lg:translate-x-0 shrink-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#4F46E5]">
              <Film className="h-4 w-4 text-white" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold tracking-tight text-white text-sm">MEDIATAMA</span>
              <span className="text-[11px] font-medium text-[#94A3B8]">Admin</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-slate-400 hover:text-white lg:hidden p-1 rounded-[6px]"
            aria-label="Tutup navigasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Navigasi Admin" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`) ||
              (item.href === '/admin/requests' && pathname.startsWith('/admin/grants'));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center justify-between px-3 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#4F46E5] text-white shadow-sm'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={cn('w-4 h-4 shrink-0', isActive ? 'text-white' : 'text-[#94A3B8]')}
                    strokeWidth={1.75}
                  />
                  <span>{item.name}</span>
                </div>
                {item.href === '/admin/requests' && pendingCount > 0 && (
                  <span
                    className={cn(
                      'inline-flex h-5 min-w-[20px] items-center justify-center px-1.5 text-[11px] font-semibold rounded-full tabular-nums',
                      isActive ? 'bg-white/20 text-white' : 'bg-[#D97706] text-white'
                    )}
                  >
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#4F46E5] text-xs font-semibold text-white shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-[#94A3B8] truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={() => logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[8px] border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-xs font-medium transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-[#E2E8F0] flex items-center justify-between px-4 sm:px-6 lg:px-8 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs">
              <Link href="/admin/dashboard" className="text-[#64748B] hover:text-[#0F172A]">
                Admin
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
              <span className="font-semibold text-[#0F172A]">{getPageLabel()}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/requests"
              className="relative p-2 rounded-[8px] border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
              title="Permintaan Akses Menunggu"
            >
              <Bell className="w-4 h-4" />
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-semibold text-white tabular-nums">
                  {pendingCount}
                </span>
              )}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white pl-1.5 pr-3 py-1 hover:bg-[#F8FAFC] transition-colors">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4F46E5] text-[11px] font-semibold text-white">
                    {initials}
                  </div>
                  <span className="hidden sm:inline text-xs font-medium text-[#0F172A]">
                    {user.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-[10px] border-[#E2E8F0] bg-white p-1.5 shadow-md">
                <DropdownMenuLabel className="px-2.5 py-1.5">
                  <p className="text-xs font-semibold text-[#0F172A]">{user.name}</p>
                  <p className="text-[11px] font-normal text-[#64748B] truncate">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-[#E2E8F0]" />
                <DropdownMenuItem asChild>
                  <Link
                    href="/admin/profile"
                    className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#0F172A] rounded-[6px] cursor-pointer hover:bg-[#F8FAFC]"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Pengaturan Profil</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => logout()}
                  className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#DC2626] rounded-[6px] cursor-pointer hover:bg-red-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <PageTransition key={pathname} className="max-w-7xl mx-auto">
            {children}
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
