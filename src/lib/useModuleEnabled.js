import { useClient } from "@/lib/ClientContext";

// Returns true when the given module is enabled for the active client.
// Disabled modules keep their history visible but must block new operations.
export function useModuleEnabled(moduleId) {
  const { enabledModules } = useClient();
  return Array.isArray(enabledModules) && enabledModules.includes(moduleId);
}