'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { apiRequest } from '@/lib/api';
import { formatBytes, formatDateTime, formatDuration, formatRemainingSeconds, getVideoThumbnail } from '@/lib/utils';
import { Search, Play, Clock, Film, Lock, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { StaggerContainer, StaggerItem } from '@/components/ui/motion';
import { toast } from '@/components/ui/toaster';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

export default function CustomerDashboardPage() {
  const { user } = useAuth();
  const [videos, setVideos] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [accessFilter, setAccessFilter] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const [requestModalVideo, setRequestModalVideo] = useState<any>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [cancelReqId, setCancelReqId] = useState<number | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '12',
        search: search.trim(),
      });
      const res = await apiRequest(`/api/videos?${q.toString()}`);
      setVideos(res.data || []);
      setMeta(res.meta || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat katalog video');
    } finally {
      setIsLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  useEffect(() => {
    const interval = setInterval(() => {
      setVideos((prevVideos) =>
        prevVideos.map((v) => {
          if (v.access_state === 'active' && v.remaining_seconds > 0) {
            const nextRemaining = v.remaining_seconds - 1;
            if (nextRemaining <= 0) {
              return { ...v, access_state: 'expired', remaining_seconds: 0 };
            }
            return { ...v, remaining_seconds: nextRemaining };
          }
          return v;
        })
      );
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModalVideo) return;

    setIsSubmitting(true);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          video_id: requestModalVideo.id,
          note: note.trim() || undefined,
        }),
      });
      toast.success('Permintaan akses terkirim', 'Menunggu persetujuan administrator.');
      setRequestModalVideo(null);
      setNote('');
      await fetchVideos();
    } catch (err: any) {
      toast.error('Gagal mengajukan permintaan', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!cancelReqId) return;
    setIsCancelling(true);
    try {
      await apiRequest(`/api/requests/${cancelReqId}/cancel`, { method: 'PATCH' });
      toast.success('Permintaan akses dibatalkan');
      setCancelReqId(null);
      await fetchVideos();
    } catch (err: any) {
      toast.error('Gagal membatalkan permintaan', err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  const activeVideos = videos.filter((v) => v.access_state === 'active');
  const pendingCount = videos.filter((v) => v.access_state === 'pending').length;
  const expiredCount = videos.filter((v) => v.access_state === 'expired' || v.access_state === 'rejected').length;
  const needAccessCount = videos.filter(
    (v) => !v.access_state || v.access_state === 'none'
  ).length;

  const spotlightVideo = activeVideos[0] || null;

  const filteredVideos = accessFilter
    ? videos.filter((v) => {
      if (accessFilter === 'active') return v.access_state === 'active';
      if (accessFilter === 'pending') return v.access_state === 'pending';
      if (accessFilter === 'expired') return v.access_state === 'expired' || v.access_state === 'rejected';
      if (accessFilter === 'available') return !v.access_state || v.access_state === 'none';
      return true;
    })
    : videos;

  const filterChips = [
    { label: `Semua (${videos.length})`, value: '' },
    { label: `Aktif (${activeVideos.length})`, value: 'active' },
    ...(pendingCount > 0 ? [{ label: `Menunggu (${pendingCount})`, value: 'pending' }] : []),
    { label: `Kedaluwarsa (${expiredCount})`, value: 'expired' },
    { label: `Perlu Akses (${needAccessCount})`, value: 'available' },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Compact Metric Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#F8FAFC]">
            Halo, {user?.name}
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {activeVideos.length > 0
              ? `Anda memiliki ${activeVideos.length} video dengan izin aktif. Pilih materi untuk langsung menonton atau ajukan akses dari katalog.`
              : 'Pilih materi dari katalog di bawah untuk mengajukan izin menonton.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-4 self-start lg:self-auto rounded-[10px] border border-[#293548] bg-[#151E30] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
            <span className="text-[#94A3B8]">Aktif</span>
            <strong className="text-[#F8FAFC] tabular-nums">{activeVideos.length}</strong>
          </div>
          <div className="h-4 w-px bg-[#293548]" />
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span className="text-[#94A3B8]">Menunggu</span>
            <strong className="text-[#F8FAFC] tabular-nums">{pendingCount}</strong>
          </div>
          <div className="h-4 w-px bg-[#293548]" />
          <div className="flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#94A3B8]" />
            <span className="text-[#94A3B8]">Katalog</span>
            <strong className="text-[#F8FAFC] tabular-nums">{meta.total}</strong>
          </div>
        </div>
      </section>

      {/* Active Video Spotlight */}
      {!isLoading && spotlightVideo && !search && !accessFilter && (
        <section aria-label="Siap Ditonton Sekarang" className="rounded-[12px] border border-[#293548] bg-[#151E30] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 Columns: Large Spotlight Thumbnail */}
          <div className="lg:col-span-7 relative aspect-video lg:aspect-auto lg:h-[400px] bg-[#0B1120] border-b lg:border-b-0 lg:border-r border-[#293548] overflow-hidden group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getVideoThumbnail(spotlightVideo)}
              alt={spotlightVideo.title}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/70 to-transparent flex items-end justify-between gap-3">
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#064E3B] text-[#6EE7B7] text-xs font-medium"
              >
                <span className="status-dot status-dot-active" />
                <span>Izin Aktif</span>
              </span>
              <span className="rounded-[8px] bg-[#0B1120]/90 border border-[#293548] px-2.5 py-1 text-xs font-mono text-[#F8FAFC] tabular-nums">
                {formatDuration(spotlightVideo.duration_sec)
                  ? `${formatDuration(spotlightVideo.duration_sec)} • `
                  : ''}
                {spotlightVideo.mime_type?.replace('video/', '').toUpperCase() || 'MP4'}
                {spotlightVideo.size_bytes ? ` ${formatBytes(spotlightVideo.size_bytes)}` : ''}
              </span>
            </div>
          </div>

          {/* Right 5 Columns: Spotlight Detail */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                  #VID-{String(spotlightVideo.id).padStart(4, '0')}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2E1065] text-[#DDD6FE] px-3 py-1 text-xs font-mono font-medium tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Sisa {formatRemainingSeconds(spotlightVideo.remaining_seconds)}</span>
                </span>
              </div>

              <h2 className="text-2xl font-semibold tracking-[-0.02em] leading-8 text-[#F8FAFC]">
                {spotlightVideo.title}
              </h2>
              <p className="text-sm text-[#94A3B8] leading-5 line-clamp-4">
                {spotlightVideo.description || 'Materi video privat MEDIATAMA yang siap diputar selama masa berlaku izin Anda.'}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#293548]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">
                  {spotlightVideo.expires_at ? 'Batas akses' : 'Diunggah'}
                </span>
                <span className="font-mono font-medium text-[#F8FAFC] tabular-nums">
                  {formatDateTime(spotlightVideo.expires_at || spotlightVideo.created_at)}
                </span>
              </div>
              <Button asChild size="lg" className="w-full min-h-[44px] bg-[#7C3AED] hover:bg-[#8B5CF6] text-white font-medium">
                <Link href={`/customer/watch/${spotlightVideo.id}`}>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Tonton Sekarang</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Catalog Section (2x2 Balanced Horizontal Grid) */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#F8FAFC] mr-2">Semua Katalog</h2>
            {filterChips.map((chip) => (
              <button
                key={chip.value}
                onClick={() => setAccessFilter(chip.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${accessFilter === chip.value
                  ? 'bg-[#8B5CF6] text-white border-[#8B5CF6]'
                  : 'bg-[#151E30] text-[#94A3B8] border-[#293548] hover:text-[#F8FAFC]'
                  }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari judul video..."
              aria-label="Cari judul video"
              className="pl-10 bg-[#151E30] border-[#293548] text-[#F8FAFC] placeholder:text-[#94A3B8] focus-visible:border-[#8B5CF6] focus-visible:ring-[#8B5CF6]/25"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-40 bg-[#151E30] border border-[#293548] rounded-[12px]" />
            ))}
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="rounded-[12px] border border-[#293548] bg-[#151E30] py-16 px-4 text-center">
            <Film className="w-9 h-9 text-[#94A3B8]/40 mx-auto mb-3" />
            <p className="text-base font-semibold text-[#F8FAFC]">Tidak ada video ditemukan</p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Ubah filter status atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredVideos.map((v) => (
              <StaggerItem key={v.id} className="flex">
                <div className="group w-full rounded-[12px] border border-[#293548] bg-[#151E30] overflow-hidden flex flex-col sm:flex-row hover:border-[#8B5CF6]/60 transition-colors">
                  {/* Left Thumbnail Column */}
                  <div className="sm:w-52 lg:w-60 shrink-0 relative aspect-video sm:aspect-auto sm:min-h-[160px] bg-[#0B1120] border-b sm:border-b-0 sm:border-r border-[#293548] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getVideoThumbnail(v)}
                      alt={v.title}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/85 via-transparent to-transparent" />
                    <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                      <div className="flex justify-end">
                        <div className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#293548] bg-[#0B1120]/80 backdrop-blur-sm text-[#F8FAFC] group-hover:text-[#8B5CF6] transition-colors">
                          {v.access_state === 'active' ? (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                        </div>
                      </div>
                      <span className="self-start rounded-[6px] bg-[#0B1120]/85 backdrop-blur-sm border border-[#293548] px-2 py-0.5 text-[10px] font-mono text-[#F8FAFC]">
                        {formatDuration(v.duration_sec) || `#VID-${String(v.id).padStart(4, '0')}`}
                      </span>
                    </div>
                  </div>

                  {/* Right Content Column */}
                  <div className="flex-1 p-4 flex flex-col justify-between gap-3 min-w-0">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-mono text-[#94A3B8] truncate">
                          {v.mime_type?.replace('video/', '').toUpperCase() || 'MP4'}
                          {v.size_bytes ? ` · ${formatBytes(v.size_bytes)}` : ''}
                        </span>
                        {v.access_state === 'active' ? (
                          <Badge variant="active-dark">
                            <span className="status-dot status-dot-active" />
                            Aktif
                          </Badge>
                        ) : v.access_state === 'pending' ? (
                          <Badge variant="pending-dark">
                            <span className="status-dot status-dot-pending" />
                            Menunggu
                          </Badge>
                        ) : v.access_state === 'rejected' ? (
                          <Badge variant="rejected-dark">
                            <span className="status-dot status-dot-rejected" />
                            Ditolak
                          </Badge>
                        ) : v.access_state === 'expired' ? (
                          <Badge variant="rejected-dark">
                            <span className="status-dot status-dot-rejected" />
                            Kedaluwarsa
                          </Badge>
                        ) : (
                          <Badge variant="expired-dark">Perlu Akses</Badge>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-[#F8FAFC] line-clamp-1">{v.title}</h3>
                      <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2 leading-relaxed">
                        {v.description || 'Materi video privat MEDIATAMA.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#293548]/60">
                      <span className="text-xs font-mono">
                        {v.access_state === 'active' ? (
                          <span className="text-[#22C55E] font-medium">
                            Sisa {formatRemainingSeconds(v.remaining_seconds)}
                          </span>
                        ) : v.access_state === 'pending' ? (
                          <span className="text-[#F59E0B]">Menunggu tinjauan</span>
                        ) : v.access_state === 'expired' ? (
                          <span className="text-[#94A3B8]">Izin berakhir</span>
                        ) : v.access_state === 'rejected' ? (
                          <span className="text-[#EF4444]">Permintaan ditolak</span>
                        ) : (
                          <span className="text-[#94A3B8]">Belum diajukan</span>
                        )}
                      </span>

                      {v.access_state === 'active' ? (
                        <Button asChild size="sm" className="h-8 px-3.5 text-xs bg-[#8B5CF6] hover:bg-[#7C3AED] text-white">
                          <Link href={`/customer/watch/${v.id}`}>Tonton</Link>
                        </Button>
                      ) : v.access_state === 'pending' ? (
                        <Button
                          size="sm"
                          variant="outline-dark"
                          onClick={() => setCancelReqId(v.request_id || v.pending_request_id)}
                          className="h-8 px-3 text-xs"
                        >
                          Batalkan
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline-dark"
                          onClick={() => {
                            setRequestModalVideo(v);
                            setNote('');
                          }}
                          className="h-8 px-3 text-xs hover:border-[#8B5CF6]"
                        >
                          Ajukan Akses
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[#94A3B8] pt-2">
            <span>
              Halaman <strong className="text-[#F8FAFC]">{meta.page}</strong> dari{' '}
              <strong className="text-[#F8FAFC]">{meta.totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline-dark"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 w-8 p-0"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline-dark"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 w-8 p-0"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Request Access Modal */}
      <Dialog open={Boolean(requestModalVideo)} onOpenChange={(open) => !open && setRequestModalVideo(null)}>
        <DialogContent className="bg-[#151E30] border-[#293548] text-[#F8FAFC] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC]">Ajukan Izin Menonton</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Kirim permintaan akses ke admin untuk video{' '}
              <strong className="text-[#F8FAFC]">{requestModalVideo?.title}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRequestAccess} className="space-y-4">
            <div>
              <label htmlFor="request-note" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Catatan untuk Admin (Opsional)
              </label>
              <Textarea
                id="request-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Membutuhkan akses untuk pelatihan tim..."
                className="bg-[#1E293B] border-[#293548] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus-visible:border-[#8B5CF6]"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline-dark" onClick={() => setRequestModalVideo(null)}>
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
      <Dialog open={Boolean(cancelReqId)} onOpenChange={(open) => !open && setCancelReqId(null)}>
        <DialogContent className="bg-[#151E30] border-[#293548] text-[#F8FAFC] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC]">Batalkan Permintaan?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#94A3B8]">
            Permohonan akses video yang sedang menunggu tinjauan admin akan dibatalkan.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline-dark" onClick={() => setCancelReqId(null)}>
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isCancelling}
              onClick={handleCancelRequest}
            >
              {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
