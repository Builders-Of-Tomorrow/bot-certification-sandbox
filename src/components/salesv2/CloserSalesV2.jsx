import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import StandaloneAppHeader from "@/components/bot/StandaloneAppHeader";
import SalesMaterialsTab from "@/components/sales/SalesMaterialsTab";
import SalesKitOffers from "./SalesKitOffers";
import CloserTabBar from "./CloserTabBar";
import TodayTab from "./TodayTab";
import MyLeadsTab from "./MyLeadsTab";
import PipelineTab from "./PipelineTab";
import LeadDetailScreen from "./LeadDetailScreen";
import { todayLeadIds as computeTodayLeadIds, localDateStr } from "@/lib/salesV2Today";

export default function CloserSalesV2() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("today");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [followUpDue, setFollowUpDue] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await base44.entities.SalesV2Lead.list("-updated_date", 300);
      setLeads(rows || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filteredLeads = useMemo(() => {
    let result = leads;
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (l) =>
          (l.business_name || "").toLowerCase().includes(q) ||
          (l.contact_name || "").toLowerCase().includes(q) ||
          (l.phone || "").toLowerCase().includes(q)
      );
    }
    if (stageFilter !== "all") result = result.filter((l) => l.stage === stageFilter);
    if (priorityFilter !== "all") result = result.filter((l) => (l.priority || "unscored") === priorityFilter);
    if (followUpDue) {
      const today = localDateStr();
      result = result.filter(
        (l) => l.next_follow_up && l.next_follow_up <= today && !["won", "lost"].includes(l.stage)
      );
    }
    return result;
  }, [leads, search, stageFilter, priorityFilter, followUpDue]);

  const selectedLead = selectedLeadId ? leads.find((l) => l.id === selectedLeadId) : null;
  const todayLeadIds = useMemo(() => computeTodayLeadIds(leads), [leads]);

  const handleSave = (savedLead) => {
    setLeads((prev) => prev.map((l) => (l.id === savedLead.id ? savedLead : l)));
  };

  const handleRecordConversation = (updatedLead) => {
    setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <StandaloneAppHeader pageLabel="Sales V2" />
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StandaloneAppHeader pageLabel="Sales V2" />
      <main className="mx-auto w-full max-w-[1560px] px-4 py-4 pb-24 sm:px-6">
        {activeTab === "today" && <TodayTab leads={leads} onSelectLead={setSelectedLeadId} />}
        {activeTab === "leads" && (
          <MyLeadsTab
            leads={filteredLeads}
            search={search} setSearch={setSearch}
            stageFilter={stageFilter} setStageFilter={setStageFilter}
            priorityFilter={priorityFilter} setPriorityFilter={setPriorityFilter}
            followUpDue={followUpDue} setFollowUpDue={setFollowUpDue}
            onSelectLead={setSelectedLeadId}
          />
        )}
        {activeTab === "pipeline" && (
          <PipelineTab
            leads={filteredLeads}
            search={search} setSearch={setSearch}
            stageFilter={stageFilter} setStageFilter={setStageFilter}
            priorityFilter={priorityFilter} setPriorityFilter={setPriorityFilter}
            followUpDue={followUpDue} setFollowUpDue={setFollowUpDue}
            onSelectLead={setSelectedLeadId}
          />
        )}
        {activeTab === "kit" && (
          <div className="space-y-5">
            <SalesKitOffers />
            <SalesMaterialsTab />
          </div>
        )}
      </main>
      <CloserTabBar activeTab={activeTab} onTabChange={setActiveTab} />
      {selectedLead && (
        <LeadDetailScreen
          lead={selectedLead}
          todayLeadIds={todayLeadIds}
          onBack={() => setSelectedLeadId(null)}
          onSave={handleSave}
          onRecordConversation={handleRecordConversation}
          onNextLead={(id) => setSelectedLeadId(id)}
        />
      )}
    </div>
  );
}