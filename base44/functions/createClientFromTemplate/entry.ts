import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { computeTemplateContentHash } from '../../shared/clientScope.js';

// Create a new client workspace from an approved Clean Client Template.
// Builds the configuration from the template's allowlist — never copies
// another client's data, credentials, or connections. Admin-only: only the
// Master OS operator creates client workspaces from templates.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      return Response.json({ error: 'Only admins can create clients from templates.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const templateId = String(body.template_id || '').trim();
    const businessName = String(body.business_name || '').trim();
    if (!templateId) return Response.json({ error: 'template_id is required' }, { status: 400 });
    if (!businessName) return Response.json({ error: 'business_name is required' }, { status: 400 });

    // Load the template via service role (templates are admin-only by RLS).
    const template = await base44.asServiceRole.entities.ClientTemplate
      .get(templateId)
      .catch(() => null);
    if (!template) return Response.json({ error: 'Template not found' }, { status: 404 });
    if (template.status !== 'approved') {
      return Response.json({ error: `Template "${template.name}" is not approved (status: ${template.status}).` }, { status: 400 });
    }

    // Compute the template content hash for tamper detection. This hash is
    // stored on the ClientConfiguration and verified against the TemplateRegistry
    // by the template_provenance launch-gate check.
    const contentHash = computeTemplateContentHash(template);

    // Build the configuration from the template allowlist + caller input.
    // Only allowlist modules are permitted; unknown modules are rejected.
    const allowedModules = Array.isArray(template.modules) ? template.modules : [];
    const requestedModules = Array.isArray(body.enabled_modules) ? body.enabled_modules : allowedModules;
    const enabledModules = requestedModules.filter((m: string) => allowedModules.includes(m));
    // Always include the template's modules as the baseline.
    const moduleSet = new Set([...allowedModules, ...enabledModules]);

    const defaultConfig = template.default_config || {};
    const verticalPack = String(body.vertical_pack || defaultConfig.vertical_pack || 'general');

    // Step 1: create the ClientConfiguration with template provenance.
    const configRes = await base44.functions.invoke('saveClientConfiguration', {
      owner_user_id: user.id,
      business_name: businessName,
      industry: String(body.industry || ''),
      vertical_pack: verticalPack,
      primary_bottleneck: String(body.primary_bottleneck || ''),
      primary_goal: String(body.primary_goal || ''),
      website_required: body.website_required === true || defaultConfig.website_required === true,
      enabled_modules: [...moduleSet],
      brand_name: String(body.brand_name || businessName),
      brand_logo_url: '',
      brand_primary_color: String(body.brand_primary_color || ''),
      brand_secondary_color: String(body.brand_secondary_color || ''),
      brand_accent_color: String(body.brand_accent_color || ''),
      brand_voice: String(body.brand_voice || ''),
      setup_status: 'configuring',
      onboarding_step: 1,
      launch_status: 'not_started',
      configuration_version: String(template.version),
      created_from_template: true,
      template_id: template.id,
      template_version: String(template.version),
      template_content_hash: contentHash,
    });
    if (configRes?.data?.error) return Response.json({ error: configRes.data.error }, { status: 400 });
    const configuration = configRes?.data?.configuration;
    if (!configuration?.id) return Response.json({ error: 'Could not create client configuration.' }, { status: 500 });

    // Step 2: create the Business Twin (fresh profile + trust seeds + onboarding
    // mission). setupBusinessTwin creates a brand-new BusinessProfile — it never
    // copies another client's records. Automation starts at "recommend" but the
    // gate requires "observe"/paused before activation.
    const twinRes = await base44.functions.invoke('setupBusinessTwin', {
      client_configuration_id: configuration.id,
      business_name: businessName,
      industry: String(body.industry || ''),
      service_area: String(body.service_area || ''),
      services: Array.isArray(body.services) ? body.services : [],
      ideal_customers: String(body.ideal_customers || ''),
      goals: String(body.primary_goal || ''),
      automation_level: defaultConfig.automation_level || 'observe',
    });
    if (twinRes?.data?.error) return Response.json({ error: twinRes.data.error }, { status: 400 });
    const profile = twinRes?.data?.profile;
    if (!profile?.id) return Response.json({ error: 'Business Twin setup did not return a profile.' }, { status: 500 });

    // Step 3: link the configuration to the new profile and mark ready for review.
    const linkRes = await base44.functions.invoke('saveClientConfiguration', {
      configuration_id: configuration.id,
      owner_user_id: user.id,
      business_name: businessName,
      industry: String(body.industry || ''),
      vertical_pack: verticalPack,
      enabled_modules: [...moduleSet],
      setup_status: 'ready_for_review',
      launch_status: 'not_started',
      configuration_version: String(template.version),
      created_from_template: true,
      template_id: template.id,
      template_version: String(template.version),
      template_content_hash: contentHash,
      business_profile_id: profile.id,
    });
    const finalConfig = linkRes?.data?.configuration || configuration;

    // Step 4: run the first Opportunity Scan when that module is enabled.
    // This is an internal analysis/data-write only; a scan failure must not
    // roll back an otherwise valid client foundation. The owner can retry
    // from Opportunity Radar if the initial scan is unavailable.
    let firstOpportunityScan = {
      attempted: false,
      ok: false,
      created: 0,
      skipped_reason: '',
      error: '',
    };
    if (moduleSet.has('opportunity_radar')) {
      firstOpportunityScan.attempted = true;
      try {
        const scanRes = await base44.functions.invoke('opportunityEngine', {
          business_profile_id: profile.id,
        });
        if (scanRes?.data?.error) throw new Error(scanRes.data.error);
        firstOpportunityScan.ok = scanRes?.data?.ok === true;
        firstOpportunityScan.created = Number(scanRes?.data?.created || 0);
      } catch (scanError) {
        firstOpportunityScan.error = String(scanError?.message || scanError || 'Initial Opportunity Scan failed.');
      }
    } else {
      firstOpportunityScan.skipped_reason = 'opportunity_radar module is disabled';
    }

    // Audit the creation.
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: profile.id,
      actor: user.email || user.id,
      action: 'client_created_from_template',
      tool: 'create_client_from_template',
      input_summary: `Client "${businessName}" created from template "${template.name}" v${template.version}`,
      result: 'completed',
      external_id: template.id,
    }).catch(() => {});

    return Response.json({
      ok: true,
      profile,
      configuration: finalConfig,
      template: { id: template.id, name: template.name, version: template.version },
      first_opportunity_scan: firstOpportunityScan,
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not create client from template.' }, { status: 500 });
  }
}