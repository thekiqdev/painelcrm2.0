-- Preferência do tenant sobre os módulos do painel.
-- Não substitui o plano nem o override comercial (tenant_feature_overrides).
-- Sem linha, o módulo do plano permanece ligado.

CREATE TABLE IF NOT EXISTS public.tenant_workspace_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL,
  enabled BOOLEAN NOT NULL,
  updated_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, module_key)
);

DROP TRIGGER IF EXISTS update_tenant_workspace_modules_updated_at ON public.tenant_workspace_modules;
CREATE TRIGGER update_tenant_workspace_modules_updated_at
  BEFORE UPDATE ON public.tenant_workspace_modules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tenant_workspace_modules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_workspace_modules_tenant_policy ON public.tenant_workspace_modules;
CREATE POLICY tenant_workspace_modules_tenant_policy ON public.tenant_workspace_modules
  FOR ALL
  USING (public.app_tenant_visible(tenant_id))
  WITH CHECK (public.app_can_bypass_rls() OR tenant_id = public.app_current_tenant_id());

COMMENT ON TABLE public.tenant_workspace_modules IS
  'Módulos que o administrador do tenant escolhe mostrar no painel. Ausência de linha = ligado, dentro do que o plano já inclui.';
