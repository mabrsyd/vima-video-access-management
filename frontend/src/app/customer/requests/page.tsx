'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function CustomerRequestsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/customer/grants?tab=requests');
  }, [router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#8B5CF6] border-t-transparent" />
    </div>
  );
}
