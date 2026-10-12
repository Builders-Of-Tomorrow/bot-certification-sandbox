// Recovery reads use the caller's SDK and verify both sides of the link.
// Browser storage is a convenience; it is never the source of truth.
const completedStatuses = ["ready_for_review", "complete"];

export function verifyClientFoundation(user, configuration, profile) {
  return !!(
    user?.id && configuration?.id && profile?.id &&
    configuration.owner_user_id === user.id &&
    profile.created_by_id === user.id &&
    configuration.business_profile_id === profile.id &&
    profile.client_configuration_id === configuration.id
  );
}

export async function readCompletedClientFoundation(client, user, configuration) {
  if (!completedStatuses.includes(configuration?.setup_status)) return null;
  if (configuration.owner_user_id !== user?.id || !configuration.business_profile_id) {
    throw new Error("Your existing setup could not be verified. Return to your workspace or try again.");
  }
  const profile = await client.entities.BusinessProfile.get(configuration.business_profile_id);
  if (!verifyClientFoundation(user, configuration, profile)) {
    throw new Error("Your existing setup could not be verified. Return to your workspace or try again.");
  }
  return { configuration, profile, firstOpportunityScan: null, recovered: true };
}

// Explicit completion navigation must select the verified foundation, not the
// user's previously active workspace. Failed reads leave selection unchanged.
export async function openCompletedClientFoundation(client, user, configurationId, activate) {
  if (!user?.id || !configurationId) throw new Error("Your saved setup could not be verified.");
  const configuration = await client.entities.ClientConfiguration.get(configurationId);
  const foundation = await readCompletedClientFoundation(client, user, configuration);
  if (!foundation) throw new Error("Your saved setup is not complete.");
  await activate(foundation.profile.id);
  return foundation;
}

export async function findOwnedClientConfiguration(client, user, businessName) {
  if (!user?.id) throw new Error("You must be signed in to check your setup.");
  const name = String(businessName || "").trim().slice(0, 200);
  const rows = await client.entities.ClientConfiguration.filter(
    { owner_user_id: user.id, business_name: name }, "created_date", 1
  );
  const configuration = rows?.[0] || null;
  if (configuration && (
    configuration.owner_user_id !== user.id || configuration.business_name !== name
  )) {
    throw new Error("Your existing setup could not be verified. Try again.");
  }
  return configuration;
}

export async function findCompletedClientFoundation(client, user, businessName = "") {
  if (!user?.id) throw new Error("You must be signed in to check your setup.");
  const name = String(businessName || "").trim().slice(0, 200);
  const query = { owner_user_id: user.id, setup_status: { $in: completedStatuses } };
  if (name) query.business_name = name;
  const rows = await client.entities.ClientConfiguration.filter(query, "created_date", 1);
  if (!rows?.length) return null;
  // Re-read the configuration as well as the Twin before restoring success.
  const configuration = await client.entities.ClientConfiguration.get(rows[0].id);
  return readCompletedClientFoundation(client, user, configuration);
}
