"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AudioLines, FlaskConical, PhoneCall, Settings2 } from "lucide-react";
import { Field, Message, NativeSelect, dateLabel, inputClass, primaryButton, secondaryButton } from "@/components/testing-screening/shared";
import { screening, type Attempt, type AttemptDetail, type Overview, type Script } from "./api";
import { muted, panel, VacancyEditor, ZohoEditor } from "./configuration";
import { Results } from "./results";

type Tab = "test" | "zoho" | "setup";
type Payload = { mode: "practice"; script: Script } |
  { mode: "test_call"; vacancy_uid: string; phone: string; test_name: string; test_cv: string; contact_authorized: boolean } |
  { mode: "zoho"; vacancy_uid: string; application_id: string; expected_phone: string; contact_authorized: boolean };

export function ConversationalScreening() {
  const [tab, setTab] = useState<Tab>("test");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [history, setHistory] = useState<Attempt[]>([]);
  const [uid, setUid] = useState("");
  const [detail, setDetail] = useState<AttemptDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [refresh, setRefresh] = useState(0);
  const request = useRef<{ payload: string; key: string } | null>(null);
  const reload = useCallback(() => setRefresh((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    screening<Overview>().then((result) => { if (active) setOverview(result); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load conversational screening."); });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (!overview) return;
    let active = true;
    let inFlight = false;
    async function list() {
      if (inFlight || document.hidden) return;
      inFlight = true;
      try { const result = await screening<Attempt[]>("attempts/"); if (active) setHistory(result); }
      catch (err) { if (active) setError(err instanceof Error ? err.message : "Could not load the assessment history."); }
      finally { inFlight = false; }
    }
    void list();
    const timer = setInterval(() => void list(), 3500);
    return () => { active = false; clearInterval(timer); };
  }, [overview, refresh]);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    let inFlight = false;
    async function load() {
      if (inFlight || document.hidden) return;
      inFlight = true;
      try { const result = await screening<AttemptDetail>(`attempts/${uid}/`); if (active) setDetail(result); }
      catch (err) { if (active) setError(err instanceof Error ? err.message : "Could not load this assessment."); }
      finally { inFlight = false; }
    }
    void load();
    const timer = setInterval(() => void load(), 2500);
    return () => { active = false; clearInterval(timer); };
  }, [uid, refresh]);

  function select(value: string) { setDetail(null); setUid(value); }

  async function start(payload: Payload) {
    setBusy(true);
    setError("");
    setStatus("");
    const input = JSON.stringify(payload);
    if (request.current?.payload !== input) request.current = { payload: input, key: crypto.randomUUID() };
    try {
      const attempt = await screening<Attempt>("attempts/", "POST", { ...payload, request_key: request.current.key });
      request.current = null;
      setHistory((items) => [attempt, ...items.filter((item) => item.uid !== attempt.uid)]);
      select(attempt.uid);
      setStatus(payload.mode === "practice" ? "Practice assessment queued." : "CV screening queued. The phone call follows once the CV is reviewed.");
      reload();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start this assessment."); }
    finally { setBusy(false); }
  }

  const tabs: { id: Tab; label: string; icon: typeof FlaskConical }[] = [
    { id: "test", label: "Testing", icon: FlaskConical },
    { id: "zoho", label: "Zoho screening", icon: PhoneCall },
    ...(overview?.can_manage ? [{ id: "setup" as const, label: "Setup", icon: Settings2 }] : []),
  ] as const;

  return <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-950">
    <div className="mx-auto max-w-[1450px] space-y-5 p-4 text-gray-950 dark:text-gray-50 md:p-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-blue-600 p-2.5 text-white"><AudioLines className="h-6 w-6" /></span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Conversational Screening</h1>
        </div>
        {overview?.private_mode && <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200">Private workspace</span>}
      </header>
      {error && <Message message={error} onClose={() => setError("")} />}
      {status && <Message message={status} success onClose={() => setStatus("")} />}
      {overview && <>
        <nav className="flex flex-wrap gap-2" aria-label="Conversational screening sections">
          {tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-pressed={tab === id} className={tab === id ? primaryButton : secondaryButton}
            onClick={() => { setTab(id); setError(""); }}>
            <Icon className="h-4 w-4" />{label}
          </button>)}
        </nav>
        {tab === "setup" ? <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]"><VacancyEditor overview={overview} onSaved={reload} /><ZohoEditor overview={overview} refresh={reload} /></div> :
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(310px,380px)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-4">
              {!overview.ai_ready && <Message message="Connect OpenAI for this business before starting assessments." />}
              {tab === "test" && <>
                <section className={`${panel} space-y-3`}>
                  <h2 className="text-lg font-semibold">Practice with {overview.fixture.name}</h2>
                  <p className={muted}>Compare two sets of answers against the same fictional CV. Practice runs use no phone call or ATS write-back.</p>
                  <details className="text-sm"><summary className="cursor-pointer font-medium text-blue-700 dark:text-blue-300">Read the fictional CV</summary>
                    <p className="mt-2 leading-relaxed">{overview.fixture.cv}</p></details>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={primaryButton} disabled={busy || !overview.ai_ready} onClick={() => void start({ mode: "practice", script: "strong" })}>Run strong answers</button>
                    <button type="button" className={secondaryButton} disabled={busy || !overview.ai_ready} onClick={() => void start({ mode: "practice", script: "discrepancy" })}>Run conflicting answers</button>
                  </div>
                </section>
                <CallForm key="test" overview={overview} mode="test_call" busy={busy} start={start} goToSetup={() => setTab("setup")} />
              </>}
              {tab === "zoho" && <CallForm key="zoho" overview={overview} mode="zoho" busy={busy} start={start} goToSetup={() => setTab("setup")} />}
              <section className={panel}>
                <h2 className="mb-2 text-lg font-semibold">{tab === "test" ? "Testing history" : "Zoho assessment history"}</h2>
                {history.filter((item) => (tab === "zoho") === (item.mode === "zoho")).map((item) =>
                  <button type="button" key={item.uid} aria-pressed={uid === item.uid} onClick={() => select(item.uid)}
                    className={`my-0.5 flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${uid === item.uid ? "bg-blue-50 dark:bg-blue-950" : "hover:bg-gray-50 dark:hover:bg-gray-800"}`}>
                    <span><span className="font-semibold">{item.candidate_name || `Application ${item.application_id}`}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {item.script === "strong" ? "Strong answers" : item.script === "discrepancy" ? "Conflicting answers" : item.mode_label} · {dateLabel(item.created_at)}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-medium">{item.score ?? item.state_label}{item.score !== null ? "/100" : ""}</span>
                  </button>)}
                {!history.some((item) => (tab === "zoho") === (item.mode === "zoho")) && <p className={muted}>No assessments yet.</p>}
              </section>
            </div>
            {detail && detail.uid === uid && ((tab === "zoho") === (detail.mode === "zoho")) ?
              <Results key={uid} attempt={detail} refresh={reload} /> :
              <div className={`${panel} grid min-h-48 place-items-center text-center`}><p className={muted}>Select an assessment to see scores, answers and supporting evidence.</p></div>}
          </div>}
      </>}
    </div>
  </main>;
}

function CallForm({ overview, mode, busy, start, goToSetup }: {
  overview: Overview; mode: "test_call" | "zoho"; busy: boolean; start: (payload: Payload) => void; goToSetup: () => void;
}) {
  const [vacancy, setVacancy] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const tests = mode === "test_call";
  const vacancies = overview.vacancies.filter((item) => item.phone_uid && (tests || item.zoho_job_id));
  const ready = overview.ai_ready && overview.credits > 0 && (tests || overview.zoho_connected);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const shared = { vacancy_uid: vacancy, contact_authorized: authorized };
    if (mode === "test_call") {
      start({ ...shared, mode, phone: String(fields.get("phone") || ""), test_name: String(fields.get("name") || ""), test_cv: String(fields.get("cv") || "") });
    } else {
      start({ ...shared, mode, application_id: String(fields.get("application") || ""), expected_phone: String(fields.get("expected_phone") || "") });
    }
  }

  return <form className={`${panel} space-y-4`} onSubmit={submit}>
    <div><h2 className="text-lg font-semibold">{tests ? "Private phone test" : "Call a Zoho applicant"}</h2>
      <p className={muted}>{tests ? "Enter your test number and fictional applicant details." : "Use the Applications record ID. CallPilot loads the applicant, CV and job from Zoho Recruit."}</p></div>
    {vacancies.length > 0 ? <>
      <Field label="Vacancy" htmlFor="run-vacancy">
        <NativeSelect id="run-vacancy" value={vacancy} required onChange={(e) => setVacancy(e.target.value)}>
          <option value="">Choose a vacancy</option>
          {vacancies.map((item) => <option value={item.uid} key={item.uid}>{item.title}</option>)}
        </NativeSelect>
      </Field>
      {tests ? <>
        <Field label="Your private test number" htmlFor="run-phone"><input id="run-phone" type="tel" className={inputClass} name="phone" required placeholder="+44…" maxLength={30} /></Field>
        <details><summary className="cursor-pointer text-sm font-medium text-blue-700 dark:text-blue-300">Fictional applicant and CV</summary>
          <div className="mt-3 space-y-3">
            <Field label="Fictional applicant" htmlFor="run-name"><input id="run-name" name="name" className={inputClass} defaultValue={overview.fixture.name} required maxLength={200} /></Field>
            <Field label="Fictional CV" htmlFor="run-cv"><textarea id="run-cv" name="cv" className={inputClass} defaultValue={overview.fixture.cv} rows={5} required minLength={25} maxLength={40000} /></Field>
          </div>
        </details>
      </> : <Field label="Zoho application ID" htmlFor="run-application">
        <input id="run-application" name="application" className={inputClass} required pattern="[0-9]{6,24}" inputMode="numeric" />
      </Field>}
      {!tests && overview.private_mode && <Field label="Expected sandbox phone number" htmlFor="run-expected-phone"
        hint="The call goes to the phone number on the Zoho record after it matches this number.">
        <input id="run-expected-phone" name="expected_phone" type="tel" className={inputClass} required maxLength={30} placeholder="+44…" />
      </Field>}
      <label className="flex items-start gap-2 text-sm"><input className="mt-1 accent-blue-600" type="checkbox" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} />
        {tests ? "I have permission to call this test number." : "This applicant agreed to receive a screening call."}
      </label>
      <p className={muted}>{overview.credits} screening {overview.credits === 1 ? "credit" : "credits"} available</p>
      <button className={primaryButton} disabled={busy || !ready || !authorized}><PhoneCall className="h-4 w-4" /> {busy ? "Queuing…" : tests ? "Start test call" : "Queue screening call"}</button>
    </> : <div className="space-y-2">
      <p className={muted}>{tests ? "Add a vacancy with a business caller ID." : "Link a vacancy to a Zoho job opening and choose its business caller ID."}</p>
      {overview.can_manage && <button type="button" className={secondaryButton} onClick={goToSetup}>Open setup</button>}
    </div>}
  </form>;
}
