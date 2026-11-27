'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Copy, Check, Film, Eye, EyeOff } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageTransition } from '@/components/ui/motion';

const SLIDES = [
  {
    title: 'Kelola Akses Video,\nTerukur & Aman.',
    subtitle: 'Distribusi materi internal dengan validasi izin berbatas waktu.',
  },
  {
    title: 'Persetujuan Cepat,\nDurasi Terkendali.',
    subtitle: 'Tinjau permintaan pelanggan dan atur masa aktif secara real-time.',
  },
  {
    title: 'Pemutaran Privat,\nTanpa Hambatan.',
    subtitle: 'Pengalaman menonton terfokus dengan hitung mundur izin aktif.',
  },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  const { user, login, isLoading } = useAuth();
  const router = useRouter();

  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO === 'true';

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === 'admin') {
        router.replace('/admin/dashboard');
      } else {
        router.replace('/customer/dashboard');
      }
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Silakan masukkan email dan kata sandi.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const loggedUser = await login(email, password);
      if (loggedUser.role === 'admin') {
        router.replace('/admin/dashboard');
      } else {
        router.replace('/customer/dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login gagal. Periksa kembali email dan kata sandi Anda.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1120]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#8B5CF6] border-t-transparent" />
      </div>
    );
  }

  return (
    <div
      data-theme="customer"
      className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex items-center justify-center p-4 sm:p-6 lg:p-10"
    >
      <PageTransition className="w-full max-w-[980px] rounded-[20px] border border-[#293548] bg-[#151E30] p-3 sm:p-4 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Visual Showcase Panel */}
        <div className="lg:col-span-6 relative rounded-[14px] overflow-hidden min-h-[260px] lg:min-h-[560px] bg-[#0B1120] flex flex-col justify-between p-6 sm:p-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/login-visual.jpg"
            alt="Visual arsitektur gelap MEDIATAMA"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/35 to-[#0B1120]/45" />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#7C3AED] shadow-md">
                <Film className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold tracking-tight text-sm text-white">MEDIATAMA</span>
            </div>

            <span className="rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-white/90">
              Sistem Akses Video
            </span>
          </div>

          {/* Bottom Rotating Tagline + 3-Dash Indicator */}
          <div className="relative z-10 mt-10 lg:mt-0 text-center flex flex-col items-center">
            <div className="min-h-[84px] flex flex-col items-center justify-end">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slideIdx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-2"
                >
                  <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight whitespace-pre-line leading-snug">
                    {SLIDES[slideIdx].title}
                  </h1>
                  <p className="text-xs text-slate-300/90 max-w-xs mx-auto leading-relaxed">
                    {SLIDES[slideIdx].subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-5 flex items-center justify-center gap-2" role="tablist" aria-label="Slide informasi">
              {SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={slideIdx === idx}
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    slideIdx === idx ? 'w-7 bg-white' : 'w-4 bg-white/30 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="w-full max-w-sm mx-auto">
            <div className="mb-7">
              <h2 className="text-2xl sm:text-[28px] font-bold text-[#F8FAFC] tracking-tight leading-tight">
                Masuk ke Akun
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1.5">
                Gunakan kredensial terdaftar untuk mengakses portal MEDIATAMA.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-5 rounded-[10px] border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Alamat Email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@mediatama.test"
                  required
                  className="h-12 rounded-[10px] bg-[#1E293B] border-[#293548] text-[#F8FAFC] placeholder:text-[#94A3B8]/50 focus-visible:border-[#8B5CF6] focus-visible:ring-[#8B5CF6]/25"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    required
                    className="h-12 pr-11 rounded-[10px] bg-[#1E293B] border-[#293548] text-[#F8FAFC] placeholder:text-[#94A3B8]/50 focus-visible:border-[#8B5CF6] focus-visible:ring-[#8B5CF6]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-[6px] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 mt-2 rounded-[10px] bg-[#7C3AED] hover:bg-[#8B5CF6] text-white text-sm font-semibold shadow-sm"
              >
                {isSubmitting ? 'Memverifikasi...' : 'Masuk'}
              </Button>
            </form>

            {showDemo && (
              <div className="mt-7 pt-5 border-t border-[#293548]">
                <div className="text-[11px] font-medium text-[#94A3B8] mb-2.5 uppercase tracking-wider">
                  Kredensial Demo
                </div>
                <div className="space-y-1.5 text-xs font-mono">
                  {[
                    { key: 'admin', label: 'Admin', email: 'admin@mediatama.test', pass: 'Admin#12345' },
                    { key: 'cust1', label: 'Customer 1', email: 'customer1@mediatama.test', pass: 'Customer#12345' },
                    { key: 'cust2', label: 'Customer 2', email: 'customer2@mediatama.test', pass: 'Customer#12345' },
                  ].map((acc) => (
                    <div
                      key={acc.key}
                      className="flex items-center justify-between px-3 py-2 rounded-[8px] border border-[#293548] bg-[#0B1120]/60"
                    >
                      <div className="truncate mr-2">
                        <span className="text-[#94A3B8]">{acc.label}: </span>
                        <span className="text-[#F8FAFC]">{acc.email}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(`${acc.email}\t${acc.pass}`, acc.key)}
                        className="p-1 rounded-[6px] hover:bg-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
                        aria-label={`Salin kredensial ${acc.label}`}
                      >
                        {copiedKey === acc.key ? (
                          <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-7 text-center text-[11px] text-[#94A3B8]/80">
              &copy; {new Date().getFullYear()} PT Mediatama Kreasi Informatika
            </p>
          </div>
        </div>
      </PageTransition>
    </div>
  );
}
