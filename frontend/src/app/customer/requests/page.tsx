'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import {
  Clock,
  CheckCircle,
  XCircle,
  Film,
  RotateCcw,
  AlertCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function CustomerRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10'
      });
      const res = await apiRequest(`/api/requests?${q.toString()}`);
      setRequests(res.data);
      setMeta(res.meta);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [page]);

  const handleCancel = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin membatalkan permintaan akses ini?')) return;
    setCancellingId(id);
    try {
      await apiRequest(`/api/requests/${id}/cancel`, { method: 'PATCH' });
      await fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Gagal membatalkan permintaan.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Riwayat Permintaan Akses Saya</h1>
        <p className="text-sm text-slate-500 mt-1">
          Daftar seluruh permohonan akses video yang pernah Anda ajukan beserta status keputusannya.
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Video</th>
                <th className="py-3.5 px-4">Catatan Anda</th>
                <th className="py-3.5 px-4">Status & Catatan Admin</th>
                <th className="py-3.5 px-4">Waktu Pengajuan</th>
                <th className="py-3.5 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                      <span>Memuat riwayat permintaan...</span>
                    </div>
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Belum ada permintaan akses yang pernah Anda ajukan.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Film className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                        <span className="truncate max-w-xs">{r.video?.title || 'Video'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {r.note || '-'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            r.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : r.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {r.status === 'pending'
                            ? 'Menunggu Persetujuan'
                            : r.status === 'approved'
                            ? 'Disetujui'
                            : r.status === 'rejected'
                            ? 'Ditolak'
                            : 'Dibatalkan'}
                        </span>
                        {r.admin_note && (
                          <p className="text-xs text-rose-600">Catatan: {r.admin_note}</p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {formatDateTime(r.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {r.status === 'pending' ? (
                        <button
                          disabled={cancellingId === r.id}
                          onClick={() => handleCancel(r.id)}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors"
                        >
                          {cancellingId === r.id ? 'Membatalkan...' : 'Batalkan'}
                        </button>
                      ) : r.status === 'approved' ? (
                        <Link
                          href={`/customer/watch/${r.video_id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          Tonton
                        </Link>
                      ) : (
                        <Link
                          href="/customer/dashboard"
                          className="text-xs text-indigo-600 hover:underline"
                        >
                          Katalog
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
