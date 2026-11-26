'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import {
  Users,
  Film,
  Clock,
  Key,
  CheckCircle,
  XCircle,
  Eye,
  ArrowRight,
  ShieldAlert,
  Play
} from 'lucide-react';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  // Quick Approve Modal State
  const [approveModalReq, setApproveModalReq] = useState<any>(null);
  const [approveDuration, setApproveDuration] = useState<number>(2); // Default 2 minutes for testing!
  const [customMinutes, setCustomMinutes] = useState<string>('');

  // Quick Reject Modal State
  const [rejectModalReq, setRejectModalReq] = useState<any>(null);
  const [adminNote, setAdminNote] = useState<string>('');

  const fetchStats = async () => {
    try {
      const res = await apiRequest('/api/admin/stats');
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleApprove = async () => {
    if (!approveModalReq) return;
    const duration = approveDuration === 0 ? parseInt(customMinutes, 10) : approveDuration;
    if (isNaN(duration) || duration <= 0) {
      alert('Silakan masukkan durasi yang valid.');
      return;
    }

    setActionLoading(approveModalReq.id);
    try {
      await apiRequest(`/api/requests/${approveModalReq.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: duration })
      });
      setApproveModalReq(null);
      await fetchStats();
    } catch (err: any) {
      alert(err.message || 'Gagal menyetujui permintaan.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModalReq) return;

    setActionLoading(rejectModalReq.id);
    try {
      await apiRequest(`/api/requests/${rejectModalReq.id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ admin_note: adminNote.trim() || undefined })
      });
      setRejectModalReq(null);
      setAdminNote('');
      await fetchStats();
    } catch (err: any) {
      alert(err.message || 'Gagal menolak permintaan.');
    } finally {
      setActionLoading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Pelanggan',
      value: stats?.totalCustomers || 0,
      icon: Users,
      color: 'bg-blue-500',
      href: '/admin/customers'
    },
    {
      title: 'Total Video',
      value: stats?.totalVideos || 0,
      icon: Film,
      color: 'bg-emerald-500',
      href: '/admin/videos'
    },
    {
      title: 'Permintaan Pending',
      value: stats?.totalPendingRequests || 0,
      icon: Clock,
      color: 'bg-amber-500',
      href: '/admin/requests?status=pending'
    },
    {
      title: 'Izin Akses Aktif',
      value: stats?.totalActiveGrants || 0,
      icon: Key,
      color: 'bg-indigo-500',
      href: '/admin/grants?status=active'
    }
  ];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard Utama</h1>
        <p className="text-sm text-slate-500 mt-1">
          Ringkasan statistik sistem, permintaan akses terbaru, dan aktivitas menonton video.
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between group"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.title}
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">{card.value}</p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl ${card.color} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-6 h-6" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Two Column Layout: Recent Requests & Recent Watch Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Pending Requests */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-slate-900 text-base">Permintaan Akses Terbaru</h2>
            </div>
            <Link
              href="/admin/requests"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between">
            {stats?.recentRequests && stats.recentRequests.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {stats.recentRequests.map((req: any) => (
                  <div key={req.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {req.video?.title || 'Video Tanpa Judul'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pemohon: <span className="font-medium text-slate-700">{req.user?.name}</span> ({req.user?.email})
                      </p>
                      {req.note && (
                        <p className="text-xs text-slate-600 bg-slate-50 p-1.5 rounded mt-1 italic">
                          &ldquo;{req.note}&rdquo;
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400 mt-1">
                        Diajukan: {formatDateTime(req.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                          req.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : req.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {req.status === 'pending'
                          ? 'Menunggu'
                          : req.status === 'approved'
                          ? 'Disetujui'
                          : req.status === 'rejected'
                          ? 'Ditolak'
                          : 'Dibatalkan'}
                      </span>

                      {req.status === 'pending' && (
                        <div className="flex items-center gap-1 mt-1">
                          <button
                            onClick={() => {
                              setApproveModalReq(req);
                              setApproveDuration(2);
                              setCustomMinutes('');
                            }}
                            className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors"
                            title="Setujui Akses"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setRejectModalReq(req);
                              setAdminNote('');
                            }}
                            className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors"
                            title="Tolak Akses"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                Belum ada permintaan akses.
              </div>
            )}
          </div>
        </div>

        {/* Recent Watch Activity */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Play className="w-5 h-5 text-indigo-500" />
              <h2 className="font-bold text-slate-900 text-base">Aktivitas Menonton Terbaru</h2>
            </div>
            <Link
              href="/admin/logs"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              <span>Lihat Log Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between">
            {stats?.recentWatchLogs && stats.recentWatchLogs.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {stats.recentWatchLogs.map((log: any) => (
                  <div key={log.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {log.video?.title || 'Video'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        User: <span className="font-medium text-slate-700">{log.user?.name}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTime(log.created_at)}
                      </p>
                    </div>

                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                        log.event === 'start'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {log.event === 'start' ? 'Streaming Dimulai' : 'Akses Ditolak'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">
                Belum ada aktivitas menonton tercatat.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* APPROVE MODAL */}
      {approveModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Setujui Permintaan Akses</h3>
            <p className="text-xs text-slate-500 mb-4">
              Pilih batas waktu menonton untuk{' '}
              <strong className="text-slate-700">{approveModalReq.user?.name}</strong> pada video{' '}
              <strong className="text-slate-700">&ldquo;{approveModalReq.video?.title}&rdquo;</strong>.
            </p>

            <div className="space-y-3 mb-6">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Durasi Akses Berbatas Waktu:
              </label>

              {/* Presets */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '2 Menit (Khusus Tes)', value: 2 },
                  { label: '1 Jam (60 Menit)', value: 60 },
                  { label: '24 Jam (1 Hari)', value: 1440 },
                  { label: '7 Hari', value: 10080 },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setApproveDuration(preset.value)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all text-left ${
                      approveDuration === preset.value
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700 ring-2 ring-indigo-600/20'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom input option */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setApproveDuration(0)}
                  className={`text-xs font-medium text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 mb-2 ${
                    approveDuration === 0 ? 'text-indigo-600 font-bold' : ''
                  }`}
                >
                  <span>Atau tentukan menit khusus:</span>
                </button>
                {approveDuration === 0 && (
                  <input
                    type="number"
                    min="1"
                    max="43200"
                    placeholder="Masukkan jumlah menit (misal: 15)"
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
                onClick={() => setApproveModalReq(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={handleApprove}
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {actionLoading !== null ? (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <CheckCircle className="w-3.5 h-3.5" />
                )}
                <span>Konfirmasi Setujui</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Tolak Permintaan Akses</h3>
            <p className="text-xs text-slate-500 mb-4">
              Tolak permintaan akses dari <strong className="text-slate-700">{rejectModalReq.user?.name}</strong>.
            </p>

            <div className="space-y-2 mb-6">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Catatan Penolakan (Opsional):
              </label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Contoh: Akses belum diizinkan untuk periode ini."
                className="w-full text-sm border border-slate-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-rose-600/20 focus:border-rose-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalReq(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={handleReject}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                {actionLoading !== null ? (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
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
