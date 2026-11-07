import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const CHECKLISTS = [
  { key: "all", label: "All" },
  { key: "test_1", label: "Test 1" },
  { key: "test_2", label: "Test 2" },
  { key: "isolation", label: "Isolation" },
];
const STATUSES = ["PASS", "FAIL", "BLOCKED", "NOT_RUN"];
const STATUS_STYLE = {
  PASS: "bg-emerald-500/15 text-emerald-300",
  FAIL: "bg-red-500/15 text-red-300",
  BLOCKED: "bg-amber-500/15 text-amber-300",
  NOT_RUN: "bg-white/10 text-slate-300",
};

const emptyForm = {
  checklist: "test_1",
  check_name: "",
  criteria: "",
  status: "NOT_RUN",
  environment: "",
  app_version: "",
  approval_date: "",
  approval_scope: "",
  source_link: "",
  evidence_note: "",
  next_action: "",
};

export default function CertificationTracker() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const { data: checks = [], isLoading } = useQuery({
    queryKey: ["certification-checks"],
    queryFn: () => base44.entities.CertificationCheck.list("-updated_date", 200),
  });

  const save = useMutation({
    mutationFn: async (values) => {
      const now = new Date().toISOString();
      if (editing) {
        const prior = checks.find((c) => c.id === editing) || {};
        const history = [
          ...(prior.history || []),
          { at: now, status: values.status, note: values.evidence_note || "", source_link: values.source_link || "", by: "tracker" },
        ];
        return base44.entities.CertificationCheck.update(editing, { ...values, history });
      }
      const history = [
        { at: now, status: values.status, note: values.evidence_note || "Created", source_link: values.source_link || "", by: "tracker" },
      ];
      return base44.entities.CertificationCheck.create({ ...values, history });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["certification-checks"] });
      setForm(emptyForm);
      setEditing(null);
      setShowForm(false);
    },
  });

  const visible = filter === "all" ? checks : checks.filter((c) => c.checklist === filter);
  const counts = (key) => {
    const list = key === "all" ? checks : checks.filter((c) => c.checklist === key);
    return STATUSES.map((s) => `${s.replace("_", " ")} ${list.filter((c) => c.status === s).length}`).join(" · ");
  };

  const startEdit = (c) => {
    setEditing(c.id);
    setForm({
      checklist: c.checklist || "test_1",
      check_name: c.check_name || "",
      criteria: c.criteria || "",
      status: c.status || "NOT_RUN",
      environment: c.environment || "",
      app_version: c.app_version || "",
      approval_date: c.approval_date || "",
      approval_scope: c.approval_scope || "",
      source_link: c.source_link || "",
      evidence_note: "",
      next_action: c.next_action || "",
    });
    setShowForm(true);
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const inputCls = "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <p className="text-[11px] uppercase tracking-[0.22em] text-gold">Certification</p>
        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">Certification Tracker</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Test 1, Test 2 and Isolation, tracked separately with approval dates, source links and history.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {CHECKLISTS.map((c) => (
          <button
            key={c.key}
            onClick={() => setFilter(c.key)}
            className={`rounded-full px-4 py-1.5 text-sm ${filter === c.key ? "bg-gold text-black" : "bg-white/5 text-white"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{counts(filter)}</p>

      <button
        onClick={() => { setEditing(null); setForm(emptyForm); setShowForm(!showForm); }}
        className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white"
      >
        {showForm ? "Close form" : "Add check"}
      </button>

      {showForm && (
        <form
          onSubmit={(e) => { e.preventDefault(); save.mutate(form); }}
          className="bot-card space-y-3 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <select className={inputCls} value={form.checklist} onChange={set("checklist")}>
              <option value="test_1">Test 1</option>
              <option value="test_2">Test 2</option>
              <option value="isolation">Isolation</option>
            </select>
            <select className={inputCls} value={form.status} onChange={set("status")}>
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
            </select>
          </div>
          <input className={inputCls} placeholder="Check name" value={form.check_name} onChange={set("check_name")} required />
          <textarea className={inputCls} placeholder="Completion criteria" value={form.criteria} onChange={set("criteria")} rows={2} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={inputCls} placeholder="Environment (Test, Production, Scratch)" value={form.environment} onChange={set("environment")} />
            <input className={inputCls} placeholder="Deployed version or commit" value={form.app_version} onChange={set("app_version")} />
            <input className={inputCls} type="date" value={form.approval_date} onChange={set("approval_date")} />
            <input className={inputCls} placeholder="What was approved" value={form.approval_scope} onChange={set("approval_scope")} />
          </div>
          <input className={inputCls} placeholder="Source link to evidence" value={form.source_link} onChange={set("source_link")} />
          <textarea className={inputCls} placeholder="Evidence note for this update" value={form.evidence_note} onChange={set("evidence_note")} rows={2} />
          <input className={inputCls} placeholder="Next action" value={form.next_action} onChange={set("next_action")} />
          <button type="submit" disabled={save.isPending} className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-black">
            {save.isPending ? "Saving..." : editing ? "Save update" : "Add check"}
          </button>
          {save.isError && <p className="text-xs text-red-300">Could not save. Admin access is required.</p>}
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">No checks yet. Use Add check to record the first one.</p>
      ) : (
        <div className="space-y-3">
          {visible.map((c) => (
            <section key={c.id} className="bot-card space-y-2 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{c.checklist}</p>
                  <p className="font-heading text-sm font-semibold text-white">{c.check_name}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[c.status] || STATUS_STYLE.NOT_RUN}`}>
                  {(c.status || "NOT_RUN").replace("_", " ")}
                </span>
              </div>
              {c.criteria && <p className="text-xs text-muted-foreground">Criteria: {c.criteria}</p>}
              <p className="text-xs text-muted-foreground">
                {[c.environment && `Env: ${c.environment}`, c.app_version && `Version: ${c.app_version}`, c.approval_date && `Approved: ${c.approval_date}`]
                  .filter(Boolean).join(" · ")}
              </p>
              {c.approval_scope && <p className="text-xs text-muted-foreground">Approved scope: {c.approval_scope}</p>}
              {c.source_link && (
                <a href={c.source_link} target="_blank" rel="noreferrer" className="text-xs text-gold underline">Source link</a>
              )}
              {c.next_action && <p className="text-xs text-white">Next: {c.next_action}</p>}
              {(c.history || []).length > 0 && (
                <details className="text-xs text-muted-foreground">
                  <summary className="cursor-pointer">History ({c.history.length})</summary>
                  <ul className="mt-1 space-y-1">
                    {[...c.history].reverse().map((h, i) => (
                      <li key={i}>
                        {new Date(h.at).toLocaleString()} · {(h.status || "").replace("_", " ")}{h.note ? ` · ${h.note}` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <button onClick={() => startEdit(c)} className="text-xs text-gold underline">Update</button>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
