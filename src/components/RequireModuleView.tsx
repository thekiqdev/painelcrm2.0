import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useModulePermissions } from '@/contexts/ModulePermissionsContext';
import type { PermissionCatalogKey } from '@/permissions/permissionCatalog';
import { featureKeyForWorkspacePath } from '@/lib/workspaceNavigation';

/** Mapeia pathname para moduleId (ordem: mais específico primeiro). */
function pathToModule(pathname: string): string | null {
  if (pathname.startsWith('/project-templates')) return 'project_templates';
  if (pathname.startsWith('/support/tickets')) return 'tickets';
  if (pathname.startsWith('/meu-plano') || pathname === '/plano' || pathname === '/planos') return 'meu_plano';
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return 'dashboard';
  if (pathname.startsWith('/clients')) return 'clients';
  if (pathname.startsWith('/leads')) return 'leads';
  if (pathname.startsWith('/funnel')) return 'funnels';
  if (pathname.startsWith('/admin/loja')) return 'products';
  if (pathname.startsWith('/admin/products')) return 'products';
  if (pathname.startsWith('/products')) return 'products';
  if (pathname.startsWith('/orders')) return 'products';
  if (pathname.startsWith('/projetos')) return 'projects';
  if (pathname.startsWith('/projects')) return 'projects';
  if (pathname.startsWith('/tasks')) return 'tasks';
  if (pathname.startsWith('/agenda')) return 'agenda';
  if (pathname.startsWith('/chatbot-flows')) return 'chatbot_flows';
  if (pathname.startsWith('/chat')) return 'chat';
  if (pathname.startsWith('/proposals')) return 'proposals';
  if (pathname.startsWith('/service-orders')) return 'service_orders';
  if (pathname.startsWith('/contracts')) return 'contracts';
  if (pathname.startsWith('/billing')) return 'billing';
  if (pathname.startsWith('/customer-invoices')) return 'billing';
  if (pathname.startsWith('/crm-subscriptions')) return 'billing';
  if (pathname.startsWith('/customer-charges')) return 'billing';
  if (pathname.startsWith('/finance')) return 'finance';
  if (pathname.startsWith('/settings')) return 'settings';
  return null;
}

/** Rotas com chave granular adicional (além de can_view no módulo). */
function catalogKeyForPath(pathname: string): PermissionCatalogKey | null {
  const path = pathname.split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/customer-invoices/new' || path.startsWith('/customer-invoices/new/')) {
    return 'billing.create_invoice';
  }
  if (/\/customer-invoices\/[^/]+\/edit$/.test(path)) {
    return 'billing.edit_invoice';
  }
  if (pathname.startsWith('/customer-invoices')) return 'billing.view_invoices';
  if (pathname.startsWith('/customer-charges')) return 'billing.view_charges';
  if (pathname.startsWith('/crm-subscriptions')) return 'billing.view_subscriptions';
  if (pathname.startsWith('/finance/relatorios') || pathname.startsWith('/finance/relatórios'))
    return 'finance.view_reports';
  if (pathname.startsWith('/finance/accounts-payable')) return 'finance.view_accounts_payable';
  if (pathname.startsWith('/finance/goals')) return 'finance.view_goals';
  if (pathname.startsWith('/clients')) return 'clients.view';
  if (pathname.startsWith('/leads')) return 'leads.view';
  if (pathname.startsWith('/proposals')) return 'proposals.view';
  if (pathname.startsWith('/contracts')) return 'contracts.view';
  return null;
}

export function RequireModuleView({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { features, loading: authLoading } = useAuth();
  const { canView, loading, hasPermissionKey } = useModulePermissions();
  const moduleId = pathToModule(location.pathname);
  const extraKey = catalogKeyForPath(location.pathname);
  const featureKey = featureKeyForWorkspacePath(location.pathname);

  if (authLoading) {
    return <>{children}</>;
  }

  if (featureKey && !features.includes(featureKey)) {
    return <RedirectModuleOff />;
  }

  if (loading || !moduleId) {
    return <>{children}</>;
  }

  if (!canView(moduleId)) {
    return <RedirectNoPermission />;
  }

  if (extraKey && !hasPermissionKey(extraKey)) {
    return <RedirectNoPermission />;
  }

  return <>{children}</>;
}

function RedirectModuleOff() {
  useEffect(() => {
    toast.error('Este módulo não está disponível.');
  }, []);
  return <Navigate to="/dashboard" replace />;
}

function RedirectNoPermission() {
  useEffect(() => {
    toast.error('Sem permissão para acessar esta área.');
  }, []);
  return <Navigate to="/dashboard" replace />;
}
