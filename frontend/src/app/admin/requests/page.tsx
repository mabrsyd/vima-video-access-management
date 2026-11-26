'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import {
  Clock,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  User,
  Film,
  Calendar,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';

export default function AdminRequestsPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') || '';

  const [requests, setRequests] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Approve Modal State
  const [approveModalItem, setApproveModalItem] = useState<any>(null);
  const [durationMinutes, setDurationMinutes] = useState<number>(2); // Default 2 minutes for testing!
  const [customMinutes, setCustomMinutes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reject Modal State
  const [rejectModalItem, setRejectModalItem] = useState<any>(null);
  const [adminNote, setAdminNote] = useState('');

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10'
      });
      if (statusFilter) q.append('status', statusFilter);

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
  }, [page, statusFilter]);

  const handleApprove = async () => {
    if (!approveModalItem) return;
    const duration = durationMinutes === 0 ? parseInt(customMinutes, 10) : durationMinutes;
    if (isNaN(duration) || duration <= 0) {
      alert('Masukkan durasi yang valid.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest(`/api/requests/${approveModalItem.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: duration })
      });
      setApproveModalItem(null);
      await fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Gagal menyetujui permintaan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!rejectModalItem) return;

    setIsSubmitting(true);
    try {
      await apiRequest(`/api/requests/${rejectModalItem.id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ admin_note: adminNote.trim() || undefined })
      });
      setRejectModalItem(null);
      setAdminNote('');
      await fetchRequests();
    } catch (err: any) {
      alert(err.message || 'Gagal menolak permintaan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabs = [
    { label: 'Semua Status', value: '' },
    { label: 'Menunggu (Pending)', value: 'pending' },
    { label: 'Disetujui', value: 'approved' },
    { label: 'Ditolak', value: 'rejected' },
    { label: 'Dibatalkan', value: 'cancelled' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Permintaan Akses Video</h1>
        <p className="text-sm text-slate-500 mt-1">
          Tinjau dan setujui permohonan menonton video dari customer dengan durasi izin terbatas.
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
                <th className="py-3.5 px-4">Video Diminta</th>
                <th className="py-3.5 px-4">Pemohon</th>
                <th className="py-3.5 px-4">Status & Catatan</th>
                <th className="py-3.5 px-4">Waktu Pengajuan</th>
                <th className="py-3.5 px-4 text-right">Tindakan Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                      <span>Memuat data permintaan...</span>
                    </div>
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Tidak ada permintaan akses pada kategori ini.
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
                    <td className="py-3.5 px-4">
                      <div className="text-xs">
                        <p className="font-semibold text-slate-900">{r.user?.name}</p>
                        <p className="text-slate-500">{r.user?.email}</p>
                      </div>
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
                        {r.note && (
                          <p className="text-xs text-slate-600 italic">
                            Catatan User: &ldquo;{r.note}&rdquo;
                          </p>
                        )}
                        {r.admin_note && (
                          <p className="text-xs text-rose-600">
                            Catatan Admin: {r.admin_note}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      <div>{formatDateTime(r.created_at)}</div>
                      {r.decided_at && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Diputuskan: {formatDateTime(r.decided_at)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {r.status === 'pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => {
                              setApproveModalItem(r);
                              setDurationMinutes(2);
                              setCustomMinutes('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Setujui</span>
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalItem(r);
                              setAdminNote('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Selesai diproses</span>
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

      {/* APPROVE MODAL */}
      {approveModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Setujui Permintaan Akses</h3>
            <p className="text-xs text-slate-500 mb-4">
              Pilih masa berlaku akses menonton untuk{' '}
              <strong className="text-slate-700">{approveModalItem.user?.name}</strong> pada video{' '}
              <strong className="text-slate-700">&ldquo;{approveModalItem.video?.title}&rdquo;</strong>.
            </p>

            <div className="space-y-3 mb-6">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Skala Batas Waktu Menonton:
              </label>

              {/* Presets */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '2 Menit (Khusus Tes Mediatama)', value: 2 },
                  { label: '1 Jam (60 Menit)', value: 60 },
                  { label: '24 Jam (1 Hari)', value: 1440 },
                  { label: '7 Hari', value: 10080 }
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setDurationMinutes(preset.value)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all text-left ${
                      durationMinutes === preset.value
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700 ring-2 ring-indigo-600/20'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom input */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setDurationMinutes(0)}
                  className={`text-xs font-medium text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 mb-2 ${
                    durationMinutes === 0 ? 'text-indigo-600 font-bold' : ''
                  }`}
                >
                  <span>Atau tentukan durasi khusus:</span>
                </button>
                {durationMinutes === 0 && (
                  <input
                    type="number"
                    min="1"
                    max="43200"
                    placeholder="Jumlah menit (1 - 43200)"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                  />
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveModalItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleApprove}
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {isSubmitting && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>Setujui Permintaan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Tolak Permintaan Akses</h3>
            <p className="text-xs text-slate-500 mb-4">
              Tolak permintaan akses dari <strong className="text-slate-700">{rejectModalItem.user?.name}</strong>.
            </p>

            <div className="space-y-2 mb-6">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Alasan / Catatan Admin (Opsional):
              </label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Alasan penolakan akses..."
                className="w-full text-sm border border-slate-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-rose-600/20 focus:border-rose-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleReject}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {isSubmitting && (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>Konfirmasi Tolak</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
