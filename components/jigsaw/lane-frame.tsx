'use client';

import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/services/jigsaw-service';

const LANES = {
  'sales-lane': { name: 'Sales Lane', src: process.env.NEXT_PUBLIC_SALES_LANE_URL || '' },
  'tender-lane': { name: 'Tender Lane', src: process.env.NEXT_PUBLIC_TENDER_LANE_URL || '/lanes/tender/' },
};

/**
 * Sales Lane and Tender Lane are their own apps, shown full size. Each has a menu button to the other.
 * Tender Lane reads the CallPilot sign-in itself. Sales Lane is on the API address, so it is opened with a one-use ticket.
 */
export function LaneFrame({ lane }: { lane: keyof typeof LANES }) {
  const { name, src } = LANES[lane];
  return src ? <iframe className="jigsaw-lane" src={src} title={name} allow="microphone; autoplay; clipboard-write" /> : <SignedInFrame name={name} lane="sales" />;
}

function SignedInFrame({ name, lane }: { name: string; lane: 'sales' }) {
  const form = useRef<HTMLFormElement>(null), [handoff, setHandoff] = useState<{ action: string; ticket: string } | null>(null);
  const [failure, setFailure] = useState(''), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailure(''); setHandoff(null);
    apiRequest<{ action: string; ticket: string }>('/lanes/auth/launch/', { method: 'POST', body: JSON.stringify({ lane }) })
      .then((result) => { if (!['http:', 'https:'].includes(new URL(result.action).protocol)) throw new Error('Invalid sign-in address.'); if (active) setHandoff(result); })
      .catch((error) => { if (active) setFailure(error.message || `${name} could not be opened.`); });
    return () => { active = false; };
  }, [lane, name, attempt]);
  useEffect(() => { if (handoff) form.current?.submit(); }, [handoff]);
  if (failure) return <div className="jigsaw-notice error" role="alert"><div>{failure}</div><button type="button" className="jigsaw-btn" onClick={() => setAttempt((value) => value + 1)}>Try again</button></div>;
  return <>
    <iframe className="jigsaw-lane" name={`${lane}-lane-frame`} title={name} allow="microphone; autoplay; clipboard-write" />
    {handoff && <form ref={form} method="POST" action={handoff.action} target={`${lane}-lane-frame`} hidden><input type="hidden" name="ticket" value={handoff.ticket} readOnly /></form>}
  </>;
}
