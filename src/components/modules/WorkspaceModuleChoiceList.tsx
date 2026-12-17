import {
  Calendar,
  CalendarDays,
  ClipboardList,
  FileSearch,
  FileText,
  Landmark,
  LifeBuoy,
  List,
  MessageSquare,
  Store,
  UserPlus,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { WorkspaceModuleView } from '@/services/workspaceModules';

const MODULE_ICONS: Record<string, LucideIcon> = {
  clients: Users,
  leads: UserPlus,
  agenda: CalendarDays,
  chat: MessageSquare,
  tickets: LifeBuoy,
  chatbot_flows: Workflow,
  invoices: FileText,
  proposals: FileText,
  service_orders: ClipboardList,
  contracts: FileSearch,
  funnels: List,
  projects: Calendar,
  products: Store,
  finance: Landmark,
};

function groupModules(modules: WorkspaceModuleView[]) {
  const groups: { label: string; items: WorkspaceModuleView[] }[] = [];
  for (const module of modules) {
    const last = groups[groups.length - 1];
    if (!last || last.label !== module.groupLabel) {
      groups.push({ label: module.groupLabel, items: [module] });
    } else {
      last.items.push(module);
    }
  }
  return groups;
}

type Props = {
  modules: WorkspaceModuleView[];
  pendingKey?: string | null;
  onToggle: (module: WorkspaceModuleView, enabled: boolean) => void;
  /** settings: duas colunas a partir do tablet. wizard: uma coluna no celular e duas no desktop do cadastro. */
  tone: 'settings' | 'wizard';
  /** No desktop largo, três cards por linha. O cadastro operacional continua em duas. */
  desktopColumns?: 2 | 3;
};

export function WorkspaceModuleChoiceList({
  modules,
  pendingKey = null,
  onToggle,
  tone,
  desktopColumns = 2,
}: Props) {
  const groups = groupModules(modules);
  const wide = tone === 'wizard' ? 'lg' : 'md';

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.label} className="space-y-2">
          <h3
            className={cn(
              'text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground',
              tone === 'wizard' &&
                'sticky top-0 z-10 -mx-4 bg-[hsl(228,32%,4%)] px-4 py-2 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-0',
            )}
          >
            {group.label}
          </h3>
          <div
            className={cn(
              wide === 'lg' ? 'lg:grid lg:grid-cols-2 lg:gap-3' : 'md:grid md:grid-cols-2 md:gap-3',
              desktopColumns === 3 && 'lg:grid-cols-3',
            )}
          >
            {group.items.map((module) => (
              <ModuleCard
                key={module.key}
                module={module}
                pending={pendingKey === module.key}
                tone={tone}
                onToggle={(enabled) => onToggle(module, enabled)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ModuleCard({
  module,
  pending,
  tone,
  onToggle,
}: {
  module: WorkspaceModuleView;
  pending: boolean;
  tone: 'settings' | 'wizard';
  onToggle: (enabled: boolean) => void;
}) {
  const Icon = MODULE_ICONS[module.key] ?? List;
  const locked = !module.includedInPlan;
  const disabled = locked || !module.canEdit || pending;
  const detail = locked ? 'Não incluso no seu plano.' : module.description;
  const wizard = tone === 'wizard';

  return (
    <div
      role={locked ? undefined : 'switch'}
      aria-checked={locked ? undefined : module.enabled}
      aria-disabled={disabled || undefined}
      aria-label={module.label}
      tabIndex={disabled ? -1 : 0}
      onClick={() => {
        if (!disabled) onToggle(!module.enabled);
      }}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onToggle(!module.enabled);
        }
      }}
      className={cn(
        'flex min-h-14 items-center gap-3 py-2',
        wizard
          ? 'border-b border-white/10 lg:min-h-[8.5rem] lg:flex-col lg:items-stretch lg:justify-between lg:rounded-xl lg:border lg:bg-white/[0.03] lg:p-4'
          : 'border-b border-border/70 md:min-h-[8.5rem] md:flex-col md:items-stretch md:justify-between md:rounded-xl md:border md:bg-card md:p-4 md:shadow-sm',
        locked && 'opacity-70',
        !disabled && 'cursor-pointer',
      )}
    >
      <div className={cn('flex min-w-0 flex-1 items-center gap-3', wizard ? 'lg:items-start' : 'md:items-start')}>
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-foreground',
            wizard ? 'bg-white/[0.06]' : 'bg-muted',
          )}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-tight">{module.label}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{detail}</p>
        </div>
      </div>
      {locked ? null : (
        <Switch
          checked={module.enabled}
          disabled={!module.canEdit || pending}
          tabIndex={-1}
          aria-hidden
          className={cn('pointer-events-none shrink-0', wizard ? 'lg:self-end' : 'md:self-end')}
        />
      )}
    </div>
  );
}
