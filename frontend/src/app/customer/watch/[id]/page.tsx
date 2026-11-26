'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import {
  ArrowLeft,
  Clock,
  AlertTriangle,
  RotateCcw,
  Film,
  ShieldAlert,
  Send,
  X,
  CheckCircle
} from 'lucide-react';

export default function WatchVideoPage() {
  const params = useParams();
  const router = useRouter();
  const videoId = params.id as string;

  const [video, setVideo] = useState<any>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [expiredReason, setExpiredReason] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Request Access Again Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchVideoDetails = async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest(`/api/videos/${videoId}`);
      const v = res.data;
      setVideo(v);

      if (v.access_state !== 'active') {
        setIsExpired(true);
        setRemainingSeconds(0);
        if (v.access_state === 'expired') {
          setExpiredReason('Masa izin menonton video ini telah kedaluwarsa.');
        } else if (v.access_state === 'rejected') {
          setExpiredReason('Permintaan akses Anda untuk video ini telah ditolak.');
        } else {
          setExpiredReason('Anda belum memiliki izin menonton yang disetujui untuk video ini.');
        }
      } else {
        setIsExpired(false);
        setRemainingSeconds(v.remaining_seconds || 0);
      }
    } catch (err: any) {
      setIsExpired(true);
      setExpiredReason(err.message || 'Tidak dapat memuat informasi video atau izin akses.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVideoDetails();
  }, [videoId]);

  // Live Countdown Timer
  useEffect(() => {
    if (isExpired || remainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsExpired(true);
          setExpiredReason('Waktu izin menonton telah habis (kedaluwarsa). Pemutaran dihentikan.');
          if (videoRef.current) {
            videoRef.current.pause();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isExpired, remainingSeconds]);

  // Handle video element error (e.g. HTTP 403 Access Expired / Denied during streaming)
  const handleVideoError = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setIsExpired(true);
    setExpiredReason('Akses streaming ditolak oleh server (izin kedaluwarsa atau telah dicabut admin).');
  };

  const handleRequestAgain = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          video_id: Number(videoId),
          note: note.trim() || undefined
        })
      });
      setRequestSuccess(true);
      setModalOpen(false);
      setNote('');
    } catch (err: any) {
      alert(err.message || 'Gagal mengajukan permintaan akses ulang.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <span className="text-xs text-slate-500">Memeriksa izin menonton...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Navigation & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/customer/dashboard"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-sm transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog Video</span>
        </Link>

        {/* Live Countdown Display */}
        {!isExpired && (
          <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-emerald-200 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-700">
              <Clock className="w-4 h-4 animate-pulse" />
              <span className="text-xs font-semibold">Sisa Waktu Menonton:</span>
            </div>
            <span className="font-mono text-base font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300">
              {formatRemainingSeconds(remainingSeconds)}
            </span>
          </div>
        )}
      </div>

      {/* VIDEO PLAYER CONTAINER */}
      <div className="bg-slate-950 rounded-2xl overflow-hidden shadow-2xl border border-slate-800 relative aspect-video flex items-center justify-center">
        {isExpired ? (
          /* EXPIRED / ACCESS DENIED OVERLAY */
          <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-white z-20">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center mb-4 shadow-xl">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold tracking-tight text-white mb-2">
              Akses Menonton Telah Berakhir
            </h2>

            <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
              {expiredReason ||
                'Masa berlaku izin menonton video ini telah habis atau dicabut oleh administrator.'}
            </p>

            {requestSuccess ? (
              <div className="flex items-center gap-2 p-3 bg-emerald-950/40 border border-emerald-800 text-emerald-300 rounded-xl text-xs font-semibold">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>Permintaan akses ulang berhasil dikirim! Menunggu persetujuan admin.</span>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setModalOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Minta Akses Ulang</span>
                </button>
                <Link
                  href="/customer/dashboard"
                  className="px-4 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors"
                >
                  Kembali ke Katalog
                </Link>
              </div>
            )}
          </div>
        ) : (
          /* ACTIVE VIDEO PLAYER */
          <video
            ref={videoRef}
            controls
            autoPlay
            controlsList="nodownload"
            onError={handleVideoError}
            className="w-full h-full object-contain"
            src={`/api/stream/${videoId}`}
          >
            Browser Anda tidak mendukung elemen video HTML5.
          </video>
        )}
      </div>

      {/* VIDEO METADATA & DETAILS CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{video?.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Diunggah pada: {formatDateTime(video?.created_at)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                isExpired
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {isExpired ? 'Akses Kedaluwarsa' : 'Izin Aktif'}
            </span>
          </div>
        </div>

        <hr className="border-slate-100" />

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Deskripsi Video
          </h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {video?.description || 'Tidak ada keterangan tambahan untuk video ini.'}
          </p>
        </div>

        {video?.expires_at && (
          <div className="pt-2 text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>
              Batas waktu akses: <strong className="text-slate-700">{formatDateTime(video.expires_at)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* REQUEST AGAIN MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base">Ajukan Permintaan Akses Ulang</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Kirim permohonan baru kepada administrator untuk mendapatkan durasi izin menonton kembali.
            </p>

            <form onSubmit={handleRequestAgain} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Catatan Permohonan (Opsional):
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Butuh tambahan waktu menonton untuk menyelesaikan review..."
                  className="w-full text-sm border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                >
                  {isSubmitting && (
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  <span>Kirim Permohonan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
