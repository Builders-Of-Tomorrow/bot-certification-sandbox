import React, { useEffect, useState } from "react";
import DashboardCard from "@/components/bot/DashboardCard";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { PhoneCall, ArrowRight, Video } from "lucide-react";

// Clone-only quarantine: never enable through browser or request parameters.
const CALENDAR_REQUESTS_ENABLED = false;

function formatWhen(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `Today · ${time}`;
  if (isTomorrow) return `Tomorrow · ${time}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + ` · ${time}`;
}

export default function UpcomingCallsCard() {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const canReadCalendar = CALENDAR_REQUESTS_ENABLED && !!(authChecked && isAuthenticated && !isLoadingAuth && user?.id && user.role === "admin");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [events, setEvents] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);

  useEffect(() => {
    let alive = true;
    setEvents([]);
    setError(null);
    setLoadedFor(null);
    if (!canReadCalendar) {
      setLoading(false);
      return () => { alive = false; };
    }
    setLoading(true);
    (async () => {
      try {
        const res = await base44.functions.invoke("getUpcomingFollowUpCalls", {});
        if (alive) {
          setEvents(res.data?.events || []);
          setLoadedFor(user.id);
        }
      } catch (e) {
        if (alive) {
          setError(e?.response?.data?.error || e?.message || "Could not load upcoming calls.");
          setLoadedFor(user.id);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [canReadCalendar, user?.id]);

  // Hide stored data during the render that changes identity, before cleanup
  // runs. A late admin response cannot populate a different user's card.
  const visibleEvents = canReadCalendar && loadedFor === user.id ? events : [];
  const visibleError = canReadCalendar && loadedFor === user.id ? error : null;
  const checkingAuth = isLoadingAuth || !authChecked;
  const visibleLoading = checkingAuth || (canReadCalendar && (loading || loadedFor !== user.id));

  return (
    <DashboardCard
      eyebrow="Schedule"
      title="Upcoming Follow-Up Calls"
      icon={PhoneCall}
      loading={visibleLoading}
      error={visibleError}
      empty={!visibleLoading && !visibleError && visibleEvents.length === 0}
      emptyTitle={!CALENDAR_REQUESTS_ENABLED ? "Calendar paused" : canReadCalendar ? "No upcoming calls" : "No calendar connected"}
      emptyDescription={!CALENDAR_REQUESTS_ENABLED ? "Calendar requests are disabled in this certification sandbox." : canReadCalendar ? "Book follow-up calls from a lead sheet to see them here." : "Upcoming calls will appear when a calendar is connected for your workspace."}
      summary={canReadCalendar ? (
        <div className="flex items-end gap-2">
          <span className="font-heading text-2xl font-bold text-gold">{visibleEvents.length}</span>
          <span className="pb-1 text-xs text-muted-foreground">scheduled · next 10</span>
        </div>
      ) : null}
    >
      <ul className="space-y-2.5">
        {visibleEvents.slice(0, 5).map((e) => (
          <li key={e.id} className="flex items-start gap-2.5">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold/50" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{e.summary}</p>
              <p className="text-xs text-muted-foreground">{formatWhen(e.start)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {e.meetLink && (
                <a
                  href={e.meetLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-gold hover:text-gold-soft"
                  title="Join Google Meet"
                >
                  <Video className="h-3.5 w-3.5" />
                </a>
              )}
              {e.htmlLink && (
                <a
                  href={e.htmlLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground"
                  title="Open in Google Calendar"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}