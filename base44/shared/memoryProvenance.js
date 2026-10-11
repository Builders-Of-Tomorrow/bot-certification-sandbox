// Shared helper: sync BusinessMemory verification provenance from ProofEntry.
//
// This is the SINGLE bridge between the Proof Ledger and BusinessMemory.
// It updates the verification_tier on linked memory records when a
// ProofEntry's verification status changes — without duplicating Trust
// logic, revenue, or creating new Proof entries.
//
// SAFETY: This function ONLY updates BusinessMemory. It does NOT:
//   - change Trust Score (handled by applyProofTrustImpact)
//   - change autonomy
//   - create ProofEntry
//   - duplicate revenue
//   - trigger external execution
//
// Idempotent: skips memory already at the target tier.

export async function syncMemoryProvenance(base44, proofEntryId, tier) {
  if (!proofEntryId) return { updated: false, reason: 'no proof_entry_id' };
  if (!tier) return { updated: false, reason: 'no tier' };

  const memories = await base44.entities.BusinessMemory.filter(
    { proof_entry_id: proofEntryId },
    '-created_date',
    20
  ).catch(() => []);

  if (!memories || memories.length === 0) {
    return { updated: false, reason: 'no linked memory' };
  }

  const now = new Date().toISOString();
  const updated = [];

  for (const memory of memories) {
    if (memory.verification_tier === tier) continue;
    await base44.asServiceRole.entities.BusinessMemory.update(memory.id, {
      verification_tier: tier,
      verification_updated_at: now,
    }).catch(() => {});
    updated.push(memory.id);
  }

  return { updated: updated.length > 0, memory_ids: updated, tier };
}