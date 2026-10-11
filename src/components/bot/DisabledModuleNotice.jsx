import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { MODULE_REGISTRY } from "@/lib/clientFactory";

// Shown on a disabled module page: no new operations, but history and
// unresolved items remain reachable through the permanent Action Center.
export default function DisabledModuleNotice({ moduleId }) {
  const reg = MODULE_REGISTRY[moduleId];
  return (
    <div className="flex items-start gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <div>
        <p className="font-medium text-amber-200">{reg?.label || moduleId} is disabled — no new operations.</p>
        <p className="mt-0.5 text-xs text-amber-200/80">
          Existing records and history are preserved. Unresolved items remain reachable from the{" "}
          <Link to="/safety" className="underline">Action Center</Link>.
        </p>
      </div>
    </div>
  );
}