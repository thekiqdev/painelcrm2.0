import { apiClient } from '@/integrations/api/client';

export type WorkspaceModuleView = {
  key: string;
  group: string;
  groupLabel: string;
  label: string;
  description: string;
  includedInPlan: boolean;
  enabled: boolean;
  canEdit: boolean;
};

export type WorkspaceModulesResponse = {
  canEdit: boolean;
  modules: WorkspaceModuleView[];
};

export function getWorkspaceModules() {
  return apiClient.get<WorkspaceModulesResponse>('/api/settings/modules');
}

export function getPublicPlanWorkspaceModules(planId: string) {
  return apiClient.get<{ modules: WorkspaceModuleView[] }>(`/api/plans/${planId}/workspace-modules`);
}

export function patchWorkspaceModules(modules: { key: string; enabled: boolean }[]) {
  return apiClient.patch<WorkspaceModulesResponse>('/api/settings/modules', { modules });
}
