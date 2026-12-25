'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Info, Loader2, RefreshCw, UserCheck } from 'lucide-react';
import { apiRequest, type JsonRecord } from '@/services/jigsaw-service';

interface AvailabilitySettings { enabled: boolean; folder_id: string; folder_mode: 'ask_first' | 'automatic'; poll_enabled: boolean }
interface Candidate { uid: string; status: string; created_at: string; data: JsonRecord }
interface Availability { results: Candidate[]; settings: AvailabilitySettings | null; poll: { status: string; data: JsonRecord } | null }
const PATH = '/lanes/availability/';
const CHANNEL: Record<string, string> = { email: 'Email', whatsapp: 'WhatsApp', sms: 'SMS', call: 'Phone Call', folder: 'Availability List' };
const WORDS: Record<string, [string, string]> = { awaiting_approval: ['Approve', 'amber'], queued: ['Adding', 'amber'], dispatching: ['Adding', 'amber'], in_folder: ['Available', 'green'], needs_review: ['Check', 'red'], dismissed: ['Dismissed', ''] };
export const stateOf = (status: string): [string, string] => WORDS[status] || ['Check', 'red'];
const when = (value: string) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Candidates who said they are available, and the clients they could suit. Nothing is sent to anyone from here. */
export function AvailabilityAgent() {
  const [data, setData] = useState<Availability | null>(null), [draft, setDraft] = useState<AvailabilitySettings | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [failure, setFailure] = useState(''), [feedback, setFeedback] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { const next = await apiRequest<Availability>(PATH); setData(next); setDraft(next.settings); } catch (error) { setFailure((error as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const run = async (key: string, work: () => Promise<unknown>, done: string) => { setBusy(key); setFailure(''); setFeedback(''); try { await work(); await load(); setFeedback(done); } catch (error) { setFailure((error as Error).message); } finally { setBusy(''); } };
  const act = (row: Candidate, action: string, done: string) => run(row.uid, () => apiRequest(`${PATH}${row.uid}/${action}/`, { method: 'POST', body: '{}' }), done);
  const save = () => draft && run('settings', () => apiRequest(PATH, { method: 'PATCH', body: JSON.stringify({ enabled: draft.enabled, folder_id: draft.folder_id.trim(), folder_mode: draft.folder_mode, poll_enabled: draft.poll_enabled }) }), 'Settings saved.');
  const set = (values: Partial<AvailabilitySettings>) => setDraft((current) => current && { ...current, ...values });
  const addFile = (file?: File) => file && run('file', async () => {
    let values: JsonRecord;
    try { values = JSON.parse(await file.text()); } catch { throw new Error('Choose the Availability details file (.json).'); }
    if (!values || typeof values !== 'object' || !values.people || !values.clients) throw new Error('Choose the Availability details file (.json).');
    await apiRequest('/lanes/live/availability/', { method: 'PATCH', body: JSON.stringify({ people: values.people, clients: values.clients, verified_field: values.verified_field || null }) });
  }, 'Details added. Open Availability in Sales Lane to see them.');
  const rows = (data?.results || []).filter((row) => row.status !== 'dismissed');
  return <div className="jigsaw-stack">
    {(failure || feedback) && <div className={`jigsaw-notice${failure ? ' error' : ''}`} role={failure ? 'alert' : 'status'}><Info size={16} /><div>{failure || feedback}</div></div>}
    {data?.poll?.data.error && <div className="jigsaw-notice error" role="alert"><Info size={16} /><div>{String(data.poll.data.error)}</div></div>}
    <section className="jigsaw-card"><div className="jigsaw-card-header"><h2>Available Candidates</h2><button type="button" className="jigsaw-btn" disabled={loading} onClick={() => void load()} aria-label="Refresh candidates"><RefreshCw size={15} /></button></div>
      {!data ? loading && <div className="jigsaw-empty" role="status"><Loader2 size={18} className="animate-spin" />Loading candidates…</div> : rows.length ? rows.map((row) => { const [word, tone] = stateOf(row.status); return <div className="jigsaw-lane-row" key={row.uid}>
        <div><Link className="jigsaw-link" href={`/dashboard/ai-jigsaw/workspace/record/${row.data.candidate_uid}`}><strong>{row.data.candidate_name || 'Candidate'}</strong></Link><span className="jigsaw-small">{row.data.candidate_skills}</span></div>
        <div><p>{row.data.evidence}</p>{row.data.matched_leads > 0 && <span className="jigsaw-small">{row.data.matched_leads} client{row.data.matched_leads === 1 ? '' : 's'} matched in Sales Lane</span>}{(row.data.error || row.data.match_error) && <span className="jigsaw-small" role="alert">{row.data.error || row.data.match_error}</span>}</div>
        <div className="jigsaw-small">{CHANNEL[row.data.channel] || row.data.channel}<span className="block">{when(row.created_at)}</span><span className={`jigsaw-badge ${tone}`}>{word}</span></div>
        <div className="jigsaw-stack">{row.status === 'awaiting_approval' && data.settings && <button type="button" className="jigsaw-btn jigsaw-btn-primary" disabled={!!busy} onClick={() => act(row, 'approve', 'Adding to the Availability List.')}>Add to list</button>}{row.status === 'in_folder' && <button type="button" className="jigsaw-btn" disabled={!!busy} onClick={() => act(row, 'match', 'Matching clients. Refresh in a minute.')}>Match clients</button>}{['awaiting_approval', 'needs_review'].includes(row.status) && <button type="button" className="jigsaw-btn" disabled={!!busy} onClick={() => act(row, 'dismiss', 'Dismissed.')}>Dismiss</button>}</div>
      </div>; }) : <div className="jigsaw-empty"><UserCheck size={20} /><strong>{data.settings && !data.settings.enabled ? 'Availability Agent Is Off' : 'No Available Candidates Yet'}</strong></div>}
    </section>
    {draft && <section className="jigsaw-card"><div className="jigsaw-card-header"><h2>Settings</h2></div><div className="jigsaw-card-pad jigsaw-form">
      <label className="jigsaw-inline jigsaw-small"><input type="checkbox" role="switch" className="jigsaw-switch" checked={draft.enabled} onChange={(event) => set({ enabled: event.target.checked })} />Find candidates who say they are available by email, message or phone</label>
      <label className="jigsaw-inline jigsaw-small"><input type="checkbox" role="switch" className="jigsaw-switch" checked={draft.poll_enabled} onChange={(event) => set({ poll_enabled: event.target.checked })} />Check the Availability List folder every 15 minutes</label>
      <label className="jigsaw-field">Availability List folder number<input className="jigsaw-input" inputMode="numeric" value={draft.folder_id} onChange={(event) => set({ folder_id: event.target.value })} /></label>
      <label className="jigsaw-field">Adding to the list<select className="jigsaw-input" value={draft.folder_mode} onChange={(event) => set({ folder_mode: event.target.value as AvailabilitySettings['folder_mode'] })}><option value="ask_first">Ask me first</option><option value="automatic">Automatic</option></select></label>
      <div><button type="button" className="jigsaw-btn jigsaw-btn-primary" disabled={!!busy} onClick={save}>{busy === 'settings' && <Loader2 size={14} className="animate-spin" />}Save settings</button></div>
    </div></section>}
    {draft && <section className="jigsaw-card"><div className="jigsaw-card-header"><h2>Candidate And Client Details</h2></div><div className="jigsaw-card-pad jigsaw-form">
      <p className="jigsaw-small">Add your prepared sites, bans, cards and client requirements. This replaces any added before.</p>
      <label className="jigsaw-field">Availability details file<input className="jigsaw-input" type="file" accept=".json,application/json" disabled={!!busy} onChange={(event) => { void addFile(event.target.files?.[0]); event.target.value = ''; }} /></label>
    </div></section>}
  </div>;
}
