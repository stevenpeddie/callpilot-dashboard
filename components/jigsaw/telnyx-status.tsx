'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/services/jigsaw-service';

export type LineState = 'live' | 'problem' | 'down' | 'unknown';
export interface LineStatus { status: LineState; detail: string; number?: string; checked_at?: string }

const WORDS: Record<LineState, string> = { live: 'Telnyx Live', problem: 'Telnyx Problem', down: 'Telnyx Not Live', unknown: 'Telnyx Not Checked' };
const LOOK: Record<LineState, string> = { live: 'live', problem: 'soon', down: 'disconnected', unknown: '' };

/** Anything other than a clear "live" from the server is never shown as live. */
export function readLineStatus(value: unknown): LineStatus {
  const data = (value || {}) as Partial<LineStatus>;
  const status = data.status && data.status in WORDS ? data.status : 'unknown';
  return { status, detail: typeof data.detail === 'string' ? data.detail : '' };
}

/** Checks on opening, every minute, and when the person comes back to the tab. */
export function useLineStatus(): LineStatus | null {
  const [line, setLine] = useState<LineStatus | null>(null);
  useEffect(() => {
    let active = true;
    const check = () => apiRequest('/voice/api/line-status/').then((data) => { if (active) setLine(readLineStatus(data)); })
      .catch(() => { if (active) setLine({ status: 'unknown', detail: 'CallPilot could not check the line.' }); });
    const back = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    const timer = setInterval(() => void check(), 60000);
    document.addEventListener('visibilitychange', back);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, []);
  return line;
}

/** `explain` adds the reason in words when the line is not live. */
export function TelnyxStatus({ explain = false }: { explain?: boolean }) {
  const line = useLineStatus();
  if (!line) return <span className="jigsaw-pill" role="status"><i aria-hidden="true" />Checking Telnyx…</span>;
  return <span className="jigsaw-line-status" role="status">
    <span className={`jigsaw-pill ${LOOK[line.status]}`} title={line.detail}><i aria-hidden="true" />{WORDS[line.status]}</span>
    {explain && line.status !== 'live' && line.detail && <span className="jigsaw-small">{line.detail}</span>}
  </span>;
}
