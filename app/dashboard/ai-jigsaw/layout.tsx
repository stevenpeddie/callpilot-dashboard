'use client';

import { Suspense, useEffect, useState } from 'react';
import { JigsawPhoneHost } from '@/components/jigsaw/jigsaw-phone-host';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { apiRequest, type Overview } from '@/services/jigsaw-service';
import { ProductsContext } from '@/components/jigsaw/jigsaw-products';
import { cookieUtils } from '@/services/auth-service';
import { useMemberAccess } from '@/services/member-access';
import './jigsaw.css';
import './jigsaw-overview.css';
import './jigsaw-setup.css';
import './jigsaw-navigation.css';
import './jigsaw-app.css';

export default function JigsawLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // A product opens full screen, without the menu or top bar.
  const pathname = usePathname() || '';
  // Sales Lane, Timesheet Lane and Tender Lane have their own menus, so CallPilot's is not shown beside them.
  const lane = /\/ai-jigsaw\/(sales-lane|timesheet-lane|tender-lane|availability|sales(\/tenders)?)\/?$/.test(pathname);
  const fullScreen = lane || /\/products\/./.test(pathname);
  const [authenticated, setAuthenticated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authError, setAuthError] = useState('');
  const [plan, setPlan] = useState<string[] | undefined>();
  // A person with chosen access sees their areas only, within what the business has.
  const member = useMemberAccess();
  const products = member?.limited ? member.areas.filter((area) => !plan || plan.includes(area === 'timesheet-lane' ? 'timesheets' : area)) : plan;
  useEffect(() => {
    let active = true;
    if (!cookieUtils.get('access') && !cookieUtils.get('refresh')) { router.replace('/login'); return; }
    // The plan is read first so a client never sees a flash of other products. If it cannot be read, the page shows its own error.
    apiRequest('/me/').then(async () => { const plan = await apiRequest<Overview>('/jigsaw/overview/').catch(() => null); if (active) { setPlan(plan?.products); setAuthenticated(true); } }).catch((error) => {
      if (!active) return;
      if (error.status === 401) router.replace('/login');
      else setAuthError('Unable to check your account. Check your connection and try again.');
    });
    return () => { active = false; };
  }, [router]);
  if (!authenticated) return <div className="jigsaw-auth">{authError ? <div role="alert"><p>{authError}</p><button onClick={() => window.location.reload()}>Try again</button></div> : <><span className="jigsaw-spinner" /><p>Opening AI Jigsaw…</p></>}</div>;
  return <ProductsContext.Provider value={products}><div data-full={fullScreen || undefined} data-lane={lane || undefined} className="jigsaw-shell flex h-dvh overflow-hidden bg-white dark:bg-black">
    <Sidebar products={products} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <Topbar isSidebarOpen={sidebarOpen} onMenuClick={() => setSidebarOpen((value) => !value)} />
      <div className="jigsaw-brand" aria-hidden="true" />
      <div className="jigsaw-root"><Suspense fallback={<p className="jigsaw-small">Opening workspace…</p>}><JigsawPhoneHost>{children}</JigsawPhoneHost></Suspense></div>
    </div>
  </div></ProductsContext.Provider>;
}
