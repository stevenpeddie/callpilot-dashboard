'use client';

const LANES = {
  'sales-lane': { name: 'Sales Lane', src: process.env.NEXT_PUBLIC_SALES_LANE_URL || '/lanes/sales-lane/index.html' },
  'timesheet-lane': { name: 'Timesheet Lane', src: '/lanes/timesheet-lane/index.html' },
  'tender-lane': { name: 'Tender Lane', src: process.env.NEXT_PUBLIC_TENDER_LANE_URL || '/lanes/tender/' },
};

/** The lanes are their own apps, shown full size. Availability is a page inside Sales Lane. */
export function LaneFrame({ lane }: { lane: keyof typeof LANES }) {
  return <iframe className="jigsaw-lane" src={LANES[lane].src} title={LANES[lane].name} allow="microphone; autoplay; clipboard-write" />;
}
