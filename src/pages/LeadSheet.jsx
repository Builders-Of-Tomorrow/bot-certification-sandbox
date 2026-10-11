import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import {
  defaultForm, toForm, buildPayload, findDuplicateLeads, canReadyToContact,
  buildContactHistoryEntry, isContactActivityPresent, entryMatchesLast,
  stageLabel, priorityLabel,
} from "@/lib/leadSheetHelpers";
import SheetSection from "@/components/leadsheet/SheetSection";
import BusinessSection from "@/components/leadsheet/BusinessSection";
import ContactSection from "@/components/leadsheet/ContactSection";
import NextActionSection from "@/components/leadsheet/NextActionSection";
import OverviewSection from "@/components/leadsheet/OverviewSection";
import OpportunitiesSection from "@/components/leadsheet/OpportunitiesSection";
import SalesPitchSection from "@/components/leadsheet/SalesPitchSection";
import CallNotesSection from "@/components/leadsheet/CallNotesSection";
import ResearchSection from "@/components/leadsheet/ResearchSection";
import PipelineTracker from "@/components/leadsheet/PipelineTracker";
import ImportLeadsDialog from "@/components/leadsheet/ImportLeadsDialog";
import { ArrowLeft, Upload } from "lucide-react";

export default function LeadSheet() {
  const { leadId } = useParams();
  const navigate = useNavigate();
  const isNew = leadId === "new";
  const [form, setForm] = useState(defaultForm());
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [profileId, setProfileId] = useState(null);

  useEffect(() => {
    let alive = true;
    getActiveBusinessProfile().then((p) => { if (alive) setProfileId(p?.id || null); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (isNew) return;
    let alive = true;
    (async () => {
      try {
        const lead = await base44.entities.Lead.get(leadId);
        if (!alive) return;
        if (!lead) { setNotFound(true); return; }
        setForm(toForm(lead));
      } catch (e) {
        if (alive) setNotFound(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [leadId, isNew]);

  // Single reliable save. Appends a contact-history entry only when new contact
  // activity is present and not already the latest entry, so a failed save (nothing
  // written) or a refresh failure (already written) never duplicates activity.
  const save = async ({ appendHistory = false, confirmDupe = false } = {}) => {
    if (saving) return; // disable repeated submissions while pending
    if (!form.business_name.trim()) { setError("Business name is required to save a lead."); return; }
    if (form.lead_stage === "ready_to_contact" && !canReadyToContact(form)) {
      setError("Ready to contact requires at least one publicly verified phone or email, with a recorded source and date.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const profile = await getActiveBusinessProfile();
      if (!profile) { setError("Select a business profile first."); return; }
      const payload = buildPayload(form);

      if (isNew) {
        if (!confirmDupe) {
          const existing = await base44.entities.Lead.filter({ business_profile_id: profile.id }, "-created_date", 500);
          const dupes = findDuplicateLeads(form, existing);
          if (dupes.length) {
            setDuplicateWarning(dupes); // warn, never auto-merge
            return;
          }
        }
        const res = await base44.functions.invoke("saveClientLead", { fields: { ...payload, business_profile_id: profile.id } });
        if (res?.data?.error) throw new Error(res.data.error);
        const created = res.data.lead;
        setDuplicateWarning(null);
        navigate(`/leads/${created.id}`);
        return;
      }

      if (appendHistory && isContactActivityPresent(form)) {
        const entry = buildContactHistoryEntry(form);
        const last = (form.contact_history || [])[0];
        if (!last || !entryMatchesLast(entry, last)) {
          payload.contact_history = [entry, ...(form.contact_history || [])];
        }
      }
      const res = await base44.functions.invoke("saveClientLead", { lead_id: leadId, fields: payload });
      if (res?.data?.error) throw new Error(res.data.error);
      const saved = res.data.lead;
      setForm(toForm(saved)); // reopening shows saved values
      setSavedAt(new Date().toISOString());
      setDuplicateWarning(null);
    } catch (e) {
      // Save failed — keep entered notes intact; nothing was duplicated.
      setError(e?.response?.data?.error || e?.message || "Save failed — your notes are kept. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;
  if (notFound) return (
    <div className="p-6">
      <p className="ls-muted">Lead not found.</p>
      <Link to="/pipeline" className="ls-link">Back to pipeline</Link>
    </div>
  );

  return (
    <div className="bot-lead-sheet mx-auto w-full min-w-0 max-w-3xl p-3 pb-24 sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/pipeline" className="ls-link inline-flex items-center gap-1"><ArrowLeft className="h-4 w-4" /> Pipeline</Link>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
          <button type="button" className="ls-btn inline-flex items-center gap-1" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" /> Import CSV</button>
          <div className="ls-muted text-xs">{stageLabel(form.lead_stage)} · {priorityLabel(form.priority)}</div>
        </div>
      </div>

      <PipelineTracker status={form.status || "new_lead"} />

      {form.do_not_contact && <div className="ls-banner mb-3">Do-not-contact active — outreach shortcuts are disabled.</div>}
      {form.is_sample && <div className="ls-banner mb-3">DEMO / TEST RECORD — excluded from real totals.</div>}
      {duplicateWarning && (
        <div className="ls-warn mb-3">
          <strong>Possible duplicate{duplicateWarning.length > 1 ? "s" : ""}:</strong>
          <ul className="mt-1 ml-4 list-disc">
            {duplicateWarning.map((d) => <li key={d.id}>{d.business_name || d.contact_name} — <Link to={`/leads/${d.id}`} className="ls-link">open</Link></li>)}
          </ul>
          <button type="button" className="ls-btn mt-2" onClick={() => save({ confirmDupe: true })}>Save anyway</button>
        </div>
      )}
      {error && <div className="ls-warn mb-3">{error}</div>}
      {savedAt && !error && <div className="ls-banner mb-3">Saved — {new Date(savedAt).toLocaleTimeString()}.</div>}

      <SheetSection title="Business" step="1"><BusinessSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Contact details" step="2"><ContactSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Next action" step="3"><NextActionSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Overview" step="4"><OverviewSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="BOT opportunities" step="5"><OpportunitiesSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Sales pitch" step="6"><SalesPitchSection form={form} setForm={setForm} /></SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Call notes" step="7">
        <CallNotesSection
          form={form}
          setForm={setForm}
          onSaveNotes={() => save({ appendHistory: true })}
          saving={saving}
          leadId={isNew ? null : leadId}
          profileId={profileId}
          onConversationRecorded={async () => {
            try {
              const lead = await base44.entities.Lead.get(leadId);
              if (lead) setForm(toForm(lead));
            } catch {}
          }}
        />
      </SheetSection>
      <hr className="ls-divider" />
      <SheetSection title="Research & history" step="8"><ResearchSection form={form} setForm={setForm} /></SheetSection>

      <div className="mt-4 flex w-full min-w-0 justify-end gap-2 border-t border-white/25 pt-3" style={{ background: "#000000" }}>
        <button type="button" className="ls-btn ls-btn-primary w-full sm:w-auto" onClick={() => save({ appendHistory: true })} disabled={saving}>
          {saving ? "Saving…" : "Save Notes"}
        </button>
      </div>

      <ImportLeadsDialog open={importOpen} onOpenChange={setImportOpen} profileId={profileId} onImported={() => navigate("/pipeline")} />
    </div>
  );
}
