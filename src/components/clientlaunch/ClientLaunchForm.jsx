import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, X } from "lucide-react";

// Pre-launch stages only. "Live" is not selectable here — it is set by
// activateClientLaunch once the launch gate passes.
const STAGES = [
  { value: "sale_won", label: "Sale Won" },
  { value: "client_launch", label: "Client Launch" },
  { value: "weekly_improvement", label: "Weekly Improvement" },
];

export default function ClientLaunchForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    client_name: initial?.client_name || "",
    business_name: initial?.business_name || "",
    package_name: initial?.package_name || "",
    agreed_price: initial?.agreed_price ?? "",
    first_outcome: initial?.first_outcome || "",
    target_launch_date: initial?.target_launch_date || "",
    stage: initial?.stage || "sale_won",
    blocker: initial?.blocker || "",
    blocker_owner: initial?.blocker_owner || "",
    blocker_next_action: initial?.blocker_next_action || "",
  });

  const set = (field, type) => (e) => {
    let val = e?.target?.value;
    if (type === "number") val = val === "" ? "" : Number(val);
    setForm((f) => ({ ...f, [field]: val }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bot-card space-y-4 p-5">
        <h2 className="font-heading text-sm font-semibold">Client & Business</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="client_name">Client Name</Label>
            <Input id="client_name" value={form.client_name} onChange={set("client_name")} placeholder="Client or contact name" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="business_name">Business Name</Label>
            <Input id="business_name" value={form.business_name} onChange={set("business_name")} placeholder="Business name" className="mt-1.5" />
          </div>
        </div>
      </div>

      <div className="bot-card space-y-4 p-5">
        <h2 className="font-heading text-sm font-semibold">Package & Outcome</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="package_name">Sold Package</Label>
            <Input id="package_name" value={form.package_name} onChange={set("package_name")} placeholder="e.g., Growth Engine Premium" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="agreed_price">Agreed Price ($)</Label>
            <Input id="agreed_price" type="number" min="0" step="0.01" value={form.agreed_price} onChange={set("agreed_price", "number")} placeholder="e.g., 3500" className="mt-1.5" />
          </div>
        </div>
        <div>
          <Label htmlFor="first_outcome">First Promised Business Outcome</Label>
          <Textarea id="first_outcome" value={form.first_outcome} onChange={set("first_outcome")} placeholder="Write a testable sentence, e.g., Increase monthly inbound leads from 20 to 40 by November 1st." className="mt-1.5" rows={3} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="target_launch_date">Target Launch Date</Label>
            <Input id="target_launch_date" type="date" value={form.target_launch_date} onChange={set("target_launch_date")} className="mt-1.5" />
          </div>
          <div>
            <Label>Launch Stage</Label>
            {form.stage === "live" ? (
              <p className="mt-1.5 rounded-md border border-gold/30 bg-gold/5 px-3 py-2 text-sm text-gold">
                Live &mdash; set by the launch gate. It can&apos;t be changed here.
              </p>
            ) : (
              <Select value={form.stage} onValueChange={(v) => setForm((f) => ({ ...f, stage: v }))}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAGES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Marking a client Live happens through the Launch Gate, after its checks pass.
            </p>
          </div>
        </div>
      </div>

      <div className="bot-card space-y-4 p-5">
        <h2 className="font-heading text-sm font-semibold">Biggest Current Blocker</h2>
        <div>
          <Label htmlFor="blocker">Blocker</Label>
          <Textarea id="blocker" value={form.blocker} onChange={set("blocker")} placeholder="What's blocking the launch right now?" className="mt-1.5" rows={2} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="blocker_owner">Blocker Owner</Label>
            <Input id="blocker_owner" value={form.blocker_owner} onChange={set("blocker_owner")} placeholder="Who owns resolving this?" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="blocker_next_action">Next Action</Label>
            <Input id="blocker_next_action" value={form.blocker_next_action} onChange={set("blocker_next_action")} placeholder="What's the next step?" className="mt-1.5" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pb-4">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          <X className="h-4 w-4" /> Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Overview"}
        </Button>
      </div>
    </form>
  );
}