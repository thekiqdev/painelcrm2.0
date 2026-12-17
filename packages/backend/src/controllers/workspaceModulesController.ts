import { Response } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../middleware/auth.js';
import { requireTenantId } from '../middleware/auth.js';
import { WORKSPACE_MODULE_CARDS } from '../constants/workspaceModules.js';
import {
  buildWorkspaceModuleViews,
  validateWorkspaceModulePatch,
} from '../constants/workspaceModules.js';
import { isTenantAdmin } from '../utils/tenant.js';
import { getCommercialFeaturesForTenant } from '../services/featureFlagService.js';
import {
  listTenantWorkspacePreferences,
  saveTenantWorkspacePreferences,
} from '../services/workspaceModulesService.js';

const patchSchema = z.object({
  modules: z
    .array(
      z.object({
        key: z.string().trim().min(1),
        enabled: z.boolean(),
      }),
    )
    .min(1)
    .max(WORKSPACE_MODULE_CARDS.length),
});

async function moduleSettingsPayload(tenantId: string, userId: string) {
  const [commercial, preferences, canEdit] = await Promise.all([
    getCommercialFeaturesForTenant(tenantId),
    listTenantWorkspacePreferences(tenantId),
    isTenantAdmin(userId),
  ]);
  return {
    canEdit,
    modules: buildWorkspaceModuleViews(commercial, preferences, canEdit),
  };
}

export async function getWorkspaceModules(req: AuthRequest, res: Response): Promise<void> {
  try {
    const tenantId = requireTenantId(req, res);
    if (!tenantId || !req.userId) return;
    res.json(await moduleSettingsPayload(tenantId, req.userId));
  } catch (error) {
    console.error('Get workspace modules error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function patchWorkspaceModules(req: AuthRequest, res: Response): Promise<void> {
  try {
    const tenantId = requireTenantId(req, res);
    if (!tenantId || !req.userId) return;

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informe os módulos para atualizar.' });
      return;
    }

    if (!(await isTenantAdmin(req.userId))) {
      res.status(403).json({
        error: 'Apenas o administrador da conta pode alterar os módulos.',
        code: 'WORKSPACE_MODULES_FORBIDDEN',
      });
      return;
    }

    const commercial = await getCommercialFeaturesForTenant(tenantId);
    const verdict = validateWorkspaceModulePatch(parsed.data.modules, commercial);
    if (!verdict.ok) {
      res.status(400).json({ error: verdict.error, code: verdict.code });
      return;
    }

    await saveTenantWorkspacePreferences(tenantId, req.userId, verdict.preferences);
    const preferences = await listTenantWorkspacePreferences(tenantId);
    res.json({
      canEdit: true,
      modules: buildWorkspaceModuleViews(commercial, preferences, true),
    });
  } catch (error) {
    console.error('Patch workspace modules error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
