'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import {
  Key,
  Film,
  Play,
  Clock,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function CustomerGrantsPage() {
  const [grants, setGrants] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const fetchGrants = async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10'
      });
      const res = await apiRequest(`/api/grants/my?${q.toString()}`);
      setGrants(res.data);
      setMeta(res.meta);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGrants();
  }, [page]);

  // Live countdown ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setGrants((prevGrants) =>
        prevGrants.map((g) => {
          if (g.status === 'active' && g.remaining_seconds > 0) {
            const nextSec = g.remaining_seconds - 1;
            if (nextSec <= 0) {
              return { ...g, status: 'expired', remaining_seconds: 0 };
            }
            return { ...g, remaining_seconds: nextSec };
          }
          return g;
        })
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Izin Menonton Saya</h1>
        <p className="text-sm text-slate-500 mt-1">
          Daftar izin menonton berbatas waktu yang diberikan oleh administrator kepada akun Anda.
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Video</th>
                <th className="py-3.5 px-4">Mulai Izin</th>
                <th className="py-3.5 px-4">Batas Waktu</th>
                <th className="py-3.5 px-4">Status & Sisa Waktu</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                      <span>Memuat data izin menonton...</span>
                    </div>
                  </td>
                </tr>
              ) : grants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Belum ada izin menonton yang pernah diberikan.
                  </td>
                </tr>
              ) : (
                grants.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Film className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                        <span className="truncate max-w-xs">{g.video?.title || 'Video'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {formatDateTime(g.starts_at)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-800">
                      {formatDateTime(g.expires_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            g.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : g.status === 'expired'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {g.status === 'active'
                            ? 'Aktif'
                            : g.status === 'expired'
                            ? 'Kedaluwarsa'
                            : 'Dicabut Admin'}
                        </span>
                        {g.status === 'active' && (
                          <div className="text-xs font-mono font-medium text-emerald-600">
                            Sisa: {formatRemainingSeconds(g.remaining_seconds)}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {g.status === 'active' ? (
                        <Link
                          href={`/customer/watch/${g.video_id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Tonton</span>
                        </Link>
                      ) : (
                        <Link
                          href="/customer/dashboard"
                          className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Minta Ulang</span>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Halaman {meta.page} dari {meta.totalPages}</span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
