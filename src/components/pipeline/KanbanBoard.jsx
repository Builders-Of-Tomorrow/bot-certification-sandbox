import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/bot/StatusBadge";
import { money } from "@/lib/bot-utils";
import { GripVertical } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

const STAGES = [
  "new_lead", "qualified", "ready_to_call", "contacted", "follow_up",
  "discovery", "proposal", "negotiation", "won", "lost",
];

const stageLabel = (s) => String(s).replace(/_/g, " ");

export default function KanbanBoard({ leads, onMoved, onOptimisticMove, onRollback, onMoveSettled }) {
  const [movingId, setMovingId] = useState(null);
  const [moveError, setMoveError] = useState("");
  const isMobile = useIsMobile();

  const grouped = useMemo(() => {
    const map = Object.fromEntries(STAGES.map((s) => [s, []]));
    for (const lead of leads) {
      const stage = STAGES.includes(lead.status) ? lead.status : "new_lead";
      map[stage].push(lead);
    }
    return map;
  }, [leads]);

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const lead = leads.find((l) => l.id === draggableId);
    if (!lead || lead.status === destination.droppableId) return;

    setMovingId(draggableId);
    setMoveError("");

    if (!isMobile) {
      // Desktop: original non-optimistic path — wait for the server, then reconcile.
      try {
        await base44.entities.Lead.update(lead.id, { status: destination.droppableId });
        onMoved?.();
      } catch (err) {
        console.error("Kanban move failed", err);
        setMoveError(err?.message || "Could not move lead.");
      } finally {
        setMovingId(null);
      }
      return;
    }

    // Mobile: optimistic — move the card immediately, roll back only this lead on failure.
    const prevStatus = lead.status;
    const nextStatus = destination.droppableId;
    onOptimisticMove?.(draggableId, nextStatus);
    try {
      await base44.entities.Lead.update(lead.id, { status: nextStatus });
      onMoveSettled?.(draggableId);
      onMoved?.(); // reconcile with the server result
    } catch (err) {
      onRollback?.(draggableId, prevStatus);
      onMoveSettled?.(draggableId);
      setMoveError(err?.message || "Could not move lead. Rolled back.");
    } finally {
      setMovingId(null);
    }
  };

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      {moveError && (
        <div role="alert" className="mb-2 rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-300">
          {moveError}
        </div>
      )}
      <div className="flex gap-3 overflow-x-auto pb-4 bot-scrollbar">
        {STAGES.map((stage) => (
          <Droppable key={stage} droppableId={stage}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`flex w-64 shrink-0 flex-col rounded-md border bg-card/60 backdrop-blur-sm transition-colors ${snapshot.isDraggingOver ? "border-gold/60" : "border-white/10"}`}
              >
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                  <span className="font-heading text-xs font-semibold uppercase tracking-wide text-gold">{stageLabel(stage)}</span>
                  <span className="text-xs text-muted-foreground">{grouped[stage].length}</span>
                </div>
                <div className="flex-1 space-y-2 p-2 min-h-[80px]">
                  {grouped[stage].map((lead, index) => (
                    <Draggable key={lead.id} draggableId={lead.id} index={index}>
                      {(p, s) => (
                        <div
                          ref={p.innerRef}
                          {...p.draggableProps}
                          {...p.dragHandleProps}
                          className={`rounded-md border border-white/10 bg-background/80 p-2.5 text-left transition-opacity ${s.isDragging ? "opacity-80" : ""} ${movingId === lead.id ? "opacity-40" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <Link to={`/leads/${lead.id}`} className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground hover:text-gold">{lead.business_name || lead.contact_name || "Untitled"}</p>
                            </Link>
                            <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                          </div>
                          {lead.contact_name && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{lead.contact_name}</p>}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {Number(lead.estimated_value || 0) > 0 && <StatusBadge tone="gold">{money(lead.estimated_value)}</StatusBadge>}
                            {lead.next_follow_up && <StatusBadge tone="slate">{lead.next_follow_up}</StatusBadge>}
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                  {grouped[stage].length === 0 && (
                    <p className="px-1 py-2 text-center text-[11px] text-muted-foreground/40">Drop here</p>
                  )}
                </div>
              </div>
            )}
          </Droppable>
        ))}
      </div>
    </DragDropContext>
  );
}