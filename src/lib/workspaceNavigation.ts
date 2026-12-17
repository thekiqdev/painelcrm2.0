/**
 * Rotas do painel que dependem de uma feature efetiva (plano e preferência do tenant).
 * Dashboard, configurações e o restante da conta não entram aqui.
 */
export function featureKeyForWorkspacePath(pathname: string): string | null {
  const path = pathname.split('?')[0] || '/';
  if (path.startsWith('/finance/goals')) return 'finance_goals';
  if (path.startsWith('/finance')) return 'expenses';
  if (path.startsWith('/chatbot-flows')) return 'chatbot_flows';
  if (path.startsWith('/chat')) return 'chat';
  if (path.startsWith('/support/tickets')) return 'tickets';
  if (path.startsWith('/agenda')) return 'agenda';
  if (path.startsWith('/clients')) return 'clients';
  if (path.startsWith('/leads')) return 'leads';
  if (path.startsWith('/funnel')) return 'funnels';
  if (
    path.startsWith('/admin/loja') ||
    path.startsWith('/admin/products') ||
    path.startsWith('/products') ||
    path.startsWith('/orders')
  ) {
    return 'products';
  }
  if (path.startsWith('/project-templates') || path.startsWith('/tasks')) return 'tasks';
  if (path.startsWith('/projects') || path.startsWith('/projetos')) return 'projects';
  if (path.startsWith('/proposals')) return 'proposals';
  if (path.startsWith('/service-orders')) return 'service_orders';
  if (path.startsWith('/contracts')) return 'contracts';
  if (
    path.startsWith('/customer-invoices') ||
    path.startsWith('/crm-subscriptions') ||
    path.startsWith('/customer-charges') ||
    path.startsWith('/billing')
  ) {
    return 'invoices';
  }
  return null;
}

export function matchesWorkspaceModuleQuery(
  module: { label: string; description: string; groupLabel: string },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    module.label.toLowerCase().includes(q) ||
    module.description.toLowerCase().includes(q) ||
    module.groupLabel.toLowerCase().includes(q)
  );
}

export type MobileBottomSlot = 'home' | 'clients' | 'invoices' | 'chat';

/**
 * Início fica. Clientes, faturas e chat só entram se estiverem ligados.
 * O lugar vazio é ocupado pelo próximo da reserva, nessa ordem.
 */
export function mobileBottomBarSlots(available: {
  clients: boolean;
  invoices: boolean;
  chat: boolean;
}): MobileBottomSlot[] {
  const slots: MobileBottomSlot[] = ['home'];
  if (available.clients) slots.push('clients');
  if (available.invoices) slots.push('invoices');
  if (available.chat) slots.push('chat');
  return slots;
}
