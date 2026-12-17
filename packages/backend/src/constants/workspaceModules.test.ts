import { describe, expect, it } from 'vitest';
import { FEATURE_KEYS, isValidFeatureKey } from './features.js';
import {
  WORKSPACE_FEATURES_WITHOUT_CARD,
  WORKSPACE_MODULE_CARDS,
  WORKSPACE_MODULE_GROUP_ORDER,
  buildWorkspaceModuleViews,
  effectiveWorkspaceFeatures,
  isWorkspaceModuleKey,
  validateWorkspaceModulePatch,
  workspacePreferencesForOnboarding,
} from './workspaceModules.js';

const ALL_PLAN = [...FEATURE_KEYS];

describe('catálogo de módulos', () => {
  it('fecha os 14 cards na ordem do menu', () => {
    expect(WORKSPACE_MODULE_CARDS.map((card) => card.key)).toEqual([
      'clients',
      'leads',
      'agenda',
      'chat',
      'tickets',
      'chatbot_flows',
      'invoices',
      'proposals',
      'service_orders',
      'contracts',
      'funnels',
      'projects',
      'products',
      'finance',
    ]);
    expect(new Set(WORKSPACE_MODULE_CARDS.map((card) => card.group))).toEqual(
      new Set(WORKSPACE_MODULE_GROUP_ORDER),
    );
  });

  it('não deixa dashboard nem configurações em card, e não repete feature', () => {
    const seen = new Set<string>();
    for (const card of WORKSPACE_MODULE_CARDS) {
      expect(isWorkspaceModuleKey(card.key)).toBe(true);
      for (const featureKey of card.featureKeys) {
        expect(isValidFeatureKey(featureKey)).toBe(true);
        expect(seen.has(featureKey)).toBe(false);
        seen.add(featureKey);
      }
    }
    for (const featureKey of WORKSPACE_FEATURES_WITHOUT_CARD) {
      expect(seen.has(featureKey)).toBe(false);
    }
    expect(WORKSPACE_FEATURES_WITHOUT_CARD).toEqual([
      'dashboard',
      'settings',
      'message_templates',
      'whatsapp',
      'reports',
    ]);
  });

  it('agrupa as features que o menu trata juntas', () => {
    const byKey = Object.fromEntries(WORKSPACE_MODULE_CARDS.map((card) => [card.key, card.featureKeys]));
    expect(byKey.chat).toEqual(['chat']);
    expect(byKey.chatbot_flows).toEqual(['chatbot_flows', 'chatbot_flows_runtime']);
    expect(byKey.projects).toEqual(['projects', 'tasks']);
    expect(byKey.finance).toEqual(['expenses', 'finance_goals']);
    expect(byKey.products).toEqual(['products']);
    expect(byKey.invoices).toEqual(['invoices']);
  });
});

describe('effectiveWorkspaceFeatures', () => {
  it('ignora preferência ligada quando o plano não inclui o chat', () => {
    const effective = effectiveWorkspaceFeatures(
      ['dashboard', 'clients', 'settings'],
      [{ moduleKey: 'chat', enabled: true }],
    );
    expect(effective).toEqual(['dashboard', 'clients', 'settings']);
  });

  it('mantém o módulo do plano quando não há linha de preferência', () => {
    const effective = effectiveWorkspaceFeatures(['dashboard', 'chat', 'settings']);
    expect(effective).toEqual(['dashboard', 'chat', 'settings']);
  });

  it('desliga só as features do card quando a preferência está desligada', () => {
    const effective = effectiveWorkspaceFeatures(ALL_PLAN, [
      { moduleKey: 'chat', enabled: false },
      { moduleKey: 'projects', enabled: false },
      { moduleKey: 'finance', enabled: false },
      { moduleKey: 'chatbot_flows', enabled: false },
    ]);
    expect(effective).not.toContain('chat');
    expect(effective).not.toContain('projects');
    expect(effective).not.toContain('tasks');
    expect(effective).not.toContain('expenses');
    expect(effective).not.toContain('finance_goals');
    expect(effective).not.toContain('chatbot_flows');
    expect(effective).not.toContain('chatbot_flows_runtime');
    expect(effective).toContain('whatsapp');
    expect(effective).toContain('dashboard');
    expect(effective).toContain('settings');
    expect(effective).toContain('clients');
  });

  it('não acrescenta a segunda feature do card se o plano não a inclui', () => {
    const effective = effectiveWorkspaceFeatures(
      ['expenses', 'dashboard'],
      [{ moduleKey: 'finance', enabled: true }],
    );
    expect(effective).toEqual(['dashboard', 'expenses']);
  });

  it('ignora chave desconhecida e, na repetição, vale a última', () => {
    const effective = effectiveWorkspaceFeatures(
      ['dashboard', 'chat', 'settings'],
      [
        { moduleKey: 'dashboard', enabled: false },
        { moduleKey: 'chat', enabled: false },
        { moduleKey: 'chat', enabled: true },
      ],
    );
    expect(effective).toEqual(['dashboard', 'chat', 'settings']);
  });

  it('descarta feature que não existe no sistema', () => {
    const effective = effectiveWorkspaceFeatures(['dashboard', 'nao_existe']);
    expect(effective).toEqual(['dashboard']);
  });
});

describe('buildWorkspaceModuleViews', () => {
  it('liga o card do plano quando não há preferência e esconde a edição fora do plano', () => {
    const views = buildWorkspaceModuleViews(['clients', 'dashboard', 'settings'], [], true);
    const clients = views.find((view) => view.key === 'clients');
    const chat = views.find((view) => view.key === 'chat');
    expect(clients).toMatchObject({
      includedInPlan: true,
      enabled: true,
      canEdit: true,
      groupLabel: 'Relacionamento',
    });
    expect(chat).toMatchObject({ includedInPlan: false, enabled: false, canEdit: false });
  });

  it('desliga o card inteiro e tira a edição de quem não é administrador', () => {
    const views = buildWorkspaceModuleViews(
      ['projects', 'tasks', 'expenses'],
      [{ moduleKey: 'projects', enabled: false }],
      false,
    );
    expect(views.find((view) => view.key === 'projects')).toMatchObject({
      includedInPlan: true,
      enabled: false,
      canEdit: false,
    });
    expect(views.find((view) => view.key === 'finance')).toMatchObject({
      includedInPlan: true,
      enabled: true,
      canEdit: false,
    });
  });
});

describe('validateWorkspaceModulePatch', () => {
  it('recusa ligar um módulo que o plano não inclui', () => {
    const verdict = validateWorkspaceModulePatch(
      [{ key: 'chat', enabled: true }],
      ['clients', 'dashboard'],
    );
    expect(verdict).toEqual({
      ok: false,
      error: 'Este módulo não faz parte do seu plano.',
      code: 'WORKSPACE_MODULE_NOT_IN_PLAN',
    });
  });

  it('aceita desligar um card do plano e recusa chave desconhecida ou repetida', () => {
    const ok = validateWorkspaceModulePatch(
      [{ key: 'chat', enabled: false }],
      ['chat'],
    );
    expect(ok).toEqual({
      ok: true,
      preferences: [{ moduleKey: 'chat', enabled: false }],
    });
    expect(validateWorkspaceModulePatch([{ key: 'nao_existe', enabled: true }], ['chat']).ok).toBe(false);
    expect(
      validateWorkspaceModulePatch(
        [
          { key: 'chat', enabled: false },
          { key: 'chat', enabled: true },
        ],
        ['chat'],
      ).ok,
    ).toBe(false);
  });
});

describe('workspacePreferencesForOnboarding', () => {
  it('usar tudo liga só os cards do plano', () => {
    const verdict = workspacePreferencesForOnboarding(['clients', 'chat', 'dashboard', 'settings'], {
      useAll: true,
      modules: [{ key: 'products', enabled: true }],
    });
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) return;
    expect(verdict.preferences.map((item) => item.moduleKey).sort()).toEqual(['chat', 'clients']);
    expect(verdict.preferences.every((item) => item.enabled)).toBe(true);
  });

  it('continuar recusa um card fora do plano', () => {
    const verdict = workspacePreferencesForOnboarding(['clients'], {
      useAll: false,
      modules: [
        { key: 'clients', enabled: false },
        { key: 'finance', enabled: true },
      ],
    });
    expect(verdict.ok).toBe(false);
  });
});
