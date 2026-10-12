import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import SectionCard from "@/components/bot/SectionCard";
import StatusBadge, { toneForStatus } from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import ClientSetupWizard from "@/components/factory/ClientSetupWizard";
import { money, pct } from "@/lib/bot-utils";
import { Package, Globe, Sparkles, Target, Lightbulb } from "lucide-react";

function Field({ label, value }) {
  const empty = value == null || value === "" || (Array.isArray(value) && value.length === 0);
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 text-sm ${empty ? "text-muted-foreground/50" : "text-foreground"}`}>{empty ? "—" : Array.isArray(value) ? value.join(", ") : String(value)}</p>
    </div>
  );
}

export default function BusinessTwin() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [goals, setGoals] = useState([]);
  const [memory, setMemory] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const p = await getActiveBusinessProfile();
        if (!p) { setProfile(null); setGoals([]); setMemory([]); return; }
        const [g, m] = await Promise.all([
          base44.entities.BusinessGoal.filter({ business_profile_id: p.id, is_sample: false }, "-created_date", 50),
          base44.entities.BusinessMemory.filter({ business_profile_id: p.id, is_sample: false }, "-created_date", 50)
        ]);
        setProfile(p); setGoals(g || []); setMemory(m || []);
      } catch { } finally { setLoading(false); }
    })();
  }, []);

  // Combine rich products_services with legacy/simple services + products
  // strings. Deduplicate by name (case-insensitive against rich names) so a
  // service entered in the setup wizard (stored in `services`) is not hidden
  // when products_services is empty. No records are migrated.
  const serviceItems = useMemo(() => {
    if (!profile) return [];
    const rich = Array.isArray(profile.products_services) ? profile.products_services : [];
    const richNames = new Set(rich.map((p) => (p.name || "").trim().toLowerCase()).filter(Boolean));
    const simple = [
      ...(Array.isArray(profile.services) ? profile.services : []),
      ...(Array.isArray(profile.products) ? profile.products : []),
    ]
      .map((s) => String(s).trim())
      .filter(Boolean)
      .filter((s, i, arr) => arr.indexOf(s) === i)
      .filter((s) => !richNames.has(s.toLowerCase()))
      .map((s) => ({ name: s }));
    return [...rich, ...simple];
  }, [profile]);

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  if (!profile) return (
    <div className="space-y-6">
      <PageHeader eyebrow="Business Twin" title="Your Business Twin" subtitle="BOT's living model of how your business operates — identity, products, customers, market, brand, goals, constraints and memory." />
      <ClientSetupWizard onComplete={() => window.location.reload()} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Business Twin" title={profile.business_name || "Business Twin"} subtitle="BOT's living model of your business. The longer BOT works with you, the smarter this becomes." >
        <StatusBadge tone={toneForStatus(profile.automation_level)}>{profile.automation_level.replace(/_/g, " ")}</StatusBadge>
        {(profile.bot_test_fixture || profile.is_sample) && <StatusBadge tone="amber">sample</StatusBadge>}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Company identity" description="Who the business is."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Legal name" value={profile.legal_name} />
          <Field label="Industry" value={profile.industry} />
          <Field label="Business type" value={profile.business_type} />
          <Field label="Years in business" value={profile.years_in_business} />
          <Field label="Service area" value={profile.service_area} />
          <Field label="Operating hours" value={profile.operating_hours} />
          <Field label="Website" value={profile.website} />
          <Field label="Social channels" value={profile.social_channels} />
        </div></SectionCard>

        <SectionCard title="Brand intelligence" description="Voice, positioning and guardrails."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Value proposition" value={profile.value_proposition} />
          <Field label="Differentiators" value={profile.differentiators} />
          <Field label="Brand voice" value={profile.brand_voice} />
          <Field label="Tone" value={profile.tone} />
          <Field label="Preferred messaging" value={profile.preferred_messaging} />
          <Field label="Prohibited language" value={profile.prohibited_language} />
          <Field label="Guarantees" value={profile.guarantees} />
          <Field label="Core offers" value={profile.core_offers} />
        </div></SectionCard>
      </div>

      <SectionCard title="Products & services" description="What you sell, with margin, capacity and seasonality.">
        {serviceItems.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {serviceItems.map((p, i) => (
              <div key={i} className="rounded-lg border border-white/10 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-sm">{p.name || "Unnamed"}</p>
                  {p.standard_price != null && <StatusBadge tone="gold">{money(p.standard_price)}</StatusBadge>}
                </div>
                {p.description && <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>}
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {p.estimated_margin != null && <StatusBadge tone="slate">{pct(p.estimated_margin)} margin</StatusBadge>}
                  {p.category && <StatusBadge tone="slate">{p.category}</StatusBadge>}
                  {p.seasonality && <StatusBadge tone="slate">{p.seasonality}</StatusBadge>}
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyState icon={Package} title="No products or services added" className="border-0 py-6" />}
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Customer intelligence" description="Who buys and why."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ideal customers" value={profile.ideal_customers} />
          <Field label="Best customers" value={profile.best_customers} />
          <Field label="Common problems" value={profile.common_problems} />
          <Field label="Objections" value={profile.customer_objections} />
          <Field label="Purchase triggers" value={profile.purchase_triggers} />
          <Field label="Avg customer value" value={profile.avg_customer_value != null ? money(profile.avg_customer_value) : null} />
          <Field label="Customer LTV" value={profile.customer_ltv != null ? money(profile.customer_ltv) : null} />
          <Field label="Lead sources" value={profile.lead_sources} />
        </div></SectionCard>

        <SectionCard title="Market intelligence" description="Competitors and conditions.">
          {profile.competitors?.length ? (
            <div className="space-y-2">
              {profile.competitors.map((c, i) => (
                <div key={i} className="rounded-lg bg-white/5 p-3">
                  <p className="text-sm font-medium">{c.name}</p>
                  {c.url && <p className="text-xs text-muted-foreground">{c.url}</p>}
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    {c.strengths && <StatusBadge tone="green">strengths</StatusBadge>}
                    {c.weaknesses && <StatusBadge tone="red">weaknesses</StatusBadge>}
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={Globe} title="No competitors tracked" className="border-0 py-6" />}
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Business goals" description="What BOT is optimizing toward.">
          {goals.length ? (
            <div className="space-y-3">
              {goals.map(g => (
                <div key={g.id}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{g.title}</p>
                    <StatusBadge tone={toneForStatus(g.status)}>{g.status.replace(/_/g, " ")}</StatusBadge>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                    <div className="h-full bot-gradient-gold" style={{ width: `${Math.min(100, g.progress || 0)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{g.progress || 0}% · {g.baseline ?? "—"} → {g.target ?? "—"} {g.kpi || ""}</p>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={Target} title="No goals set" className="border-0 py-6" />}
        </SectionCard>

        <SectionCard title="Business constraints" description="What BOT is not allowed to do."><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Risk tolerance" value={profile.risk_tolerance} />
          <Field label="Quiet hours" value={profile.quiet_hours} />
          <Field label="Max marketing budget" value={profile.budget_limits?.max_marketing_budget != null ? money(profile.budget_limits.max_marketing_budget) : null} />
          <Field label="Max campaign spend" value={profile.budget_limits?.max_campaign_spend != null ? money(profile.budget_limits.max_campaign_spend) : null} />
          <Field label="Max discount" value={profile.budget_limits?.max_discount != null ? pct(profile.budget_limits.max_discount) : null} />
          <Field label="Max refund" value={profile.budget_limits?.max_refund != null ? money(profile.budget_limits.max_refund) : null} />
          <Field label="Prohibited actions" value={profile.prohibited_actions} />
          <Field label="Approval required" value={profile.approval_required_actions} />
        </div></SectionCard>
      </div>

      <SectionCard title="Business memory" description="Lessons BOT has learned about your business.">
        {memory.length ? (
          <div className="space-y-2">
            {memory.map(m => (
              <div key={m.id} className="flex items-start gap-3 rounded-lg bg-white/5 p-3">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div className="min-w-0">
                  <p className="text-sm">{m.insight}</p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <StatusBadge tone="slate">{m.category}</StatusBadge>
                    <StatusBadge tone="slate">{pct(m.confidence)} confidence</StatusBadge>
                    {m.observations > 0 && <StatusBadge tone="slate">{m.observations} observations</StatusBadge>}
                    {(() => {
                      const tier = m.verification_tier || 'unverified';
                      if (tier === 'system_verified') return <StatusBadge tone="green">system-verified</StatusBadge>;
                      if (tier === 'owner_verified') return <StatusBadge tone="gold">owner-verified</StatusBadge>;
                      if (tier === 'rejected') return <StatusBadge tone="red">rejected</StatusBadge>;
                      return <StatusBadge tone="slate">unverified</StatusBadge>;
                    })()}
                    {m.actively_used ? <StatusBadge tone="green">in use</StatusBadge> : <StatusBadge tone="slate">archived</StatusBadge>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyState icon={Sparkles} title="No lessons yet" description="BOT records insights here as it learns from mission outcomes." className="border-0 py-6" />}
      </SectionCard>
    </div>
  );
}