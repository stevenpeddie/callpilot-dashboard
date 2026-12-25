"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, Message, NativeSelect, inputClass, primaryButton, secondaryButton } from "@/components/testing-screening/shared";
import { screening, type Criterion, type Overview, type Vacancy } from "./api";

export const panel = "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6";
export const muted = "text-sm text-gray-600 dark:text-gray-400";

function emptyVacancy(): Vacancy {
  return { title: "", description: "", zoho_job_id: "", phone_uid: null, criteria: [],
    cv_weight: 40, amber_from: 50, green_from: 75 };
}

export function VacancyEditor({ overview, onSaved }: { overview: Overview; onSaved: () => void }) {
  const [vacancy, setVacancy] = useState<Vacancy>(emptyVacancy);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; success?: boolean } | null>(null);
  function update<K extends keyof Vacancy>(key: K, value: Vacancy[K]) {
    setVacancy((current) => ({ ...current, [key]: value }));
  }
  function changeCriterion(id: string, values: Partial<Criterion>) {
    setVacancy((current) => ({ ...current, criteria: current.criteria.map((item) => item.id === id ? { ...item, ...values } : item) }));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { uid, ...data } = vacancy;
      const saved = await screening<Vacancy>(uid ? `vacancies/${uid}/` : "vacancies/", uid ? "PUT" : "POST", data);
      setVacancy(saved);
      setMessage({ text: "Vacancy settings saved.", success: true });
      onSaved();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not save the vacancy." });
    } finally { setBusy(false); }
  }

  return <form className={`${panel} space-y-5`} onSubmit={save}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Vacancy settings</h2>
      <button type="button" className={secondaryButton} onClick={() => setVacancy({ ...emptyVacancy(), ...{
        title: overview.fixture.title, description: overview.fixture.description, criteria: overview.fixture.criteria,
      } })}>Load fictional vacancy</button>
    </div>
    <Field label="Edit vacancy" htmlFor="vacancy-editor">
      <NativeSelect id="vacancy-editor" value={vacancy.uid ?? ""} onChange={(event) => {
        setMessage(null);
        setVacancy(overview.vacancies.find((item) => item.uid === event.target.value) ?? emptyVacancy());
      }}>
        <option value="">Create a vacancy</option>
        {overview.vacancies.map((item) => <option key={item.uid} value={item.uid}>{item.title}</option>)}
      </NativeSelect>
    </Field>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Field label="Vacancy title" htmlFor="vacancy-title"><input id="vacancy-title" className={inputClass} required maxLength={200} value={vacancy.title} onChange={(e) => update("title", e.target.value)} /></Field>
      <Field label="Zoho job opening ID" htmlFor="vacancy-zoho"><input id="vacancy-zoho" className={inputClass} inputMode="numeric" pattern="[0-9]{6,24}" value={vacancy.zoho_job_id} onChange={(e) => update("zoho_job_id", e.target.value)} /></Field>
      <Field label="Business caller ID" htmlFor="vacancy-caller">
        <NativeSelect id="vacancy-caller" value={vacancy.phone_uid ?? ""} onChange={(e) => update("phone_uid", e.target.value || null)}>
          <option value="">Choose a business number</option>
          {overview.phones.map((phone) => <option key={phone.uid} value={phone.uid}>{phone.label ? `${phone.label} · ` : ""}{phone.number}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Job requirements" htmlFor="vacancy-description"><textarea id="vacancy-description" className={inputClass} rows={2} maxLength={12000} value={vacancy.description} onChange={(e) => update("description", e.target.value)} /></Field>
    </div>
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">Assessment criteria</legend>
      {vacancy.criteria.map((item, index) => <div key={item.id} className="grid items-end gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_1.7fr_5rem_auto] dark:border-gray-800">
        <Field label="Requirement" htmlFor={`label-${item.id}`}><input id={`label-${item.id}`} className={inputClass} required maxLength={100} value={item.label} onChange={(e) => changeCriterion(item.id, { label: e.target.value })} /></Field>
        <Field label="Approved question" htmlFor={`question-${item.id}`}><input id={`question-${item.id}`} className={inputClass} required maxLength={240} value={item.question} onChange={(e) => changeCriterion(item.id, { question: e.target.value })} /></Field>
        <Field label="Weight" htmlFor={`weight-${item.id}`}><input id={`weight-${item.id}`} className={inputClass} type="number" required min={1} max={100} value={item.weight} onChange={(e) => changeCriterion(item.id, { weight: Number(e.target.value) })} /></Field>
        <button type="button" className={secondaryButton} aria-label={`Remove criterion ${index + 1}`} onClick={() => update("criteria", vacancy.criteria.filter((criterion) => criterion.id !== item.id))}><Trash2 className="h-4 w-4" /></button>
        <label className="flex w-fit items-center gap-2 text-sm sm:col-span-4"><input type="checkbox" className="accent-blue-600" checked={item.essential} onChange={(e) => changeCriterion(item.id, { essential: e.target.checked })} /> Essential requirement</label>
      </div>)}
      <button type="button" className={secondaryButton} disabled={vacancy.criteria.length >= 10}
        onClick={() => update("criteria", [...vacancy.criteria, { id: crypto.randomUUID(), label: "", question: "", essential: true, weight: 1 }])}><Plus className="h-4 w-4" /> Add criterion</button>
    </fieldset>
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="CV weight (%)" htmlFor="vacancy-cv-weight" hint={`Call weight is ${100 - vacancy.cv_weight}%`}>
        <input className={inputClass} id="vacancy-cv-weight" type="number" required min={0} max={100} value={vacancy.cv_weight} onChange={(e) => update("cv_weight", Number(e.target.value))} />
      </Field>
      <Field label="Amber starts at" htmlFor="vacancy-amber">
        <input className={inputClass} id="vacancy-amber" type="number" required min={1} max={99} value={vacancy.amber_from} onChange={(e) => update("amber_from", Number(e.target.value))} />
      </Field>
      <Field label="Green starts at" htmlFor="vacancy-green">
        <input className={inputClass} id="vacancy-green" type="number" required min={vacancy.amber_from + 1} max={100} value={vacancy.green_from} onChange={(e) => update("green_from", Number(e.target.value))} />
      </Field>
    </div>
    {message && <Message message={message.text} success={message.success} onClose={() => setMessage(null)} />}
    <button className={primaryButton} disabled={busy || !vacancy.criteria.length}>{busy ? "Saving…" : "Save vacancy"}</button>
  </form>;
}

export function ZohoEditor({ overview, refresh }: { overview: Overview; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; success?: boolean } | null>(null);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.trigger_secret) delete fields.trigger_secret;
    setBusy(true);
    setMessage(null);
    try {
      await screening("zoho/", "PUT", fields);
      form.reset();
      setMessage({ text: "Zoho Recruit connection verified.", success: true });
      refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not connect Zoho Recruit." });
    } finally { setBusy(false); }
  }

  return <form className={`${panel} space-y-5`} onSubmit={connect}>
    <div><h2 className="text-lg font-semibold">Zoho Recruit connection</h2>
      <p className={muted}>{overview.zoho_connected ? "Connected" : "Connection required"} · CRM trigger {overview.zoho_trigger_ready ? "configured" : "requires a shared secret"}</p></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Zoho data center" htmlFor="zoho-region"><NativeSelect id="zoho-region" name="region" defaultValue={overview.zoho_region ?? "eu"}>
        <option value="eu">Europe</option><option value="us">United States</option><option value="in">India</option><option value="au">Australia</option>
        <option value="jp">Japan</option><option value="cn">China</option>
      </NativeSelect></Field>
      <Field label="OAuth client ID" htmlFor="zoho-client-id"><input id="zoho-client-id" className={inputClass} name="client_id" required autoComplete="off" /></Field>
      <Field label="OAuth client secret" htmlFor="zoho-client-secret"><input id="zoho-client-secret" className={inputClass} name="client_secret" type="password" required autoComplete="new-password" /></Field>
      <Field label="OAuth refresh token" htmlFor="zoho-refresh"><input id="zoho-refresh" className={inputClass} name="refresh_token" type="password" required autoComplete="new-password" /></Field>
      <Field label="CRM trigger secret" htmlFor="zoho-trigger" hint="Use the same randomly generated secret in Zoho. Minimum 32 characters.">
        <input id="zoho-trigger" className={inputClass} name="trigger_secret" type="password" minLength={32} autoComplete="new-password" />
      </Field>
      <Field label="Optional Zoho workflow marker field" htmlFor="zoho-workflow" hint="A CallPilot_ text field on Applications can start your completion workflow.">
        <input id="zoho-workflow" className={inputClass} name="workflow_marker_field" pattern="CallPilot_[A-Za-z0-9_]+" maxLength={100} />
      </Field>
    </div>
    {overview.organization_uid && <p className={`${muted} break-all`}>CRM trigger path <code>/api/v1/conversational-screening/zoho/trigger/{overview.organization_uid}/</code></p>}
    {message && <Message message={message.text} success={message.success} onClose={() => setMessage(null)} />}
    <button className={primaryButton} disabled={busy}>{busy ? "Verifying…" : "Verify and save connection"}</button>
  </form>;
}
