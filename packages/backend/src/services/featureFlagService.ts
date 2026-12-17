import { pool } from '../utils/db.js';
import { FEATURE_KEYS, isValidFeatureKey } from '../constants/features.js';
import { effectiveWorkspaceFeatures, workspaceModuleForFeature } from '../constants/workspaceModules.js';
import { listTenantWorkspacePreferences } from './workspaceModulesService.js';

type TenantFeatureRow = {
  plan_id: string | null;
  status: string;
  trial_ends_at: Date | string | null;
  activated_billing_id: string | null;
};

function tenantFeatureAccessOpen(tenant: TenantFeatureRow): boolean {
  if (tenant.status === 'suspended') return false;
  if (tenant.status === 'active' || tenant.activated_billing_id != null) return true;
  if (
    tenant.trial_ends_at &&
    new Date(tenant.trial_ends_at) < new Date() &&
    (tenant.status === 'trial' || tenant.status === 'payment_pending')
  ) {
    return false;
  }
  return true;
}

/** Preferência do tenant. Sem card ou sem linha, a feature comercial permanece. */
async function workspacePreferenceKeepsFeature(tenantId: string, featureKey: string): Promise<boolean> {
  const card = workspaceModuleForFeature(featureKey);
  if (!card) return true;
  const row = await pool.query<{ enabled: boolean }>(
    'SELECT enabled FROM tenant_workspace_modules WHERE tenant_id = $1 AND module_key = $2',
    [tenantId, card.key],
  );
  if (row.rows.length === 0) return true;
  return row.rows[0].enabled === true;
}

/**
 * Retorna se o usuário tem a feature habilitada.
 * Regra: super_admin sempre true; senão tenant → plano → plan_features; depois aplica tenant_feature_overrides.
 * A preferência do painel só desliga o que esse conjunto comercial já inclui.
 * Se usuário não tem tenant_id, retorna false para todas (ou podemos dar todas true para compatibilidade - optamos false).
 */
export async function userHasFeature(userId: string, featureKey: string): Promise<boolean> {
  if (!isValidFeatureKey(featureKey)) return false;

  const userRow = await pool.query(
    'SELECT tenant_id, is_super_admin FROM users WHERE id = $1',
    [userId]
  );
  if (userRow.rows.length === 0) return false;
  const user = userRow.rows[0];
  if (user.is_super_admin === true) return true;

  const tenantId = user.tenant_id;
  if (!tenantId) return false;

  const tenantRow = await pool.query(
    'SELECT plan_id, status, trial_ends_at, activated_billing_id FROM tenants WHERE id = $1',
    [tenantId]
  );
  if (tenantRow.rows.length === 0) return false;
  const tenant = tenantRow.rows[0] as TenantFeatureRow;
  if (!tenantFeatureAccessOpen(tenant)) return false;

  const commercial = await commercialFeatureEnabled(tenantId, tenant.plan_id, featureKey);
  if (!commercial) return false;
  return workspacePreferenceKeepsFeature(tenantId, featureKey);
}

/**
 * Feature efetiva por tenant (webhook/workers sem userId).
 * Override tenant → plan_features; fail-closed se chave inválida ou plano sem feature.
 */
export async function tenantHasFeature(tenantId: string, featureKey: string): Promise<boolean> {
  if (!isValidFeatureKey(featureKey)) return false;
  if (!tenantId) return false;

  const tenantRow = await pool.query(
    'SELECT plan_id, status, trial_ends_at, activated_billing_id FROM tenants WHERE id = $1',
    [tenantId]
  );
  if (tenantRow.rows.length === 0) return false;
  const tenant = tenantRow.rows[0] as TenantFeatureRow;
  if (!tenantFeatureAccessOpen(tenant)) return false;

  const commercial = await commercialFeatureEnabled(tenantId, tenant.plan_id, featureKey);
  if (!commercial) return false;
  return workspacePreferenceKeepsFeature(tenantId, featureKey);
}

async function commercialFeatureEnabled(
  tenantId: string,
  planId: string | null,
  featureKey: string,
): Promise<boolean> {
  const overrideRow = await pool.query<{ enabled: boolean }>(
    'SELECT enabled FROM tenant_feature_overrides WHERE tenant_id = $1 AND feature_key = $2',
    [tenantId, featureKey],
  );
  if (overrideRow.rows.length > 0) return overrideRow.rows[0].enabled === true;

  const planRow = await pool.query<{ enabled: boolean }>(
    'SELECT enabled FROM plan_features WHERE plan_id = $1 AND feature_key = $2',
    [planId, featureKey],
  );
  if (planRow.rows.length > 0) return planRow.rows[0].enabled === true;
  return false;
}

/**
 * Features do plano já com o override comercial. Não aplica a preferência do painel.
 */
export async function getCommercialFeaturesForTenant(tenantId: string): Promise<string[]> {
  if (!tenantId) return [];

  const tenantRow = await pool.query<TenantFeatureRow>(
    'SELECT plan_id, status, trial_ends_at, activated_billing_id FROM tenants WHERE id = $1',
    [tenantId],
  );
  if (tenantRow.rows.length === 0) return [];
  const tenant = tenantRow.rows[0];
  if (!tenantFeatureAccessOpen(tenant)) return [];

  const overrides = await pool.query<{ feature_key: string; enabled: boolean }>(
    'SELECT feature_key, enabled FROM tenant_feature_overrides WHERE tenant_id = $1',
    [tenantId],
  );
  const planFeatures = await pool.query<{ feature_key: string }>(
    'SELECT feature_key, enabled FROM plan_features WHERE plan_id = $1 AND enabled = true',
    [tenant.plan_id],
  );

  const fromPlan = new Set(planFeatures.rows.map((row) => row.feature_key));
  const result: string[] = [];
  for (const key of FEATURE_KEYS) {
    const override = overrides.rows.find((row) => row.feature_key === key);
    if (override !== undefined) {
      if (override.enabled) result.push(key);
    } else if (fromPlan.has(key)) {
      result.push(key);
    }
  }
  return result;
}

/**
 * Lista de feature_key habilitadas para o usuário (frontend em lote).
 * Super admin recebe o catálogo inteiro. Nos demais, o plano comercial passa pela preferência do painel.
 */
export async function getEnabledFeaturesForUser(userId: string): Promise<string[]> {
  const userRow = await pool.query<{ tenant_id: string | null; is_super_admin: boolean }>(
    'SELECT tenant_id, is_super_admin FROM users WHERE id = $1',
    [userId],
  );
  if (userRow.rows.length === 0) return [];
  const user = userRow.rows[0];
  if (user.is_super_admin === true) return [...FEATURE_KEYS];

  const tenantId = user.tenant_id;
  if (!tenantId) return [];

  const commercial = await getCommercialFeaturesForTenant(tenantId);
  const preferences = await listTenantWorkspacePreferences(tenantId);
  return effectiveWorkspaceFeatures(commercial, preferences);
}
