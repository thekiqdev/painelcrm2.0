import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/db.js', () => ({
  pool: { query: vi.fn() },
}));

import { pool } from '../utils/db.js';
import {
  listTenantWorkspacePreferences,
  saveTenantWorkspacePreferences,
} from './workspaceModulesService.js';

const query = vi.mocked(pool.query);

describe('workspaceModulesService', () => {
  beforeEach(() => {
    query.mockReset();
  });

  it('lista a preferência do tenant', async () => {
    query.mockResolvedValue({
      rows: [{ module_key: 'chat', enabled: false }],
      rowCount: 1,
    } as never);

    await expect(listTenantWorkspacePreferences('tenant-1')).resolves.toEqual([
      { moduleKey: 'chat', enabled: false },
    ]);
    expect(String(query.mock.calls[0]?.[0])).toMatch(/FROM tenant_workspace_modules/i);
    expect(query.mock.calls[0]?.[1]).toEqual(['tenant-1']);
  });

  it('grava o lote numa única sentença, sem ampliar o plano', async () => {
    query.mockResolvedValue({ rows: [], rowCount: 1 } as never);
    await saveTenantWorkspacePreferences('tenant-1', 'user-1', [
      { moduleKey: 'chat', enabled: false },
      { moduleKey: 'finance', enabled: true },
    ]);

    const sql = String(query.mock.calls[0]?.[0]);
    const params = query.mock.calls[0]?.[1] as unknown[];
    expect(sql).toMatch(/INSERT INTO tenant_workspace_modules/i);
    expect(sql).toMatch(/ON CONFLICT \(tenant_id, module_key\)/i);
    expect(sql).not.toMatch(/plan_features|tenant_feature_overrides/i);
    expect(params[0]).toBe('tenant-1');
    expect(params[1]).toBe('user-1');
    expect(JSON.parse(String(params[2]))).toEqual([
      { module_key: 'chat', enabled: false },
      { module_key: 'finance', enabled: true },
    ]);
  });

  it('não consulta o banco sem tenant', async () => {
    await expect(listTenantWorkspacePreferences('')).resolves.toEqual([]);
    await saveTenantWorkspacePreferences('', 'user-1', [{ moduleKey: 'chat', enabled: false }]);
    expect(query).not.toHaveBeenCalled();
  });
});
