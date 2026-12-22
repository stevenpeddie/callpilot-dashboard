'use client';

import { useParams } from 'next/navigation';
import { useProducts } from '@/components/jigsaw/jigsaw-products';
import { JigsawDashboard } from '@/components/jigsaw/jigsaw-dashboard';

/** Steven's own lanes, each a separate app, shown full size inside AI Jigsaw. */
function Lane({ src, title }: { src: string; title: string }) {
  return <iframe src={src} title={title} allow="autoplay; clipboard-write" style={{ display: 'block', width: '100%', height: 'calc(100vh - 120px)', border: 0 }} />;
}

export default function JigsawPage() {
  const params = useParams<{ section?: string[] }>();
  const section = params.section || [];
  const plan = useProducts();
  if (section[0] === 'workspace' && section[1] === 'phone') return null;
  // A client on a plan goes through the plan check; everyone else opens the lane full size.
  if (plan) return <JigsawDashboard section={section} />;
  if (section[0] === 'tender-lane' || (section[0] === 'sales' && section[1] === 'tenders')) return <Lane src="/lanes/tender/" title="Tender Lane" />;
  if (section[0] === 'sales-lane' || section[0] === 'sales') return <Lane src="/lanes/sales-lane/index.html" title="Sales Lane" />;
  return <JigsawDashboard section={section} />;
}
