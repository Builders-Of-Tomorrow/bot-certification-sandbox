import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import SalesTabNav from "@/components/sales/SalesTabNav";
import MyDayTab from "@/components/sales/MyDayTab";
import LeadsTab from "@/components/sales/LeadsTab";
import PipelineTab from "@/components/sales/PipelineTab";
import FollowupsTab from "@/components/sales/FollowupsTab";
import ConversationsTab from "@/components/sales/ConversationsTab";
import DemosTab from "@/components/sales/DemosTab";
import MySalesTab from "@/components/sales/MySalesTab";
import { SalesMaterialsTab, CommissionsTab } from "@/components/sales/EmptyTab";
import LeadDetailSheet from "@/components/sales/LeadDetailSheet";
import { Sparkles, LogOut } from "lucide-react";

const TABS = [
  { id: "myday", label: "My Day" },
  { id: "leads", label: "My Leads" },
  { id: "pipeline", label: "Pipeline" },
  { id: "followups", label: "Follow-ups" },
  { id: "conversations", label: "Conversations" },
  { id: "demos", label: "Demos" },
  { id: "materials", label: "Materials" },
  { id: "mysales", label: "My Sales" },
  { id: "commissions", label: "Commissions" },
];

// Sales Closer workspace. Loads only the closer's own leads + conversations
// (RLS-scoped by owner_user_id). All writes go through backend functions that
// enforce ownership and field whitelists. Sections without data show clear
// empty states — no invented figures.
export default function SalesWorkspace() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("myday");
  const [leads, setLeads] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      setError(null);
      const [l, c] = await Promise.all([
        base44.entities.Lead.filter({ owner_user_id: user.id }, "-updated_date", 200),
        base44.entities.Conversation.filter({ owner_user_id: user.id }, "-occurred_at", 200),
      ]);
      setLeads(l || []);
      setConversations(c || []);
    } catch (e) {
      setError(e?.message || "Could not load your workspace.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  // Lead detail + activity history are loaded via getLeadActivity inside the
  // sheet, so we only need the selected lead id here.

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <a
        href="#sales-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:z-50 focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bot-gradient-gold text-black">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold">BOT Sales</p>
            <p className="text-[10px] text-muted-foreground">{user?.full_name || user?.email}</p>
          </div>
        </div>
        <button onClick={() => logout()} className="text-muted-foreground hover:text-foreground" aria-label="Sign out">
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      <SalesTabNav tabs={TABS} active={tab} onChange={setTab} />

      <main id="sales-main" className="bot-scrollbar flex-1 overflow-y-auto px-4 py-4 pb-20">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-alert">{error}</p>
        ) : (
          <>
            {tab === "myday" && <MyDayTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "leads" && <LeadsTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "pipeline" && <PipelineTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "followups" && <FollowupsTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "conversations" && <ConversationsTab conversations={conversations} leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "demos" && <DemosTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "materials" && <SalesMaterialsTab />}
            {tab === "mysales" && <MySalesTab leads={leads} onSelectLead={setSelectedLeadId} />}
            {tab === "commissions" && <CommissionsTab />}
          </>
        )}
      </main>

      <LeadDetailSheet
        leadId={selectedLeadId}
        open={!!selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
        onSaved={load}
      />
    </div>
  );
}