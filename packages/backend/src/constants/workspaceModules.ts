import { FEATURE_KEYS, type FeatureKey, isValidFeatureKey } from './features.js';

/**
 * Cards que o tenant liga ou desliga.
 * A feature efetiva é a do plano (já com o override comercial) e a preferência.
 * Sem linha de preferência, o que o plano inclui permanece ligado.
 * A preferência não acrescenta feature fora do plano.
 * Dashboard, configurações e as chaves internas sem card acompanham só o plano.
 */
export const WORKSPACE_MODULE_GROUP_ORDER = [
  'relacionamento',
  'atendimento',
  'cobranca',
  'comercial',
  'projetos',
  'loja',
  'financeiro',
] as const;

export type WorkspaceModuleGroup = (typeof WORKSPACE_MODULE_GROUP_ORDER)[number];

export const WORKSPACE_MODULE_GROUP_LABELS: Record<WorkspaceModuleGroup, string> = {
  relacionamento: 'Relacionamento',
  atendimento: 'Atendimento',
  cobranca: 'Cobrança',
  comercial: 'Comercial',
  projetos: 'Projetos',
  loja: 'Loja',
  financeiro: 'Financeiro',
};

export type WorkspaceModuleCard = {
  key: string;
  group: WorkspaceModuleGroup;
  label: string;
  description: string;
  featureKeys: readonly FeatureKey[];
};

export const WORKSPACE_MODULE_CARDS: readonly WorkspaceModuleCard[] = [
  {
    key: 'clients',
    group: 'relacionamento',
    label: 'Clientes',
    description: 'Cadastro e ficha dos clientes',
    featureKeys: ['clients'],
  },
  {
    key: 'leads',
    group: 'relacionamento',
    label: 'Leads',
    description: 'Oportunidades antes de virar cliente',
    featureKeys: ['leads'],
  },
  {
    key: 'agenda',
    group: 'relacionamento',
    label: 'Agenda',
    description: 'Compromissos e horários',
    featureKeys: ['agenda'],
  },
  {
    key: 'chat',
    group: 'atendimento',
    label: 'Chat',
    description: 'Conversas e o quadro do atendimento',
    featureKeys: ['chat'],
  },
  {
    key: 'tickets',
    group: 'atendimento',
    label: 'Tickets',
    description: 'Chamados e acompanhamento',
    featureKeys: ['tickets'],
  },
  {
    key: 'chatbot_flows',
    group: 'atendimento',
    label: 'Chatbot',
    description: 'Fluxos automáticos no atendimento',
    featureKeys: ['chatbot_flows', 'chatbot_flows_runtime'],
  },
  {
    key: 'invoices',
    group: 'cobranca',
    label: 'Faturas e assinaturas',
    description: 'Cobranças e recorrência',
    featureKeys: ['invoices'],
  },
  {
    key: 'proposals',
    group: 'comercial',
    label: 'Propostas',
    description: 'Orçamentos enviados ao cliente',
    featureKeys: ['proposals'],
  },
  {
    key: 'service_orders',
    group: 'comercial',
    label: 'Ordens de serviço',
    description: 'Execução do que foi vendido',
    featureKeys: ['service_orders'],
  },
  {
    key: 'contracts',
    group: 'comercial',
    label: 'Contratos',
    description: 'Documentos e vigência',
    featureKeys: ['contracts'],
  },
  {
    key: 'funnels',
    group: 'comercial',
    label: 'Funil',
    description: 'Etapas da venda',
    featureKeys: ['funnels'],
  },
  {
    key: 'projects',
    group: 'projetos',
    label: 'Projetos e tarefas',
    description: 'Entregas, tarefas e checklists',
    featureKeys: ['projects', 'tasks'],
  },
  {
    key: 'products',
    group: 'loja',
    label: 'Loja',
    description: 'Catálogo, pedidos e vitrine',
    featureKeys: ['products'],
  },
  {
    key: 'finance',
    group: 'financeiro',
    label: 'Financeiro',
    description: 'Caixa, contas, metas e relatórios',
    featureKeys: ['expenses', 'finance_goals'],
  },
];

/** Features que nenhum card desliga. Continuam iguais ao plano. */
export const WORKSPACE_FEATURES_WITHOUT_CARD: readonly FeatureKey[] = [
  'dashboard',
  'settings',
  'message_templates',
  'whatsapp',
  'reports',
];

export type WorkspaceModulePreference = {
  moduleKey: string;
  enabled: boolean;
};

const cardByKey = new Map(WORKSPACE_MODULE_CARDS.map((card) => [card.key, card]));

const cardByFeature = new Map<FeatureKey, WorkspaceModuleCard>();
for (const card of WORKSPACE_MODULE_CARDS) {
  for (const featureKey of card.featureKeys) {
    cardByFeature.set(featureKey, card);
  }
}

export function isWorkspaceModuleKey(key: string): boolean {
  return cardByKey.has(key);
}

export function workspaceModuleByKey(key: string): WorkspaceModuleCard | undefined {
  return cardByKey.get(key);
}

export function workspaceModuleForFeature(featureKey: string): WorkspaceModuleCard | undefined {
  if (!isValidFeatureKey(featureKey)) return undefined;
  return cardByFeature.get(featureKey);
}

export type WorkspaceModuleView = {
  key: string;
  group: WorkspaceModuleGroup;
  groupLabel: string;
  label: string;
  description: string;
  includedInPlan: boolean;
  enabled: boolean;
  canEdit: boolean;
};

export type WorkspaceModulePatchResult =
  | { ok: true; preferences: WorkspaceModulePreference[] }
  | { ok: false; error: string; code: 'WORKSPACE_MODULE_UNKNOWN' | 'WORKSPACE_MODULE_NOT_IN_PLAN' | 'WORKSPACE_MODULE_DUPLICATE' };

function commercialFeatureSet(commercialFeatures: Iterable<string>): Set<string> {
  const commercial = new Set<string>();
  for (const key of commercialFeatures) {
    if (isValidFeatureKey(key)) commercial.add(key);
  }
  return commercial;
}

function cardIncludedInPlan(card: WorkspaceModuleCard, commercial: Set<string>): boolean {
  return card.featureKeys.some((key) => commercial.has(key));
}

/** Catálogo para a tela: incluso no plano, ligado e se o administrador pode mudar. */
export function buildWorkspaceModuleViews(
  commercialFeatures: Iterable<string>,
  preferences: readonly WorkspaceModulePreference[],
  canEdit: boolean,
): WorkspaceModuleView[] {
  const commercial = commercialFeatureSet(commercialFeatures);
  const preferenceByModule = new Map<string, boolean>();
  for (const preference of preferences) {
    if (!isWorkspaceModuleKey(preference.moduleKey)) continue;
    preferenceByModule.set(preference.moduleKey, preference.enabled === true);
  }

  return WORKSPACE_MODULE_CARDS.map((card) => {
    const includedInPlan = cardIncludedInPlan(card, commercial);
    const preference = preferenceByModule.get(card.key);
    return {
      key: card.key,
      group: card.group,
      groupLabel: WORKSPACE_MODULE_GROUP_LABELS[card.group],
      label: card.label,
      description: card.description,
      includedInPlan,
      enabled: includedInPlan && preference !== false,
      canEdit: canEdit && includedInPlan,
    };
  });
}

/** Preferências do passo “O que você vai usar?”. Usar tudo liga só o que o plano inclui. */
export function workspacePreferencesForOnboarding(
  commercialFeatures: Iterable<string>,
  input: { useAll: boolean; modules: Array<{ key: string; enabled: boolean }> },
): WorkspaceModulePatchResult {
  if (input.useAll) {
    const preferences = buildWorkspaceModuleViews(commercialFeatures, [], true)
      .filter((card) => card.includedInPlan)
      .map((card) => ({ moduleKey: card.key, enabled: true }));
    return { ok: true, preferences };
  }
  return validateWorkspaceModulePatch(input.modules, commercialFeatures);
}

/**
 * Aceita só chaves do catálogo que o plano já inclui.
 * Ligar ou desligar um card fora do plano é recusado. A gravação não amplia o plano.
 */
export function validateWorkspaceModulePatch(
  modules: readonly { key: string; enabled: boolean }[],
  commercialFeatures: Iterable<string>,
): WorkspaceModulePatchResult {
  const commercial = commercialFeatureSet(commercialFeatures);
  const seen = new Set<string>();
  const preferences: WorkspaceModulePreference[] = [];

  for (const item of modules) {
    const card = workspaceModuleByKey(item.key);
    if (!card) {
      return { ok: false, error: 'Módulo desconhecido.', code: 'WORKSPACE_MODULE_UNKNOWN' };
    }
    if (seen.has(card.key)) {
      return {
        ok: false,
        error: 'Módulo repetido na mesma atualização.',
        code: 'WORKSPACE_MODULE_DUPLICATE',
      };
    }
    seen.add(card.key);
    if (!cardIncludedInPlan(card, commercial)) {
      return {
        ok: false,
        error: 'Este módulo não faz parte do seu plano.',
        code: 'WORKSPACE_MODULE_NOT_IN_PLAN',
      };
    }
    preferences.push({ moduleKey: card.key, enabled: item.enabled === true });
  }

  return { ok: true, preferences };
}

/**
 * Features que o painel deve tratar como ligadas.
 * `planFeatures` já é o conjunto comercial (plano + override do superadmin).
 * Preferência ausente mantém a feature. Preferência não liga o que o plano não tem.
 * Chave de módulo desconhecida é ignorada. Se a mesma chave repetir, vale a última.
 */
export function effectiveWorkspaceFeatures(
  planFeatures: Iterable<string>,
  preferences: readonly WorkspaceModulePreference[] = [],
): FeatureKey[] {
  const plan = new Set<string>();
  for (const key of planFeatures) {
    if (isValidFeatureKey(key)) plan.add(key);
  }

  const preferenceByModule = new Map<string, boolean>();
  for (const preference of preferences) {
    if (!isWorkspaceModuleKey(preference.moduleKey)) continue;
    preferenceByModule.set(preference.moduleKey, preference.enabled === true);
  }

  const effective: FeatureKey[] = [];
  for (const featureKey of FEATURE_KEYS) {
    if (!plan.has(featureKey)) continue;
    const card = cardByFeature.get(featureKey);
    if (!card) {
      effective.push(featureKey);
      continue;
    }
    const preference = preferenceByModule.get(card.key);
    if (preference === false) continue;
    effective.push(featureKey);
  }
  return effective;
}
