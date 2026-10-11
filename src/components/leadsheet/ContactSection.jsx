import React from "react";
import SheetField from "./SheetField";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { VERIFICATION_STATUSES, verificationDisplay, ensureHttp } from "@/lib/leadSheetHelpers";

// Lead-sheet gold styling for the ResponsiveSelect trigger (matches the
// previous .ls-select look: black bg, gold text, white/45 border, 44px tall).
const LS_SELECT = "min-h-[44px] bg-background text-gold border-white/45";

function QuickLink({ href, label, onClick = undefined }) {
  if (!href) return <span className="ls-link" aria-disabled="true" style={{ pointerEvents: "none", opacity: 0.4 }}>{label}</span>;
  const external = href.startsWith("http");
  return (
    <a className="ls-link" href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} onClick={onClick} style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>
      {label}
    </a>
  );
}

export default function ContactSection({ form, setForm }) {
  const dnc = form.do_not_contact;
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const setVal = (field) => (v) => setForm({ ...form, [field]: v });
  const phone = form.phone && form.phone.trim();
  const email = form.email && form.email.trim();
  const web = form.website && form.website.trim();
  const fb = form.facebook && form.facebook.trim();
  const blocked = dnc;
  return (
    <>
      <div className="ls-grid ls-grid-2">
        <SheetField label="Public owner / decision-maker">
          <input className="ls-input" value={form.contact_name} onChange={set("contact_name")} placeholder="Verified name only" />
        </SheetField>
        <SheetField label="Role">
          <input className="ls-input" value={form.decision_maker_role} onChange={set("decision_maker_role")} placeholder="Owner, manager…" />
        </SheetField>
        <SheetField label="Business phone">
          <input className="ls-input" value={form.phone} onChange={set("phone")} placeholder="Public number" inputMode="tel" />
        </SheetField>
        <SheetField label="Business email">
          <input className="ls-input" value={form.email} onChange={set("email")} placeholder="Public email" inputMode="email" />
        </SheetField>
        <SheetField label="Website">
          <input className="ls-input" value={form.website} onChange={set("website")} placeholder="https://…" />
        </SheetField>
        <SheetField label="Facebook">
          <input className="ls-input" value={form.facebook} onChange={set("facebook")} placeholder="Facebook page URL" />
        </SheetField>
      </div>
      <SheetField label="Other business profiles" hint="LinkedIn, Instagram, etc.">
        <input className="ls-input" value={form.other_profiles} onChange={set("other_profiles")} placeholder="Other public profiles" />
      </SheetField>
      <SheetField label="Public address">
        <input className="ls-input" value={form.public_address} onChange={set("public_address")} placeholder="Street, town, province" />
      </SheetField>
      <div className="ls-banner mt-3">
        <strong>Contact verification: </strong>{verificationDisplay(form.contact_verification_status)}
        {dnc && <span className="ls-muted"> · Do-not-contact active — outreach shortcuts disabled</span>}
      </div>
      <div className="ls-grid ls-grid-2 mt-3">
        <SheetField label="Verification status">
          <ResponsiveSelect value={form.contact_verification_status} onChange={setVal("contact_verification_status")} options={VERIFICATION_STATUSES} title="Verification status" className={LS_SELECT} />
        </SheetField>
        <SheetField label="Verification source" hint="Where confirmed">
          <input className="ls-input" value={form.contact_verification_source} onChange={set("contact_verification_source")} placeholder="Website, directory, call…" />
        </SheetField>
        <SheetField label="Date checked">
          <input type="date" className="ls-input" value={form.contact_verification_date} onChange={set("contact_verification_date")} />
        </SheetField>
      </div>
      <SheetField label="Quick contact" hint="Opening a link does not mark as contacted">
        <div className="flex flex-wrap gap-3">
          <QuickLink
            href={phone && !blocked ? `tel:${phone.replace(/\s/g, "")}` : null}
            label="Call"
            onClick={() => {
              const gtag = typeof window !== 'undefined' ? /** @type {any} */ (window).gtag : null;
              if (gtag) {
                gtag('event', 'conversion', {
                  send_to: 'AW-18468502173/cs8ICMb6voEdEJ31u-ZE',
                });
              }
            }}
          />
          <QuickLink href={email && !blocked ? `mailto:${email}` : null} label="Email" />
          <QuickLink href={web && !blocked ? ensureHttp(web) : null} label="Website" />
          <QuickLink href={fb && !blocked ? ensureHttp(fb) : null} label="Facebook" />
        </div>
      </SheetField>
    </>
  );
}