'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiRequest, uploadWithProgress } from '@/lib/api';
import { formatBytes, formatDateTime, getVideoThumbnail } from '@/lib/utils';
import { Search, Plus, Eye, Edit2, Trash2, ChevronLeft, ChevronRight, X, Film, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toaster';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export default function VideosPage() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const shouldOpenUpload = searchParams.get('upload') === '1';

  const [videos, setVideos] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1, max_upload_mb: 500 });
  const maxUploadMb = Number(meta?.max_upload_mb) || 500;
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [previewVideo, setPreviewVideo] = useState<any>(null);
  const [deleteItem, setDeleteItem] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        search: search.trim(),
      });
      if (statusFilter) q.append('status', statusFilter);

      const res = await apiRequest(`/api/videos?${q.toString()}`);
      setVideos(res.data || []);
      setMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat daftar video');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  useEffect(() => {
    if (shouldOpenUpload) {
      openAddModal();
    }
  }, [shouldOpenUpload]);

  const openAddModal = () => {
    setEditItem(null);
    setTitle('');
    setDescription('');
    setStatus('published');
    setSelectedFile(null);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setEditItem(item);
    setTitle(item.title);
    setDescription(item.description || '');
    setStatus(item.status);
    setSelectedFile(null);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!editItem && !selectedFile) {
      setFormError('Silakan pilih file video yang akan diunggah.');
      return;
    }

    if (selectedFile) {
      const validTypes = ['video/mp4', 'video/webm'];
      const lowerName = selectedFile.name.toLowerCase();
      const validExt = lowerName.endsWith('.mp4') || lowerName.endsWith('.webm');
      if (!validTypes.includes(selectedFile.type) || !validExt) {
        setFormError('Format video tidak didukung. Hanya MP4 (.mp4) dan WebM (.webm) yang diizinkan.');
        return;
      }
      if (selectedFile.size > maxUploadMb * 1024 * 1024) {
        setFormError(`Ukuran file melebihi batas maksimum ${maxUploadMb} MB.`);
        return;
      }
    }

    setIsSubmitting(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('status', status);
      if (selectedFile) {
        formData.append('file', selectedFile);
      }

      const endpoint = editItem ? `/api/videos/${editItem.id}` : '/api/videos';
      const method = editItem ? 'PATCH' : 'POST';

      await uploadWithProgress(endpoint, method, formData, (pct) => setUploadProgress(pct));
      toast.success(editItem ? 'Video diperbarui' : 'Video berhasil diunggah');
      setModalOpen(false);
      setUploadProgress(0);
      await fetchVideos();
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan video.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/videos/${deleteItem.id}`, { method: 'DELETE' });
      toast.success('Video dihapus');
      setDeleteItem(null);
      await fetchVideos();
    } catch (err: any) {
      toast.error('Gagal menghapus video', err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Manajemen Video</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Unggah, perbarui metadata, dan atur status tayang arsip video privat untuk pelanggan.
          </p>
        </div>
        <Button onClick={openAddModal} className="bg-[#4F46E5] hover:bg-[#4338CA] text-white gap-2 self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>Unggah Video</span>
        </Button>
      </div>

      {/* Unified Card: Integrated Filter + Data Table */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari judul atau ID video..."
                aria-label="Cari judul atau ID video"
                className="h-9 pl-9 text-xs"
              />
            </div>

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter status video"
              className="h-9 sm:w-40 text-xs"
            >
              <option value="">Semua Status</option>
              <option value="published">Tayang</option>
              <option value="draft">Draf</option>
            </Select>
          </div>

          <span className="text-xs font-medium text-[#64748B]">
            Total: <strong className="text-[#0F172A]">{meta.total}</strong> video
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="py-3.5 px-5">Video</th>
                <th className="py-3.5 px-5">Format &amp; Ukuran</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Diunggah</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="p-5">
                    <div className="space-y-3">
                      <Skeleton className="h-12 w-full bg-[#F1F5F9]" />
                      <Skeleton className="h-12 w-full bg-[#F1F5F9]" />
                      <Skeleton className="h-12 w-full bg-[#F1F5F9]" />
                    </div>
                  </td>
                </tr>
              ) : videos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 text-center">
                    <Film className="w-9 h-9 text-[#64748B]/40 mx-auto mb-2" />
                    <p className="text-sm font-medium text-[#0F172A]">Belum ada video</p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Unggah video pertama Anda untuk mulai mengelola katalog.
                    </p>
                  </td>
                </tr>
              ) : (
                videos.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3.5">
                        <div className="relative h-10 w-16 rounded-[6px] bg-[#0F172A] border border-[#E2E8F0] overflow-hidden shrink-0 flex items-center justify-center">
                          <Film className="w-4 h-4 text-slate-500" />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            key={getVideoThumbnail(v)}
                            src={getVideoThumbnail(v)}
                            alt={v.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate max-w-xs">{v.title}</p>
                          <p className="text-[11px] font-mono text-[#64748B]">
                            #VID-{String(v.id).padStart(4, '0')}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-[#64748B]">
                      {v.mime_type?.replace('video/', '').toUpperCase() || 'MP4'} · {formatBytes(v.size_bytes)}
                    </td>
                    <td className="py-3.5 px-5">
                      <Badge variant={v.status === 'published' ? 'active' : 'pending'}>
                        <span
                          className={`status-dot ${
                            v.status === 'published' ? 'status-dot-active' : 'status-dot-pending'
                          }`}
                        />
                        {v.status === 'published' ? 'Tayang' : 'Draf'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#64748B] font-mono">
                      {formatDateTime(v.created_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setPreviewVideo(v)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#4F46E5] hover:border-[#4F46E5]/40 hover:bg-indigo-50 transition-colors"
                          aria-label="Lihat pratinjau video"
                          title="Pratinjau"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEditModal(v)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                          aria-label="Ubah video"
                          title="Ubah"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteItem(v)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 transition-colors"
                          aria-label="Hapus video"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Halaman <strong className="text-[#0F172A]">{meta.page}</strong> dari{' '}
              <strong className="text-[#0F172A]">{meta.totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 w-8 p-0"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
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
      </div>

      {/* Upload / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Ubah Informasi Video' : 'Unggah Video Baru'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-[8px] text-[#DC2626] text-xs">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="video-title" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Judul Video *
              </label>
              <Input
                id="video-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul video"
              />
            </div>

            <div>
              <label htmlFor="video-desc" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Deskripsi
              </label>
              <Textarea
                id="video-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Keterangan materi video..."
                className="text-sm border-[#E2E8F0] rounded-[8px]"
              />
            </div>

            <div>
              <label htmlFor="video-status" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Status Publikasi
              </label>
              <Select id="video-status" value={status} onChange={(e) => setStatus(e.target.value as any)}>
                <option value="published">Tayang (Dapat diakses pelanggan)</option>
                <option value="draft">Draf (Hanya admin)</option>
              </Select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#0F172A] mb-1.5">
                File Video (.mp4 / .webm) {editItem && '(Opsional saat ubah)'}
              </span>
              <label className="flex flex-col items-center justify-center w-full rounded-[10px] border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 cursor-pointer hover:border-[#4F46E5] transition-colors">
                <Upload className="w-5 h-5 text-[#4F46E5] mb-1.5" />
                <span className="text-xs font-medium text-[#0F172A]">
                  {selectedFile ? selectedFile.name : 'Pilih file video untuk diunggah'}
                </span>
                <span className="text-[11px] text-[#64748B] mt-0.5">
                  Format MP4 atau WebM · Maks. {maxUploadMb} MB
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            {isSubmitting && selectedFile && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>Mengunggah video...</span>
                  <span className="font-mono font-semibold text-[#4F46E5]">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full bg-[#4F46E5] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Video Preview Modal */}
      <Dialog open={Boolean(previewVideo)} onOpenChange={(open) => !open && setPreviewVideo(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden bg-black border-[#293548]">
          <DialogHeader className="px-4 py-3 mb-0 bg-[#0F172A] border-b border-white/10">
            <DialogTitle className="text-sm font-semibold text-white truncate pr-8">
              {previewVideo?.title}
            </DialogTitle>
          </DialogHeader>
          <div className="aspect-video bg-black flex items-center justify-center">
            {previewVideo && (
              <video
                controls
                autoPlay
                poster={getVideoThumbnail(previewVideo)}
                className="w-full h-full"
                src={`/api/stream/${previewVideo.id}`}
              >
                Browser Anda tidak mendukung pemutar video.
              </video>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteItem)} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Video?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#64748B]">
            Video <strong className="text-[#0F172A]">&ldquo;{deleteItem?.title}&rdquo;</strong> akan dihapus secara soft-delete.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteItem(null)}>
              Batal
            </Button>
            <Button type="button" variant="destructive" disabled={isDeleting} onClick={handleDelete}>
              {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
