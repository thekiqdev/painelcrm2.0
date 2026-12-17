import { Loader2 } from 'lucide-react';
import { WorkspaceModuleChoiceList } from '@/components/modules/WorkspaceModuleChoiceList';
import type { WorkspaceModuleView } from '@/services/workspaceModules';

type Props = {
  title: string;
  subtitle: string;
  modules: WorkspaceModuleView[];
  loading: boolean;
  failed: boolean;
  onToggle: (module: WorkspaceModuleView, enabled: boolean) => void;
};

export function ModulesOnboardingStep({ title, subtitle, modules, loading, failed, onToggle }: Props) {
  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.85rem]">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-[15px]">{subtitle}</p>
      </header>

      {loading ? (
        <div className="flex min-h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Carregando módulos" />
        </div>
      ) : failed ? (
        <p className="text-sm text-muted-foreground">
          Não foi possível carregar a lista. Você pode usar tudo do plano e ajustar depois em Configurações.
        </p>
      ) : modules.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Seu plano não tem módulos opcionais. O painel segue com o que já está incluso.
        </p>
      ) : (
        <WorkspaceModuleChoiceList modules={modules} tone="wizard" onToggle={onToggle} />
      )}
    </div>
  );
}
