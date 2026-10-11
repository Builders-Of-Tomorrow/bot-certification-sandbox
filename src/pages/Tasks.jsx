import React, { useEffect, useMemo, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import EmptyState from "@/components/bot/EmptyState";
import TaskItem from "@/components/bot/TaskItem";
import TaskForm from "@/components/bot/TaskForm";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ListTodo, Plus, Circle, Timer, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useModuleEnabled } from "@/lib/useModuleEnabled";
import DisabledModuleNotice from "@/components/bot/DisabledModuleNotice";

const COLUMNS = [
  { key: "todo", label: "To Do", icon: Circle, tone: "text-muted-foreground" },
  { key: "in_progress", label: "In Progress", icon: Timer, tone: "text-sky-300" },
  { key: "done", label: "Done", icon: CheckCircle2, tone: "text-emerald-300" }
];

export default function Tasks() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [missions, setMissions] = useState([]);
  const [aiTasks, setAiTasks] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingToggle, setPendingToggle] = useState({});
  const [toggleErrors, setToggleErrors] = useState({});
  const pendingToggleRef = useRef(new Set());
  const enabled = useModuleEnabled("tasks");

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) { setTasks([]); setMissions([]); setAiTasks([]); return; }
      const scope = { business_profile_id: p.id, is_sample: false };
      const [t, m, a] = await Promise.all([
        base44.entities.Task.filter(scope, "-created_date", 200),
        base44.entities.Mission.filter(scope, "-created_date", 100),
        base44.entities.AITask.filter(scope, "-created_date", 100)
      ]);
      setTasks((prev) => {
        const pending = new Map(
          prev.filter((x) => pendingToggleRef.current.has(x.id)).map((x) => [x.id, x.status])
        );
        return (t || []).map((item) =>
          pending.has(item.id) ? { ...item, status: pending.get(item.id) } : item
        );
      });
      setMissions(m || []);
      setAiTasks(a || []);
    } catch { } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const missionById = useMemo(() => Object.fromEntries(missions.map((m) => [m.id, m])), [missions]);
  const aiTaskById = useMemo(() => Object.fromEntries(aiTasks.map((a) => [a.id, a])), [aiTasks]);

  const stats = useMemo(() => {
    const today = new Date(new Date().toDateString());
    const done = tasks.filter((t) => t.status === "done").length;
    const inProg = tasks.filter((t) => t.status === "in_progress").length;
    const overdue = tasks.filter((t) => t.due_date && t.status !== "done" && new Date(t.due_date) < today).length;
    return { total: tasks.length, done, inProg, overdue };
  }, [tasks]);

  const grouped = useMemo(() => {
    const g = { todo: [], in_progress: [], done: [] };
    for (const t of tasks) (g[t.status] || g.todo).push(t);
    return g;
  }, [tasks]);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (task) => { setEditing(task); setOpen(true); };

  const handleSubmit = async (data) => {
    setSubmitting(true);
    try {
      if (editing) {
        await base44.entities.Task.update(editing.id, data);
        setTasks((prev) => prev.map((t) => (t.id === editing.id ? { ...t, ...data } : t)));
      } else {
        const created = await base44.entities.Task.create({ ...data, business_profile_id: profile?.id || "", source: data.source || "manual", is_sample: false });
        setTasks((prev) => [created, ...prev]);
      }
      setOpen(false);
      setEditing(null);
    } catch { } finally { setSubmitting(false); }
  };

  const toggle = async (task) => {
    if (pendingToggleRef.current.has(task.id)) return;
    const prev = task.status;
    const next = prev === "done" ? "todo" : "done";
    pendingToggleRef.current.add(task.id);
    setPendingToggle((m) => ({ ...m, [task.id]: true }));
    setToggleErrors((m) => { const c = { ...m }; delete c[task.id]; return c; });
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
    try {
      await base44.entities.Task.update(task.id, { status: next });
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: prev } : t)));
      setToggleErrors((m) => ({ ...m, [task.id]: err?.message || "Could not update task." }));
    } finally {
      pendingToggleRef.current.delete(task.id);
      setPendingToggle((m) => { const c = { ...m }; delete c[task.id]; return c; });
    }
  };

  const remove = async (task) => {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    try { await base44.entities.Task.delete(task.id); } catch { load(); }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="FocusFlow Tasks" title="Your task manager" subtitle="Track the work that moves BOT missions forward. Link tasks to missions and AI tasks to keep execution connected to outcomes." />
      {!enabled && <DisabledModuleNotice moduleId="tasks" />}

      <div className="flex items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Total tasks" value={stats.total} icon={ListTodo} />
          <StatTile label="In progress" value={stats.inProg} icon={Timer} />
          <StatTile label="Completed" value={stats.done} icon={CheckCircle2} />
          <StatTile label="Overdue" value={stats.overdue} icon={AlertCircle} accent={stats.overdue > 0} />
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={openNew} disabled={!enabled} className="inline-flex items-center gap-2 rounded-lg bot-gradient-gold px-4 py-2 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
          <Plus className="h-4 w-4" /> New task
        </button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={ListTodo} title="No tasks yet" description="Create your first task to start tracking the work behind your missions." />
      ) : (
        <div className="space-y-6">
          {COLUMNS.map((col) => {
            const items = grouped[col.key];
            if (!items.length && col.key !== "todo") return null;
            const Icon = col.icon;
            return (
              <section key={col.key} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Icon className={cn("h-4 w-4", col.tone)} />
                  <h2 className="font-heading text-sm font-semibold tracking-tight">{col.label}</h2>
                  <span className="text-xs text-muted-foreground">({items.length})</span>
                </div>
                {items.length ? (
                  <div className="space-y-2.5">
                    {items.map((t) => (
                      <TaskItem
                        key={t.id}
                        task={t}
                        mission={t.mission_id ? missionById[t.mission_id] : null}
                        aiTask={t.ai_task_id ? aiTaskById[t.ai_task_id] : null}
                        onToggle={() => toggle(t)}
                        onEdit={() => openEdit(t)}
                        onDelete={() => remove(t)}
                        pending={!!pendingToggle[t.id]}
                        error={toggleErrors[t.id]}
                        onRetry={() => toggle(t)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-white/10 px-4 py-3 text-xs text-muted-foreground">Nothing here yet.</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle>
          </DialogHeader>
          <TaskForm
            initial={editing}
            missions={missions}
            aiTasks={aiTasks}
            onSubmit={handleSubmit}
            onCancel={() => { setOpen(false); setEditing(null); }}
            submitting={submitting}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}