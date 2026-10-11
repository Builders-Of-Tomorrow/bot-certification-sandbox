import React, { useEffect, useState, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import { useToast } from "@/components/ui/use-toast";
import PageHeader from "@/components/bot/PageHeader";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus, Users, ShieldAlert, Mail, BriefcaseBusiness } from "lucide-react";

const ROLE_OPTIONS = [
  { value: "sales_closer", label: "Sales Closer" },
  { value: "user", label: "User (Business Owner)" },
  { value: "admin", label: "Admin" },
];

const ROLE_LABEL = {
  admin: "Admin",
  user: "User",
  sales_closer: "Sales Closer",
};

export default function Employees() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [members, setMembers] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("sales_closer");
  const [inviting, setInviting] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const rows = await base44.entities.User.list("-created_date", 200);
      setMembers(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setListError(err?.message || "Could not load team members.");
      setMembers([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin(user)) {
      setLoadingList(false);
      return;
    }
    loadMembers();
  }, [user, loadMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast({ title: "Enter a valid email", variant: "destructive" });
      return;
    }
    setInviting(true);
    try {
      await /** @type {any} */ (base44).users.inviteUser(cleanEmail, role);
      toast({
        title: "Invitation sent",
        description: `${cleanEmail} invited as ${ROLE_LABEL[role] || role}.`,
      });
      setEmail("");
      await loadMembers();
    } catch (err) {
      toast({
        title: "Invite failed",
        description: err?.message || "Could not send the invitation.",
        variant: "destructive",
      });
    } finally {
      setInviting(false);
    }
  };

  if (!isAdmin(user)) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="bot-card p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-alert/10 text-alert">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold">Admins only</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Inviting team members is restricted to admins. Ask an admin to add you or invite on your behalf.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        heading="Employees"
        subtitle="Invite team members and manage their access to BOT."
      />

      {/* Invite card */}
      <form onSubmit={handleInvite} className="bot-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-gold" />
          <h2 className="font-display text-sm font-semibold tracking-tight">Invite a team member</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={inviting}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-role">Role</Label>
            <ResponsiveSelect
              id="invite-role"
              value={role}
              onChange={setRole}
              options={ROLE_OPTIONS}
              title="Select a role"
              placeholder="Choose a role"
              disabled={inviting}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Sales Closers are confined to the sales workspace. Admins have full access.
          </p>
          <Button type="submit" disabled={inviting} className="sm:min-w-[140px]">
            {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {inviting ? "Sending…" : "Send invite"}
          </Button>
        </div>
      </form>

      {/* Team list */}
      <div className="bot-card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-gold" />
            <h2 className="font-display text-sm font-semibold tracking-tight">Team</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={loadMembers} disabled={loadingList}>
            {loadingList ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}
          </Button>
        </div>

        {listError ? (
          <p className="text-sm text-alert">{listError}</p>
        ) : loadingList ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
          </div>
        ) : members && members.length === 0 ? (
          <div className="py-10 text-center">
            <BriefcaseBusiness className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No team members yet. Invite your first above.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {m.full_name || m.email || "Unnamed"}
                  </p>
                  {m.full_name && m.email && (
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 text-[11px] font-medium text-gold">
                  {ROLE_LABEL[m.role] || m.role || "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}