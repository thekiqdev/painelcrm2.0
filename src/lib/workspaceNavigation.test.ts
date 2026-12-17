import { describe, expect, it } from 'vitest';
import { computeMobileQuickAccessStrip, type MobileMoreMenuFlags } from './mobileMoreQuickAccess';
import { featureKeyForWorkspacePath, matchesWorkspaceModuleQuery, mobileBottomBarSlots } from './workspaceNavigation';

const allFlags: MobileMoreMenuFlags = {
  dashboard: true,
  clients: true,
  leads: true,
  funnels: true,
  products: true,
  projects: true,
  tasks: true,
  agenda: true,
  chat: true,
  tickets: true,
  chatbot_flows: true,
  proposals: true,
  service_orders: true,
  contracts: true,
  invoices: true,
  expenses: true,
  finance_goals: true,
  settings: true,
};

describe('featureKeyForWorkspacePath', () => {
  it('aponta a rota para a feature do módulo', () => {
    expect(featureKeyForWorkspacePath('/clients/10')).toBe('clients');
    expect(featureKeyForWorkspacePath('/chat/kanbam')).toBe('chat');
    expect(featureKeyForWorkspacePath('/orders')).toBe('products');
    expect(featureKeyForWorkspacePath('/admin/loja')).toBe('products');
    expect(featureKeyForWorkspacePath('/finance/goals')).toBe('finance_goals');
    expect(featureKeyForWorkspacePath('/finance/accounts')).toBe('expenses');
    expect(featureKeyForWorkspacePath('/project-templates')).toBe('tasks');
    expect(featureKeyForWorkspacePath('/projetos/1')).toBe('projects');
    expect(featureKeyForWorkspacePath('/service-orders/new')).toBe('service_orders');
    expect(featureKeyForWorkspacePath('/crm-subscriptions/1')).toBe('invoices');
    expect(featureKeyForWorkspacePath('/support/tickets')).toBe('tickets');
  });

  it('não bloqueia dashboard nem configurações', () => {
    expect(featureKeyForWorkspacePath('/dashboard')).toBeNull();
    expect(featureKeyForWorkspacePath('/settings/modulos')).toBeNull();
    expect(featureKeyForWorkspacePath('/updates')).toBeNull();
    expect(featureKeyForWorkspacePath('/meu-plano')).toBeNull();
  });
});

describe('matchesWorkspaceModuleQuery', () => {
  it('encontra pelo nome, pela descrição ou pelo grupo', () => {
    const module = {
      label: 'Chat',
      description: 'Conversas e o quadro do atendimento',
      groupLabel: 'Atendimento',
    };
    expect(matchesWorkspaceModuleQuery(module, '')).toBe(true);
    expect(matchesWorkspaceModuleQuery(module, 'quadro')).toBe(true);
    expect(matchesWorkspaceModuleQuery(module, 'atendimento')).toBe(true);
    expect(matchesWorkspaceModuleQuery(module, 'loja')).toBe(false);
  });
});

describe('mobileBottomBarSlots', () => {
  it('sobe o próximo lugar quando um módulo da reserva está desligado', () => {
    expect(
      mobileBottomBarSlots({ clients: false, invoices: true, chat: true }),
    ).toEqual(['home', 'invoices', 'chat']);
    expect(
      mobileBottomBarSlots({ clients: false, invoices: false, chat: false }),
    ).toEqual(['home']);
  });
});

describe('acesso rápido do celular', () => {
  it('tira o atalho personalizado de um módulo desligado', () => {
    const strip = computeMobileQuickAccessStrip(
      {
        flags: { ...allFlags, chat: false },
        canView: () => true,
        isSuperAdmin: false,
      },
      { v: 1, order: ['chat', 'leads', 'clients'], disabledIds: [] },
    );
    expect(strip.map((item) => item.id)).not.toContain('chat');
    expect(strip.map((item) => item.id)).toContain('leads');
  });
});
