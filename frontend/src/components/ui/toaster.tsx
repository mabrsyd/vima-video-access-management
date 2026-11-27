'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

type Listener = (toasts: ToastItem[]) => void;

let memoryToasts: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener([...memoryToasts]));
}

function addToast(variant: ToastVariant, title: string, description?: string) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  memoryToasts = [...memoryToasts, { id, title, description, variant }];
  emit();

  setTimeout(() => {
    dismissToast(id);
  }, 4000);
}

function dismissToast(id: string) {
  memoryToasts = memoryToasts.filter((t) => t.id !== id);
  emit();
}

export const toast = {
  success: (title: string, description?: string) => addToast('success', title, description),
  error: (title: string, description?: string) => addToast('error', title, description),
  info: (title: string, description?: string) => addToast('info', title, description),
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.div
            key={item.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-[10px] border bg-white p-3.5 shadow-lg',
              item.variant === 'success' && 'border-emerald-200',
              item.variant === 'error' && 'border-red-200',
              item.variant === 'info' && 'border-[#E2E8F0]'
            )}
          >
            {item.variant === 'success' && (
              <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
            )}
            {item.variant === 'error' && (
              <AlertCircle className="h-5 w-5 text-[#DC2626] shrink-0 mt-0.5" />
            )}
            {item.variant === 'info' && (
              <Info className="h-5 w-5 text-[#4F46E5] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#0F172A] leading-snug">{item.title}</p>
              {item.description && (
                <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{item.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="text-[#64748B] hover:text-[#0F172A] p-0.5 rounded-[6px] transition-colors"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
