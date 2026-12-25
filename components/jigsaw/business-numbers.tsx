'use client';

import { useCallback, useEffect, useState } from 'react';
import { Info, Loader2, Trash2 } from 'lucide-react';
import { apiRequest } from '@/services/jigsaw-service';

interface BusinessNumber { uid: string; number: string; label: string; is_main: boolean; is_active?: boolean }
const PATH = '/voice/api/recording-settings/';

/** The number that takes over when the main one is deleted. The server uses the same rule. */
export function nextMain(rows: BusinessNumber[], removed: BusinessNumber): BusinessNumber | undefined {
  if (!removed.is_main) return undefined;
  return rows.filter((row) => row.uid !== removed.uid && row.is_active !== false).sort((a, b) => a.number < b.number ? -1 : 1)[0];
}

/** The business's numbers. Only the owner can delete one, after a second tap. */
export function BusinessNumbers() {
  const [rows, setRows] = useState<BusinessNumber[]>([]), [loading, setLoading] = useState(true), [asking, setAsking] = useState(''), [owner, setOwner] = useState(false), [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(''), [feedback, setFeedback] = useState('');
  const load = useCallback(() => apiRequest<{ can_delete?: boolean; results: BusinessNumber[] }>(PATH).then((data) => { setRows(data.results || []); setOwner(data.can_delete === true); }).catch((error) => setFailure(error.message)).finally(() => setLoading(false)), []);
  useEffect(() => { void load(); }, [load]);
  const remove = async (row: BusinessNumber) => {
    setBusy(true); setFailure(''); setFeedback('');
    try {
      const done = await apiRequest<{ deleted: string; main_number: string | null }>(PATH, { method: 'DELETE', body: JSON.stringify({ uid: row.uid, confirm: row.number }) });
      setFeedback(`${done.deleted} deleted from CallPilot.${done.main_number ? ` ${done.main_number} is now the main number.` : ''}`);
      setAsking(''); await load();
    } catch (error) { setFailure((error as Error).message); } finally { setBusy(false); }
  };
  return <section className="jigsaw-card"><div className="jigsaw-card-header"><h2>Business Numbers</h2></div>
    {loading ? <div className="jigsaw-card-pad jigsaw-inline" role="status"><Loader2 size={16} className="animate-spin" />Loading numbers…</div> : rows.length ? rows.map((row) => {
      const next = nextMain(rows, row);
      return <div className="jigsaw-rule" key={row.uid}><div><strong>{row.number}</strong>{row.label && <p>{row.label}</p>}{row.is_main && <span className="jigsaw-badge">Main number</span>}
        {asking === row.uid && <p role="alert">Calls to this number will stop being answered in CallPilot. Past calls are kept. {next ? `${next.number} becomes the main number. ` : row.is_main ? 'You will have no number to call from. ' : ''}It stays in your Telnyx account until you cancel it there.</p>}</div>
        {asking === row.uid ? <div className="jigsaw-inline"><button type="button" className="jigsaw-btn" disabled={busy} onClick={() => setAsking('')}>Cancel</button><button type="button" className="jigsaw-btn jigsaw-btn-danger" disabled={busy} onClick={() => remove(row)}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}Delete number</button></div>
          : owner && <button type="button" className="jigsaw-btn" disabled={busy} aria-label={`Delete ${row.number}`} onClick={() => { setAsking(row.uid); setFailure(''); setFeedback(''); }}><Trash2 size={14} />Delete</button>}</div>;
    }) : !failure && <p className="jigsaw-card-pad jigsaw-small">No business numbers yet.</p>}
    {(failure || feedback) && <div className="jigsaw-card-pad"><div className={`jigsaw-notice${failure ? ' error' : ''}`} role={failure ? 'alert' : 'status'}><Info size={16} /><span>{failure || feedback}</span></div></div>}
  </section>;
}
