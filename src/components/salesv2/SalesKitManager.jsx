import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { PackageOpen, Pencil, Plus, CheckCircle2, Archive } from "lucide-react";

const CAD = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 2,
});

const formatCad = (v) => {
  if (v === null || v === undefined || v === "" || Number.isNaN(Number(v))) return "";
  return CAD.format(Number(v));
};

const EMPTY_FORM = {
  id: null,
  kind: "offer",
  title: "",
  summary: "",
  details: "",
  setup_amount: "",
  monthly_amount: "",
  terms_note: "",
  url: "",
  version: "",
  sort_order: 0,
  status: "draft",
};

const KIND_OPTIONS = [
  { value: "offer", label: "Offer" },
  { value: "demo", label: "Demo" },
  { value: "asset", label: "Asset" },
];

const STATUS_LABEL = { approved: "Approved", draft: "Draft", retired: "Retired" };

function buildEvidence(oldItem, patch) {
  if (!oldItem) return "";
  const fields = ["setup_amount", "monthly_amount", "terms_note"];
  const parts = [];
  for (const f of fields) {
    const oldV = oldItem[f] ?? "";
    const newV = patch[f] !== undefined ? patch[f] : oldV;
    if (String(oldV ?? "") !== String(newV ?? "")) {
      parts.push(`${f}: "${oldV ?? ""}" -> "${newV ?? ""}"`);
    }
  }
  return parts.join("; ");
}

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export default function SalesKitManager({ open, onClose }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [auditWarning, setAuditWarning] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const rows = await base44.entities.SalesKitItem.list("sort_order", 200);
      setItems(rows || []);
    } catch (e) {
      setLoadError(e?.message || "Could not load the sales kit.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) load();
  }, [open]);

  const groups = useMemo(
    () => ({
      approved: items.filter((i) => i.status === "approved"),
      draft: items.filter((i) => i.status === "draft"),
      retired: items.filter((i) => i.status === "retired"),
    }),
    [items],
  );

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditing(true);
    setError("");
    setAuditWarning("");
  };

  const openEdit = (item) => {
    setForm({
      id: item.id,
      kind: item.kind || "offer",
      title: item.title || "",
      summary: item.summary || "",
      details: item.details || "",
      setup_amount: item.setup_amount ?? "",
      monthly_amount: item.monthly_amount ?? "",
      terms_note: item.terms_note || "",
      url: item.url || "",
      version: item.version || "",
      sort_order: item.sort_order ?? 0,
      status: item.status || "draft",
    });
    setEditing(true);
    setError("");
    setAuditWarning("");
  };

  const closeForm = () => {
    setEditing(false);
    setError("");
  };

  const validate = (f, { requireOfferAmount = false } = {}) => {
    if (!f.title.trim()) return "Title is required.";
    const numOk = (v) =>
      v === "" || v === null || v === undefined || (!Number.isNaN(Number(v)) && Number(v) >= 0);
    if (!numOk(f.setup_amount)) return "Setup amount must be empty or a number 0 or higher.";
    if (!numOk(f.monthly_amount)) return "Monthly amount must be empty or a number 0 or higher.";
    if (f.url && !f.url.startsWith("https://")) return "URL must be empty or start with https://.";
    if (requireOfferAmount && f.kind === "offer") {
      const hasAmount =
        (f.setup_amount !== "" && f.setup_amount != null) ||
        (f.monthly_amount !== "" && f.monthly_amount != null);
      if (!hasAmount) return "An offer needs at least a setup or monthly amount before it can be approved.";
    }
    return "";
  };

  const toNumber = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

  const buildPatch = (f, { approve = false, retire = false } = {}) => {
    const patch = {
      kind: f.kind,
      title: f.title.trim(),
      summary: f.summary || "",
      details: f.details || "",
      setup_amount: toNumber(f.setup_amount),
      monthly_amount: toNumber(f.monthly_amount),
      terms_note: f.terms_note || "",
      url: f.url || "",
      version: f.version || "",
      sort_order: f.sort_order === "" ? 0 : Number(f.sort_order),
    };
    if (approve) {
      patch.status = "approved";
      patch.approved_by = user?.id || "";
      patch.approved_at = new Date().toISOString();
    } else if (retire) {
      patch.status = "retired";
    } else if (f.status === "approved") {
      patch.status = "approved";
      patch.approved_by = user?.id || "";
      patch.approved_at = new Date().toISOString();
    } else {
      patch.status = f.status || "draft";
    }
    return patch;
  };

  const writeAudit = async (action, item, oldItem, patch) => {
    const evidence = buildEvidence(oldItem, patch);
    const log = {
      action,
      actor: user?.email || "",
      event_at: new Date().toISOString(),
      tool: "SalesKitManager",
      input_summary: `${item.title} (${item.kind}) id ${item.id}`,
      result: "success",
    };
    if (evidence) log.evidence = evidence;
    try {
      await base44.entities.AuditLog.create(log);
      return true;
    } catch {
      return false;
    }
  };

  const finishAction = async (ok, { closeAfter = true } = {}) => {
    if (!ok) setAuditWarning("Saved, but the audit entry failed.");
    await load();
    if (closeAfter) closeForm();
  };

  const handleSaveDraft = async () => {
    const v = validate(form);
    if (v) return setError(v);
    setSaving(true);
    setError("");
    setAuditWarning("");
    const patch = buildPatch(form);
    patch.status = "draft";
    try {
      const created = await base44.entities.SalesKitItem.create(patch);
      const ref = { id: created.id, title: patch.title, kind: patch.kind };
      const ok = await writeAudit("sales_kit_item_created", ref, null, patch);
      await finishAction(ok);
    } catch (e) {
      setError(e?.message || "Could not save the item.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const oldItem = items.find((i) => i.id === form.id);
    const v = validate(form, { requireOfferAmount: oldItem?.status === "approved" });
    if (v) return setError(v);
    setSaving(true);
    setError("");
    setAuditWarning("");
    const patch = buildPatch(form);
    try {
      await base44.entities.SalesKitItem.update(form.id, patch);
      const ref = { ...oldItem, ...patch, id: form.id };
      const ok = await writeAudit("sales_kit_item_updated", ref, oldItem, patch);
      await finishAction(ok);
    } catch (e) {
      setError(e?.message || "Could not save the item.");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    const v = validate(form, { requireOfferAmount: true });
    if (v) return setError(v);
    setSaving(true);
    setError("");
    setAuditWarning("");
    const oldItem = items.find((i) => i.id === form.id);
    const patch = buildPatch(form, { approve: true });
    try {
      await base44.entities.SalesKitItem.update(form.id, patch);
      const ref = { ...oldItem, ...patch, id: form.id };
      const ok = await writeAudit("sales_kit_item_approved", ref, oldItem, patch);
      await finishAction(ok);
    } catch (e) {
      setError(e?.message || "Could not approve the item.");
    } finally {
      setSaving(false);
    }
  };

  const handleRetire = async () => {
    setSaving(true);
    setError("");
    setAuditWarning("");
    const oldItem = items.find((i) => i.id === form.id);
    const patch = { status: "retired" };
    try {
      await base44.entities.SalesKitItem.update(form.id, patch);
      const ref = { ...oldItem, ...patch, id: form.id };
      const ok = await writeAudit("sales_kit_item_retired", ref, oldItem, patch);
      await finishAction(ok);
    } catch (e) {
      setError(e?.message || "Could not retire the item.");
    } finally {
      setSaving(false);
    }
  };

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const renderRow = (item) => {
    const setup = formatCad(item.setup_amount);
    const monthly = formatCad(item.monthly_amount);
    return (
      <div key={item.id} className="bot-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{item.title}</p>
          <p className="text-xs text-muted-foreground">
            {item.kind} · {STATUS_LABEL[item.status] || item.status}
            {item.version ? ` · Version ${item.version}` : ""}
          </p>
          <p className="mt-1 text-xs text-gold">
            {setup && <span>Setup {setup}</span>}
            {setup && monthly && <span className="mx-1.5 text-muted-foreground">·</span>}
            {monthly && <span>Monthly {monthly}</span>}
            {!setup && !monthly && <span className="text-muted-foreground">No amounts</span>}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => openEdit(item)}
          className="min-h-[44px] shrink-0"
        >
          <Pencil className="mr-1.5 h-4 w-4" /> Edit
        </Button>
      </div>
    );
  };

  const renderGroup = (label, rows) => {
    if (!rows.length) return null;
    return (
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gold">{label} · {rows.length}</h3>
        <div className="grid gap-2 md:grid-cols-2">{rows.map(renderRow)}</div>
      </section>
    );
  };

  const isNew = !form.id;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setAuditWarning(""); onClose(); } }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageOpen aria-hidden="true" className="h-5 w-5 text-gold" />
            {editing ? (isNew ? "Add sales kit item" : "Edit sales kit item") : "Sales Kit manager"}
          </DialogTitle>
        </DialogHeader>

        {!editing ? (
          <div className="space-y-4">
            {loadError && (
              <div className="rounded-md border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{loadError}</div>
            )}
            {auditWarning && (
              <div role="status" className="rounded-md border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{auditWarning}</div>
            )}
            <Button type="button" onClick={openNew} className="bot-gradient-gold text-black">
              <Plus className="mr-1.5 h-4 w-4" /> Add item
            </Button>
            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
              </div>
            ) : items.length === 0 ? (
              <div className="bot-card p-5 text-sm text-muted-foreground">No sales kit items yet. Add the first offer, demo or asset.</div>
            ) : (
              <div className="space-y-5">
                {renderGroup("Approved", groups.approved)}
                {renderGroup("Draft", groups.draft)}
                {renderGroup("Retired", groups.retired)}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {error && (
              <div role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
            )}
            {auditWarning && (
              <div role="status" className="rounded-md border border-gold/40 bg-gold/10 p-3 text-sm text-gold">{auditWarning}</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Field label="Kind">
                <ResponsiveSelect value={form.kind} onChange={(v) => set("kind", v)} title="Kind" options={KIND_OPTIONS} />
              </Field>
              <Field label="Sort order">
                <Input type="number" value={form.sort_order} onChange={(e) => set("sort_order", e.target.value)} />
              </Field>
            </div>
            <Field label="Title *">
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label="Summary">
              <Textarea rows={2} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
            </Field>
            <Field label="Details">
              <Textarea rows={3} value={form.details} onChange={(e) => set("details", e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Setup amount (CAD)">
                <Input type="number" min="0" step="0.01" value={form.setup_amount} onChange={(e) => set("setup_amount", e.target.value)} placeholder="Empty" />
              </Field>
              <Field label="Monthly amount (CAD)">
                <Input type="number" min="0" step="0.01" value={form.monthly_amount} onChange={(e) => set("monthly_amount", e.target.value)} placeholder="Empty" />
              </Field>
            </div>
            <Field label="Terms note">
              <Textarea rows={2} value={form.terms_note} onChange={(e) => set("terms_note", e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="URL">
                <Input type="url" value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="https://" />
              </Field>
              <Field label="Version">
                <Input value={form.version} onChange={(e) => set("version", e.target.value)} />
              </Field>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {isNew ? (
                <Button type="button" onClick={handleSaveDraft} disabled={saving} className="min-h-[44px] flex-1">
                  {saving ? "Saving…" : "Save draft"}
                </Button>
              ) : (
                <>
                  <Button type="button" onClick={handleSave} disabled={saving} className="min-h-[44px] flex-1">
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                  <Button type="button" onClick={handleApprove} disabled={saving} className="min-h-[44px] flex-1 bot-gradient-gold text-black">
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> {saving ? "Saving…" : "Approve"}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleRetire} disabled={saving} className="min-h-[44px] flex-1">
                    <Archive className="mr-1.5 h-4 w-4" /> {saving ? "Saving…" : "Retire"}
                  </Button>
                </>
              )}
              <Button type="button" variant="ghost" onClick={closeForm} disabled={saving} className="min-h-[44px]">
                Cancel
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}