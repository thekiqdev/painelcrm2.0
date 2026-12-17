import { describe, expect, it } from 'vitest';
import {
  nextWizardStep,
  normalizeWizardCurrentStep,
  wizardProgressPercent,
} from './onboardingWizardTypes.js';

describe('ordem do onboarding operacional', () => {
  it('coloca módulos depois da empresa e antes da equipe', () => {
    expect(nextWizardStep('company', 3)).toBe('modules');
    expect(nextWizardStep('modules', 3)).toBe('users');
    expect(nextWizardStep('users', 3)).toBe('whatsapp');
  });

  it('pula a equipe quando a conta é de uma pessoa, sem pular módulos', () => {
    expect(nextWizardStep('company', 1)).toBe('modules');
    expect(nextWizardStep('modules', 1)).toBe('whatsapp');
    expect(wizardProgressPercent(['company', 'users'], 1)).toBe(33);
    expect(wizardProgressPercent(['company', 'modules', 'users'], 1)).toBe(67);
  });

  it('não devolve quem já está na equipe ou no canal para módulos', () => {
    expect(normalizeWizardCurrentStep('users', 3)).toBe('users');
    expect(normalizeWizardCurrentStep('whatsapp', 1)).toBe('whatsapp');
    expect(normalizeWizardCurrentStep('completed', 1)).toBe('completed');
  });
});
