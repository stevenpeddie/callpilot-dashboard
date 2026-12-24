'use client';

import { useCallback, useEffect, useState } from 'react';
import { Info, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { jigsaw } from '@/services/jigsaw-service';

interface Referee { id: number; name: string; company: string; status: string; tone: string; completed_at: string | null }
interface Check { id: number; candidate: string; job_title: string; status: string; requested_at: string; referees: Referee[] }
interface Checks { results: Check[]; total: number; next: number | null }
const REQUEST: Record<string, [string, string]> = { requested: ['Awaiting Referees', 'amber'], referees_received: ['Referees Received', 'amber'], in_progress: ['In Progress', 'amber'], complete: ['Complete', 'green'] };
const REFEREE: Record<string, string> = { pending: 'To Contact', calling: 'Calling', emailed: 'Emailed', complete: 'Received', failed: 'No Reply' };
export const stateOf = (status: string): [string, string] => REQUEST[status] || ['Check', 'red'];
const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Each candidate's references and how far they have got. Requests, calls and reports run on their own. */
export function ReferenceChecks() {
  const [offset, setOffset] = useState(0), [data, setData] = useState<Checks | null>(null), [loading, setLoading] = useState(true), [failure, setFailure] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setFailure('');
    try { setData(await jigsaw<Checks>(`reference-checks/?offset=${offset}`)); } catch (error) { setFailure((error as Error).message); } finally { setLoading(false); }
  }, [offset]);
  useEffect(() => { void load(); }, [load]);
  return <div className="jigsaw-stack">
    {failure && <div className="jigsaw-notice error" role="alert"><Info size={16} /><div>{failure}</div></div>}
    <section className="jigsaw-card"><div className="jigsaw-card-header"><h2>Candidates{data ? ` ${data.total}` : ''}</h2><button type="button" className="jigsaw-btn" disabled={loading} onClick={() => void load()} aria-label="Refresh reference checks"><RefreshCw size={15} /></button></div>
      {!data ? loading && <div className="jigsaw-empty" role="status"><Loader2 size={18} className="animate-spin" />Loading reference checks…</div>
        : data.results.length ? data.results.map((row) => { const [word, tone] = stateOf(row.status); return <div className="jigsaw-lane-row jigsaw-refs" key={row.id}>
          <div><strong>{row.candidate || 'Candidate'}</strong><span className="jigsaw-small">{row.job_title}</span></div>
          <div>{row.referees.map((item) => <p key={item.id} style={{ lineHeight: "26px" }}>{[item.name, item.company].filter(Boolean).join(' · ') || 'Referee'}</p>)}</div>
          <div>{row.referees.map((item) => <p key={item.id} style={{ lineHeight: "26px" }}><span className={`jigsaw-badge ${item.tone}`}>{REFEREE[item.status] || 'Check'}</span></p>)}</div>
          <div className="jigsaw-small">{day(row.requested_at)}<br /><span className={`jigsaw-badge ${tone}`}>{word}</span></div>
        </div>; }) : <div className="jigsaw-empty"><ShieldCheck size={20} /><strong>No Reference Checks Yet</strong></div>}
      {data && (offset > 0 || data.next != null) && <div className="jigsaw-card-pad jigsaw-inline"><button type="button" className="jigsaw-btn" disabled={loading || !offset} onClick={() => setOffset(Math.max(0, offset - 100))}>Newer</button><button type="button" className="jigsaw-btn" disabled={loading || data.next == null} onClick={() => setOffset(data.next || 0)}>Older</button></div>}
    </section></div>;
}
