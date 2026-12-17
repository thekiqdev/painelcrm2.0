import { pool } from '../utils/db.js';
import type { WorkspaceModulePreference } from '../constants/workspaceModules.js';

type PreferenceRow = { module_key: string; enabled: boolean };

export async function listTenantWorkspacePreferences(
  tenantId: string,
): Promise<WorkspaceModulePreference[]> {
  if (!tenantId) return [];
  const result = await pool.query<PreferenceRow>(
    `SELECT module_key, enabled
     FROM tenant_workspace_modules
     WHERE tenant_id = $1`,
    [tenantId],
  );
  return result.rows.map((row) => ({
    moduleKey: row.module_key,
    enabled: row.enabled === true,
  }));
}

/** Uma sentença: ou grava o lote inteiro, ou não grava nada. */
export async function saveTenantWorkspacePreferences(
  tenantId: string,
  userId: string,
  preferences: readonly WorkspaceModulePreference[],
): Promise<void> {
  if (!tenantId || !userId || preferences.length === 0) return;
  await pool.query(
    `INSERT INTO tenant_workspace_modules (tenant_id, module_key, enabled, updated_by)
     SELECT $1, item.module_key, item.enabled, $2
     FROM jsonb_to_recordset($3::jsonb) AS item(module_key text, enabled boolean)
     ON CONFLICT (tenant_id, module_key)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [
      tenantId,
      userId,
      JSON.stringify(
        preferences.map((preference) => ({
          module_key: preference.moduleKey,
          enabled: preference.enabled,
        })),
      ),
    ],
  );
}
