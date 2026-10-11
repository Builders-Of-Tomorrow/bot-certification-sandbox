import React from "react";
import { Button } from "@/components/ui/button";
import { Package, Target, Calendar, AlertCircle, User, ArrowRight, Clock, Edit } from "lucide-react";

const STAGE_LABELS = {
  sale_won: "Sale Won",
  client_launch: "Client Launch",
  live: "Live",
  weekly_improvement: "Weekly Improvement",
};

const STAGE_COLORS = {
  sale_won: "text-gold border-gold/40 bg-gold/10",
  client_launch: "text-success border-success/40 bg-success/10",
  live: "text-success border-success/40 bg-success/10",
  weekly_improvement: "text-gold border-gold/40 bg-gold/10",
};

function Field({ label, value, icon: Icon }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
        {label}
      </p>
      <p className="mt-1 break-words text-sm text-foreground">
        {value || <span className="italic text-muted-foreground">Needs confirmation</span>}
      </p>
    </div>
  );
}

export default function ClientLaunchOverview({ launch, onEdit }) {
  const stage = launch?.stage || "sale_won";
  const updatedDate = launch?.updated_date
    ? new Date(launch.updated_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;

  const launchDate = launch?.target_launch_date
    ? new Date(launch.target_launch_date + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;

  const priceDisplay = launch?.agreed_price != null && launch.agreed_price !== ""
    ? `$${Number(launch.agreed_price).toLocaleString()}`
    : null;

  return (
    <div className="space-y-4">
      <div className="bot-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-semibold text-foreground">
              {launch?.client_name || launch?.business_name || "Needs confirmation"}
            </h2>
            {launch?.business_name && launch.business_name !== launch.client_name && (
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{launch.business_name}</p>
            )}
          </div>
          <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${STAGE_COLORS[stage]}`}>
            {STAGE_LABELS[stage]}
          </span>
        </div>
      </div>

      <div className="bot-card space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sold Package" value={launch?.package_name} icon={Package} />
          <Field label="Agreed Price" value={priceDisplay} icon={Package} />
        </div>
        <Field label="First Promised Business Outcome" value={launch?.first_outcome} icon={Target} />
        <Field label="Target Launch Date" value={launchDate} icon={Calendar} />
      </div>

      <div className="bot-card space-y-4 p-5">
        <Field label="Biggest Current Blocker" value={launch?.blocker} icon={AlertCircle} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Blocker Owner" value={launch?.blocker_owner} icon={User} />
          <Field label="Next Action" value={launch?.blocker_next_action} icon={ArrowRight} />
        </div>
      </div>

      <div className="bot-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Last updated {updatedDate || "—"} by {launch?.last_updated_by || "—"}
            </span>
          </div>
          <Button onClick={onEdit} size="sm" className="shrink-0">
            <Edit className="h-4 w-4" /> Edit
          </Button>
        </div>
      </div>
    </div>
  );
}