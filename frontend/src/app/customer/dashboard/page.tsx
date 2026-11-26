'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatRemainingSeconds } from '@/lib/utils';
import {
  Film,
  Play,
  Clock,
  CheckCircle,
  AlertCircle,
  Search,
  Lock,
  RotateCcw,
  Send,
  X,
  FileQuestion
} from 'lucide-react';

export default function CustomerDashboardPage() {
  const [videos, setVideos] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  // Request Access Modal
  const [requestModalVideo, setRequestModalVideo] = useState<any>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cancel Request Action
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchVideos = async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '12',
        search: search.trim()
      });
      const res = await apiRequest(`/api/videos?${q.toString()}`);
      setVideos(res.data);
      setMeta(res.meta);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, [page, search]);

  // Live countdown ticker for active video cards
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
          note: note.trim() || undefined
        })
      });
      setRequestModalVideo(null);
      setNote('');
      await fetchVideos();
    } catch (err: any) {
      alert(err.message || 'Gagal mengajukan permintaan akses.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async (requestId: number) => {
    if (!confirm('Batalkan permintaan akses ini?')) return;
    setActionLoading(requestId);
    try {
      await apiRequest(`/api/requests/${requestId}/cancel`, { method: 'PATCH' });
      await fetchVideos();
    } catch (err: any) {
      alert(err.message || 'Gagal membatalkan permintaan.');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Katalog Video</h1>
          <p className="text-sm text-slate-500 mt-1">
            Pilih video yang ingin Anda tonton. Ajukan permohonan akses jika belum memiliki izin aktif.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari video..."
            className="w-full text-sm rounded-lg border border-slate-300 pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 bg-white"
          />
        </div>
      </div>

      {/* Videos Grid */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
            <span className="text-xs text-slate-500">Memuat katalog video...</span>
          </div>
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Film className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-700 text-base">Tidak ada video tersedia</h3>
          <p className="text-xs text-slate-500 mt-1">
            Belum ada video yang dipublikasikan atau cocok dengan pencarian Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video) => {
            const state = video.access_state || 'none';

            return (
              <div
                key={video.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden"
              >
                {/* Thumbnail / Header Banner */}
                <div className="h-44 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 relative flex items-center justify-center p-6 text-white text-center">
                  <div className="absolute inset-0 bg-black/20" />
                  <div className="relative z-10 flex flex-col items-center">
                    <div className="w-12 h-12 rounded-full bg-indigo-600/80 border border-indigo-400/40 flex items-center justify-center mb-2 shadow-lg">
                      {state === 'active' ? (
                        <Play className="w-6 h-6 text-white ml-0.5 fill-current" />
                      ) : state === 'pending' ? (
                        <Clock className="w-6 h-6 text-amber-300" />
                      ) : (
                        <Lock className="w-6 h-6 text-indigo-200" />
                      )}
                    </div>
                    <span className="text-xs font-medium text-slate-300">
                      {video.duration_sec ? `${Math.floor(video.duration_sec / 60)} Menit` : 'Video'}
                    </span>
                  </div>

                  {/* Top-Right Access State Badge */}
                  <div className="absolute top-3 right-3 z-10">
                    {state === 'active' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white shadow-sm">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Izin Aktif</span>
                      </span>
                    )}
                    {state === 'pending' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500 text-white shadow-sm">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Menunggu</span>
                      </span>
                    )}
                    {state === 'expired' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-700 text-slate-200 shadow-sm">
                        <span>Kedaluwarsa</span>
                      </span>
                    )}
                    {state === 'rejected' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-600 text-white shadow-sm">
                        <span>Ditolak</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base line-clamp-1">{video.title}</h3>
                    <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                      {video.description || 'Tidak ada deskripsi untuk video ini.'}
                    </p>

                    {/* Additional Status Details */}
                    {state === 'active' && (
                      <div className="mt-4 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
                        <span className="font-medium">Sisa Waktu Menonton:</span>
                        <span className="font-mono font-bold text-sm text-emerald-700">
                          {formatRemainingSeconds(video.remaining_seconds)}
                        </span>
                      </div>
                    )}

                    {state === 'rejected' && video.admin_note && (
                      <div className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        <span className="font-semibold">Catatan Admin:</span> {video.admin_note}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons matching access_state */}
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    {state === 'active' ? (
                      <Link
                        href={`/customer/watch/${video.id}`}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Tonton Video Sekarang</span>
                      </Link>
                    ) : state === 'pending' ? (
                      <div className="space-y-2">
                        <button
                          disabled
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 text-slate-400 text-sm font-semibold cursor-not-allowed"
                        >
                          <Clock className="w-4 h-4" />
                          <span>Menunggu Persetujuan Admin</span>
                        </button>
                        {video.request_id && (
                          <button
                            type="button"
                            disabled={actionLoading === video.request_id}
                            onClick={() => handleCancelRequest(video.request_id)}
                            className="w-full text-center text-xs text-rose-600 hover:text-rose-700 font-medium py-1"
                          >
                            {actionLoading === video.request_id ? 'Membatalkan...' : 'Batalkan Permintaan'}
                          </button>
                        )}
                      </div>
                    ) : state === 'expired' || state === 'rejected' ? (
                      <button
                        onClick={() => {
                          setRequestModalVideo(video);
                          setNote('');
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-sm font-semibold transition-all"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Minta Akses Ulang</span>
                      </button>
                    ) : (
                      /* state === 'none' */
                      <button
                        onClick={() => {
                          setRequestModalVideo(video);
                          setNote('');
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold shadow-md shadow-indigo-600/20 transition-all"
                      >
                        <Send className="w-4 h-4" />
                        <span>Minta Akses Menonton</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* REQUEST ACCESS MODAL */}
      {requestModalVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base">Ajukan Permintaan Akses</h3>
              <button
                onClick={() => setRequestModalVideo(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Anda mengajukan permintaan izin menonton untuk video:{' '}
              <strong className="text-slate-900">&ldquo;{requestModalVideo.title}&rdquo;</strong>.
              Admin akan meninjau dan menentukan durasi waktu menonton untuk Anda.
            </p>

            <form onSubmit={handleRequestAccess} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Alasan / Catatan Permohonan (Opsional):
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Butuh menonton untuk keperluan evaluasi materi teknis..."
                  className="w-full text-sm border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRequestModalVideo(null)}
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
                  <span>Kirim Permintaan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
