'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

const LANES = {
  'sales-lane': { name: 'Sales Lane', src: process.env.NEXT_PUBLIC_SALES_LANE_URL || '/lanes/sales-lane/index.html' },
  availability: { name: 'Availability Agent', src: '/lanes/availability/index.html' },
  'timesheet-lane': { name: 'Timesheet Lane', src: '/lanes/timesheet-lane/index.html' },
  'tender-lane': { name: 'Tender Lane', src: process.env.NEXT_PUBLIC_TENDER_LANE_URL || '/lanes/tender/' },
};

/** The lanes are their own apps, each with its own menu. They fill the whole screen, with one link back. */
export function LaneFrame({ lane }: { lane: keyof typeof LANES }) {
  return <>
    <div className="jigsaw-lane-bar"><Link href="/dashboard/ai-jigsaw"><ArrowLeft size={16} aria-hidden="true" />CallPilot</Link></div>
    <iframe className="jigsaw-lane" src={LANES[lane].src} title={LANES[lane].name} allow="microphone; autoplay; clipboard-write" />
  </>;
}
