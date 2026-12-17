import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props = {
  enabledCount: number;
  total: number;
  loading?: boolean;
  continueDisabled?: boolean;
  onBack: () => void;
  onUseAll: () => void;
  onContinue: () => void;
};

export function ModulesStepFooter({
  enabledCount,
  total,
  loading = false,
  continueDisabled = false,
  onBack,
  onUseAll,
  onContinue,
}: Props) {
  const counter = total > 0 ? `${enabledCount} de ${total} ligados` : 'Tudo do plano fica ligado';

  return (
    <>
      <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <p className="mb-2 text-center text-[11px] font-medium text-muted-foreground">{counter}</p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onUseAll}
            className="flex h-14 min-h-14 flex-1 items-center justify-center rounded-[14px] border border-white/15 text-sm font-semibold text-foreground disabled:opacity-50"
          >
            Usar tudo
          </button>
          <button
            type="button"
            disabled={loading || continueDisabled}
            onClick={onContinue}
            className={cn(
              'flex h-14 min-h-14 flex-[1.4] items-center justify-center gap-2 rounded-[14px] text-[15px] font-semibold',
              'bg-primary text-primary-foreground shadow-[0_0_32px_-8px_hsl(var(--primary)/0.55)]',
              'disabled:opacity-50',
            )}
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            Continuar
          </button>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={onUseAll}
          className="mt-1 flex h-11 w-full items-center justify-center text-sm text-muted-foreground disabled:opacity-50"
        >
          Pular
        </button>
      </div>

      <div className="hidden py-4 lg:block">
        <p className="mb-3 text-xs text-muted-foreground">{counter}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="h-11 text-muted-foreground" onClick={onBack} disabled={loading}>
              Voltar
            </Button>
            <Button type="button" variant="ghost" className="h-11 text-muted-foreground" onClick={onUseAll} disabled={loading}>
              Pular
            </Button>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-12" onClick={onUseAll} disabled={loading}>
              Usar tudo do plano
            </Button>
            <Button
              type="button"
              className="h-12 min-w-[200px] shadow-[0_0_28px_-10px_hsl(var(--primary)/0.5)]"
              onClick={onContinue}
              disabled={loading || continueDisabled}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Continuar'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
