'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  AlertCircle,
  Inbox,
  Key,
  Clock,
  Ban,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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

const DURATION_OPTIONS = [
  { label: '2 Menit', value: 2 },
  { label: '1 Jam', value: 60 },
  { label: '24 Jam', value: 1440 },
  { label: '7 Hari', value: 10080 },
  { label: 'Kustom...', value: -1 },
];

type CustomUnit = 'minutes' | 'hours' | 'days';
const PENDING_PAGE_SIZE = 5;

export default function AdminAccessConsolePage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'grants' ? 'grants' : 'requests';

  const [activeTab, setActiveTab] = useState<'requests' | 'grants'>(initialTab);

  // Pending requests (priority banner)
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [pendingSearch, setPendingSearch] = useState('');
  const [pendingPage, setPendingPage] = useState(1);
  const [rowDurations, setRowDurations] = useState<Record<number, number>>({});
  const [customDurations, setCustomDurations] = useState<
    Record<number, { value: string; unit: CustomUnit }>
  >({});
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  // History requests
  const [requests, setRequests] = useState<any[]>([]);
  const [requestsMeta, setRequestsMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [requestsPage, setRequestsPage] = useState(1);
  const [reqSearch, setReqSearch] = useState('');
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);

  // Reject Modal
  const [rejectModalItem, setRejectModalItem] = useState<any>(null);
  const [adminNote, setAdminNote] = useState('');

  // Grants tab state
  const [grants, setGrants] = useState<any[]>([]);
  const [grantsMeta, setGrantsMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [grantsStatusFilter, setGrantsStatusFilter] = useState('');
  const [grantsPage, setGrantsPage] = useState(1);
  const [isLoadingGrants, setIsLoadingGrants] = useState(true);

  // Extend / Revoke modals
  const [extendItem, setExtendItem] = useState<any>(null);
  const [extendMinutes, setExtendMinutes] = useState(60);
  const [isExtending, setIsExtending] = useState(false);

  const [revokeItem, setRevokeItem] = useState<any>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const fetchPending = async () => {
    try {
      const res = await apiRequest('/api/requests?status=pending&page=1&limit=100');
      setPendingRequests(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRequestsHistory = useCallback(async () => {
    setIsLoadingRequests(true);
    try {
      const q = new URLSearchParams({
        page: requestsPage.toString(),
        limit: '10',
      });
      const res = await apiRequest(`/api/requests?${q.toString()}`);
      setRequests(res.data || []);
      setRequestsMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat riwayat permintaan');
    } finally {
      setIsLoadingRequests(false);
    }
  }, [requestsPage]);

  const fetchGrants = useCallback(async () => {
    setIsLoadingGrants(true);
    try {
      const q = new URLSearchParams({
        page: grantsPage.toString(),
        limit: '10',
      });
      if (grantsStatusFilter) q.append('status', grantsStatusFilter);
      const res = await apiRequest(`/api/grants?${q.toString()}`);
      setGrants(res.data || []);
      setGrantsMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat daftar izin menonton');
    } finally {
      setIsLoadingGrants(false);
    }
  }, [grantsPage, grantsStatusFilter]);

  useEffect(() => {
    fetchPending();
  }, []);

  useEffect(() => {
    fetchRequestsHistory();
  }, [fetchRequestsHistory]);

  useEffect(() => {
    fetchGrants();
  }, [fetchGrants]);

  useEffect(() => {
    const timer = setInterval(() => {
      setGrants((prev) =>
        prev.map((g) => {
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

  const handleInlineApprove = async (item: any) => {
    const selected = rowDurations[item.id] ?? 1440;
    let duration = selected;
    let label = DURATION_OPTIONS.find((d) => d.value === selected)?.label || `${selected} menit`;

    if (selected === -1) {
      const cfg = customDurations[item.id] || { value: '30', unit: 'minutes' as CustomUnit };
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

    setActionLoading(item.id);
    try {
      await apiRequest(`/api/requests/${item.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: duration }),
      });
      toast.success('Permintaan disetujui', `Izin diberikan selama ${label}.`);
      await Promise.all([fetchPending(), fetchRequestsHistory(), fetchGrants()]);
    } catch (err: any) {
      toast.error('Gagal menyetujui permintaan', err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModalItem) return;
    setActionLoading(rejectModalItem.id);
    try {
      await apiRequest(`/api/requests/${rejectModalItem.id}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({ admin_note: adminNote.trim() || undefined }),
      });
      toast.success('Permintaan ditolak');
      setRejectModalItem(null);
      setAdminNote('');
      await Promise.all([fetchPending(), fetchRequestsHistory()]);
    } catch (err: any) {
      toast.error('Gagal menolak permintaan', err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleExtend = async () => {
    if (!extendItem) return;
    setIsExtending(true);
    try {
      await apiRequest(`/api/grants/${extendItem.id}/extend`, {
        method: 'PATCH',
        body: JSON.stringify({ duration_minutes: extendMinutes }),
      });
      toast.success('Izin diperpanjang', `Ditambah ${extendMinutes} menit.`);
      setExtendItem(null);
      await fetchGrants();
    } catch (err: any) {
      toast.error('Gagal memperpanjang izin', err.message);
    } finally {
      setIsExtending(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeItem) return;
    setIsRevoking(true);
    try {
      await apiRequest(`/api/grants/${revokeItem.id}/revoke`, { method: 'PATCH' });
      toast.success('Izin menonton dicabut');
      setRevokeItem(null);
      await fetchGrants();
    } catch (err: any) {
      toast.error('Gagal mencabut izin', err.message);
    } finally {
      setIsRevoking(false);
    }
  };

  const filteredPending = pendingSearch.trim()
    ? pendingRequests.filter((r) => {
        const q = pendingSearch.toLowerCase();
        return (
          (r.user?.name || '').toLowerCase().includes(q) ||
          (r.user?.email || '').toLowerCase().includes(q) ||
          (r.video?.title || '').toLowerCase().includes(q)
        );
      })
    : pendingRequests;

  const pendingTotalPages = Math.max(1, Math.ceil(filteredPending.length / PENDING_PAGE_SIZE));
  const safePendingPage = Math.min(pendingPage, pendingTotalPages);
  const paginatedPending = filteredPending.slice(
    (safePendingPage - 1) * PENDING_PAGE_SIZE,
    safePendingPage * PENDING_PAGE_SIZE
  );

  const filteredHistory = reqSearch.trim()
    ? requests.filter((r) => {
        const q = reqSearch.toLowerCase();
        return (
          (r.user?.name || '').toLowerCase().includes(q) ||
          (r.user?.email || '').toLowerCase().includes(q) ||
          (r.video?.title || '').toLowerCase().includes(q)
        );
      })
    : requests;

  return (
    <div className="space-y-6">
      {/* Header + Segmented Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Manajemen Akses &amp; Izin Menonton
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Tinjau permintaan baru di urutan teratas, lalu kelola durasi atau cabut izin aktif dalam satu halaman.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tab akses dan izin"
          className="inline-flex self-start md:self-auto rounded-[10px] border border-[#E2E8F0] bg-white p-1"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'requests'}
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2 rounded-[8px] text-xs font-semibold transition-colors ${
              activeTab === 'requests'
                ? 'bg-[#4F46E5] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Permintaan ({pendingRequests.length} Menunggu)
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'grants'}
            onClick={() => setActiveTab('grants')}
            className={`px-4 py-2 rounded-[8px] text-xs font-semibold transition-colors ${
              activeTab === 'grants'
                ? 'bg-[#4F46E5] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Izin Aktif &amp; Riwayat ({grantsMeta.total})
          </button>
        </div>
      </div>

      {/* TAB 1: PERMINTAAN */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {/* Priority Pending Queue */}
          {pendingRequests.length > 0 && (
            <div className="rounded-[12px] border border-amber-200 bg-white overflow-hidden">
              <div className="px-5 py-3 bg-[#FFFBEB] border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                  <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>Menunggu Tinjauan ({pendingRequests.length})</span>
                  <span className="text-[11px] font-mono font-normal text-[#92400E]/75 hidden md:inline">
                    · Prioritas Tertinggi
                  </span>
                </div>

                {pendingRequests.length > 3 && (
                  <div className="relative w-full sm:w-60">
                    <Search className="w-3.5 h-3.5 text-[#92400E]/60 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      type="text"
                      value={pendingSearch}
                      onChange={(e) => {
                        setPendingSearch(e.target.value);
                        setPendingPage(1);
                      }}
                      placeholder="Filter antrean menunggu..."
                      aria-label="Filter antrean menunggu"
                      className="h-8 pl-8 text-xs bg-white border-amber-200"
                    />
                  </div>
                )}
              </div>

              <div className="divide-y divide-[#E2E8F0]">
                {paginatedPending.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64748B]">
                    Tidak ada permintaan menunggu yang cocok dengan pencarian.
                  </div>
                ) : (
                  paginatedPending.map((req) => {
                    const selectedDur = rowDurations[req.id] ?? 1440;
                    const customCfg = customDurations[req.id] || {
                      value: '30',
                      unit: 'minutes' as CustomUnit,
                    };
                    return (
                      <div
                        key={req.id}
                        className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#0F172A]">
                              {req.video?.title || 'Video'}
                            </span>
                            <span className="text-xs text-[#64748B]">
                              · {req.user?.name}{' '}
                              <span className="font-mono">({req.user?.email})</span>
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B]">
                              #REQ-{String(req.id).padStart(4, '0')}
                            </span>
                          </div>
                          {req.note && (
                            <p className="text-xs text-[#64748B] mt-1.5 italic">
                              &ldquo;{req.note}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            aria-label={`Durasi akses untuk ${req.user?.name}`}
                            value={selectedDur}
                            onChange={(e) =>
                              setRowDurations((prev) => ({
                                ...prev,
                                [req.id]: Number(e.target.value),
                              }))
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
                                max={
                                  customCfg.unit === 'days'
                                    ? 30
                                    : customCfg.unit === 'hours'
                                    ? 720
                                    : 43200
                                }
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
                                    [req.id]: {
                                      ...customCfg,
                                      unit: e.target.value as CustomUnit,
                                    },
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

                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoading === req.id}
                            onClick={() => {
                              setRejectModalItem(req);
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
                            {actionLoading === req.id ? 'Memproses...' : 'Setujui'}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {pendingTotalPages > 1 && (
                <div className="px-5 py-3 bg-[#FFFBEB]/60 border-t border-amber-200/70 flex items-center justify-between text-xs text-[#92400E]">
                  <span>
                    Menampilkan{' '}
                    <strong>{(safePendingPage - 1) * PENDING_PAGE_SIZE + 1}</strong>–
                    <strong>
                      {Math.min(safePendingPage * PENDING_PAGE_SIZE, filteredPending.length)}
                    </strong>{' '}
                    dari <strong>{filteredPending.length}</strong> antrean
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePendingPage <= 1}
                      onClick={() => setPendingPage((p) => Math.max(1, p - 1))}
                      className="h-7 w-7 p-0 bg-white border-amber-200"
                      aria-label="Halaman antrean sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <span className="font-mono px-1">
                      {safePendingPage}/{pendingTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePendingPage >= pendingTotalPages}
                      onClick={() => setPendingPage((p) => Math.min(pendingTotalPages, p + 1))}
                      className="h-7 w-7 p-0 bg-white border-amber-200"
                      aria-label="Halaman antrean berikutnya"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Riwayat Permintaan Card */}
          <div className="rounded-[12px] border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#0F172A]">Riwayat Permintaan</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="text"
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                  placeholder="Cari pelanggan atau video..."
                  aria-label="Cari pelanggan atau video"
                  className="h-9 pl-9 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="py-3.5 px-5">Pelanggan</th>
                    <th className="py-3.5 px-5">Video</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Waktu Pengajuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {isLoadingRequests ? (
                    <tr>
                      <td colSpan={4} className="p-5">
                        <div className="space-y-3">
                          <Skeleton className="h-9 w-full bg-[#F1F5F9]" />
                          <Skeleton className="h-9 w-full bg-[#F1F5F9]" />
                          <Skeleton className="h-9 w-full bg-[#F1F5F9]" />
                        </div>
                      </td>
                    </tr>
                  ) : filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-14 text-center">
                        <Inbox className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                        <p className="text-sm font-medium text-[#0F172A]">Tidak ada riwayat permintaan</p>
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-[#0F172A]">{r.user?.name || 'Pelanggan'}</p>
                          <p className="text-xs font-mono text-[#64748B]">{r.user?.email}</p>
                        </td>
                        <td className="py-3.5 px-5 font-medium text-[#0F172A]">
                          {r.video?.title || 'Video'}
                        </td>
                        <td className="py-3.5 px-5">
                          <Badge
                            variant={
                              r.status === 'pending'
                                ? 'pending'
                                : r.status === 'approved'
                                ? 'approved'
                                : r.status === 'rejected'
                                ? 'rejected'
                                : 'cancelled'
                            }
                          >
                            <span
                              className={`status-dot ${
                                r.status === 'pending'
                                  ? 'status-dot-pending'
                                  : r.status === 'approved'
                                  ? 'status-dot-active'
                                  : r.status === 'rejected'
                                  ? 'status-dot-rejected'
                                  : 'status-dot-expired'
                              }`}
                            />
                            <span>
                              {r.status === 'pending'
                                ? 'Menunggu'
                                : r.status === 'approved'
                                ? 'Disetujui'
                                : r.status === 'rejected'
                                ? 'Ditolak'
                                : 'Dibatalkan'}
                            </span>
                          </Badge>
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs font-mono text-[#64748B]">
                          {formatDateTime(r.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {requestsMeta.totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
                <span>
                  Halaman <strong className="text-[#0F172A]">{requestsMeta.page}</strong> dari{' '}
                  <strong className="text-[#0F172A]">{requestsMeta.totalPages}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={requestsPage <= 1}
                    onClick={() => setRequestsPage((p) => p - 1)}
                    className="h-8 w-8 p-0"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={requestsPage >= requestsMeta.totalPages}
                    onClick={() => setRequestsPage((p) => p + 1)}
                    className="h-8 w-8 p-0"
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: IZIN AKTIF & RIWAYAT */}
      {activeTab === 'grants' && (
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'Semua Izin', value: '' },
                { label: 'Aktif', value: 'active' },
                { label: 'Kedaluwarsa', value: 'expired' },
                { label: 'Dicabut', value: 'revoked' },
              ].map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => {
                    setGrantsStatusFilter(tab.value);
                    setGrantsPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors border ${
                    grantsStatusFilter === tab.value
                      ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                      : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#64748B]">
              Total: <strong className="text-[#0F172A]">{grantsMeta.total}</strong> izin
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="py-3.5 px-5">Pelanggan</th>
                  <th className="py-3.5 px-5">Video</th>
                  <th className="py-3.5 px-5">Mulai - Kedaluwarsa</th>
                  <th className="py-3.5 px-5">Status &amp; Sisa Waktu</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {isLoadingGrants ? (
                  <tr>
                    <td colSpan={5} className="p-5">
                      <div className="space-y-3">
                        <Skeleton className="h-9 w-full bg-[#F1F5F9]" />
                        <Skeleton className="h-9 w-full bg-[#F1F5F9]" />
                      </div>
                    </td>
                  </tr>
                ) : grants.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-14 text-center">
                      <Key className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                      <p className="text-sm font-medium text-[#0F172A]">Belum ada data izin menonton</p>
                    </td>
                  </tr>
                ) : (
                  grants.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#0F172A]">{g.user?.name || 'Pelanggan'}</p>
                        <p className="text-xs font-mono text-[#64748B]">{g.user?.email}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#0F172A]">{g.video?.title || 'Video'}</p>
                        <p className="text-[11px] font-mono text-[#64748B]">
                          #IZN-{String(g.id).padStart(4, '0')}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 text-xs font-mono text-[#64748B]">
                        <div>{formatDateTime(g.starts_at)}</div>
                        <div className="text-[#0F172A] mt-0.5">{formatDateTime(g.expires_at)}</div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <Badge
                            variant={
                              g.status === 'active'
                                ? 'active'
                                : g.status === 'revoked'
                                ? 'revoked'
                                : 'expired'
                            }
                          >
                            <span
                              className={`status-dot ${
                                g.status === 'active'
                                  ? 'status-dot-active'
                                  : g.status === 'revoked'
                                  ? 'status-dot-rejected'
                                  : 'status-dot-expired'
                              }`}
                            />
                            <span>
                              {g.status === 'active'
                                ? 'Aktif'
                                : g.status === 'revoked'
                                ? 'Dicabut'
                                : 'Kedaluwarsa'}
                            </span>
                          </Badge>
                          {g.status === 'active' && (
                            <span className="font-mono text-xs font-semibold text-[#0F172A]">
                              {formatRemainingSeconds(g.remaining_seconds)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {g.status === 'active' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setExtendItem(g);
                                setExtendMinutes(60);
                              }}
                              className="h-8 px-2.5 text-xs gap-1"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Perpanjang</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => setRevokeItem(g)}
                              className="h-8 px-2.5 text-xs gap-1"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Cabut</span>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {grantsMeta.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Halaman <strong className="text-[#0F172A]">{grantsMeta.page}</strong> dari{' '}
                <strong className="text-[#0F172A]">{grantsMeta.totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={grantsPage <= 1}
                  onClick={() => setGrantsPage((p) => p - 1)}
                  className="h-8 w-8 p-0"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={grantsPage >= grantsMeta.totalPages}
                  onClick={() => setGrantsPage((p) => p + 1)}
                  className="h-8 w-8 p-0"
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reject Reason Modal */}
      <Dialog open={Boolean(rejectModalItem)} onOpenChange={(open) => !open && setRejectModalItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tolak Permintaan Akses</DialogTitle>
            <DialogDescription>
              Berikan catatan alasan penolakan untuk{' '}
              <strong className="text-[#0F172A]">{rejectModalItem?.user?.name}</strong> (opsional).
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
            <Button variant="outline" onClick={() => setRejectModalItem(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={actionLoading !== null}>
              {actionLoading !== null ? 'Memproses...' : 'Tolak Permintaan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Extend Modal */}
      <Dialog open={Boolean(extendItem)} onOpenChange={(open) => !open && setExtendItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Perpanjang Izin Menonton</DialogTitle>
            <DialogDescription>
              Tambahkan durasi waktu untuk <strong className="text-[#0F172A]">{extendItem?.user?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: '+15 Menit', value: 15 },
              { label: '+1 Jam', value: 60 },
              { label: '+24 Jam', value: 1440 },
              { label: '+7 Hari', value: 10080 },
            ].map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setExtendMinutes(p.value)}
                className={`py-2 px-3 text-xs font-medium rounded-[8px] border transition-colors ${
                  extendMinutes === p.value
                    ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5] font-semibold'
                    : 'border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="pt-1">
            <label htmlFor="extend-custom-minutes" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Atau masukkan durasi kustom (menit, maks. 43200):
            </label>
            <Input
              id="extend-custom-minutes"
              type="number"
              min={1}
              max={43200}
              value={extendMinutes}
              onChange={(e) => setExtendMinutes(Math.max(1, Number(e.target.value) || 1))}
              className="h-9 text-xs font-mono"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtendItem(null)}>
              Batal
            </Button>
            <Button onClick={handleExtend} disabled={isExtending}>
              {isExtending ? 'Menyimpan...' : 'Perpanjang'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation */}
      <Dialog open={Boolean(revokeItem)} onOpenChange={(open) => !open && setRevokeItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cabut Izin Menonton?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#64748B]">
            Akses video <strong className="text-[#0F172A]">{revokeItem?.video?.title}</strong> milik{' '}
            <strong className="text-[#0F172A]">{revokeItem?.user?.name}</strong> akan langsung dihentikan.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeItem(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleRevoke} disabled={isRevoking}>
              {isRevoking ? 'Mencabut...' : 'Ya, Cabut Akses'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
