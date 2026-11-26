'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import {
  Key,
  ShieldAlert,
  Clock,
  User,
  Film,
  AlertTriangle,
  RotateCcw,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';

export default function AdminGrantsPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') || '';

  const [grants, setGrants] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Revoke Dialog State
  const [revokeItem, setRevokeItem] = useState<any>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  // Extend Modal State
  const [extendItem, setExtendItem] = useState<any>(null);
  const [extendMinutes, setExtendMinutes] = useState(60);
  const [isExtending, setIsExtending] = useState(false);

  const fetchGrants = async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10'
      });
      if (statusFilter) q.append('status', statusFilter);

      const res = await apiRequest(`/api/grants?${q.toString()}`);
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
  }, [page, statusFilter]);

  const handleRevoke = async () => {
    if (!revokeItem) return;
    setIsRevoking(true);
    try {
      await apiRequest(`/api/grants/${revokeItem.id}/revoke`, { method: 'PATCH' });
      setRevokeItem(null);
      await fetchGrants();
    } catch (err: any) {
      alert(err.message || 'Gagal mencabut akses.');
    } finally {
      setIsRevoking(false);
    }
  };

  const handleExtend = async () => {
    if (!extendItem) return;
    if (isNaN(extendMinutes) || extendMinutes <= 0) {
      alert('Masukkan durasi perpanjangan yang valid.');
      return;
    }

    setIsExtending(true);
    try {
      await apiRequest(`/api/grants/${extendItem.id}/extend`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: extendMinutes })
      });
      setExtendItem(null);
      await fetchGrants();
    } catch (err: any) {
      alert(err.message || 'Gagal memperpanjang akses.');
    } finally {
      setIsExtending(false);
    }
  };

  const tabs = [
    { label: 'Semua Izin', value: '' },
    { label: 'Aktif Berjalan', value: 'active' },
    { label: 'Telah Kedaluwarsa', value: 'expired' },
    { label: 'Dicabut Admin', value: 'revoked' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manajemen Izin Menonton (Grants)</h1>
        <p className="text-sm text-slate-500 mt-1">
          Pantau status masa berlaku izin menonton video, cabut akses secara langsung, atau perpanjang durasi.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-2">
        {tabs.map((tab) => {
          const isActive = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`py-3 px-4 text-xs font-semibold whitespace-nowrap border-b-2 transition-all ${
                isActive
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Video & Pelanggan</th>
                <th className="py-3.5 px-4">Mulai Izin</th>
                <th className="py-3.5 px-4">Batas Kedaluwarsa</th>
                <th className="py-3.5 px-4">Status & Sisa Waktu</th>
                <th className="py-3.5 px-4 text-right">Tindakan</th>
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
                    Tidak ada izin menonton pada kategori ini.
                  </td>
                </tr>
              ) : (
                grants.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 truncate max-w-xs">
                        {g.video?.title || 'Video'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        User: <span className="font-medium text-slate-700">{g.user?.name}</span> ({g.user?.email})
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
                          <div className="text-xs font-mono text-emerald-600 font-medium">
                            Sisa: {formatRemainingSeconds(g.remaining_seconds)}
                          </div>
                        )}
                        {g.revoked_at && (
                          <div className="text-[11px] text-rose-500">
                            Dicabut pada: {formatDateTime(g.revoked_at)}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {g.status === 'active' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setExtendItem(g);
                              setExtendMinutes(60);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                            title="Perpanjang Masa Aktif"
                          >
                            Perpanjang
                          </button>
                          <button
                            onClick={() => setRevokeItem(g)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
                            title="Cabut Akses Sekarang"
                          >
                            Cabut Akses
                          </button>
                        </div>
                      ) : g.status === 'expired' ? (
                        <button
                          onClick={() => {
                            setExtendItem(g);
                            setExtendMinutes(60);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                        >
                          Aktifkan Lagi
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Telah Dicabut</span>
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
            <span>
              Halaman {meta.page} dari {meta.totalPages} (Total: {meta.total})
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* REVOKE CONFIRMATION MODAL */}
      {revokeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 rounded-full bg-rose-50 border border-rose-200">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Cabut Izin Akses?</h3>
            </div>
            <p className="text-xs text-slate-600 mb-6">
              Akses menonton video <strong className="text-slate-800">&ldquo;{revokeItem.video?.title}&rdquo;</strong> untuk{' '}
              <strong className="text-slate-800">{revokeItem.user?.name}</strong> akan langsung terputus seketika. Streaming yang sedang berjalan akan langsung terhenti.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isRevoking}
                onClick={handleRevoke}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {isRevoking && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>Ya, Cabut Akses</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXTEND ACCESS MODAL */}
      {extendItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Perpanjang Masa Akses</h3>
            <p className="text-xs text-slate-500 mb-4">
              Perpanjang izin menonton untuk <strong className="text-slate-700">{extendItem.user?.name}</strong> pada video{' '}
              <strong className="text-slate-700">&ldquo;{extendItem.video?.title}&rdquo;</strong>.
            </p>

            <div className="space-y-3 mb-6">
              <label className="block text-xs font-semibold text-slate-600 uppercase">
                Tambahkan Durasi (Menit):
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[15, 60, 1440].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExtendMinutes(m)}
                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                      extendMinutes === m
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    +{m >= 60 ? `${m / 60} Jam` : `${m} Menit`}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="1"
                value={extendMinutes}
                onChange={(e) => setExtendMinutes(parseInt(e.target.value, 10))}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExtendItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isExtending}
                onClick={handleExtend}
                className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {isExtending && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>Simpan Perpanjangan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
