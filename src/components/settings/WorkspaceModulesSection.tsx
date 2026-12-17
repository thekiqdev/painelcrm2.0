import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { PageContentSkeleton } from '@/components/PageContentSkeleton';
import { WorkspaceModuleChoiceList } from '@/components/modules/WorkspaceModuleChoiceList';
import { useAuth } from '@/contexts/AuthContext';
import { matchesWorkspaceModuleQuery } from '@/lib/workspaceNavigation';
import {
  getWorkspaceModules,
  patchWorkspaceModules,
  type WorkspaceModuleView,
} from '@/services/workspaceModules';

export function WorkspaceModulesSection() {
  const { refreshFeatures } = useAuth();
  const [modules, setModules] = useState<WorkspaceModuleView[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getWorkspaceModules();
    if (res.error || !res.data) {
      toast.error(res.error || 'Não foi possível carregar os módulos.');
      setModules([]);
      setCanEdit(false);
    } else {
      setModules(res.data.modules);
      setCanEdit(res.data.canEdit);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => modules.filter((module) => matchesWorkspaceModuleQuery(module, query)),
    [modules, query],
  );
  const included = modules.filter((module) => module.includedInPlan);
  const enabledCount = included.filter((module) => module.enabled).length;

  const toggle = async (module: WorkspaceModuleView, enabled: boolean) => {
    if (!module.canEdit || !module.includedInPlan || pendingKey) return;
    const previous = modules;
    setPendingKey(module.key);
    setModules((current) =>
      current.map((item) => (item.key === module.key ? { ...item, enabled } : item)),
    );
    const res = await patchWorkspaceModules([{ key: module.key, enabled }]);
    if (res.error || !res.data) {
      setModules(previous);
      toast.error(res.error || 'Não foi possível atualizar o módulo.');
    } else {
      setModules(res.data.modules);
      setCanEdit(res.data.canEdit);
      toast.success('Menu atualizado.');
      await refreshFeatures();
    }
    setPendingKey(null);
  };

  if (loading) return <PageContentSkeleton />;

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h2 className="text-lg font-semibold text-foreground">Módulos</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          O painel mostra só o que estiver ligado. Dá para mudar quando quiser.
        </p>
      </div>

      <div className="sticky top-0 z-10 -mx-1 bg-background/95 px-1 pb-3 pt-1 backdrop-blur md:static md:mx-0 md:bg-transparent md:px-0 md:pt-0 md:backdrop-blur-none">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar módulo"
            aria-label="Buscar módulo"
            className="h-11 pl-9 md:h-10"
          />
        </div>
        {included.length > 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {enabledCount} de {included.length} ligados
          </p>
        ) : null}
      </div>

      {!canEdit ? (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Apenas o administrador da conta altera os módulos.
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum módulo encontrado.</p>
      ) : (
        <WorkspaceModuleChoiceList
          modules={visible}
          pendingKey={pendingKey}
          tone="settings"
          onToggle={(module, enabled) => void toggle(module, enabled)}
        />
      )}
    </div>
  );
}
