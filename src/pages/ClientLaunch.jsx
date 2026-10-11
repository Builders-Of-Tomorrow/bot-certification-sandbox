import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useClient } from "@/lib/ClientContext";
import PageHeader from "@/components/bot/PageHeader";
import ClientLaunchOverview from "@/components/clientlaunch/ClientLaunchOverview";
import ClientLaunchForm from "@/components/clientlaunch/ClientLaunchForm";
import LaunchTaskChecklist from "@/components/clientlaunch/LaunchTaskChecklist";
import LaunchConnectionTracker from "@/components/clientlaunch/LaunchConnectionTracker";
import LaunchTestPanel from "@/components/clientlaunch/LaunchTestPanel";
import LaunchBrain from "@/components/clientlaunch/LaunchBrain";
import LaunchGatePanel from "@/components/clientlaunch/LaunchGatePanel";
import { Button } from "@/components/ui/button";
import { Loader2, Rocket, Plus, ArrowLeft, AlertCircle } from "lucide-react";

export default function ClientLaunch() {
  const { selectedProfile, selectedProfileId } = useClient();
  const [launch, setLaunch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!selectedProfileId) return;
    setLoading(true);
    setError(null);
    base44.entities.ClientLaunch
      .filter({ business_profile_id: selectedProfileId })
      .then((records) => {
        setLaunch((records || [])[0] || null);
        setEditing(false);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [selectedProfileId]);

  const handleSave = async (formData) => {
    setSaving(true);
    setError(null);
    try {
      const response = await base44.functions.invoke("saveClientLaunch", {
        ...formData,
        agreed_price: formData.agreed_price === "" ? null : formData.agreed_price,
        business_profile_id: selectedProfileId,
      });
      setLaunch(response.data);
      setEditing(false);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="bot-card mx-auto max-w-lg p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-alert" />
        <p className="mt-2 text-sm text-alert">Could not load the launch overview.</p>
        <Button onClick={() => window.location.reload()} variant="outline" className="mt-4">Retry</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        eyebrow="Client Launch"
        title="Launch Overview"
        subtitle={
          selectedProfile?.business_name
            ? `Tracking launch for ${selectedProfile.business_name}`
            : "Track the launch status for this client workspace."
        }
      >
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </Link>
      </PageHeader>

      {editing ? (
        <ClientLaunchForm
          initial={launch}
          onSave={handleSave}
          onCancel={() => setEditing(false)}
          saving={saving}
        />
      ) : launch ? (
        <>
          <ClientLaunchOverview launch={launch} onEdit={() => setEditing(true)} />
          <LaunchBrain key={launch.id} businessProfileId={selectedProfileId} launchId={launch.id} />
          <LaunchTaskChecklist launch={launch} businessProfileId={selectedProfileId} />
          <LaunchConnectionTracker launch={launch} businessProfileId={selectedProfileId} />
          <LaunchTestPanel launch={launch} businessProfileId={selectedProfileId} />
          <LaunchGatePanel launch={launch} businessProfileId={selectedProfileId} />
        </>
      ) : (
        <div className="bot-card p-8 text-center">
          <Rocket className="mx-auto h-10 w-10 text-gold" />
          <h2 className="mt-3 font-heading text-lg font-semibold">No launch overview yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one after a sale is won to track the package, first outcome, and launch stage.
          </p>
          <Button onClick={() => setEditing(true)} className="mt-4">
            <Plus className="h-4 w-4" /> Create Launch Overview
          </Button>
        </div>
      )}
    </div>
  );
}