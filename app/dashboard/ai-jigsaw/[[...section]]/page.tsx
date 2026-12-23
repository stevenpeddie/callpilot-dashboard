'use client';

import { useParams } from 'next/navigation';
import { useProducts } from '@/components/jigsaw/jigsaw-products';
import { LaneFrame } from '@/components/jigsaw/lane-frame';
import { JigsawDashboard } from '@/components/jigsaw/jigsaw-dashboard';

export default function JigsawPage() {
  const params = useParams<{ section?: string[] }>();
  const section = params.section || [];
  const plan = useProducts();
  if (section[0] === 'workspace' && section[1] === 'phone') return null;
  // A client on a plan goes through the plan check; everyone else opens the lane full size.
  if (plan) return <JigsawDashboard section={section} />;
  if (section[0] === 'tender-lane' || (section[0] === 'sales' && section[1] === 'tenders')) return <LaneFrame lane="tender-lane" />;
  if (section[0] === 'sales-lane' || section[0] === 'sales') return <LaneFrame lane="sales-lane" />;
  return <JigsawDashboard section={section} />;
}
