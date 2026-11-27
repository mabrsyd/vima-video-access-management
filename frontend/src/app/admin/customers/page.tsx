'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { Search, UserPlus, Edit2, Trash2, ChevronLeft, ChevronRight, Users, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [formData, setFormData] = useState({ name: '', email: '', password: '', is_active: true });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteItem, setDeleteItem] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        search: search.trim(),
      });
      const res = await apiRequest(`/api/customers?${q.toString()}`);
      setCustomers(res.data || []);
      setMeta(res.meta || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error(err);
      toast.error('Gagal memuat daftar pelanggan');
    } finally {
      setIsLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openAddModal = () => {
    setEditItem(null);
    setFormData({ name: '', email: '', password: '', is_active: true });
    setShowPassword(false);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setEditItem(item);
    setFormData({ name: item.name, email: item.email, password: '', is_active: item.is_active });
    setShowPassword(false);
    setFormError('');
    setModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsSubmitting(true);

    try {
      if (editItem) {
        const payload: any = {
          name: formData.name,
          email: formData.email,
          is_active: formData.is_active,
        };
        if (formData.password.trim()) {
          payload.password = formData.password.trim();
        }
        await apiRequest(`/api/customers/${editItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Data pelanggan diperbarui');
      } else {
        if (!formData.password) {
          setFormError('Kata sandi wajib diisi untuk akun baru.');
          setIsSubmitting(false);
          return;
        }
        await apiRequest('/api/customers', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
        toast.success('Pelanggan baru ditambahkan');
      }

      setModalOpen(false);
      await fetchCustomers();
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan data pelanggan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/customers/${deleteItem.id}`, { method: 'DELETE' });
      toast.success('Pelanggan dihapus');
      setDeleteItem(null);
      await fetchCustomers();
    } catch (err: any) {
      toast.error('Gagal menghapus pelanggan', err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const getInitials = (name: string) =>
    (name || 'PL')
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Manajemen Pelanggan</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Kelola akun pelanggan terdaftar beserta status keaktifan masing-masing akun.
          </p>
        </div>
        <Button onClick={openAddModal} className="bg-[#4F46E5] hover:bg-[#4338CA] text-white gap-2 self-start sm:self-auto">
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pelanggan</span>
        </Button>
      </div>

      {/* Unified Card: Search + Data Table */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau email pelanggan..."
              aria-label="Cari nama atau email pelanggan"
              className="h-9 pl-9 text-xs"
            />
          </div>
          <span className="text-xs font-medium text-[#64748B]">
            Total: <strong className="text-[#0F172A]">{meta.total}</strong> pelanggan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="py-3.5 px-5">Pelanggan</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Terdaftar</th>
                <th className="py-3.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="p-5">
                    <div className="space-y-3">
                      <Skeleton className="h-11 w-full bg-[#F1F5F9]" />
                      <Skeleton className="h-11 w-full bg-[#F1F5F9]" />
                      <Skeleton className="h-11 w-full bg-[#F1F5F9]" />
                    </div>
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-14 text-center">
                    <Users className="w-9 h-9 text-[#64748B]/40 mx-auto mb-2" />
                    <p className="text-sm font-medium text-[#0F172A]">Tidak ada data pelanggan</p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Tambahkan pelanggan baru atau ubah kata kunci pencarian.
                    </p>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-[#4F46E5] shrink-0">
                          {getInitials(c.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate">{c.name}</p>
                          <p className="text-xs font-mono text-[#64748B] truncate">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <Badge variant={c.is_active ? 'active' : 'revoked'}>
                        <span className={`status-dot ${c.is_active ? 'status-dot-active' : 'status-dot-rejected'}`} />
                        {c.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#64748B] font-mono">
                      {formatDateTime(c.created_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEditModal(c)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
                          aria-label="Ubah pelanggan"
                          title="Ubah"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteItem(c)}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] text-[#64748B] hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 transition-colors"
                          aria-label="Hapus pelanggan"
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

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Ubah Data Pelanggan' : 'Tambah Pelanggan Baru'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-[8px] text-[#DC2626] text-xs">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="cust-name" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Nama Lengkap *
              </label>
              <Input
                id="cust-name"
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Nama pelanggan"
              />
            </div>

            <div>
              <label htmlFor="cust-email" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Alamat Email *
              </label>
              <Input
                id="cust-email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="email@domain.com"
              />
            </div>

            <div>
              <label htmlFor="cust-pass" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Kata Sandi {editItem ? '(Kosongkan jika tidak diubah)' : '*'}
              </label>
              <div className="relative">
                <Input
                  id="cust-pass"
                  type={showPassword ? 'text' : 'password'}
                  required={!editItem}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Minimal 8 karakter"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[6px] text-[#64748B] hover:text-[#0F172A] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {editItem && (
              <label className="flex items-center gap-2.5 text-sm text-[#0F172A] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-[#E2E8F0] text-[#4F46E5] focus:ring-[#4F46E5]"
                />
                <span className="text-xs font-medium">Akun Aktif (Dapat masuk ke platform)</span>
              </label>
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteItem)} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Pelanggan?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#64748B]">
            Pelanggan <strong className="text-[#0F172A]">{deleteItem?.name}</strong> akan dihapus secara soft-delete dan tidak dapat login kembali.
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
