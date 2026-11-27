'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import {
  ArrowRight,
  Upload,
  Clock,
  CheckCircle2,
  Film,
  Users,
  Inbox,
  Activity,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toaster';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

const DURATION_OPTIONS = [
  { label: '2 Menit', value: 2 },
  { label: '1 Jam', value: 60 },
  { label: '24 Jam', value: 1440 },
  { label: '7 Hari', value: 10080 },
  { label: 'Kustom...', value: -1 },
];

type CustomUnit = 'minutes' | 'hours' | 'days';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [rowDurations, setRowDurations] = useState<Record<number, number>>({});
  const [customDurations, setCustomDurations] = useState<
    Record<number, { value: string; unit: CustomUnit }>
  >({});

  // Reject modal (with optional reason)
  const [rejectModalReq, setRejectModalReq] = useState<any>(null);
  const [adminNote, setAdminNote] = useState<string>('');

  const fetchStats = async () => {
    try {
      const res = await apiRequest('/api/admin/stats');
      setStats(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat ringkasan dasbor');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleInlineApprove = async (req: any) => {
    const selected = rowDurations[req.id] ?? 1440;
    let duration = selected;
    let label = DURATION_OPTIONS.find((d) => d.value === selected)?.label || `${selected} menit`;

    if (selected === -1) {
      const cfg = customDurations[req.id] || { value: '30', unit: 'minutes' as CustomUnit };
      const num = Number(cfg.value);
      const mult = cfg.unit === 'days' ? 1440 : cfg.unit === 'hours' ? 60 : 1;
      const computed = Math.round(num * mult);
      if (!Number.isFinite(num) || computed < 1 || computed > 43200) {
        toast.error('Durasi kustom tidak valid', 'Masukkan durasi antara 1 menit hingga 30 hari.');
        return;
      }
      duration = computed;
      const unitLabel = cfg.unit === 'days' ? 'Hari' : cfg.unit === 'hours' ? 'Jam' : 'Menit';
      label = `${num} ${unitLabel}`;
    }

    setActionLoading(req.id);
    try {
      await apiRequest(`/api/requests/${req.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: duration }),
      });
      toast.success('Permintaan disetujui', `Akses diberikan selama ${label}.`);
      await fetchStats();
    } catch (err: any) {
      toast.error('Gagal menyetujui permintaan', err.message);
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
        body: JSON.stringify({ admin_note: adminNote.trim() || undefined }),
      });
      toast.success('Permintaan ditolak');
      setRejectModalReq(null);
      setAdminNote('');
      await fetchStats();
    } catch (err: any) {
      toast.error('Gagal menolak permintaan', err.message);
    } finally {
      setActionLoading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-56 bg-[#E2E8F0] rounded-[8px]" />
          <Skeleton className="h-10 w-36 bg-[#E2E8F0] rounded-[8px]" />
        </div>
        <Skeleton className="h-24 w-full bg-white border border-[#E2E8F0] rounded-[12px]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-80 bg-white border border-[#E2E8F0] rounded-[12px]" />
          <Skeleton className="lg:col-span-5 h-80 bg-white border border-[#E2E8F0] rounded-[12px]" />
        </div>
      </div>
    );
  }

  const pendingRequests = (stats?.recentRequests || []).filter((r: any) => r.status === 'pending');
  const decidedRequests = (stats?.recentRequests || []).filter((r: any) => r.status !== 'pending');

  return (
    <div className="space-y-6">
      {/* Header + Primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Ringkasan Sistem</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Pantau antrean persetujuan berbatas waktu, izin aktif, dan aktivitas pemutaran.
          </p>
        </div>
        <Button asChild className="bg-[#4F46E5] hover:bg-[#4338CA] text-white self-start sm:self-auto">
          <Link href="/admin/videos?upload=1">
            <Upload className="w-4 h-4" />
            <span>Unggah Video</span>
          </Link>
        </Button>
      </div>

      {/* Unified 4-Column Metric Strip */}
      <div className="rounded-[12px] bg-white border border-[#E2E8F0] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] overflow-hidden">
        <Link href="/admin/requests" className="p-5 hover:bg-[#F8FAFC] transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Permintaan Menunggu</span>
            <Clock className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#D97706]">
              {stats?.totalPendingRequests || 0}
            </span>
            <span className="text-xs text-[#64748B]">Perlu tinjauan</span>
          </div>
        </Link>

        <Link href="/admin/requests?tab=grants" className="p-5 hover:bg-[#F8FAFC] transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Izin Akses Aktif</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#0F172A]">
              {stats?.totalActiveGrants || 0}
            </span>
            <span className="text-xs text-[#64748B]">Sedang berjalan</span>
          </div>
        </Link>

        <Link href="/admin/videos" className="p-5 hover:bg-[#F8FAFC] transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Total Video</span>
            <Film className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#0F172A]">
              {stats?.totalVideos || 0}
            </span>
            <span className="text-xs text-[#64748B]">Arsip katalog</span>
          </div>
        </Link>

        <Link href="/admin/customers" className="p-5 hover:bg-[#F8FAFC] transition-colors">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Total Pelanggan</span>
            <Users className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#0F172A]">
              {stats?.totalCustomers || 0}
            </span>
            <span className="text-xs text-[#64748B]">Akun terdaftar</span>
          </div>
        </Link>
      </div>

      {/* Main 2-Column Operational Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Antrean Persetujuan */}
        <div className="lg:col-span-7 rounded-[12px] bg-white border border-[#E2E8F0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-semibold text-[#0F172A]">Antrean Persetujuan</h2>
              {pendingRequests.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-[#D97706]">
                  <Clock className="w-3 h-3" />
                  {pendingRequests.length} Menunggu
                </span>
              )}
            </div>
            <Link
              href="/admin/requests"
              className="text-xs text-[#4F46E5] hover:text-[#4338CA] flex items-center gap-1 font-medium"
            >
              Kelola Semua <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {/* Priority Pending Rows (max 3 on dashboard) with Inline Duration + Approve/Reject */}
            {pendingRequests.slice(0, 3).map((req: any) => {
              const selectedDur = rowDurations[req.id] ?? 1440;
              const customCfg = customDurations[req.id] || { value: '30', unit: 'minutes' as CustomUnit };
              return (
              <div key={req.id} className="p-5 bg-[#FFFBEB]/60 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-[#64748B]">
                        #REQ-{String(req.id).padStart(4, '0')}
                      </span>
                      <span className="text-sm font-semibold text-[#0F172A] truncate">
                        {req.video?.title || 'Video'}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-1">
                      <strong className="text-[#0F172A] font-medium">{req.user?.name}</strong>
                      {req.note ? ` — "${req.note}"` : ` (${req.user?.email})`}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                    {formatDateTime(req.created_at)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`dash-dur-${req.id}`} className="text-xs text-[#64748B]">
                      Durasi:
                    </label>
                    <select
                      id={`dash-dur-${req.id}`}
                      value={selectedDur}
                      onChange={(e) =>
                        setRowDurations((prev) => ({ ...prev, [req.id]: Number(e.target.value) }))
                      }
                      className="h-9 rounded-[8px] border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {selectedDur === -1 && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={customCfg.unit === 'days' ? 30 : customCfg.unit === 'hours' ? 720 : 43200}
                          value={customCfg.value}
                          onChange={(e) =>
                            setCustomDurations((prev) => ({
                              ...prev,
                              [req.id]: { ...customCfg, value: e.target.value },
                            }))
                          }
                          aria-label="Nilai durasi kustom"
                          className="h-9 w-20 rounded-[8px] border border-[#E2E8F0] bg-white px-2.5 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                        />
                        <select
                          aria-label="Satuan durasi kustom"
                          value={customCfg.unit}
                          onChange={(e) =>
                            setCustomDurations((prev) => ({
                              ...prev,
                              [req.id]: { ...customCfg, unit: e.target.value as CustomUnit },
                            }))
                          }
                          className="h-9 rounded-[8px] border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                        >
                          <option value="minutes">Menit</option>
                          <option value="hours">Jam</option>
                          <option value="days">Hari</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actionLoading === req.id}
                      onClick={() => {
                        setRejectModalReq(req);
                        setAdminNote('');
                      }}
                      className="h-9 px-3.5 text-xs text-[#DC2626] border-red-200 hover:bg-red-50"
                    >
                      Tolak
                    </Button>
                    <Button
                      size="sm"
                      disabled={actionLoading === req.id}
                      onClick={() => handleInlineApprove(req)}
                      className="h-9 px-4 text-xs bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                    >
                      {actionLoading === req.id ? 'Memproses...' : 'Setujui Akses'}
                    </Button>
                  </div>
                </div>
              </div>
              );
            })}

            {(stats?.totalPendingRequests || pendingRequests.length) > 3 && (
              <Link
                href="/admin/requests"
                className="block px-5 py-3 bg-[#FFFBEB] text-center text-xs font-semibold text-[#92400E] hover:bg-amber-100/70 transition-colors"
              >
                +{(stats?.totalPendingRequests || pendingRequests.length) - 3} permintaan menunggu lainnya — Kelola semua di Akses &amp; Izin →
              </Link>
            )}

            {/* Recent Decided Requests */}
            {decidedRequests.map((req: any) => (
              <div key={req.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">
                    {req.video?.title || 'Video'}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {req.user?.name} · <span className="font-mono">{formatDateTime(req.created_at)}</span>
                  </p>
                </div>
                <Badge
                  variant={
                    req.status === 'approved'
                      ? 'approved'
                      : req.status === 'rejected'
                      ? 'rejected'
                      : 'cancelled'
                  }
                >
                  <span
                    className={`status-dot ${
                      req.status === 'approved'
                        ? 'status-dot-active'
                        : req.status === 'rejected'
                        ? 'status-dot-rejected'
                        : 'status-dot-expired'
                    }`}
                  />
                  {req.status === 'approved'
                    ? 'Disetujui'
                    : req.status === 'rejected'
                    ? 'Ditolak'
                    : 'Dibatalkan'}
                </Badge>
              </div>
            ))}

            {pendingRequests.length === 0 && decidedRequests.length === 0 && (
              <div className="text-center py-12 px-4">
                <Inbox className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                <p className="text-sm font-medium text-[#0F172A]">Antrean persetujuan kosong</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Permohonan akses baru dari pelanggan akan muncul di sini.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Linimasa Pemutaran */}
        <div className="lg:col-span-5 rounded-[12px] bg-white border border-[#E2E8F0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Linimasa Pemutaran</h2>
            <Link
              href="/admin/logs"
              className="text-xs text-[#4F46E5] hover:text-[#4338CA] flex items-center gap-1 font-medium"
            >
              Audit Log <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-5">
            {stats?.recentWatchLogs && stats.recentWatchLogs.length > 0 ? (
              <div className="space-y-4">
                {stats.recentWatchLogs.map((log: any) => (
                  <div key={log.id} className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`status-dot mt-1.5 ${
                          log.event === 'start' ? 'status-dot-active' : 'status-dot-rejected'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] truncate">
                          {log.video?.title || 'Video'}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {log.user?.name}{' '}
                          {log.event === 'start' ? 'memulai pemutaran' : 'akses ditolak'}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-[#64748B] font-mono shrink-0">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <Activity className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                <p className="text-sm font-medium text-[#0F172A]">Belum ada aktivitas pemutaran</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Riwayat streaming pelanggan akan tercatat otomatis di sini.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reject Reason Modal */}
      <Dialog open={Boolean(rejectModalReq)} onOpenChange={(open) => !open && setRejectModalReq(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tolak Permintaan Akses</DialogTitle>
            <DialogDescription>
              Berikan catatan penolakan untuk{' '}
              <strong className="text-[#0F172A]">{rejectModalReq?.user?.name}</strong> (opsional).
            </DialogDescription>
          </DialogHeader>

          <Textarea
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Alasan penolakan..."
            className="text-sm border-[#E2E8F0] rounded-[8px]"
            rows={3}
          />

          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectModalReq(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={actionLoading !== null}>
              {actionLoading !== null ? 'Memproses...' : 'Tolak Permintaan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
