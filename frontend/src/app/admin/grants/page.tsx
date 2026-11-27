'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminGrantsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/requests?tab=grants');
  }, [router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
    </div>
  );
}
