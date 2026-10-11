// Compares AI tasks against the limits defined in their matching Trust profile.

export function findTrustProfile(task, trustProfiles) {
  if (!task?.capability) return null;
  return (trustProfiles || []).find((t) => t.capability === task.capability) || null;
}

export function evaluateTask(task, trustProfile) {
  const violations = [];
  if (!trustProfile) return violations;

  const allowedSpend = Number(trustProfile.allowed_spend ?? 0);
  const maxRisk = Number(trustProfile.max_risk_score ?? 0);
  const cost = Number(task.estimated_cost ?? 0);
  const risk = Number(task.risk_score ?? 0);

  if (trustProfile.allowed_spend != null && cost > allowedSpend) {
    violations.push({
      type: "cost_limit",
      severity: allowedSpend > 0 && cost > allowedSpend * 2 ? "critical" : "warning",
      estimated_cost: cost,
      allowed_spend: allowedSpend
    });
  }

  if (trustProfile.max_risk_score != null && risk > maxRisk) {
    violations.push({
      type: "risk_limit",
      severity: risk >= 80 ? "critical" : "warning",
      risk_score: risk,
      max_risk_score: maxRisk
    });
  }

  return violations;
}

// Returns notification records to create, deduped against existing ones by task + type.
export function computeNewNotifications(tasks, trustProfiles, existing) {
  const seen = new Set((existing || []).map((n) => `${n.task_id}::${n.type}`));
  const fresh = [];

  for (const task of tasks || []) {
    const tp = findTrustProfile(task, trustProfiles);
    if (!tp) continue;

    for (const v of evaluateTask(task, tp)) {
      const key = `${task.id}::${v.type}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const isCost = v.type === "cost_limit";
      fresh.push({
        title: isCost ? `Cost limit exceeded: ${task.title}` : `Risk limit exceeded: ${task.title}`,
        message: isCost
          ? `Estimated cost $${v.estimated_cost} exceeds the ${tp.capability} trust limit of $${v.allowed_spend}.`
          : `Risk score ${v.risk_score} exceeds the ${tp.capability} trust limit of ${v.max_risk_score}.`,
        severity: v.severity,
        type: v.type,
        task_id: task.id,
        task_title: task.title,
        capability: tp.capability,
        estimated_cost: v.estimated_cost || 0,
        allowed_spend: v.allowed_spend || 0,
        risk_score: v.risk_score || 0,
        max_risk_score: v.max_risk_score || 0,
        read: false,
        resolved: false
      });
    }
  }

  return fresh;
}