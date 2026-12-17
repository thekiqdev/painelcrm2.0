import { Router } from 'express';
import { tenantAuthCrm } from '../middleware/auth.js';
import { getWorkspaceModules, patchWorkspaceModules } from '../controllers/workspaceModulesController.js';

const router = Router();

router.use(...tenantAuthCrm);
router.get('/modules', getWorkspaceModules);
router.patch('/modules', patchWorkspaceModules);

export default router;
