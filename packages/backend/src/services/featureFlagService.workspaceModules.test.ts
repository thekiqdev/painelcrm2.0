import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/db.js', () => ({
  pool: { query: vi.fn() },
}));

import { pool } from '../utils/db.js';
import { FEATURE_KEYS } from '../constants/features.js';
import {
  getEnabledFeaturesForUser,
  tenantHasFeature,
  userHasFeature,
} from './featureFlagService.js';

const query = vi.mocked(pool.query);

const activeTenant = {
  plan_id: 'plan-1',
  status: 'active',
  trial_ends_at: null,
  activated_billing_id: null,
};

function mockTenantQueries(options: {
  superAdmin?: boolean;
  planFeatures: string[];
  preferences?: { module_key: string; enabled: boolean }[];
  planRowEnabled?: boolean;
}) {
  query.mockImplementation(async (sql: string, params?: unknown[]) => {
    const text = String(sql);
    if (text.includes('FROM users')) {
      return {
        rows: [{ tenant_id: 'tenant-1', is_super_admin: options.superAdmin === true }],
        rowCount: 1,
      } as never;
    }
    if (text.includes('FROM tenants')) {
      return { rows: [activeTenant], rowCount: 1 } as never;
    }
    if (text.includes('tenant_feature_overrides')) {
      return { rows: [], rowCount: 0 } as never;
    }
    if (text.includes('FROM plan_features') && text.includes('enabled = true')) {
      return {
        rows: options.planFeatures.map((feature_key) => ({ feature_key, enabled: true })),
        rowCount: options.planFeatures.length,
      } as never;
    }
    if (text.includes('FROM plan_features')) {
      return {
        rows: options.planRowEnabled === false ? [] : [{ enabled: true }],
        rowCount: options.planRowEnabled === false ? 0 : 1,
      } as never;
    }
    if (text.includes('tenant_workspace_modules')) {
      const preferences = options.preferences ?? [];
      const moduleKey = params?.[1];
      if (typeof moduleKey === 'string') {
        const row = preferences.find((item) => item.module_key === moduleKey);
        return {
          rows: row ? [{ enabled: row.enabled }] : [],
          rowCount: row ? 1 : 0,
        } as never;
      }
      return { rows: preferences, rowCount: preferences.length } as never;
    }
    throw new Error(text);
  });
}

describe('features do painel com preferência do tenant', () => {
  beforeEach(() => {
    query.mockReset();
  });

  it('tira o chat da lista que o frontend recebe quando a preferência desliga o card', async () => {
    mockTenantQueries({
      planFeatures: ['dashboard', 'chat', 'settings'],
      preferences: [{ module_key: 'chat', enabled: false }],
    });

    await expect(getEnabledFeaturesForUser('user-1')).resolves.toEqual(['dashboard', 'settings']);
  });

  it('mantém o chat quando o tenant ainda não escolheu', async () => {
    mockTenantQueries({
      planFeatures: ['dashboard', 'chat', 'settings'],
      preferences: [],
    });

    await expect(getEnabledFeaturesForUser('user-1')).resolves.toEqual(['dashboard', 'chat', 'settings']);
  });

  it('não aplica preferência ao super admin', async () => {
    mockTenantQueries({
      superAdmin: true,
      planFeatures: ['dashboard'],
      preferences: [{ module_key: 'chat', enabled: false }],
    });

    await expect(getEnabledFeaturesForUser('user-1')).resolves.toEqual([...FEATURE_KEYS]);
    expect(query.mock.calls.some((call) => String(call[0]).includes('tenant_workspace_modules'))).toBe(false);
  });

  it('userHasFeature desliga o chat e o runtime segue o card do chatbot', async () => {
    mockTenantQueries({
      planFeatures: ['chat', 'chatbot_flows', 'chatbot_flows_runtime'],
      preferences: [{ module_key: 'chatbot_flows', enabled: false }],
    });

    await expect(userHasFeature('user-1', 'chat')).resolves.toBe(true);
    await expect(tenantHasFeature('tenant-1', 'chatbot_flows_runtime')).resolves.toBe(false);
    const runtimeCall = query.mock.calls.find(
      (call) =>
        String(call[0]).includes('tenant_workspace_modules') &&
        Array.isArray(call[1]) &&
        call[1][1] === 'chatbot_flows',
    );
    expect(runtimeCall?.[1]).toEqual(['tenant-1', 'chatbot_flows']);
  });

  it('não consulta a preferência quando o plano não inclui a feature', async () => {
    mockTenantQueries({
      planFeatures: [],
      planRowEnabled: false,
      preferences: [{ module_key: 'chat', enabled: true }],
    });

    await expect(userHasFeature('user-1', 'chat')).resolves.toBe(false);
    expect(query.mock.calls.some((call) => String(call[0]).includes('tenant_workspace_modules'))).toBe(false);
  });
});
