import React from "react";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/bot-utils";
import { ArrowRight, TrendingUp, Clock } from "lucide-react";

// Step 1: BOT Found an Opportunity
// Shows the opportunity that started the mission, in owner language.
export default function StoryOpportunity({ opportunity, lead, onViewPlan }) {
  if (!opportunity) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">
          BOT identified an opportunity and recommended action. The original opportunity record is no longer available,
          but the mission below captures what BOT found.
        </p>
      </div>
    );
  }

  const customerName = lead?.business_name || lead?.contact_name || opportunity.related_customers?.[0] || "this customer";
  const estValue = Number(opportunity.estimated_revenue_impact || 0);

  return (
    <div className="space-y-4">
      {/* Headline — the "why BOT noticed" in one sentence */}
      <div className="rounded-lg border border-gold/25 bg-gold/5 p-4">
        <p className="text-sm font-medium text-foreground sm:text-base">
          {opportunity.description || opportunity.title}
        </p>
      </div>

      {/* Key facts */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Customer</p>
          <p className="mt-1 text-sm font-medium text-foreground truncate">{customerName}</p>
          {lead?.industry && <p className="mt-0.5 text-xs text-muted-foreground truncate">{lead.industry}</p>}
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Estimated Value</p>
          <p className="mt-1 text-sm font-medium text-foreground">{money(estValue)}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Urgency</p>
          <div className="mt-1 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground capitalize">{opportunity.urgency || "medium"}</span>
          </div>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Category</p>
          <p className="mt-1 text-sm font-medium text-foreground capitalize">{opportunity.category?.replace(/_/g, " ") || "general"}</p>
        </div>
      </div>

      {/* Why BOT noticed */}
      {opportunity.evidence && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Why BOT Noticed This</p>
          <p className="mt-1 text-sm text-muted-foreground">{opportunity.evidence}</p>
        </div>
      )}

      {/* CTA */}
      <Button
        onClick={onViewPlan}
        className="min-h-[44px] bot-gradient-gold text-black"
        size="sm"
      >
        <TrendingUp className="mr-1.5 h-4 w-4" />
        View BOT's Plan
        <ArrowRight className="ml-1.5 h-4 w-4" />
      </Button>
    </div>
  );
}