'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatBytes, formatDateTime, formatRemainingSeconds, getVideoThumbnail } from '@/lib/utils';
import { ArrowLeft, Clock, AlertTriangle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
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

export default function WatchVideoPage() {
  const params = useParams();
  const videoId = params.id as string;

  const [video, setVideo] = useState<any>(null);
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [accessState, setAccessState] = useState<
    'active' | 'none' | 'pending' | 'rejected' | 'expired' | 'revoked'
  >('none');
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [expiredReason, setExpiredReason] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchVideoDetails = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest(`/api/videos/${videoId}`);
      const v = res.data;
      setVideo(v);

      const state = (v.access_state || 'none') as
        | 'active'
        | 'none'
        | 'pending'
        | 'rejected'
        | 'expired'
        | 'revoked';
      setAccessState(state);

      if (state !== 'active') {
        setIsExpired(true);
        setRemainingSeconds(0);
        if (state === 'expired') {
          setExpiredReason('Masa izin menonton video ini telah habis. Anda dapat mengajukan permintaan akses ulang.');
        } else if (state === 'revoked') {
          setExpiredReason('Izin menonton Anda untuk video ini telah dicabut oleh administrator.');
        } else if (state === 'pending') {
          setExpiredReason('Permohonan akses Anda untuk video ini sedang menunggu persetujuan administrator.');
        } else if (state === 'rejected') {
          setExpiredReason('Permintaan akses Anda sebelumnya ditolak oleh administrator. Anda dapat mengajukan ulang.');
        } else {
          setExpiredReason('Anda belum mengajukan permohonan akses untuk video ini. Ajukan izin terlebih dahulu agar admin dapat menyetujuinya.');
        }
      } else {
        setIsExpired(false);
        const serverRemaining = v.remaining_seconds || 0;
        const targetMs = v.expires_at
          ? new Date(v.expires_at).getTime()
          : Date.now() + serverRemaining * 1000;
        setExpiresAtMs(targetMs);
        setRemainingSeconds(Math.max(0, Math.floor((targetMs - Date.now()) / 1000)));
      }
    } catch (err: any) {
      setAccessState('none');
      setIsExpired(true);
      setExpiredReason(err.message || 'Tidak dapat memuat informasi izin akses video.');
    } finally {
      setIsLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    fetchVideoDetails();
  }, [fetchVideoDetails]);

  useEffect(() => {
    if (isExpired || !expiresAtMs) return;

    const tick = () => {
      const next = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0) {
        setAccessState('expired');
        setIsExpired(true);
        setExpiredReason('Masa izin menonton telah berakhir.');
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [isExpired, expiresAtMs]);

  const handleVideoError = async () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    try {
      const res = await apiRequest(`/api/videos/${videoId}`);
      const state = res.data?.access_state || 'expired';
      setAccessState(state);
      setIsExpired(true);
      if (state === 'revoked') {
        setExpiredReason('Izin menonton Anda untuk video ini telah dicabut oleh administrator.');
      } else if (state === 'expired') {
        setExpiredReason('Masa izin menonton telah berakhir.');
      } else if (state === 'none') {
        setExpiredReason('Anda belum memiliki izin menonton untuk video ini.');
      } else {
        setExpiredReason('Pemutaran video tidak dapat dilanjutkan.');
      }
    } catch {
      setAccessState('revoked');
      setIsExpired(true);
      setExpiredReason('Masa izin menonton telah berakhir atau dicabut.');
    }
  };

  const handleRequestAgain = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          video_id: Number(videoId),
          note: note.trim() || undefined,
        }),
      });
      toast.success('Permintaan akses ulang terkirim');
      setRequestSuccess(true);
      setModalOpen(false);
      setNote('');
    } catch (err: any) {
      toast.error('Gagal mengajukan permintaan akses ulang', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5 max-w-5xl mx-auto">
        <Skeleton className="h-14 w-full bg-[#151E30] rounded-[10px]" />
        <Skeleton className="aspect-video w-full bg-[#151E30] rounded-[12px]" />
        <Skeleton className="h-32 w-full bg-[#151E30] rounded-[12px]" />
      </div>
    );
  }

  const accessMeta = {
    none: {
      pill: 'Belum Ada Izin',
      badge: 'Belum Ada Izin',
      badgeVariant: 'cancelled-dark' as const,
      dotClass: 'bg-[#94A3B8]',
      pillClass: 'text-[#CBD5E1] border-[#334155] bg-[#1E293B]',
      heading: 'Anda Belum Memiliki Izin Menonton',
      cta: 'Ajukan Akses Menonton',
      dialogTitle: 'Ajukan Akses Menonton',
    },
    pending: {
      pill: 'Menunggu Persetujuan',
      badge: 'Menunggu',
      badgeVariant: 'pending-dark' as const,
      dotClass: 'status-dot-pending',
      pillClass: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/15',
      heading: 'Permintaan Akses Sedang Ditinjau',
      cta: '',
      dialogTitle: 'Ajukan Akses Menonton',
    },
    rejected: {
      pill: 'Akses Ditolak',
      badge: 'Ditolak',
      badgeVariant: 'rejected-dark' as const,
      dotClass: 'status-dot-expired',
      pillClass: 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/15',
      heading: 'Permintaan Akses Ditolak',
      cta: 'Ajukan Akses Ulang',
      dialogTitle: 'Ajukan Akses Ulang',
    },
    revoked: {
      pill: 'Akses Dicabut',
      badge: 'Dicabut',
      badgeVariant: 'revoked-dark' as const,
      dotClass: 'status-dot-expired',
      pillClass: 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/15',
      heading: 'Izin Menonton Telah Dicabut',
      cta: 'Minta Akses Ulang',
      dialogTitle: 'Minta Akses Ulang',
    },
    expired: {
      pill: 'Akses Berakhir',
      badge: 'Kedaluwarsa',
      badgeVariant: 'expired-dark' as const,
      dotClass: 'status-dot-expired',
      pillClass: 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/15',
      heading: 'Masa Izin Menonton Telah Berakhir',
      cta: 'Minta Akses Ulang',
      dialogTitle: 'Minta Akses Ulang',
    },
  };

  const blockedMeta = accessMeta[accessState === 'active' ? 'expired' : accessState];

  const headerTimerClass = isExpired
    ? blockedMeta.pillClass
    : remainingSeconds < 30
    ? 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/15'
    : remainingSeconds < 60
    ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/15'
    : 'text-[#C4B5FD] border-[#8B5CF6]/40 bg-[#8B5CF6]/15';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Focused Player Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#293548]">
        <div className="flex items-center gap-3.5 min-w-0">
          <Button asChild variant="outline-dark" size="sm" className="h-9 px-3 text-xs shrink-0">
            <Link href="/customer/dashboard">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#F8FAFC] truncate">
              {video?.title || 'Pemutar Video'}
            </h1>
            <p className="text-xs font-mono text-[#94A3B8]">
              #VID-{String(video?.id || videoId).padStart(4, '0')}
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-full border font-mono text-xs font-semibold transition-colors ${headerTimerClass}`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>
            {isExpired ? blockedMeta.pill : `Sisa Akses: ${formatRemainingSeconds(remainingSeconds)}`}
          </span>
        </div>
      </div>

      {/* Responsive 16:9 Video Player */}
      <div className="relative aspect-video w-full rounded-[12px] overflow-hidden bg-black border border-[#293548] shadow-xl flex items-center justify-center">
        <AnimatePresence mode="wait">
          {isExpired ? (
            <motion.div
              key="expired-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-[#0B1120]/95 flex flex-col items-center justify-center p-6 text-center z-30"
            >
              <div
                className={`h-12 w-12 rounded-full flex items-center justify-center mb-4 border ${
                  accessState === 'pending'
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/30'
                    : accessState === 'none'
                    ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/30'
                    : 'bg-[#EF4444]/15 border-[#EF4444]/30'
                }`}
              >
                <AlertTriangle
                  className={`w-6 h-6 ${
                    accessState === 'pending'
                      ? 'text-[#F59E0B]'
                      : accessState === 'none'
                      ? 'text-[#A78BFA]'
                      : 'text-[#EF4444]'
                  }`}
                />
              </div>
              <h2 className="text-xl font-bold text-[#F8FAFC] mb-2 tracking-tight">
                {blockedMeta.heading}
              </h2>
              <p className="text-sm text-[#94A3B8] max-w-md mb-6 leading-relaxed">
                {expiredReason}
              </p>

              {requestSuccess || accessState === 'pending' ? (
                <div className="text-xs font-medium text-[#F59E0B] border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-2.5 rounded-[8px]">
                  {requestSuccess
                    ? 'Permintaan akses telah dikirimkan ke admin.'
                    : 'Permintaan Anda sedang menunggu tinjauan admin.'}
                </div>
              ) : (
                <Button
                  onClick={() => setModalOpen(true)}
                  className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white"
                >
                  {blockedMeta.cta}
                </Button>
              )}
            </motion.div>
          ) : (
            <video
              key="active-player"
              ref={videoRef}
              controls
              autoPlay
              poster={video ? getVideoThumbnail(video) : undefined}
              controlsList="nodownload"
              onError={handleVideoError}
              className="w-full h-full object-contain"
              src={`/api/stream/${videoId}`}
            >
              Browser Anda tidak mendukung pemutar video.
            </video>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Info: Description + Detail Izin Akses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-2.5 pt-1">
          <h2 className="text-lg font-bold text-[#F8FAFC]">{video?.title}</h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed whitespace-pre-line">
            {video?.description || 'Materi video privat MEDIATAMA.'}
          </p>
        </div>

        <div className="rounded-[12px] border border-[#293548] bg-[#151E30] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Detail Izin Akses</h3>

          <dl className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#94A3B8]">Status</dt>
              <dd>
                <Badge variant={isExpired ? blockedMeta.badgeVariant : 'active-dark'}>
                  <span className={`status-dot ${isExpired ? blockedMeta.dotClass : 'status-dot-active'}`} />
                  {isExpired ? blockedMeta.badge : 'Aktif'}
                </Badge>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#94A3B8]">Sisa Waktu</dt>
              <dd className="font-mono font-semibold text-[#F8FAFC]">
                {isExpired ? '00:00:00' : formatRemainingSeconds(remainingSeconds)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#94A3B8]">Ukuran Berkas</dt>
              <dd className="font-mono text-[#F8FAFC]">
                {formatBytes(video?.size_bytes)} ({video?.mime_type?.replace('video/', '').toUpperCase() || 'MP4'})
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#94A3B8]">Diunggah</dt>
              <dd className="font-mono text-[#94A3B8]">{formatDateTime(video?.created_at)}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Request Again Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="bg-[#151E30] border-[#293548] text-[#F8FAFC] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC]">{blockedMeta.dialogTitle}</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Kirim permohonan akses untuk video <strong className="text-[#F8FAFC]">{video?.title}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRequestAgain} className="space-y-4">
            <div>
              <label htmlFor="watch-rerequest-note" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Catatan Tambahan (Opsional)
              </label>
              <Textarea
                id="watch-rerequest-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Alasan membutuhkan perpanjangan izin..."
                className="bg-[#1E293B] border-[#293548] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus-visible:border-[#8B5CF6]"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline-dark" onClick={() => setModalOpen(false)}>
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
    </div>
  );
}
