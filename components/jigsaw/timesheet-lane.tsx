'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Clock3, Info, Loader2, RefreshCw, Undo2 } from 'lucide-react';
import { jigsaw } from '@/services/jigsaw-service';
import { useMemberAccess } from '@/services/member-access';

export interface HoursRow { uid: string; worker: string; contact_uid: string | null; client: string; week_ending: string; hours: string; channel: string; files: string[]; received_at: string; sent_to_payroll: boolean; needs_review: boolean; entered_at: string | null; entered_by: string | null }
interface Lane { results: HoursRow[]; counts: { waiting: number; entered: number }; next: number | null; collecting: boolean }
const CHANNEL: Record<string, string> = { email: 'Email', whatsapp: 'WhatsApp', sms: 'SMS' };
const when = (value: string) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const detailOf = (row: HoursRow) => [row.client, row.week_ending && `Week ending ${/^\d{4}-\d{2}-\d{2}$/.test(row.week_ending) ? row.week_ending.split('-').reverse().join('/') : row.week_ending}`].filter(Boolean).join(' · ');

/** Hours sent in by workers, in one list. Someone keys them into the timesheet system, then ticks them here. */
export function TimesheetLane() {
  const member = useMemberAccess();
  const [view, setView] = useState<'waiting' | 'entered'>('waiting'), [offset, setOffset] = useState(0), [lane, setLane] = useState<Lane | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [failure, setFailure] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setFailure('');
    try { setLane(await jigsaw<Lane>(`integrations/timesheets/lane/?view=${view}&offset=${offset}`)); } catch (error) { setFailure((error as Error).message); } finally { setLoading(false); }
  }, [view, offset]);
  useEffect(() => { void load(); }, [load]);
  const mark = async (row: HoursRow) => {
    setBusy(row.uid); setFailure('');
    try { await jigsaw(`integrations/timesheets/lane/${row.uid}/`, 'POST', { entered: view === 'waiting' }); await load(); } catch (error) { setFailure((error as Error).message); } finally { setBusy(''); }
  };
  return <div className="jigsaw-stack">
    {lane && !lane.collecting && <div className="jigsaw-notice" role="status"><Info size={16} /><div>New hours are not being collected. Turn on timesheets in Email.{member?.can_manage !== false && <> <Link className="jigsaw-link" href="/dashboard/ai-jigsaw/microsoft365">Open Email</Link></>}</div></div>}
    {failure && <div className="jigsaw-notice error" role="alert"><Info size={16} /><div>{failure}</div></div>}
    <section className="jigsaw-card"><div className="jigsaw-card-header"><div className="jigsaw-inline">{(['waiting', 'entered'] as const).map((key) => <button key={key} type="button" className={`jigsaw-btn ${view === key ? 'jigsaw-btn-black' : ''}`} aria-pressed={view === key} onClick={() => { setView(key); setOffset(0); }}>{key === 'waiting' ? 'To Enter' : 'Entered'}{lane ? ` ${lane.counts[key]}` : ''}</button>)}</div><button type="button" className="jigsaw-btn" disabled={loading} onClick={() => void load()} aria-label="Refresh hours"><RefreshCw size={15} /></button></div>
      {!lane ? loading && <div className="jigsaw-empty" role="status"><Loader2 size={18} className="animate-spin" />Loading hours…</div>
        : lane.results.length ? lane.results.map((row) => <div className="jigsaw-lane-row" key={row.uid}>
          <div>{row.contact_uid ? <Link className="jigsaw-link" href={`/dashboard/ai-jigsaw/workspace/record/${row.contact_uid}`}><strong>{row.worker || 'Unknown Worker'}</strong></Link> : <strong>{row.worker || 'Unknown Worker'}</strong>}<span className="jigsaw-small">{detailOf(row)}</span></div>
          <div><p>{row.hours}</p>{row.files.length > 0 && <span className="jigsaw-small">{row.files.join(', ')}</span>}</div>
          <div className="jigsaw-small">{CHANNEL[row.channel] || row.channel}<span className="block">{when(row.received_at)}</span>{row.needs_review && <span className="jigsaw-badge amber">Check</span>}</div>
          <div><button type="button" className={`jigsaw-btn ${view === 'waiting' ? 'jigsaw-btn-primary' : ''}`} disabled={!!busy} onClick={() => mark(row)}>{busy === row.uid ? <Loader2 size={14} className="animate-spin" /> : view === 'waiting' ? <Check size={14} /> : <Undo2 size={14} />}{view === 'waiting' ? 'Mark entered' : 'Move back'}</button>{row.entered_by && <span className="jigsaw-small">{row.entered_by}{row.entered_at ? `, ${when(row.entered_at)}` : ''}</span>}</div>
        </div>) : <div className="jigsaw-empty"><Clock3 size={20} /><strong>{view === 'waiting' ? 'No Hours To Enter' : 'Nothing Entered Yet'}</strong></div>}
      {lane && (offset > 0 || lane.next != null) && <div className="jigsaw-card-pad jigsaw-inline"><button type="button" className="jigsaw-btn" disabled={loading || !offset} onClick={() => setOffset(Math.max(0, offset - 100))}>Newer</button><button type="button" className="jigsaw-btn" disabled={loading || lane.next == null} onClick={() => setOffset(lane.next || 0)}>Older</button></div>}
    </section></div>;
}
