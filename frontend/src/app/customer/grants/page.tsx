'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import { ChevronLeft, ChevronRight, Play, Key, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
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

export default function CustomerGrantsAndRequestsPage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'requests' ? 'requests' : 'grants';

  const [activeTab, setActiveTab] = useState<'grants' | 'requests'>(initialTab);

  // Grants state
  const [grants, setGrants] = useState<any[]>([]);
  const [grantsMeta, setGrantsMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [grantsPage, setGrantsPage] = useState(1);
  const [isLoadingGrants, setIsLoadingGrants] = useState(true);

  // Requests state
  const [requests, setRequests] = useState<any[]>([]);
  const [requestsMeta, setRequestsMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [requestsPage, setRequestsPage] = useState(1);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);

  // Re-request modal (Ajukan Ulang)
  const [reRequestGrant, setReRequestGrant] = useState<any>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cancel pending request dialog
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchGrants = useCallback(async () => {
    setIsLoadingGrants(true);
    try {
      const q = new URLSearchParams({
        page: grantsPage.toString(),
        limit: '10',
      });
      const res = await apiRequest(`/api/grants/my?${q.toString()}`);
      setGrants(res.data || []);
      setGrantsMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat daftar izin menonton');
    } finally {
      setIsLoadingGrants(false);
    }
  }, [grantsPage]);

  const fetchRequests = useCallback(async () => {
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

  useEffect(() => {
    fetchGrants();
  }, [fetchGrants]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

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

  const handleReRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reRequestGrant) return;
    setIsSubmitting(true);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          video_id: reRequestGrant.video_id,
          note: note.trim() || undefined,
        }),
      });
      toast.success('Permintaan akses ulang terkirim', 'Menunggu persetujuan administrator.');
      setReRequestGrant(null);
      setNote('');
      await fetchRequests();
    } catch (err: any) {
      toast.error('Gagal mengajukan permintaan ulang', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!cancelId) return;
    setIsCancelling(true);
    try {
      await apiRequest(`/api/requests/${cancelId}/cancel`, { method: 'PATCH' });
      toast.success('Permintaan akses dibatalkan');
      setCancelId(null);
      await fetchRequests();
    } catch (err: any) {
      toast.error('Gagal membatalkan permintaan', err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Segmented Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#F8FAFC]">
            Izin &amp; Riwayat Akses
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Pantau masa berlaku izin menonton yang sedang aktif beserta status seluruh pengajuan Anda dalam satu tempat.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tab izin dan riwayat"
          className="inline-flex self-start md:self-auto rounded-[10px] border border-[#293548] bg-[#151E30] p-1"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'grants'}
            onClick={() => setActiveTab('grants')}
            className={`px-4 py-2 rounded-[8px] text-xs font-semibold transition-colors ${
              activeTab === 'grants'
                ? 'bg-[#8B5CF6] text-white shadow-sm'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Izin Menonton ({grantsMeta.total})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'requests'}
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2 rounded-[8px] text-xs font-semibold transition-colors ${
              activeTab === 'requests'
                ? 'bg-[#8B5CF6] text-white shadow-sm'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Riwayat Permintaan ({requestsMeta.total})
          </button>
        </div>
      </div>

      {/* Tab 1: Izin Menonton */}
      {activeTab === 'grants' && (
        <div className="rounded-[12px] border border-[#293548] bg-[#151E30] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1E293B]/60 border-b border-[#293548] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                <tr>
                  <th className="py-3.5 px-5">Video</th>
                  <th className="py-3.5 px-5">Mulai Izin</th>
                  <th className="py-3.5 px-5">Batas Kedaluwarsa</th>
                  <th className="py-3.5 px-5">Status &amp; Sisa Waktu</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#293548]">
                {isLoadingGrants ? (
                  <tr>
                    <td colSpan={5} className="p-5">
                      <div className="space-y-3">
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                      </div>
                    </td>
                  </tr>
                ) : grants.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center">
                      <Key className="w-9 h-9 text-[#94A3B8]/40 mx-auto mb-2" />
                      <p className="text-sm font-medium text-[#F8FAFC]">Belum ada izin menonton</p>
                      <p className="text-xs text-[#94A3B8] mt-1">
                        Ajukan akses dari Beranda &amp; Katalog untuk mulai menonton video.
                      </p>
                    </td>
                  </tr>
                ) : (
                  grants.map((g) => (
                    <tr key={g.id} className="hover:bg-[#1E293B]/40 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#F8FAFC]">{g.video?.title || 'Video'}</p>
                        <p className="text-[11px] font-mono text-[#94A3B8] mt-0.5">
                          #IZN-{String(g.id).padStart(4, '0')}
                        </p>
                      </td>
                      <td className="py-4 px-5 text-xs font-mono text-[#94A3B8]">
                        {formatDateTime(g.starts_at)}
                      </td>
                      <td className="py-4 px-5 text-xs font-mono text-[#F8FAFC]">
                        {formatDateTime(g.expires_at)}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2.5">
                          <Badge
                            variant={
                              g.status === 'active'
                                ? 'active-dark'
                                : g.status === 'revoked'
                                ? 'revoked-dark'
                                : 'expired-dark'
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
                            <span className="font-mono text-xs font-semibold text-[#22C55E]">
                              {formatRemainingSeconds(g.remaining_seconds)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right">
                        {g.status === 'active' ? (
                          <Button
                            asChild
                            size="sm"
                            className="h-8 px-3.5 text-xs bg-[#8B5CF6] hover:bg-[#7C3AED] text-white"
                          >
                            <Link href={`/customer/watch/${g.video_id}`}>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Tonton</span>
                            </Link>
                          </Button>
                        ) : g.status === 'expired' ? (
                          <Button
                            size="sm"
                            variant="outline-dark"
                            onClick={() => {
                              setReRequestGrant(g);
                              setNote('');
                            }}
                            className="h-8 px-3 text-xs hover:border-[#8B5CF6]"
                          >
                            Ajukan Ulang
                          </Button>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">Berakhir</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {grantsMeta.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#293548] flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                Halaman <strong className="text-[#F8FAFC]">{grantsMeta.page}</strong> dari{' '}
                <strong className="text-[#F8FAFC]">{grantsMeta.totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline-dark"
                  size="sm"
                  disabled={grantsPage <= 1}
                  onClick={() => setGrantsPage((p) => p - 1)}
                  className="h-8 w-8 p-0"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline-dark"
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

      {/* Tab 2: Riwayat Permintaan */}
      {activeTab === 'requests' && (
        <div className="rounded-[12px] border border-[#293548] bg-[#151E30] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1E293B]/60 border-b border-[#293548] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                <tr>
                  <th className="py-3.5 px-5">Video</th>
                  <th className="py-3.5 px-5">Catatan Pemohon</th>
                  <th className="py-3.5 px-5">Status &amp; Catatan Admin</th>
                  <th className="py-3.5 px-5">Tanggal Pengajuan</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#293548]">
                {isLoadingRequests ? (
                  <tr>
                    <td colSpan={5} className="p-5">
                      <div className="space-y-3">
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                        <Skeleton className="h-10 w-full bg-[#1E293B]" />
                      </div>
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-16 text-center">
                      <Inbox className="w-9 h-9 text-[#94A3B8]/40 mx-auto mb-2" />
                      <p className="text-sm font-medium text-[#F8FAFC]">Belum ada riwayat permintaan</p>
                      <p className="text-xs text-[#94A3B8] mt-1">
                        Seluruh pengajuan izin menonton Anda akan tercatat di sini.
                      </p>
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r.id} className="hover:bg-[#1E293B]/40 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#F8FAFC]">{r.video?.title || 'Video'}</p>
                        <p className="text-[11px] font-mono text-[#94A3B8] mt-0.5">
                          #REQ-{String(r.id).padStart(4, '0')}
                        </p>
                      </td>
                      <td className="py-4 px-5 text-xs text-[#94A3B8] max-w-xs truncate">
                        {r.note || '-'}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              r.status === 'pending'
                                ? 'pending-dark'
                                : r.status === 'approved'
                                ? 'approved-dark'
                                : r.status === 'rejected'
                                ? 'rejected-dark'
                                : 'cancelled-dark'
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
                          {r.admin_note && (
                            <span className="text-xs text-[#94A3B8]">({r.admin_note})</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-xs font-mono text-[#94A3B8]">
                        {formatDateTime(r.created_at)}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {r.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="outline-dark"
                            onClick={() => setCancelId(r.id)}
                            className="h-8 px-3 text-xs"
                          >
                            Batalkan
                          </Button>
                        ) : r.status === 'approved' ? (
                          <Button
                            asChild
                            size="sm"
                            className="h-8 px-3.5 text-xs bg-[#8B5CF6] hover:bg-[#7C3AED] text-white"
                          >
                            <Link href={`/customer/watch/${r.video_id}`}>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Tonton</span>
                            </Link>
                          </Button>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {requestsMeta.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#293548] flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                Halaman <strong className="text-[#F8FAFC]">{requestsMeta.page}</strong> dari{' '}
                <strong className="text-[#F8FAFC]">{requestsMeta.totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline-dark"
                  size="sm"
                  disabled={requestsPage <= 1}
                  onClick={() => setRequestsPage((p) => p - 1)}
                  className="h-8 w-8 p-0"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline-dark"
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
      )}

      {/* Re-Request Modal */}
      <Dialog open={Boolean(reRequestGrant)} onOpenChange={(open) => !open && setReRequestGrant(null)}>
        <DialogContent className="bg-[#151E30] border-[#293548] text-[#F8FAFC] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC]">Ajukan Akses Ulang</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Kirim permohonan izin menonton baru untuk{' '}
              <strong className="text-[#F8FAFC]">{reRequestGrant?.video?.title}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleReRequest} className="space-y-4">
            <div>
              <label htmlFor="rerequest-note" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Catatan untuk Admin (Opsional)
              </label>
              <Textarea
                id="rerequest-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Alasan membutuhkan akses ulang..."
                className="bg-[#1E293B] border-[#293548] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus-visible:border-[#8B5CF6]"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline-dark" onClick={() => setReRequestGrant(null)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white"
              >
                {isSubmitting ? 'Mengirim...' : 'Kirim Permintaan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={Boolean(cancelId)} onOpenChange={(open) => !open && setCancelId(null)}>
        <DialogContent className="bg-[#151E30] border-[#293548] text-[#F8FAFC] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC]">Batalkan Permintaan?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#94A3B8]">
            Permohonan akses video yang sedang menunggu tinjauan admin akan dibatalkan.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline-dark" onClick={() => setCancelId(null)}>
              Kembali
            </Button>
            <Button type="button" variant="destructive" disabled={isCancelling} onClick={handleCancelRequest}>
              {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
