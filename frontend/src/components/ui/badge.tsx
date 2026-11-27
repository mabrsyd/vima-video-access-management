import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-slate-100 text-[#0F172A] border-[#E2E8F0]',
        pending: 'bg-amber-50 text-[#D97706] border-amber-200',
        approved: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
        active: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
        rejected: 'bg-red-50 text-[#DC2626] border-red-200',
        revoked: 'bg-red-50 text-[#DC2626] border-red-200',
        expired: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
        cancelled: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
        /* Dark-theme variants for Customer Midnight Violet */
        'pending-dark': 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
        'approved-dark': 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
        'active-dark': 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
        'rejected-dark': 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
        'revoked-dark': 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
        'expired-dark': 'bg-[#1E293B] text-[#94A3B8] border-[#293548]',
        'cancelled-dark': 'bg-[#1E293B] text-[#94A3B8] border-[#293548]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
