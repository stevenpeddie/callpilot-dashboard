'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone, Search } from 'lucide-react';
import { BusinessPhoneLink } from '@/components/jigsaw/business-phone-link';
import { contactRoles, jigsaw, type Contact } from '@/services/jigsaw-service';

const RECORD = '/dashboard/ai-jigsaw/workspace/record/';
const title = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');

/** The company a client contact works for, as synced from the ATS. */
export function contactCompany(contact: Contact): string {
  const company = contact.metadata?.company;
  const name = typeof company === 'string' ? company : company?.name || contact.metadata?.companyName;
  return typeof name === 'string' ? name : '';
}

/** The phone app's contact search, on every page with a top bar. */
export function ContactSearch() {
  const router = useRouter(), box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(''), [open, setOpen] = useState(false), [active, setActive] = useState(-1);
  const [found, setFound] = useState<{ query: string; rows: Contact[]; error?: string } | null>(null);
  const text = query.trim(), ready = found?.query === text;
  useEffect(() => {
    if (text.length < 2) { setFound(null); return; }
    let current = true;
    const timer = window.setTimeout(() => {
      jigsaw<{ results: Contact[] }>(`contacts/?limit=8&q=${encodeURIComponent(text)}`)
        .then((data) => { if (current) { setFound({ query: text, rows: data.results || [] }); setActive(-1); } })
        .catch((error) => { if (current) setFound({ query: text, rows: [], error: error.message || 'Search is unavailable.' }); });
    }, 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [text]);
  useEffect(() => {
    const outside = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);
  const rows = ready ? found.rows : [], close = () => { setOpen(false); setQuery(''); };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false);
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!rows.length) return;
      event.preventDefault();
      setActive((value) => (value + (event.key === 'ArrowDown' ? 1 : value < 0 ? 0 : -1) + rows.length) % rows.length);
    } else if (event.key === 'Enter' && rows.length) { router.push(RECORD + rows[Math.max(active, 0)].uid); close(); }
  };
  return <div className="cp-search" ref={box}>
    <label><Search size={16} aria-hidden="true" /><input type="search" value={query} placeholder="Search clients and candidates" aria-label="Search clients and candidates" autoComplete="off"
      onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onKeyDown={keys} /></label>
    {open && text.length > 1 && <div className="cp-search-results" role="status">
      {!ready ? <p>Searching…</p> : found.error ? <p>{found.error}</p> : !rows.length ? <p>No Matches</p> : rows.map((contact, index) => <div key={contact.uid} className={index === active ? 'active' : ''}>
        <Link href={RECORD + contact.uid} onClick={close}><strong>{contact.name || contact.phone || contact.email}</strong><span>{[contactRoles(contact).map(title).join(' / '), contactCompany(contact), contact.phone || contact.email].filter(Boolean).join(' · ')}</span></Link>
        {contact.phone && <BusinessPhoneLink number={contact.phone} onClick={close} aria-label={`Call ${contact.name}`}><Phone size={16} aria-hidden="true" /></BusinessPhoneLink>}
      </div>)}
    </div>}
  </div>;
}
