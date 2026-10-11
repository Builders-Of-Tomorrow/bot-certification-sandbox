import React from "react";
import SheetField from "./SheetField";

export default function OverviewSection({ form, setForm }) {
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  return (
    <>
      <SheetField label="What the business does">
        <textarea className="ls-textarea" rows={3} value={form.overview_description} onChange={set("overview_description")} placeholder="Plain description from verified sources" />
      </SheetField>
      <div className="ls-grid ls-grid-2 mt-3">
        <SheetField label="Main services & specialties">
          <textarea className="ls-textarea" rows={3} value={form.main_services} onChange={set("main_services")} />
        </SheetField>
        <SheetField label="Customers served">
          <textarea className="ls-textarea" rows={3} value={form.customers_served} onChange={set("customers_served")} />
        </SheetField>
        <SheetField label="Service area">
          <input className="ls-input" value={form.service_area} onChange={set("service_area")} placeholder="Towns / radius" />
        </SheetField>
        <SheetField label="Approx. distance from search location (km)">
          <input type="number" min="0" className="ls-input" value={form.approx_distance_km} onChange={set("approx_distance_km")} />
        </SheetField>
        <SheetField label="Year established" hint="Only if verified">
          <input type="number" className="ls-input" value={form.year_established} onChange={set("year_established")} placeholder="Unknown if not verified" />
        </SheetField>
        <SheetField label="How customers inquire / book">
          <textarea className="ls-textarea" rows={2} value={form.how_customers_inquire} onChange={set("how_customers_inquire")} placeholder="Forms, calls, booking…" />
        </SheetField>
      </div>
      <SheetField label="Verified strengths">
        <textarea className="ls-textarea" rows={2} value={form.verified_strengths} onChange={set("verified_strengths")} />
      </SheetField>
      <SheetField label="Recent activity / growth signals">
        <textarea className="ls-textarea" rows={2} value={form.recent_activity} onChange={set("recent_activity")} placeholder="Only verified signals" />
      </SheetField>
    </>
  );
}