import React from "react";
import { Calendar, Users, LayoutGrid, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "today", label: "Today", icon: Calendar },
  { id: "leads", label: "My Leads", icon: Users },
  { id: "pipeline", label: "Pipeline", icon: LayoutGrid },
  { id: "kit", label: "Sales Kit", icon: BookOpen },
];

export default function CloserTabBar({ activeTab, onTabChange }) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Sales navigation"
    >
      <div className="mx-auto flex max-w-[1560px]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2 min-h-[45px] transition-colors",
                active ? "text-gold" : "text-muted-foreground"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}