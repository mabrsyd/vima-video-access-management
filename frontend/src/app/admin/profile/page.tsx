'use client';

import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function AdminProfilePage() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Pengaturan Profil</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Kelola informasi identitas administrator dan sesi aktif Anda.
        </p>
      </div>

      {/* Identity Card */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#4F46E5] text-lg font-bold text-white shrink-0">
            {initials}
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">{user.name}</h2>
            <p className="text-xs font-mono text-[#64748B] mt-0.5">{user.email}</p>
          </div>
        </div>
        <Badge variant="active">
          <span className="status-dot status-dot-active" />
          Akun Aktif
        </Badge>
      </div>

      {/* Account Info Card */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 space-y-5">
        <h3 className="text-sm font-semibold text-[#0F172A]">Informasi Akun &amp; Keamanan</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="admin-name" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="admin-name"
              type="text"
              readOnly
              value={user.name}
              className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm font-medium text-[#0F172A]"
            />
          </div>

          <div>
            <label htmlFor="admin-email" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Alamat Email
            </label>
            <input
              id="admin-email"
              type="email"
              readOnly
              value={user.email}
              className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm font-mono text-[#0F172A]"
            />
          </div>

          <div>
            <label htmlFor="admin-role" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Peran Sistem
            </label>
            <input
              id="admin-role"
              type="text"
              readOnly
              value={user.role === 'admin' ? 'Administrator' : user.role}
              className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label htmlFor="admin-created" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Terdaftar Sejak
            </label>
            <input
              id="admin-created"
              type="text"
              readOnly
              value={formatDateTime(user.created_at)}
              className="h-10 w-full rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-mono text-[#64748B]"
            />
          </div>
        </div>
      </div>

      {/* Active Session Card */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">Sesi Aktif</h3>
          <p className="text-xs text-[#64748B] mt-1">
            Akhiri sesi masuk Anda pada perangkat ini secara aman.
          </p>
        </div>
        <Button variant="destructive" onClick={() => logout()} className="shrink-0">
          Keluar dari Sesi
        </Button>
      </div>
    </div>
  );
}
