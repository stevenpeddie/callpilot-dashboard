'use client';

const LANES = {
  'sales-lane': { name: 'Sales Lane', src: process.env.NEXT_PUBLIC_SALES_LANE_URL || '/lanes/sales-lane/index.html' },
  'tender-lane': { name: 'Tender Lane', src: process.env.NEXT_PUBLIC_TENDER_LANE_URL || '/lanes/tender/' },
};

/** Sales Lane and Tender Lane are their own apps, shown full size. Each has a menu button to the other. */
export function LaneFrame({ lane }: { lane: keyof typeof LANES }) {
  return <iframe className="jigsaw-lane" src={LANES[lane].src} title={LANES[lane].name} allow="microphone; autoplay; clipboard-write" />;
}
