'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '@/services/jigsaw-service';
import { canOpenPage, MemberAccessContext, type MemberAccess } from '@/services/member-access';

/** Reads the person's access once, so no page or menu item flashes up before it is known. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '';
  const [access, setAccess] = useState<MemberAccess>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    // An older server or a signed-out visitor: the page handles it as before.
    apiRequest<MemberAccess>('/me/access/').then((value) => { if (active) setAccess(value); }).catch(() => undefined).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  if (!ready) return <div className="flex h-dvh items-center justify-center bg-white dark:bg-black" role="status" aria-label="Opening CallPilot"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  return <MemberAccessContext.Provider value={access}>
    {canOpenPage(access, pathname) ? children : <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-white p-6 text-center dark:bg-black">
      <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">No Access</h1>
      <p className="text-sm text-gray-900 dark:text-gray-100">Ask your administrator to turn this on for you.</p>
      <Link href="/dashboard" className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white">Go to home</Link>
    </div>}
  </MemberAccessContext.Provider>;
}
