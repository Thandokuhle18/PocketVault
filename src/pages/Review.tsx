import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

type Flag = { id: string; transaction_id: string; rule: string; status: "Open" | "Reviewed"; created_at: string; review_note: string | null; transaction?: { description: string; amount: number; transaction_date: string; created_by: string | null }; creator?: string };
type Audit = { id: string; transaction_id: string; actor_id: string | null; action: string; old_amount: number | null; new_amount: number | null; reason: string | null; created_at: string; transaction?: { description: string }; actor?: string };
type Tab = "Flags" | "Audit log";

const control = "h-12 w-full rounded-control border border-moss/30 bg-white px-4 text-body outline-none focus:border-vault focus:ring-2 focus:ring-lime";

export default function Review() {
  const { membership } = useAuth();
  const businessId = membership?.businessId;
  const [tab, setTab] = useState<Tab>("Flags");
  const [flags, setFlags] = useState<Flag[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [toast, setToast] = useState("");
  const [selected, setSelected] = useState<Flag | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  const load = useCallback(async () => {
    if (!businessId) return;
    setLoading(true); setError("");
    try {
      const [flagResult, auditResult] = await Promise.all([
        supabase.from("flags").select("id,transaction_id,rule,status,created_at,review_note").eq("business_id", businessId).order("created_at", { ascending: false }),
        supabase.from("transaction_audits").select("id,transaction_id,actor_id,action,old_amount,new_amount,reason,created_at").eq("business_id", businessId).order("created_at", { ascending: false }),
      ]);
      if (flagResult.error || auditResult.error) throw new Error("load failed");
      const flagRows = (flagResult.data ?? []) as Omit<Flag, "transaction" | "creator">[];
      const auditRows = (auditResult.data ?? []) as Omit<Audit, "transaction" | "actor">[];
      const transactionIds = [...new Set([...flagRows.map((row) => row.transaction_id), ...auditRows.map((row) => row.transaction_id)])];
      const actorIds = [...new Set([...flagRows.map(() => ""), ...auditRows.map((row) => row.actor_id ?? "")].filter(Boolean))];
      const transactions = transactionIds.length ? await supabase.from("transactions").select("id,description,amount,transaction_date,created_by").in("id", transactionIds) : { data: [], error: null };
      if (transactions.error) throw transactions.error;
      const transactionMap = new Map((transactions.data ?? []).map((row) => [row.id, row]));
      const creatorIds = [...new Set([...Array.from(transactionMap.values()).map((row) => row.created_by ?? ""), ...actorIds].filter(Boolean))];
      const profiles = creatorIds.length ? await supabase.from("profiles").select("id,full_name").in("id", creatorIds) : { data: [], error: null };
      if (profiles.error) throw profiles.error;
      const profileMap = new Map((profiles.data ?? []).map((row) => [row.id, row.full_name]));
      setFlags(flagRows.map((row) => { const transaction = transactionMap.get(row.transaction_id); return { ...row, transaction, creator: transaction?.created_by ? profileMap.get(transaction.created_by) : undefined }; }));
      setAudits(auditRows.map((row) => ({ ...row, transaction: transactionMap.get(row.transaction_id), actor: row.actor_id ? profileMap.get(row.actor_id) : undefined })));
    } catch { setError("Something went wrong. Try again."); }
    finally { setLoading(false); }
  }, [businessId]);

  useEffect(() => { void load(); }, [load]);

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = note.trim();
    if (trimmed.length < 3 || trimmed.length > 200) { setNoteError("Enter a note of 3 to 200 characters."); return; }
    if (!selected || !online) return;
    setBusy(true); setNoteError("");
    const { error: reviewError } = await supabase.rpc("review_flag", { p_flag_id: selected.id, p_note: trimmed });
    setBusy(false);
    if (reviewError) { setNoteError("Something went wrong. Try again."); return; }
    setSelected(null); setNote(""); setToast("Flag reviewed"); await load();
  }

  return <div className="min-h-screen bg-cream text-ink">
    <main className="mx-auto w-full max-w-[1000px] px-4 pb-24 pt-5 md:px-8 md:pb-8 md:pt-8">
      <header className="mb-5 flex items-center gap-4"><Link to="/settings" aria-label="Back to Settings" className="grid h-11 w-11 place-items-center rounded-control border border-moss/20 bg-white text-vault">←</Link><h1 className="text-title">Review</h1></header>
      {toast && <div role="status" className="mb-4 rounded-control bg-success px-4 py-3 font-semibold text-white">✓ {toast}<button className="float-right" aria-label="Dismiss notification" onClick={() => setToast("")}>×</button></div>}
      {!online && <p className="mb-4 rounded-control bg-vault px-4 py-3 text-small font-semibold text-white">You're offline. Changes will not be saved.</p>}
      <p className="mb-5 rounded-control border border-gold bg-gold/30 p-4 text-small text-ink">These are warnings, not proof of wrongdoing.</p>
      <div role="tablist" aria-label="Review sections" className="mb-5 flex border-b border-moss/20">
        {(["Flags", "Audit log"] as const).map((name) => <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={'min-h-12 border-b-2 px-5 font-semibold ' + (tab === name ? "border-vault text-vault" : "border-transparent text-moss")}>{name}</button>)}
      </div>
      {error && <div role="alert" className="mb-4 rounded-control border border-danger/30 bg-white p-4"><p>{error}</p><button onClick={() => void load()} className="mt-2 min-h-11 font-semibold text-vault underline">Try again</button></div>}
      {loading ? <div role="status" aria-label="Loading Review" className="animate-pulse space-y-4">{[1, 2, 3].map((item) => <div key={item} className="h-32 rounded-card bg-white shadow-soft" />)}</div> : tab === "Flags" ? <section role="tabpanel" aria-label="Flags" className="space-y-4">{flags.length === 0 ? <p className="rounded-card bg-white p-6 text-center text-moss shadow-soft">No flags. Nothing looks unusual.</p> : flags.map((flag) => <article key={flag.id} className="rounded-card bg-white p-5 shadow-soft"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-heading">{flag.rule === "Large cash" ? "Large cash transaction" : flag.rule}</h2><p className="mt-1 font-semibold">{flag.transaction?.description ?? "Transaction"}</p><p className="mt-1 text-small text-moss">{flag.transaction ? new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(flag.transaction.amount) : ""} · {flag.transaction?.transaction_date ?? ""}{flag.creator ? ` · ${flag.creator}` : ""}</p></div><span className={'rounded-full px-3 py-1 text-small font-semibold ' + (flag.status === "Open" ? "bg-gold text-ink" : "bg-success/10 text-success")}>{flag.status}</span></div>{flag.review_note && <p className="mt-3 text-small text-moss">Review note: {flag.review_note}</p>}<div className="mt-4 flex flex-wrap gap-3"><Link to="/ledger" state={{ transactionId: flag.transaction_id }} className="min-h-11 rounded-control border-2 border-vault px-4 py-2 font-semibold text-vault">Open transaction</Link>{flag.status === "Open" && <button disabled={!online} onClick={() => { setSelected(flag); setNote(""); setNoteError(""); }} className="min-h-11 rounded-control bg-vault px-4 py-2 font-semibold text-white disabled:opacity-50">Mark reviewed</button>}</div></article>)}</section> : <section role="tabpanel" aria-label="Audit log" className="space-y-3">{audits.length === 0 ? <p className="rounded-card bg-white p-6 text-center text-moss shadow-soft">No history yet.</p> : audits.map((row) => <article key={row.id} className="rounded-card bg-white p-4 shadow-soft"><p className="font-semibold">{new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Johannesburg" }).format(new Date(row.created_at))} · {row.actor ?? "Former member"}</p><p className="mt-1">{row.action} · {row.transaction?.description ?? "Transaction"}</p>{(row.old_amount !== null || row.new_amount !== null) && <p className="mt-1 text-small text-moss">{row.old_amount === null ? "—" : new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(row.old_amount)} → {row.new_amount === null ? "—" : new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(row.new_amount)}</p>}{row.reason && <p className="mt-1 text-small text-moss">{row.reason}</p>}</article>)}</section>}
    </main>
    {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"><form onSubmit={(event) => void submitReview(event)} noValidate role="dialog" aria-modal="true" aria-labelledby="review-note-title" className="w-full max-w-[420px] rounded-card bg-white p-6 shadow-soft"><h2 id="review-note-title" className="text-heading">Mark flag reviewed</h2><p className="mt-2 text-small text-moss">Add a note explaining why you reviewed this warning.</p><label htmlFor="review-note" className="mb-1.5 mt-5 block text-small font-semibold">Review note</label><textarea id="review-note" value={note} maxLength={200} onChange={(event) => { setNote(event.target.value); setNoteError(""); }} className={control + " min-h-28 py-3"} aria-invalid={!!noteError} />{noteError && <p role="alert" className="mt-2 text-small text-danger">{noteError}</p>}<div className="mt-5 grid gap-2"><button disabled={busy || !online} className="h-12 rounded-control bg-vault font-semibold text-white disabled:opacity-60">{busy ? "Saving..." : "Save review"}</button><button type="button" disabled={busy} onClick={() => setSelected(null)} className="h-12 rounded-control border-2 border-vault font-semibold text-vault">Cancel</button></div></form></div>}
  </div>;
}
