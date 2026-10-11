import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

// Admin-only: assign or reassign a lead to a Sales Closer. Calls the assignLead
// backend function (admin-only) which preserves assignment history.
export default function AssignLeadSheet({ leadId, open, onOpenChange, onAssigned }) {
  const { toast } = useToast();
  const [closers, setClosers] = useState([]);
  const [lead, setLead] = useState(null);
  const [assignTo, setAssignTo] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !leadId) return;
    let alive = true;
    (async () => {
      try {
        const [users, l] = await Promise.all([
          base44.entities.User.list("-created_date", 200),
          base44.entities.Lead.get(leadId),
        ]);
        if (!alive) return;
        setClosers((users || []).filter((u) => u.role === "sales_closer"));
        setLead(l || null);
        setAssignTo(l?.owner_user_id || "");
        setReason("");
      } catch { /* ignore */ }
    })();
    return () => { alive = false; };
  }, [open, leadId]);

  const assign = async () => {
    if (!assignTo) {
      toast({ title: "Select a closer", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await base44.functions.invoke("assignLead", {
        lead_id: leadId,
        assign_to_user_id: assignTo,
        reason,
      });
      const result = res?.data;
      if (!result?.ok) throw new Error(result?.error || "Assignment failed.");
      toast({ title: "Lead assigned", description: "The closer will see this lead in their workspace." });
      onAssigned?.();
      onOpenChange?.(false);
    } catch (e) {
      toast({ title: "Failed", description: e?.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const currentName = (() => {
    if (!lead?.owner_user_id) return "Unassigned";
    const u = closers.find((c) => c.id === lead.owner_user_id);
    return u ? u.full_name || u.email : "Currently assigned";
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign lead</DialogTitle>
        </DialogHeader>
        {closers.length === 0 ? (
          <p className="text-sm text-muted-foreground" role="alert">
            No Sales Closers found. Invite a closer with the Sales Closer role first.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Lead</p>
              <p className="text-sm font-medium">{lead?.business_name || "—"}</p>
              <p className="text-xs text-muted-foreground">Currently: {currentName}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Assign to</Label>
              <Select value={assignTo} onValueChange={setAssignTo}>
                <SelectTrigger><SelectValue placeholder="Select a closer" /></SelectTrigger>
                <SelectContent>
                  {closers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.full_name || c.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reason (optional)</Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why this assignment or reassignment?" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange?.(false)}>Cancel</Button>
          <Button onClick={assign} disabled={saving || !assignTo || closers.length === 0}>
            {saving ? "Assigning..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}