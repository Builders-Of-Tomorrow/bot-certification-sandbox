import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "react-router-dom";
import ResponsiveSelect from "@/components/ui/responsive-select";

const statuses = { new: "New", reviewing: "Reviewing", proposal_sent: "Proposal sent", awaiting_payment: "Awaiting payment", closed: "Closed" };
export default function WebsiteRequests() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["website-requests", filter, page],
    queryFn: () => base44.entities.WebsiteRequest.filter(filter ? { status: filter } : {}, "-created_date", 50, page * 50),
    enabled: user?.role === "admin",
    refetchInterval: 30000
  });
  if (user?.role !== "admin") return <p className="p-6">Administrator access is required.</p>;
  return <section className="max-w-5xl mx-auto p-4 md:p-8 space-y-6">
    <Link to="/" className="text-gold underline text-sm">Back to Control Center</Link>
    <div><h1 className="font-display text-3xl">Website quote requests</h1>
      <p className="mt-2 text-muted-foreground">Review business needs, agree on scope and pricing, then arrange payment. These are inquiries, not paid orders.</p></div>
    <div className="flex flex-wrap gap-3 items-center">
      <label htmlFor="request-filter">Show</label>
      <ResponsiveSelect
        id="request-filter"
        value={filter === "" ? "__all" : filter}
        onChange={(v) => { setFilter(v === "__all" ? "" : v); setPage(0); }}
        options={[{ value: "__all", label: "All requests" }, ...Object.entries(statuses).map(([value, label]) => ({ value, label }))]}
        title="Filter requests"
      />
      <Button variant="outline" onClick={() => cache.invalidateQueries({ queryKey: ["website-requests"] })}>Refresh</Button>
    </div>
    {isLoading && <p>Loading requests…</p>}
    {error && <p role="alert" className="text-destructive">Could not load requests. Try Refresh.</p>}
    {!isLoading && !error && data.length === 0 && <p className="text-muted-foreground">No requests in this view.</p>}
    {data.map(item => <RequestCard key={item.id} item={item} onSaved={() => cache.invalidateQueries({ queryKey: ["website-requests"] })} />)}
    <div className="flex items-center gap-4"><Button variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><span>Page {page + 1}</span><Button variant="outline" disabled={data.length < 50} onClick={() => setPage(p => p + 1)}>Next</Button></div>
  </section>;
}
function RequestCard({ item, onSaved }) {
  const [status, setStatus] = useState(item.status);
  const [notes, setNotes] = useState(item.review_notes || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    setBusy(true); setMessage("");
    try {
      await base44.entities.WebsiteRequest.update(item.id, { status, review_notes: notes });
      setMessage("Saved."); onSaved();
    } catch { setMessage("Could not save. Please try again."); }
    finally { setBusy(false); }
  }
  return <article className="bot-card border border-border rounded-xl p-5 space-y-4">
    <div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-semibold break-words">{item.business_name}</h2><span className="text-gold">{statuses[item.status] || item.status}</span></div>
    <p className="text-sm text-muted-foreground">{item.contact_name} · {item.created_date ? new Date(item.created_date).toLocaleString() : ""}</p>
    <p className="break-all"><a className="text-gold underline" href={"mailto:" + item.email}>{item.email}</a>{item.phone ? " · " + item.phone : ""}</p>
    <p><strong>Interested in:</strong> {item.package_interest || "Help choosing a package"}</p>
    {item.industry && <p><strong>Business type:</strong> {item.industry}</p>}
    {item.website && <p className="break-all"><strong>Website:</strong> {item.website}</p>}
    <div><h3 className="font-semibold">Business needs</h3><p className="whitespace-pre-wrap break-words mt-1">{item.needs}</p></div>
    {item.goals && <div><h3 className="font-semibold">Desired outcomes</h3><p className="whitespace-pre-wrap break-words mt-1">{item.goals}</p></div>}
    <div><label className="block mb-2" htmlFor={"status-" + item.id}>Review status</label><ResponsiveSelect id={"status-" + item.id} value={status} onChange={(v) => setStatus(v)} options={Object.entries(statuses).map(([value, label]) => ({ value, label }))} title="Review status" /></div>
    <div><label htmlFor={"notes-" + item.id}>Private review notes</label><Textarea id={"notes-" + item.id} className="mt-2" value={notes} maxLength={8000} onChange={e => setNotes(e.target.value)} /></div>
    <p className="text-xs text-muted-foreground">Status updates only track your work; they do not send proposals or collect payment.</p>
    <Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Save review"}</Button>
    {message && <p role="status">{message}</p>}
  </article>;
}