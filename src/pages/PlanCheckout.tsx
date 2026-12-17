import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/lib/i18n/i18n';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/integrations/api/client';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/contexts/AuthContext';
import { PixAutomaticConsentSwitch, isPixAutomaticDefaultOnBillingReason } from '@/components/billing/PixAutomaticConsentSwitch';
import {
  getMyPixAutomatic,
  enableMyPixAutomatic,
  disableMyPixAutomatic,
  type PixAutomaticPreference,
} from '@/services/tenantPixAutomatic';
import {
  resolvePixAutomaticSwitchOn,
  usePixAutomaticAutoEnable,
} from '@/lib/pixAutomaticCheckoutUx';
import { withMarketingAttribution } from '@/lib/marketingAttribution';
import { navigateToSignupSuccess } from '@/lib/signupSuccessNavigation';
import {
  Loader2,
  Copy,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Building2,
  CreditCard,
  Minus,
  Plus,
  Check,
  QrCode,
  Banknote,
  LayoutGrid,
  ClipboardList,
  Users,
  SlidersHorizontal,
  MessageCircle,
  Mail,
  Headphones,
  Star,
  Zap,
  Shield,
  FileText,
  BarChart3,
  Settings,
  Smartphone,
  Globe,
  Lock,
  Gift,
  Calendar,
  ChevronDown,
  ZoomIn,
  X,
} from 'lucide-react';
import { CheckoutAppShell } from '@/components/checkout/CheckoutAppShell';
import { CheckoutCompactStepper } from '@/components/checkout/CheckoutCompactStepper';
import { CheckoutShellHeader } from '@/components/checkout/CheckoutShellHeader';
import { CompanyLogoUpload } from '@/components/onboarding/wizard/company-step/CompanyLogoUpload';
import { CheckoutAdminCard } from '@/components/checkout/CheckoutAdminCard';
import { WorkspaceModuleChoiceList } from '@/components/modules/WorkspaceModuleChoiceList';
import {
  getPublicPlanWorkspaceModules,
  type WorkspaceModuleView,
} from '@/services/workspaceModules';
import { LANDING_CHECKOUT_PREFILL_KEY } from '@/lib/landingCheckoutPrefill';
import {
  formatMoneyBRL,
  formatVitrinePriceLabel,
  freeAccessDaysBadge,
  getCheckoutListPriceCents,
  effectiveCheckoutTrialDays,
  planHasCheckoutTrial,
} from '@/lib/planCheckoutDisplay';
import { formatCpfCnpjDigits, formatPhoneBrDigits } from '@/lib/brazilInputMasks';
import { isValidCpfOrCnpj } from '@/utils/cpfCnpj';
import { cn } from '@/lib/utils';
import {
  InlineCreditCardPaymentForm,
  createEmptyInlineCreditCardForm,
  type InlineCreditCardFormState,
} from '@/components/payments/InlineCreditCardPaymentForm';
import { uploadCatalogImageFile } from '@/services/catalogMediaUpload';
import { postMeProfileAvatar } from '@/services/meProfile';
import { putMyTenantCompany } from '@/services/tenantCompany';

const checkoutResumeEnabled = import.meta.env.VITE_CHECKOUT_RESUME_V1 === 'true';
/** Só desliga o CTA de trial no checkout se explicitamente false (padrão: trial por plano ativo). */
const trialCheckoutUiDisabled = import.meta.env.VITE_CHECKOUT_TRIAL_V1 === 'false';

const BILLING_INTERVALS = [
  { key: 'monthly', label: 'Mensal' },
  { key: 'quarterly', label: 'Trimestral' },
  { key: 'semi_annual', label: 'Semestral' },
  { key: 'yearly', label: 'Anual' },
] as const;

/** Sufixo após o preço (ex.: R$ 10/mês, /trimestre) — alinhado às chaves de `billing_interval`. */
const BILLING_INTERVAL_PERIOD_SUFFIX: Record<string, string> = {
  monthly: 'mês',
  quarterly: 'trimestre',
  semi_annual: 'semestre',
  yearly: 'ano',
};

const PAYMENT_METHODS = [
  { value: 'PIX' as const, label: 'PIX', icon: QrCode, description: 'Pagamento instantâneo via PIX' },
  { value: 'CREDIT_CARD' as const, label: 'Cartão de crédito', icon: CreditCard, description: 'Pague com cartão de crédito' },
  { value: 'BOLETO' as const, label: 'Boleto', icon: Banknote, description: 'Pague via boleto bancário' },
];

const CHECKOUT_STORAGE_KEY = 'painelcrm_checkout_context_v1';

const MIN_WHATSAPP_DIGITS = 8;

interface IntervalPrice {
  billing_interval: string;
  price_per_user_cents: number;
}

export interface PlanCheckoutPlan {
  id: string;
  name: string;
  plan_type: 'standard' | 'custom';
  price_cents: number;
  /** IX4: moeda do catálogo. USD/EUR abre Stripe; ausente = BRL/Asaas. */
  currency?: string;
  interval_prices?: IntervalPrice[];
  description?: string | null;
  benefits?: { icon?: string; label: string }[];
  /** Período promocional cadastrado no plano (tag visual; Fase 1 não altera cobrança). */
  is_free?: boolean;
  free_access_days?: number | null;
  /** Fase 2: dias de trial no checkout (0 = sem trial). */
  trial_days?: number;
}

/** Snapshot do pré-cálculo de assentos (Meu plano → checkout seat_addon). */
export interface SeatAddonCheckoutQuote {
  current_contracted: number;
  new_total: number;
  additional_seats: number;
  price_per_user_full_period_cents: number;
  remaining_period_days: number;
  amount_cents_now: number;
  new_recurring_period_cents: number;
  period_start: string;
  period_end: string;
  billing_interval: string;
}

/** Resposta de POST /api/me/tenant/seat-addon/preview (campos usados no mapeamento para quote). */
interface SeatAddonPreviewResponse {
  current_contracted: number;
  new_total: number;
  billing_interval: string;
  breakdown: {
    period_start: string;
    period_end: string;
    remaining_period_days: number;
    price_per_user_full_period_cents: number;
    additional_seats: number;
    amount_cents: number;
  };
}

function seatAddonPreviewToQuote(fresh: SeatAddonPreviewResponse): SeatAddonCheckoutQuote {
  return {
    current_contracted: fresh.current_contracted,
    new_total: fresh.new_total,
    additional_seats: fresh.breakdown.additional_seats,
    price_per_user_full_period_cents: fresh.breakdown.price_per_user_full_period_cents,
    remaining_period_days: fresh.breakdown.remaining_period_days,
    amount_cents_now: fresh.breakdown.amount_cents,
    new_recurring_period_cents: fresh.new_total * fresh.breakdown.price_per_user_full_period_cents,
    period_start: fresh.breakdown.period_start,
    period_end: fresh.breakdown.period_end,
    billing_interval: fresh.billing_interval,
  };
}

interface CheckoutLocationState {
  plan: PlanCheckoutPlan;
  billingInterval: string;
  usersCount?: number;
  preferred_currency?: string;
  /** Hub /meu-plano: abrir diretamente uma cobrança pai (tenant_billing) no passo de pagamento. */
  focusBillingId?: string;
  /** Fluxo dedicado: sem etapas Empresa/Admin; só resumo + pagamento. */
  checkoutMode?: 'seat_addon';
  seatAddonQuote?: SeatAddonCheckoutQuote;
}

interface CompanyData {
  company_name: string;
  email: string;
  phone: string;
  responsible_name: string;
}

interface TrialSignupResponse {
  token: string;
  tenant_id: string;
  user: { id: string; email: string; tenant_id: string; registration_complete?: boolean };
}

interface PurchaseResult {
  billing_id: string;
  invoice_number?: string;
  amount_cents: number;
  status: string;
  tenant_id: string;
  payment_method?: string;
  checkout_url?: string;
  currency?: string;
  invoice_url?: string;
  bank_slip_url?: string;
  /** Linha digitável do boleto (quando o gateway envia). */
  bank_slip_digitable_line?: string;
  pix_qr_code?: string;
  pix_copy_paste?: string;
  /** Segredo para POST /api/billing/:id/pay-with-card quando o checkout ainda não tem JWT. */
  inline_pay_token?: string;
  /** Metadata da fatura seat_addon (GET plan-checkout-pending) para recalcular preview sem state da navegação. */
  seat_addon_additional_seats?: number;
  /** Motivo da cobrança no gateway (ex.: seat_addon). */
  billing_reason?: string;
}

interface PlanCheckoutPendingApi {
  pending: PurchaseResult | null;
}

interface BillingStatusResponse {
  billing_id: string;
  status: 'pending' | 'paid' | 'overdue';
  tenant_status: string | null;
}

interface PublicPlanRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_cents: number;
  billing_interval: string;
  plan_type: 'standard' | 'custom';
  is_default: boolean;
  is_free?: boolean;
  free_access_days?: number | null;
  trial_days?: number;
  benefits?: { icon?: string; label: string }[];
  interval_prices?: IntervalPrice[];
}

function mapPublicPlanRowToCheckout(p: PublicPlanRow): PlanCheckoutPlan {
  return {
    id: p.id,
    name: p.name,
    plan_type: p.plan_type,
    price_cents: p.price_cents,
    interval_prices: p.interval_prices,
    description: p.description,
    benefits: p.benefits,
    is_free: p.is_free,
    free_access_days: p.free_access_days,
    trial_days: p.trial_days ?? 0,
  };
}

interface CheckoutContextResponse {
  company_name: string;
  email: string;
  whatsapp: string;
  responsible_name: string;
  cpf_cnpj: string;
  users_count: number;
  billing_interval?: string;
  plan: {
    id: string;
    name: string;
    plan_type: 'standard' | 'custom';
    price_cents: number;
    trial_days: number;
    description: string | null;
    benefits: { icon?: string; label: string }[];
    interval_prices: IntervalPrice[];
  };
}

/** Valor monetário (checkout); não usa o rótulo "Grátis" para evitar confusão com dias grátis/trial. */
function formatPrice(cents: number): string {
  return formatMoneyBRL(cents);
}

const BENEFIT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Check,
  Users,
  MessageCircle,
  Mail,
  Headphones,
  Star,
  Zap,
  Shield,
  FileText,
  BarChart3,
  Settings,
  Smartphone,
  Globe,
  Lock,
  Gift,
  CreditCard,
  Building2,
  Calendar,
};

type PersistedCheckout = CheckoutLocationState & {
  wizard_step?: number;
  /** Timestamp de gravação (ms). Usado para invalidar contexto velho via TTL. */
  _saved_at?: number;
};

/** Contexto de checkout no sessionStorage expira em 30 minutos para evitar quote/billingId obsoletos. */
const CHECKOUT_STORAGE_TTL_MS = 30 * 60 * 1000;

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(i18n.t('copied', { ns: 'checkout' })),
    () => toast.error(i18n.t('copy_failed', { ns: 'checkout' }))
  );
}

type PlanPurchasePm = 'PIX' | 'BOLETO' | 'CREDIT_CARD';

/** Normaliza o método vindo da API (POST/GET pending). */
function normalizePlanPurchasePaymentMethod(m: string | undefined | null): PlanPurchasePm | null {
  const u = String(m ?? '').toUpperCase();
  if (u === 'PIX' || u === 'BOLETO' || u === 'CREDIT_CARD') return u;
  return null;
}

/**
 * Cobrança já exibível para o método escolhido (evita POST duplicado ao re-clicar no mesmo método).
 * Coerente com reuso no backend: linha `pending` | `waiting_payment` | `processing` com payload do método.
 */
function hasRenderablePayloadForMethod(result: PurchaseResult, method: PlanPurchasePm): boolean {
  const pm = normalizePlanPurchasePaymentMethod(result.payment_method);
  if (pm && pm !== method) return false;
  if (method === 'PIX') return !!(result.pix_qr_code || result.pix_copy_paste);
  if (method === 'BOLETO') {
    if (result.pix_qr_code || result.pix_copy_paste) return false;
    return !!(
      result.bank_slip_url?.trim() ||
      result.invoice_url?.trim() ||
      result.bank_slip_digitable_line?.trim()
    );
  }
  if (method === 'CREDIT_CARD') {
    if (result.pix_qr_code || result.pix_copy_paste) return false;
    return pm === 'CREDIT_CARD' && !!result.billing_id;
  }
  return false;
}

/** Método efetivo da cobrança exibida (não confundir com o cartão só selecionado na UI). */
function inferPaymentMethodFromResult(result: PurchaseResult | null): PlanPurchasePm | null {
  if (!result) return null;
  const pm = normalizePlanPurchasePaymentMethod(result.payment_method);
  if (pm) return pm;
  if (result.pix_qr_code || result.pix_copy_paste) return 'PIX';
  if (result.bank_slip_url || result.bank_slip_digitable_line?.trim()) return 'BOLETO';
  if (result.invoice_url?.trim()) return 'CREDIT_CARD';
  return null;
}

/** Cobrança ativa na tela: prioriza API/payload, não só o método selecionado na grade. */
function effectivePaymentDisplayMethod(
  result: PurchaseResult | null,
  uiPaymentMethod: PlanPurchasePm
): PlanPurchasePm {
  if (!result) return uiPaymentMethod;
  return inferPaymentMethodFromResult(result) ?? uiPaymentMethod;
}

const CHECKOUT_MODULES_STEP = 6;

const STEP_DEFS = [
  { id: 1, titleKey: 'step_plan', icon: LayoutGrid },
  { id: 2, titleKey: 'step_company', icon: Building2 },
  { id: CHECKOUT_MODULES_STEP, titleKey: 'step_modules', icon: SlidersHorizontal },
  { id: 3, titleKey: 'step_admin', icon: Users },
  { id: 4, titleKey: 'step_summary', icon: ClipboardList },
  { id: 5, titleKey: 'step_pay', icon: CreditCard },
];

/** Stepper dedicado ao modo assentos adicionais (sem Plano / Empresa / Admin). */
const SEAT_ADDON_STEP_DEFS = [
  { id: 4, titleKey: 'step_seats_summary', icon: Users },
  { id: 5, titleKey: 'step_pay', icon: CreditCard },
];

function persistCheckout(ctx: PersistedCheckout | null) {
  try {
    if (!ctx?.plan?.id) {
      sessionStorage.removeItem(CHECKOUT_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify({ ...ctx, _saved_at: Date.now() }));
  } catch {
    /* ignore */
  }
}

/**
 * Lê o contexto persistido validando o TTL.
 * Retorna null se ausente, corrompido ou mais antigo que CHECKOUT_STORAGE_TTL_MS.
 * Garante que quotes de seat_addon e focusBillingId obsoletos nunca sejam reutilizados.
 */
function loadPersistedCheckout(): PersistedCheckout | null {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const ctx = JSON.parse(raw) as PersistedCheckout;
    if (!ctx?._saved_at || Date.now() - ctx._saved_at > CHECKOUT_STORAGE_TTL_MS) {
      sessionStorage.removeItem(CHECKOUT_STORAGE_KEY);
      return null;
    }
    return ctx;
  } catch {
    return null;
  }
}

function toastFromPlanPurchaseCode(code: string | undefined, fallback: string) {
  switch (code) {
    case 'EMAIL_ALREADY_REGISTERED_USE_LOGIN':
      toast.error(i18n.t('email_taken', { ns: 'checkout' }));
      return;
    case 'WHATSAPP_ALREADY_REGISTERED_USE_LOGIN':
      toast.error(i18n.t('phone_taken', { ns: 'checkout' }));
      return;
    case 'PLAN_REQUIRED':
      toast.error(i18n.t('pick_plan', { ns: 'checkout' }));
      return;
    case 'CPF_CNPJ_REQUIRED_FOR_PAYMENT_METHOD':
      toast.error(i18n.t('cpf_required', { ns: 'checkout' }));
      return;
    case 'INVALID_CHECKOUT_CONTEXT':
      toast.error(i18n.t('invalid_data', { ns: 'checkout' }));
      return;
    case 'TRIAL_ALREADY_CONSUMED':
      toast.error(i18n.t('trial_used', { ns: 'checkout' }));
      return;
    case 'PLAN_HAS_NO_TRIAL':
      toast.error(i18n.t('no_trial', { ns: 'checkout' }));
      return;
    case 'ALREADY_AUTHENTICATED':
      toast.error(i18n.t('already_logged', { ns: 'checkout' }));
      return;
    case 'CHECKOUT_TENANT_IDENTITY_MISMATCH':
      toast.error(
        'Os dados informados não correspondem a esta conta. Confirme o e-mail e o documento ou faça login.'
      );
      return;
    case 'CHECKOUT_PREPARE_PAYMENT_FAILED':
      toast.error(i18n.t('prepare_failed', { ns: 'checkout' }));
      return;
    default:
      toast.error(fallback);
  }
}

export default function PlanCheckout() {
  const { t } = useTranslation('checkout');
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signIn, user, loading: authLoading, setTokenAndUser, refreshUser } = useAuth();
  const state = location.state as CheckoutLocationState | null;
  const isResumeMode = checkoutResumeEnabled && searchParams.get('mode') === 'resume';
  /** Tenant já existe (ex.: Meu plano → Renovar): pular cadastro e ir ao pagamento com plano/intervalo do state. */
  const isRenewMode = searchParams.get('mode') === 'renew';
  const isSeatAddonMode = searchParams.get('mode') === 'seat_addon';
  const seatAddonBillingIdQuery = searchParams.get('billing_id');

  const [step, setStep] = useState(1);
  const [plan, setPlan] = useState<PlanCheckoutPlan | null>(null);
  const [billingInterval, setBillingInterval] = useState('monthly');
  const [usersCount, setUsersCount] = useState(1);
  const [plansCatalog, setPlansCatalog] = useState<PublicPlanRow[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const [company, setCompany] = useState<CompanyData>({
    company_name: '',
    email: '',
    phone: '',
    responsible_name: '',
  });
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [billingCpf, setBillingCpf] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'BOLETO' | 'PIX' | 'CREDIT_CARD'>('PIX');
  const stripeCurrency: 'USD' | 'EUR' | null = (() => {
    const raw = (plan?.currency || state?.preferred_currency || '').toUpperCase();
    return raw === 'USD' || raw === 'EUR' ? raw : null;
  })();
  const [pixAutomatic, setPixAutomatic] = useState<PixAutomaticPreference | null>(null);
  const [pixAutoUserOptedOff, setPixAutoUserOptedOff] = useState(false);
  const [cpfCnpjError, setCpfCnpjError] = useState('');
  const [loading, setLoading] = useState(false);
  const [identityCheckLoading, setIdentityCheckLoading] = useState(false);
  /** Plano veio da landing/session inicial — etapa 1 do stepper é ocultada e começamos na 2. */
  const [enteredWithPlanFromContext, setEnteredWithPlanFromContext] = useState(false);
  /** S2: benefícios do plano expandíveis (fechado por padrão para caber no viewport). */
  const [planBenefitsOpen, setPlanBenefitsOpen] = useState(false);
  /** Logos da empresa no checkout (preview local; upload após login). */
  const [logoLightFile, setLogoLightFile] = useState<File | null>(null);
  const [logoDarkFile, setLogoDarkFile] = useState<File | null>(null);
  const [logoLightPreview, setLogoLightPreview] = useState<string | null>(null);
  const [logoDarkPreview, setLogoDarkPreview] = useState<string | null>(null);
  const [adminAvatarFile, setAdminAvatarFile] = useState<File | null>(null);
  const [adminAvatarPreview, setAdminAvatarPreview] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState<'light' | 'dark' | 'flush' | null>(null);
  const flushPendingCompanyLogoRef = useRef<() => Promise<void>>(async () => {});
  const logoLightPreviewRef = useRef<string | null>(null);
  const logoDarkPreviewRef = useRef<string | null>(null);
  const adminAvatarPreviewRef = useRef<string | null>(null);
  logoLightPreviewRef.current = logoLightPreview;
  logoDarkPreviewRef.current = logoDarkPreview;
  adminAvatarPreviewRef.current = adminAvatarPreview;
  /** S4: QR PIX ampliado (tap). */
  const [pixQrEnlarged, setPixQrEnlarged] = useState(false);
  const stepTitleRef = useRef<HTMLHeadingElement>(null);
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [planCardForm, setPlanCardForm] = useState<InlineCreditCardFormState>(() => createEmptyInlineCreditCardForm());
  const [payingPlanCard, setPayingPlanCard] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkoutPasswordRef = useRef<string>('');
  const paymentFinalizeStartedRef = useRef(false);
  const lastPolledBillingIdRef = useRef<string | null>(null);
  /** Evita re-hidratar na mesma visita após o usuário trocar método no passo de pagamento. */
  const skipNextPlanHydrateRef = useRef(false);
  /** Impede GET plan-checkout-pending de sobrescrever o estado até o usuário escolher método de novo. */
  const blockAutoHydrateRef = useRef(false);
  const [resumePaymentOnly, setResumePaymentOnly] = useState(false);
  /** Retomada: documento já válido no contexto fica somente leitura até o usuário optar por alterar. */
  const [resumeBillingDocUnlocked, setResumeBillingDocUnlocked] = useState(false);
  /** Em modo resume/renew, começa true para não exibir passos iniciais antes do checkout-context. */
  const [resumeContextLoading, setResumeContextLoading] = useState(
    () => isResumeMode || isRenewMode
  );
  /** Falha explícita em GET /api/me/tenant/checkout-context — não voltar silenciosamente ao fluxo normal. */
  const [resumeContextError, setResumeContextError] = useState<string | null>(null);
  const meuPlanoBillingFocusHandledRef = useRef(false);

  const [seatAddonQuote, setSeatAddonQuote] = useState<SeatAddonCheckoutQuote | null>(
    () => state?.seatAddonQuote ?? null
  );
  const [seatAddonPayPrimingLoading, setSeatAddonPayPrimingLoading] = useState(false);

  /** Upgrade logado: usuário autenticado no CRM. Evita usar só token (resíduo) sem user carregado. */
  const isCheckoutUpgrade = !authLoading && !!user?.id;

  /**
   * Contexto de cobrança de assentos (URL ou pending carregado). Independe de `authLoading`, para não exibir
   * `amountCents` do plano cheio nem deixar o hydrate genérico sobrescrever a fatura de assentos.
   */
  const seatAddonBillingContextActive =
    !!(state?.focusBillingId?.trim() || seatAddonBillingIdQuery?.trim()) &&
    (isSeatAddonMode || result?.billing_reason === 'seat_addon');

  /** Fluxo assentos com sessão pronta: preparar pagamento, preview e ações do hub. */
  const seatAddonFlowActive = isCheckoutUpgrade && seatAddonBillingContextActive;

  /** Cadastro novo e troca de plano. Renovação, retomada e assentos não escolhem módulos. */
  const showModulesInCheckout =
    !isResumeMode && !isRenewMode && !seatAddonBillingContextActive && !resumePaymentOnly;

  const [checkoutModules, setCheckoutModules] = useState<WorkspaceModuleView[]>([]);
  const [checkoutModuleEnabled, setCheckoutModuleEnabled] = useState<Record<string, boolean>>({});
  const [checkoutModulesUseAll, setCheckoutModulesUseAll] = useState(false);
  const [checkoutModulesLoading, setCheckoutModulesLoading] = useState(false);
  const [checkoutModulesLoadFailed, setCheckoutModulesLoadFailed] = useState(false);

  /**
   * Valor a pagar agora no seat_addon: pró-rata do incremental — nunca o preço cheio do plano (`amountCents`).
   */
  const seatAddonPayNowCents = useMemo(() => {
    if (!seatAddonBillingContextActive) return null;
    return seatAddonQuote?.amount_cents_now ?? result?.amount_cents ?? null;
  }, [seatAddonBillingContextActive, seatAddonQuote?.amount_cents_now, result?.amount_cents]);

  /** Após pagamento confirmado: /auth/me precisa refletir tenant ativo (evita requires_checkout_resume preso no cliente). */
  const flushCheckoutSessionAfterPaid = useCallback(async () => {
    if (apiClient.getToken()) {
      await refreshUser().catch(() => {});
    }
  }, [refreshUser]);

  const isCustom = plan?.plan_type === 'custom';
  const prices = plan?.interval_prices ?? [];
  const priceRow = prices.find((p) => p.billing_interval === billingInterval);
  const amountCents =
    plan && isCustom && priceRow
      ? priceRow.price_per_user_cents * usersCount
      : plan?.price_cents ?? 0;

  const intervalLabel = BILLING_INTERVALS.find((i) => i.key === billingInterval)?.label ?? billingInterval;
  const periodLabel = BILLING_INTERVAL_PERIOD_SUFFIX[billingInterval] ?? 'mês';
  const hasIntervalSelector = isCustom && prices.length > 1;
  const intervalIdx = BILLING_INTERVALS.findIndex((i) => i.key === billingInterval);
  const canPrevInterval = hasIntervalSelector && intervalIdx > 0;
  const canNextInterval = hasIntervalSelector && intervalIdx >= 0 && intervalIdx < BILLING_INTERVALS.length - 1;

  const skipPlanStep = enteredWithPlanFromContext;

  /** Plano veio da home/landing via `navigate(..., { state })` — pula etapa 1 no stepper. */
  const applyPlanFromLanding = useCallback((ctx: CheckoutLocationState) => {
    setPlan(ctx.plan);
    setBillingInterval(ctx.billingInterval ?? 'monthly');
    setUsersCount(ctx.usersCount ?? 1);
    setStep(2);
    setEnteredWithPlanFromContext(true);
  }, []);

  useEffect(() => {
    if (searchParams.get('stripe') !== 'success') return;
    toast.success(i18n.t('stripe_sent', { ns: 'checkout' }));
    navigate('/meu-plano', { replace: true });
  }, [searchParams, navigate]);

  /** Sair de `?mode=resume|renew` reseta flags; ao entrar, reabre loading (resume limpa sessão antiga). */
  useEffect(() => {
    if (!isResumeMode && !isRenewMode) {
      setResumePaymentOnly(false);
      setResumeBillingDocUnlocked(false);
      setResumeContextLoading(false);
      setResumeContextError(null);
      return;
    }
    setResumeContextLoading(true);
    setResumeContextError(null);
    if (isResumeMode) {
      persistCheckout(null);
    }
  }, [isResumeMode, isRenewMode]);

  /**
   * Guard de isolamento do modo seat_addon:
   * 1. Exige autenticação — sem login, redireciona para /login.
   * 2. Exige billing_id explícito na URL — sem ele, o fluxo não tem objeto de pagamento
   *    e cairia silenciosamente no checkout de plano completo (comportamento errado).
   *    Neste caso redireciona para /meu-plano onde o usuário pode iniciar o fluxo correto.
   */
  useEffect(() => {
    if (!isSeatAddonMode) return;
    if (authLoading) return;
    if (!user?.id) {
      navigate('/login', { replace: true });
      return;
    }
    if (!seatAddonBillingIdQuery?.trim() && !state?.focusBillingId?.trim()) {
      toast.error(i18n.t('seat_from_plan', { ns: 'checkout' }));
      navigate('/meu-plano', { replace: true });
    }
  }, [isSeatAddonMode, authLoading, user?.id, seatAddonBillingIdQuery, state?.focusBillingId, navigate]);

  useEffect(() => {
    if (!isResumeMode) return;
    if (authLoading) return;
    if (!user?.id) {
      navigate('/login', { replace: true });
      return;
    }
    let cancelled = false;
    setResumeContextError(null);
    setResumeContextLoading(true);
    void (async () => {
      const res = await apiClient.get<CheckoutContextResponse>('/api/me/tenant/checkout-context');
      if (cancelled) return;
      setResumeContextLoading(false);
      if (res.error || !res.data) {
        const msg = res.error || 'Não foi possível carregar a retomada do checkout.';
        toast.error(msg);
        setResumeContextError(msg);
        return;
      }
      const d = res.data;
      const resolvedInterval = BILLING_INTERVALS.some((i) => i.key === d.billing_interval)
        ? d.billing_interval!
        : 'monthly';
      const mappedPlan: PlanCheckoutPlan = {
        id: d.plan.id,
        name: d.plan.name,
        plan_type: d.plan.plan_type,
        price_cents: d.plan.price_cents,
        interval_prices: d.plan.interval_prices,
        description: d.plan.description,
        benefits: d.plan.benefits,
        trial_days: d.plan.trial_days,
      };
      setPlan(mappedPlan);
      setBillingInterval(resolvedInterval);
      setCompany({
        company_name: d.company_name,
        email: d.email,
        phone: '',
        responsible_name: d.responsible_name,
      });
      setAdminWhatsapp(d.whatsapp || '');
      const cpfDigits = String(d.cpf_cnpj ?? '').replace(/\D/g, '');
      setBillingCpf(cpfDigits ? formatCpfCnpjDigits(cpfDigits) : '');
      setResumeBillingDocUnlocked(!cpfDigits || !isValidCpfOrCnpj(cpfDigits));
      setUsersCount(Math.max(1, d.users_count || 1));
      setResumePaymentOnly(true);
      setEnteredWithPlanFromContext(true);
      setResumeContextError(null);
      setStep(5);
      persistCheckout({
        plan: mappedPlan,
        billingInterval: resolvedInterval,
        usersCount: Math.max(1, d.users_count || 1),
        wizard_step: 5,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [isResumeMode, user?.id, authLoading, navigate]);

  /**
   * Renovação / upgrade a partir do hub (Meu plano): plano e intervalo vêm do `location.state`;
   * empresa/CPF/WhatsApp do GET checkout-context. Vai direto ao passo de pagamento (como retomada trial).
   */
  useEffect(() => {
    if (!isRenewMode) return;
    if (authLoading) return;
    if (!user?.id) {
      navigate('/login', { replace: true });
      return;
    }
    const st = location.state as CheckoutLocationState | null;
    if (!st?.plan?.id) {
      toast.error(i18n.t('renew_from_plan', { ns: 'checkout' }));
      navigate('/meu-plano', { replace: true });
      return;
    }
    let cancelled = false;
    setResumeContextError(null);
    setResumeContextLoading(true);
    void (async () => {
      const res = await apiClient.get<CheckoutContextResponse>('/api/me/tenant/checkout-context?purpose=renew');
      if (cancelled) return;
      setResumeContextLoading(false);
      if (res.error || !res.data) {
        const msg = res.error || 'Não foi possível carregar os dados da conta.';
        toast.error(msg);
        setResumeContextError(msg);
        return;
      }
      const d = res.data;
      setPlan(st.plan);
      setBillingInterval(st.billingInterval ?? 'monthly');
      setUsersCount(Math.max(1, st.usersCount ?? 1));
      setCompany({
        company_name: d.company_name,
        email: d.email,
        phone: '',
        responsible_name: d.responsible_name,
      });
      setAdminWhatsapp(d.whatsapp || '');
      const cpfDigits = String(d.cpf_cnpj ?? '').replace(/\D/g, '');
      setBillingCpf(cpfDigits ? formatCpfCnpjDigits(cpfDigits) : '');
      setResumeBillingDocUnlocked(!cpfDigits || !isValidCpfOrCnpj(cpfDigits));
      setResumePaymentOnly(true);
      setEnteredWithPlanFromContext(true);
      setResumeContextError(null);
      setStep(5);
      persistCheckout({
        plan: st.plan,
        billingInterval: st.billingInterval ?? 'monthly',
        usersCount: Math.max(1, st.usersCount ?? 1),
        wizard_step: 5,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [isRenewMode, user?.id, authLoading, navigate, location.key]);

  const resolvedFocusBillingId = state?.focusBillingId?.trim() || seatAddonBillingIdQuery?.trim() || null;

  useEffect(() => {
    if (!resolvedFocusBillingId) {
      meuPlanoBillingFocusHandledRef.current = false;
    }
  }, [resolvedFocusBillingId]);

  /** Hub /meu-plano: cobrança pai (tenant_billing) — seat_addon pula Empresa/Admin e começa no resumo. */
  useEffect(() => {
    if (isResumeMode || isRenewMode || authLoading || !user?.id || !isCheckoutUpgrade) return;
    const fid = resolvedFocusBillingId;
    if (!fid) return;
    if (meuPlanoBillingFocusHandledRef.current) return;

    let cancelled = false;
    const quoteFromNav = state?.seatAddonQuote;
    if (quoteFromNav) setSeatAddonQuote(quoteFromNav);

    void (async () => {
      let planLocal = state?.plan ?? null;
      let bi = state?.billingInterval ?? 'monthly';
      let uc = state?.usersCount ?? 1;

      const pendingRes = await apiClient.get<PlanCheckoutPendingApi>(
        `/api/me/tenant/plan-checkout-pending?billing_id=${encodeURIComponent(fid)}`
      );
      if (cancelled) return;
      if (pendingRes.error || !pendingRes.data?.pending) {
        toast.error(
          pendingRes.error ||
            'Não foi possível abrir esta cobrança no checkout. Use o fluxo principal ou o pagamento na central Meu plano.'
        );
        meuPlanoBillingFocusHandledRef.current = false;
        return;
      }
      const p = pendingRes.data.pending;
      const isSeatBilling = p.billing_reason === 'seat_addon';
      const seatLikeFlow = isSeatAddonMode || isSeatBilling;

      /**
       * Assentos: sempre busca checkout-context com purpose=seat_addon (empresa/CPF). Demais focos: contexto genérico
       * só se ainda não há plano (ex.: refresh). Ordem: pending antes de setStep — evita um frame com valor “plano cheio”.
       */
      if (fid && (seatLikeFlow || !planLocal)) {
        const ctxRes = await apiClient.get<CheckoutContextResponse>(
          seatLikeFlow
            ? '/api/me/tenant/checkout-context?purpose=seat_addon'
            : '/api/me/tenant/checkout-context?purpose=renew'
        );
        if (cancelled) return;
        if (ctxRes.error || !ctxRes.data) {
          toast.error(ctxRes.error || 'Não foi possível carregar os dados da conta.');
          meuPlanoBillingFocusHandledRef.current = false;
          return;
        }
        const d = ctxRes.data;
        const resolvedInterval = BILLING_INTERVALS.some((i) => i.key === d.billing_interval)
          ? d.billing_interval!
          : 'monthly';
        setCompany({
          company_name: d.company_name,
          email: d.email,
          phone: '',
          responsible_name: d.responsible_name,
        });
        setAdminWhatsapp(d.whatsapp || '');
        const cpfDigits = String(d.cpf_cnpj ?? '').replace(/\D/g, '');
        setBillingCpf(cpfDigits ? formatCpfCnpjDigits(cpfDigits) : '');
        setResumeBillingDocUnlocked(!cpfDigits || !isValidCpfOrCnpj(cpfDigits));

        if (!planLocal) {
          planLocal = {
            id: d.plan.id,
            name: d.plan.name,
            plan_type: d.plan.plan_type,
            price_cents: d.plan.price_cents,
            interval_prices: d.plan.interval_prices,
            description: d.plan.description,
            benefits: d.plan.benefits,
            trial_days: d.plan.trial_days,
          };
          bi = resolvedInterval;
          uc = Math.max(1, d.users_count || 1);
          setPlan(planLocal);
          setBillingInterval(bi);
          setUsersCount(uc);
        }
      }

      if (!planLocal || cancelled) return;
      meuPlanoBillingFocusHandledRef.current = true;

      blockAutoHydrateRef.current = true;
      setPlan(planLocal);
      setBillingInterval(bi);
      setUsersCount(Math.max(1, uc));
      setEnteredWithPlanFromContext(!seatLikeFlow);
      setStep(seatLikeFlow ? 4 : 5);
      if (isSeatBilling && !isSeatAddonMode) {
        navigate(`/checkout?mode=seat_addon&billing_id=${encodeURIComponent(fid)}`, { replace: true, state: {} });
      } else {
        navigate('.', { replace: true, state: {} });
      }

      setResult({
        ...p,
        tenant_id: p.tenant_id || user.tenant_id || '',
      });
      const pm = p.payment_method;
      if (pm === 'PIX' || pm === 'BOLETO' || pm === 'CREDIT_CARD') {
        setPaymentMethod(pm);
      }
      persistCheckout({
        plan: planLocal,
        billingInterval: bi,
        usersCount: Math.max(1, uc),
        focusBillingId: fid,
        checkoutMode: seatLikeFlow ? 'seat_addon' : undefined,
        seatAddonQuote: quoteFromNav ?? undefined,
        wizard_step: seatLikeFlow ? 4 : 5,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    isResumeMode,
    isRenewMode,
    authLoading,
    user?.id,
    user?.tenant_id,
    isCheckoutUpgrade,
    resolvedFocusBillingId,
    state?.plan,
    state?.billingInterval,
    state?.usersCount,
    state?.seatAddonQuote,
    isSeatAddonMode,
    navigate,
  ]);

  /** Logado: reapresenta cobrança já gerada (GET) sem novo POST — alinhado ao fluxo maduro de faturas. */
  useEffect(() => {
    if (step !== 5) return;
    /** seat_addon: nunca hidratar pelo pending genérico (intervalo/usuários) — sobrescreveria a fatura correta. */
    if (seatAddonBillingContextActive) return;
    if (!plan?.id || !user?.tenant_id) return;
    if (result) return;
    if (loading) return;
    if (authLoading) return;
    if ((isResumeMode || isRenewMode) && (resumeContextLoading || !resumePaymentOnly)) return;
    if (skipNextPlanHydrateRef.current) {
      skipNextPlanHydrateRef.current = false;
      return;
    }
    if (blockAutoHydrateRef.current) return;
    let cancelled = false;
    void (async () => {
      const params = new URLSearchParams({ billing_interval: billingInterval });
      if (isCustom) params.set('users_count', String(usersCount));
      const res = await apiClient.get<PlanCheckoutPendingApi>(`/api/me/tenant/plan-checkout-pending?${params.toString()}`);
      if (cancelled || res.error || !res.data?.pending) return;
      const p = res.data.pending;
      setResult({
        ...p,
        tenant_id: p.tenant_id || user.tenant_id || '',
      });
      const pm = p.payment_method;
      if (pm === 'PIX' || pm === 'BOLETO' || pm === 'CREDIT_CARD') {
        setPaymentMethod(pm);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    step,
    plan?.id,
    billingInterval,
    usersCount,
    user?.tenant_id,
    result,
    loading,
    authLoading,
    isCustom,
    isResumeMode,
    isRenewMode,
    resumeContextLoading,
    resumePaymentOnly,
    seatAddonBillingContextActive,
  ]);

  useEffect(() => {
    if (step !== 5 || !plan) return;
    const docDigits = billingCpf.replace(/\D/g, '');
    setPlanCardForm((f) => ({
      ...f,
      ch_name: f.ch_name || company.responsible_name?.trim() || '',
      ch_email: f.ch_email || company.email?.trim() || '',
      ch_cpf_cnpj: f.ch_cpf_cnpj || docDigits || f.ch_cpf_cnpj,
      ch_phone: f.ch_phone || adminWhatsapp.replace(/\D/g, '').slice(0, 11) || f.ch_phone,
    }));
  }, [step, plan?.id, company.responsible_name, company.email, billingCpf, adminWhatsapp]);

  useEffect(() => {
    if (isResumeMode || isRenewMode) return;
    /** Evita corrida com o efeito de focusBillingId / seat_addon (que pularia Empresa e admin). */
    if (state?.focusBillingId?.trim() || isSeatAddonMode || seatAddonBillingIdQuery?.trim()) return;
    if (state?.plan) {
      try {
        sessionStorage.removeItem(LANDING_CHECKOUT_PREFILL_KEY);
      } catch {
        /* ignore */
      }
      applyPlanFromLanding({
        plan: state.plan,
        billingInterval: state.billingInterval ?? 'monthly',
        usersCount: state.usersCount ?? 1,
      });
      persistCheckout({
        plan: state.plan,
        billingInterval: state.billingInterval ?? 'monthly',
        usersCount: state.usersCount ?? 1,
        wizard_step: 2,
      });
      return;
    }
    /** Landing estática grava o plano em sessionStorage antes de `window.location` para /checkout. */
    try {
      const raw = sessionStorage.getItem(LANDING_CHECKOUT_PREFILL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CheckoutLocationState;
        if (parsed?.plan) {
          navigate(`${location.pathname}${location.search}`, { replace: true, state: parsed });
          return;
        }
        sessionStorage.removeItem(LANDING_CHECKOUT_PREFILL_KEY);
      }
    } catch {
      try {
        sessionStorage.removeItem(LANDING_CHECKOUT_PREFILL_KEY);
      } catch {
        /* ignore */
      }
    }
    /**
     * Sem contexto explícito (URL/state), não reaproveitar sessionStorage: evita seat_addon / focusBillingId /
     * wizard_step antigos após "Começar" ou Link /checkout. Fluxos especiais hidratam pelos efeitos dedicados.
     */
    persistCheckout(null);
  }, [
    state,
    applyPlanFromLanding,
    isResumeMode,
    isRenewMode,
    isSeatAddonMode,
    seatAddonBillingIdQuery,
    navigate,
    location.pathname,
    location.search,
  ]);

  useEffect(() => {
    if ((isResumeMode || isRenewMode) && !resumePaymentOnly) return;
    if (plan) {
      const bid = seatAddonBillingIdQuery?.trim() || undefined;
      persistCheckout({
        plan,
        billingInterval,
        usersCount,
        wizard_step: step,
        ...(seatAddonFlowActive && bid
          ? {
              focusBillingId: bid,
              checkoutMode: 'seat_addon' as const,
              seatAddonQuote: seatAddonQuote ?? undefined,
            }
          : {}),
      });
    }
  }, [
    plan,
    billingInterval,
    usersCount,
    step,
    isResumeMode,
    isRenewMode,
    resumePaymentOnly,
    seatAddonFlowActive,
    seatAddonBillingIdQuery,
    seatAddonQuote,
  ]);

  useEffect(() => {
    if (isResumeMode || isRenewMode) return;
    if (step === 1 && !plansLoading && plansCatalog.length === 0) {
      setPlansLoading(true);
      apiClient.get<PublicPlanRow[]>('/api/plans').then((res) => {
        setPlansLoading(false);
        if (res.data && Array.isArray(res.data)) setPlansCatalog(res.data);
      });
    }
  }, [step, plansLoading, plansCatalog.length, isResumeMode, isRenewMode]);

  useEffect(() => {
    if (step !== CHECKOUT_MODULES_STEP || !plan?.id) return;
    let cancelled = false;
    setCheckoutModulesLoading(true);
    setCheckoutModulesLoadFailed(false);
    void getPublicPlanWorkspaceModules(plan.id).then((res) => {
      if (cancelled) return;
      if (res.error || !res.data?.modules) {
        setCheckoutModulesLoadFailed(true);
        setCheckoutModules([]);
      } else {
        const modules = res.data.modules;
        setCheckoutModules(modules);
        setCheckoutModuleEnabled((current) => {
          const sameKeys =
            modules.length > 0 && modules.every((module) => Object.prototype.hasOwnProperty.call(current, module.key));
          if (sameKeys) return current;
          return Object.fromEntries(modules.map((module) => [module.key, true]));
        });
        setCheckoutModulesLoadFailed(false);
      }
      setCheckoutModulesLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [step, plan?.id]);

  /**
   * Um único plano no catálogo: pré-seleciona no passo 1 (ex. «Começar grátis» → /checkout sem state).
   * Não pula a etapa Plano — diferente de `applyPlanFromLanding` quando vem `state.plan` da vitrine.
   */
  useEffect(() => {
    if (isResumeMode || isRenewMode) return;
    if (state?.plan) return;
    if (state?.focusBillingId?.trim() || isSeatAddonMode || seatAddonBillingIdQuery?.trim()) return;
    if (plansLoading || plansCatalog.length !== 1) return;
    if (step !== 1) return;
    const only = plansCatalog[0];
    if (plan?.id === only.id) return;
    setPlan(mapPublicPlanRowToCheckout(only));
    setBillingInterval('monthly');
    setUsersCount(1);
  }, [
    isResumeMode,
    isRenewMode,
    state?.plan,
    state?.focusBillingId,
    isSeatAddonMode,
    seatAddonBillingIdQuery,
    plansLoading,
    plansCatalog,
    step,
    plan?.id,
  ]);

  useEffect(() => {
    const billingId = result?.billing_id;
    if (!billingId) return;
    if (lastPolledBillingIdRef.current !== billingId) {
      lastPolledBillingIdRef.current = billingId;
      paymentFinalizeStartedRef.current = false;
    }

    /** ~4 ciclos em 10s para alinhar detecção rápida sem tempestade de requests */
    const POLL_INTERVAL_MS = 2_500;
    const POLL_TIMEOUT_MS = 10 * 60 * 1000;

    const onPaymentConfirmed = async () => {
      if (paymentFinalizeStartedRef.current) return;
      paymentFinalizeStartedRef.current = true;
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      pollingRef.current = null;
      timeoutRef.current = null;

      await flushCheckoutSessionAfterPaid();
      persistCheckout(null);

      if (checkoutPasswordRef.current) {
        const email = company.email.trim();
        const pwd = checkoutPasswordRef.current;
        const path = await signIn(email, pwd);
        if (path !== '/login') {
          await flushPendingCompanyLogoRef.current();
          navigateToSignupSuccess(navigate, '/dashboard');
          return;
        }
        toast.error(i18n.t('login_after_pay', { ns: 'checkout' }));
        navigate('/login', { replace: true });
        return;
      }

      setPaymentConfirmed(true);
    };

    const checkStatus = async () => {
      const res = await apiClient.get<BillingStatusResponse>(`/api/billing/${billingId}/status`);
      if (res.error || !res.data) return;
      const { status } = res.data;
      /**
       * NÃO usar `tenant_status === 'active'`: em `seat_addon` o tenant já está ativo com a cobrança ainda em aberto.
       * O backend envia `tenants.status` no JOIN; isso disparava confirmação falsa e redirect (dashboard/meu-plano).
       */
      if (status === 'paid') {
        await onPaymentConfirmed();
      }
    };

    pollingRef.current = setInterval(checkStatus, POLL_INTERVAL_MS);
    checkStatus();

    timeoutRef.current = setTimeout(() => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      pollingRef.current = null;
      timeoutRef.current = null;
    }, POLL_TIMEOUT_MS);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      pollingRef.current = null;
      timeoutRef.current = null;
    };
  }, [result?.billing_id, signIn, navigate, flushCheckoutSessionAfterPaid]);

  useEffect(() => {
    if (!paymentConfirmed) return;
    const paidSeatAddonContext =
      result?.billing_reason === 'seat_addon' ||
      (isSeatAddonMode && !!seatAddonBillingIdQuery?.trim());
    const target = seatAddonFlowActive || paidSeatAddonContext ? '/meu-plano' : '/dashboard';
    const t = setTimeout(() => {
      navigate(target, { replace: true });
    }, 1500);
    return () => clearTimeout(t);
  }, [
    paymentConfirmed,
    navigate,
    seatAddonFlowActive,
    result?.billing_reason,
    isSeatAddonMode,
    seatAddonBillingIdQuery,
  ]);

  /** S4 a11y: foca o título do passo ao mudar de etapa (sem rolar a página). */
  useEffect(() => {
    const el = stepTitleRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
  }, [step, paymentConfirmed, isResumeMode, isRenewMode, resumeContextLoading, resumeContextError, authLoading, resumePaymentOnly]);

  /** S4: fecha QR ampliado ao sair do passo pagamento / mudar método. */
  useEffect(() => {
    if (step !== 5 || paymentConfirmed) setPixQrEnlarged(false);
  }, [step, paymentConfirmed, paymentMethod]);

  useEffect(() => {
    if (!pixQrEnlarged) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPixQrEnlarged(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pixQrEnlarged]);

  useEffect(() => {
    if (seatAddonBillingContextActive || seatAddonFlowActive) {
      setPixAutomatic(null);
      return;
    }
    /** Checkout anônimo: endpoint exige JWT — evita 401 no console. */
    if (!user?.tenant_id) {
      setPixAutomatic(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const res = await getMyPixAutomatic();
      if (cancelled) return;
      if (res.data?.pix_automatic) {
        setPixAutomatic(res.data.pix_automatic);
        if (res.data.pix_automatic.user_opted_off) setPixAutoUserOptedOff(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [seatAddonBillingContextActive, seatAddonFlowActive, result?.billing_id, user?.tenant_id]);

  const pixAutoBillingReason = result?.billing_reason ?? (isRenewMode ? 'plan_renewal' : 'plan_purchase');
  const pixAutoDefaultOn =
    !seatAddonBillingContextActive &&
    !seatAddonFlowActive &&
    isPixAutomaticDefaultOnBillingReason(pixAutoBillingReason);
  const pixSwitchOn = resolvePixAutomaticSwitchOn({
    pref: pixAutomatic,
    userOptedOff: pixAutoUserOptedOff,
    defaultOn: pixAutoDefaultOn,
  });

  const enablePixAutoOnce = useCallback(async (): Promise<boolean> => {
    const bid = result?.billing_id;
    if (!bid) return false;
    const res = await enableMyPixAutomatic(bid);
    if (res.error) {
      console.warn('[PlanCheckout] auto-enable Pix Automático', res.error, res.code);
      return false;
    }
    setPaymentMethod('PIX');
    const pref = await getMyPixAutomatic();
    if (pref.data?.pix_automatic) setPixAutomatic(pref.data.pix_automatic);
    const qrImage = res.data.pix_qr_code ?? pref.data?.pix_automatic?.qr_image ?? null;
    const qrPayload = res.data.pix_copy_paste ?? pref.data?.pix_automatic?.qr_payload ?? null;
    if (qrImage || qrPayload) {
      setResult((prev) =>
        prev
          ? {
              ...prev,
              payment_method: 'PIX',
              pix_qr_code: qrImage ?? prev.pix_qr_code,
              pix_copy_paste: qrPayload ?? prev.pix_copy_paste,
            }
          : prev
      );
    }
    return true;
  }, [result?.billing_id]);

  const { enabling: pixAutoEnabling } = usePixAutomaticAutoEnable({
    enabled: pixAutoDefaultOn && !paymentConfirmed,
    pref: pixAutomatic,
    userOptedOff: pixAutoUserOptedOff,
    canEnable: Boolean(result?.billing_id) && Boolean(pixAutomatic?.available),
    enableFn: enablePixAutoOnce,
  });

  const validateCompanyStep = (): boolean => {
    if (isCheckoutUpgrade) return true;
    if (!company.company_name?.trim()) {
      toast.error(i18n.t('company_required', { ns: 'checkout' }));
      return false;
    }
    return true;
  };

  const validateAdminStep = (): boolean => {
    if (isCheckoutUpgrade) return true;
    if (!company.responsible_name?.trim()) {
      toast.error(i18n.t('admin_required', { ns: 'checkout' }));
      return false;
    }
    if (!company.email?.trim()) {
      toast.error(i18n.t('email_required', { ns: 'checkout' }));
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(company.email.trim())) {
      toast.error(i18n.t('email_invalid', { ns: 'checkout' }));
      return false;
    }
    const wa = adminWhatsapp.replace(/\D/g, '');
    if (wa.length < MIN_WHATSAPP_DIGITS) {
      toast.error(`Informe o WhatsApp com DDD (mínimo ${MIN_WHATSAPP_DIGITS} dígitos).`);
      return false;
    }
    if (!password || password.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres.');
      return false;
    }
    if (password !== passwordConfirm) {
      toast.error('As senhas não coincidem.');
      return false;
    }
    return true;
  };

  /** Compat: valida empresa + admin (trial / upgrade). */
  const validateStep2 = (): boolean => validateCompanyStep() && validateAdminStep();

  const revokeLogoPreview = (url: string | null) => {
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
  };

  const handleCompanyLogoPick = (file: File | null, variant: 'light' | 'dark') => {
    const setFile = variant === 'light' ? setLogoLightFile : setLogoDarkFile;
    const setPreview = variant === 'light' ? setLogoLightPreview : setLogoDarkPreview;
    const prevPreview = variant === 'light' ? logoLightPreview : logoDarkPreview;
    revokeLogoPreview(prevPreview);

    if (!file) {
      setFile(null);
      setPreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Envie uma imagem (PNG, JPG ou WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Logo deve ter no máximo 5 MB.');
      return;
    }
    setFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleAdminPhotoPick = (file: File | null) => {
    revokeLogoPreview(adminAvatarPreview);
    if (!file) {
      setAdminAvatarFile(null);
      setAdminAvatarPreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Envie uma imagem (PNG, JPG ou WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('A foto deve ter no máximo 5 MB.');
      return;
    }
    setAdminAvatarFile(file);
    setAdminAvatarPreview(URL.createObjectURL(file));
  };

  const flushPendingCompanyLogo = useCallback(async () => {
    if (!logoLightFile && !logoDarkFile && !adminAvatarFile) return;
    setUploadingLogo('flush');
    try {
      if (logoLightFile || logoDarkFile) {
        let lightUrl: string | null = null;
        let darkUrl: string | null = null;
        if (logoLightFile) {
          lightUrl = await uploadCatalogImageFile(logoLightFile, 'tenant_logo_light');
        }
        if (logoDarkFile) {
          darkUrl = await uploadCatalogImageFile(logoDarkFile, 'tenant_logo_dark');
        }
        /** Se só um lado foi enviado, replica no outro até o usuário ajustar em Configurações. */
        const resolvedLight = lightUrl ?? darkUrl;
        const resolvedDark = darkUrl ?? lightUrl;
        const put = await putMyTenantCompany({
          ...(resolvedLight ? { logo_light_url: resolvedLight } : {}),
          ...(resolvedDark ? { logo_dark_url: resolvedDark } : {}),
          ...(company.company_name.trim() ? { name: company.company_name.trim() } : {}),
        });
        if (put.error) {
          console.warn('[PlanCheckout] logo put', put.error);
          toast.message('Conta criada. Você pode enviar o logo depois em Configurações.');
        } else {
          setLogoLightFile(null);
          setLogoDarkFile(null);
        }
      }
      if (adminAvatarFile) {
        const avatar = await postMeProfileAvatar(adminAvatarFile);
        if (avatar.error) {
          console.warn('[PlanCheckout] avatar', avatar.error);
          toast.message('Conta criada. Você pode enviar a foto depois no perfil.');
        } else {
          setAdminAvatarFile(null);
        }
      }
    } catch (e) {
      console.warn('[PlanCheckout] logo upload', e);
      toast.message('Conta criada. Você pode enviar o logo e a foto depois em Configurações.');
    } finally {
      setUploadingLogo(null);
    }
  }, [logoLightFile, logoDarkFile, adminAvatarFile, company.company_name]);

  flushPendingCompanyLogoRef.current = flushPendingCompanyLogo;

  useEffect(() => {
    return () => {
      revokeLogoPreview(logoLightPreviewRef.current);
      revokeLogoPreview(logoDarkPreviewRef.current);
      revokeLogoPreview(adminAvatarPreviewRef.current);
    };
  }, []);

  const checkoutWorkspaceModulesBody = () => {
    if (!showModulesInCheckout) return {};
    if (checkoutModulesUseAll || checkoutModulesLoadFailed || checkoutModules.length === 0) {
      return { workspace_modules: { use_all: true } };
    }
    return {
      workspace_modules: {
        use_all: false,
        modules: checkoutModules.map((card) => ({
          key: card.key,
          enabled: checkoutModuleEnabled[card.key] !== false,
        })),
      },
    };
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!plan) {
        toast.error('Selecione um plano para continuar.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (isCheckoutUpgrade) {
        setStep(showModulesInCheckout ? CHECKOUT_MODULES_STEP : 4);
        return;
      }
      if (!validateCompanyStep()) return;
      setStep(showModulesInCheckout ? CHECKOUT_MODULES_STEP : 3);
      return;
    }
    if (step === CHECKOUT_MODULES_STEP) {
      setStep(isCheckoutUpgrade ? 4 : 3);
      return;
    }
    if (step === 3) {
      if (isCheckoutUpgrade) {
        setStep(4);
        return;
      }
      if (!validateAdminStep()) return;
      checkoutPasswordRef.current = password;
      setIdentityCheckLoading(true);
      try {
        const res = await apiClient.post<{ ok?: boolean }>('/api/plan-purchase/validate-admin', {
          email: company.email.trim(),
          whatsapp: adminWhatsapp.trim(),
        });
        if (res.error) {
          toastFromPlanPurchaseCode(res.code, res.error);
          return;
        }
        setStep(4);
      } finally {
        setIdentityCheckLoading(false);
      }
      return;
    }
    if (step < 5) {
      if (step === 4) {
        blockAutoHydrateRef.current = false;
      }
      setStep(step + 1);
    }
  };

  const showTrialOnSummary =
    !trialCheckoutUiDisabled &&
    !isCheckoutUpgrade &&
    !resumePaymentOnly &&
    !isResumeMode &&
    !isRenewMode &&
    !seatAddonBillingContextActive &&
    plan != null &&
    planHasCheckoutTrial(plan);

  const handleStartTrial = async () => {
    if (!plan) return;
    if (!validateStep2()) return;
    const pwd = (password || checkoutPasswordRef.current || '').trim();
    if (pwd.length < 6) {
      toast.error('Informe a senha do administrador (mínimo 6 caracteres) para continuar no trial.');
      setStep(3);
      return;
    }
    setLoading(true);
    try {
      const docDigits = billingCpf.replace(/\D/g, '');
      const existingTenantId = result?.tenant_id?.trim() || undefined;
      const body = withMarketingAttribution({
        plan_id: plan.id,
        billing_interval: billingInterval,
        company_name: company.company_name.trim(),
        email: company.email.trim(),
        responsible_name: company.responsible_name.trim(),
        password: pwd,
        whatsapp: adminWhatsapp.trim(),
        ...(existingTenantId ? { tenant_id: existingTenantId } : {}),
        ...(isCustom ? { users_count: usersCount } : {}),
        ...(docDigits ? { cpf_cnpj: docDigits } : {}),
        ...(company.phone?.trim() ? { phone: company.phone.trim() } : {}),
        ...checkoutWorkspaceModulesBody(),
      });

      const res = await apiClient.post<TrialSignupResponse>('/api/plan-purchase/complete-signup-trial', body);
      if (res.error) {
        toastFromPlanPurchaseCode(res.code, res.error);
        if (
          res.code === 'EMAIL_ALREADY_REGISTERED_USE_LOGIN' ||
          res.code === 'WHATSAPP_ALREADY_REGISTERED_USE_LOGIN'
        ) {
          setStep(3);
        }
        return;
      }
      if (res.data?.token && res.data.user) {
        await setTokenAndUser(res.data.token, {
          ...res.data.user,
          registration_complete: true,
        });
        await refreshUser();
        await flushPendingCompanyLogo();
        persistCheckout(null);
        setResult(null);
        toast.success(`Bem-vindo! Seu trial de ${effectiveCheckoutTrialDays(plan)} dias começou.`);
        navigateToSignupSuccess(navigate, '/dashboard');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 5 && resumePaymentOnly) {
      navigate(isRenewMode ? '/meu-plano' : '/dashboard', { replace: true });
      return;
    }
    if (seatAddonFlowActive && step === 5 && !paymentConfirmed) {
      navigate('/meu-plano', { replace: true });
      return;
    }
    if (seatAddonFlowActive && step === 4) {
      navigate('/meu-plano', { replace: true });
      return;
    }
    if (step === 1) {
      navigate('/landing');
      return;
    }
    if (step === 2 && enteredWithPlanFromContext) {
      setPlan(null);
      setStep(1);
      setEnteredWithPlanFromContext(false);
      persistCheckout(null);
      navigate('/checkout', { replace: true, state: undefined });
      return;
    }
    if (step === 2 && !enteredWithPlanFromContext) {
      setStep(1);
      return;
    }
    if (isCheckoutUpgrade && step === 4) {
      setStep(showModulesInCheckout ? CHECKOUT_MODULES_STEP : 2);
      return;
    }
    if (isCheckoutUpgrade && step === 3) {
      setStep(2);
      return;
    }
    if (step === CHECKOUT_MODULES_STEP) {
      setStep(2);
      return;
    }
    if (step === 3 && showModulesInCheckout) {
      setStep(CHECKOUT_MODULES_STEP);
      return;
    }
    if (step > 1) setStep(step - 1);
  };

  const hasChargeReady = Boolean(result?.billing_id);

  /**
   * seat_addon: preview fresco como fonte de verdade antes de qualquer ação que conclui/concretiza pagamento
   * (troca de método via plan-purchase, cartão). Cobrança existente deve bater com o pró-rata atual (±2 centavos).
   */
  const ensureFreshSeatAddonPreviewBeforePay = useCallback(async (): Promise<boolean> => {
    const additional =
      seatAddonQuote?.additional_seats ?? result?.seat_addon_additional_seats ?? null;
    if (additional == null || additional < 1) {
      toast.error(
        'Não foi possível identificar a quantidade de assentos desta cobrança. Volte ao Meu plano e inicie o fluxo novamente.'
      );
      return false;
    }
    const res = await apiClient.post<SeatAddonPreviewResponse>('/api/me/tenant/seat-addon/preview', {
      additional_seats: additional,
    });
    if (res.error || !res.data) {
      toast.error(res.error ?? 'Não foi possível recalcular o valor proporcional. Tente novamente.');
      return false;
    }
    const quote = seatAddonPreviewToQuote(res.data);
    setSeatAddonQuote(quote);
    if (result?.billing_id && Math.abs(quote.amount_cents_now - result.amount_cents) > 2) {
      toast.error(
        'O valor proporcional mudou em relação a esta cobrança. Volte ao Meu plano e gere novamente a cobrança de assentos.'
      );
      return false;
    }
    return true;
  }, [seatAddonQuote?.additional_seats, result?.seat_addon_additional_seats, result?.amount_cents, result?.billing_id]);

  const handleSeatAddonGoToPayment = useCallback(async () => {
    blockAutoHydrateRef.current = false;
    setSeatAddonPayPrimingLoading(true);
    try {
      const ok = await ensureFreshSeatAddonPreviewBeforePay();
      if (!ok) return;
      setStep(5);
    } finally {
      setSeatAddonPayPrimingLoading(false);
    }
  }, [ensureFreshSeatAddonPreviewBeforePay]);

  /**
   * Prepara cobrança (reuso ou POST). Antes da primeira cobrança, o usuário escolhe o método e confirma em
   * "Gerar cobrança"; depois que existe `billing_id`, trocar o método dispara nova preparação aqui.
   */
  const runPlanPayment = async (method: PlanPurchasePm) => {
    if (!plan || loading) return;
    if (seatAddonFlowActive && !hasChargeReady) {
      toast.error('Aguarde a cobrança de assentos carregar ou volte ao Meu plano e tente novamente.');
      return;
    }
    setCpfCnpjError('');
    const docDigits = billingCpf.replace(/\D/g, '');
    if (!stripeCurrency && method === 'PIX' && !isValidCpfOrCnpj(docDigits)) {
      setCpfCnpjError('Informe um CPF ou CNPJ válido para pagamento PIX.');
      toastFromPlanPurchaseCode('CPF_CNPJ_REQUIRED_FOR_PAYMENT_METHOD', 'CPF/CNPJ inválido.');
      return;
    }

    const pmOnResult = normalizePlanPurchasePaymentMethod(result?.payment_method);
    if (
      hasChargeReady &&
      method === paymentMethod &&
      result &&
      (!pmOnResult || pmOnResult === method) &&
      hasRenderablePayloadForMethod(result, method)
    ) {
      return;
    }

    /**
     * seat_addon: nunca chama POST /api/plan-purchase ao trocar método — isso recalculava valor cheio do plano.
     * Usa prepare na fatura existente (valor pró-rata já na linha).
     */
    if (seatAddonFlowActive) {
      const ok = await ensureFreshSeatAddonPreviewBeforePay();
      if (!ok) return;
      blockAutoHydrateRef.current = false;
      setPaymentMethod(method);
      setLoading(true);
      try {
        const prep = await apiClient.post<PurchaseResult>('/api/me/tenant/plan-checkout-prepare-payment', {
          billing_id: result!.billing_id,
          payment_method: method,
        });
        if (prep.error) {
          toastFromPlanPurchaseCode(prep.code, prep.error);
          if (prep.field === 'cpf_cnpj') {
            setCpfCnpjError(prep.error);
            setStep(5);
          }
          return;
        }
        if (prep.data) {
          setResult((prev) => ({
            ...prep.data,
            tenant_id: prep.data.tenant_id || user?.tenant_id || '',
            billing_reason: prep.data.billing_reason ?? prev?.billing_reason,
            seat_addon_additional_seats:
              prep.data.seat_addon_additional_seats ?? prev?.seat_addon_additional_seats,
          }));
          toast.success('Pagamento preparado. Siga as instruções abaixo.');
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    blockAutoHydrateRef.current = false;
    setPaymentMethod(method);

    if (!isCheckoutUpgrade) {
      checkoutPasswordRef.current = password;
    }

    setLoading(true);
    const existingTenantId = result?.tenant_id?.trim() || undefined;
    const body = withMarketingAttribution({
      plan_id: plan.id,
      billing_interval: billingInterval,
      payment_method: stripeCurrency ? 'CREDIT_CARD' : method,
      ...(stripeCurrency ? { currency: stripeCurrency } : {}),
      ...(isCustom ? { users_count: usersCount } : {}),
      /** Reuso após 1ª cobrança (troca PIX↔cartão↔boleto) — evita EMAIL_ALREADY_REGISTERED. */
      ...(existingTenantId ? { tenant_id: existingTenantId } : {}),
      ...(!isCheckoutUpgrade
        ? {
            company_name: company.company_name.trim(),
            email: company.email.trim(),
            responsible_name: company.responsible_name.trim(),
            cpf_cnpj: docDigits,
            /** Senha só na 1ª criação; reuso de tenant não precisa reenviar. */
            ...(!existingTenantId ? { password } : {}),
            whatsapp: adminWhatsapp.trim(),
            ...(company.phone?.trim() ? { phone: company.phone.trim() } : {}),
            ...checkoutWorkspaceModulesBody(),
          }
        : {
            ...(company.company_name?.trim() ? { company_name: company.company_name.trim() } : {}),
            ...(company.email?.trim() ? { email: company.email.trim() } : {}),
            ...(company.responsible_name?.trim() ? { responsible_name: company.responsible_name.trim() } : {}),
            ...(docDigits ? { cpf_cnpj: docDigits } : {}),
            ...(company.phone?.trim() ? { phone: company.phone.trim() } : {}),
            ...checkoutWorkspaceModulesBody(),
          }),
    });

    const res = await apiClient.post<PurchaseResult>('/api/plan-purchase', body);
    setLoading(false);
    if (res.error) {
      toastFromPlanPurchaseCode(res.code, res.error);
      if (res.field === 'cpf_cnpj') {
        setCpfCnpjError(res.error);
        setStep(5);
      }
      /**
       * Só volta ao cadastro se ainda não há tenant nesta sessão.
       * Com tenant_id já criado, o erro de e-mail é inconsistente — permanece no pagamento.
       */
      if (
        !existingTenantId &&
        (res.code === 'EMAIL_ALREADY_REGISTERED_USE_LOGIN' ||
          res.code === 'WHATSAPP_ALREADY_REGISTERED_USE_LOGIN')
      ) {
        setStep(3);
      }
      return;
    }
    if (res.data) {
      if (res.data.checkout_url) {
        window.location.assign(res.data.checkout_url);
        return;
      }
      setResult(res.data);
      toast.success('Pagamento preparado. Siga as instruções abaixo.');
    }
  };

  const handlePlanPayWithCard = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!result?.billing_id || payingPlanCard) return;
      if (!result.inline_pay_token && !user?.tenant_id) {
        toast.error('Atualize a página e gere a cobrança novamente para liberar o pagamento com cartão.');
        return;
      }
      if (seatAddonFlowActive) {
        const ok = await ensureFreshSeatAddonPreviewBeforePay();
        if (!ok) return;
      }
      setPayingPlanCard(true);
      try {
        const idempotency_key = crypto.randomUUID();
        const body: Record<string, unknown> = {
          idempotency_key,
          credit_card: {
            holder_name: planCardForm.holder_name.trim(),
            number: planCardForm.number.replace(/\D/g, ''),
            expiry_month: planCardForm.expiry_month.replace(/\D/g, '').slice(0, 2).padStart(2, '0'),
            expiry_year: planCardForm.expiry_year.replace(/\D/g, '').slice(0, 4),
            cvv: planCardForm.cvv.trim(),
          },
          cardholder: {
            name: planCardForm.ch_name.trim(),
            email: planCardForm.ch_email.trim(),
            cpf_cnpj: planCardForm.ch_cpf_cnpj.replace(/\D/g, ''),
            postal_code: planCardForm.ch_postal_code.replace(/\D/g, ''),
            address_number: planCardForm.ch_address_number.trim(),
            phone: planCardForm.ch_phone.replace(/\D/g, ''),
            address_complement: planCardForm.ch_complement.trim() || null,
            mobile_phone: planCardForm.ch_mobile.replace(/\D/g, '') || null,
          },
        };
        if (result.inline_pay_token) {
          body.inline_pay_token = result.inline_pay_token;
        }
        const runFinalizeAfterPaid = async () => {
          if (paymentFinalizeStartedRef.current) return;
          paymentFinalizeStartedRef.current = true;
          if (pollingRef.current) clearInterval(pollingRef.current);
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          pollingRef.current = null;
          timeoutRef.current = null;
          await flushCheckoutSessionAfterPaid();
          persistCheckout(null);
          if (checkoutPasswordRef.current) {
            const email = company.email.trim();
            const pwd = checkoutPasswordRef.current;
            const path = await signIn(email, pwd);
            if (path !== '/login') {
              await flushPendingCompanyLogoRef.current();
              navigateToSignupSuccess(navigate, '/dashboard');
              return;
            }
            toast.error(i18n.t('login_after_pay', { ns: 'checkout' }));
            navigate('/login', { replace: true });
            return;
          }
          setPaymentConfirmed(true);
        };

        const res = await apiClient.post<{
          ok?: boolean;
          billing_status?: string;
          error?: string;
          code?: string;
        }>(`/api/billing/${result.billing_id}/pay-with-card`, body);

        if (res.error) {
          for (let i = 0; i < 4; i++) {
            if (i > 0) await new Promise((r) => setTimeout(r, 1200));
            const st = await apiClient.get<BillingStatusResponse>(
              `/api/billing/${result.billing_id}/status`
            );
            if (st.data?.status === 'paid') {
              toast.success('Pagamento confirmado!');
              await runFinalizeAfterPaid();
              return;
            }
          }
          toast.error(res.error);
          return;
        }

        if (res.data?.ok && res.data.billing_status === 'paid') {
          toast.success('Pagamento confirmado!');
          await runFinalizeAfterPaid();
          return;
        }
        if (res.data?.ok) {
          toast.success('Pagamento enviado. Aguardando confirmação…');
          const st = await apiClient.get<BillingStatusResponse>(`/api/billing/${result.billing_id}/status`);
          if (st.data?.status === 'paid') {
            toast.success('Pagamento confirmado!');
            await runFinalizeAfterPaid();
          }
        }
      } finally {
        setPayingPlanCard(false);
      }
    },
    [
      result,
      payingPlanCard,
      user?.tenant_id,
      planCardForm,
      signIn,
      navigate,
      company.email,
      flushCheckoutSessionAfterPaid,
      seatAddonFlowActive,
      ensureFreshSeatAddonPreviewBeforePay,
    ]
  );

  const visibleSteps = useMemo(() => {
    const raw = seatAddonBillingContextActive
      ? SEAT_ADDON_STEP_DEFS
      : STEP_DEFS.filter((s) => {
          if ((isResumeMode || (isRenewMode && resumePaymentOnly)) && s.id !== 5) return false;
          if (s.id === CHECKOUT_MODULES_STEP && !showModulesInCheckout) return false;
          if (s.id === 1 && skipPlanStep) return false;
          /** Upgrade logado: pula cadastro de administrador. */
          if (isCheckoutUpgrade && s.id === 3) return false;
          return true;
        });
    return raw.map((s) => ({ ...s, title: t(s.titleKey) }));
  }, [
    seatAddonBillingContextActive,
    isResumeMode,
    isRenewMode,
    resumePaymentOnly,
    skipPlanStep,
    isCheckoutUpgrade,
    showModulesInCheckout,
    t,
  ]);

  const displayStepIndex = (s: number) => {
    if (seatAddonBillingContextActive) {
      if (s === 4) return 0;
      if (s === 5) return 1;
      return 0;
    }
    if (isResumeMode || isRenewMode || resumePaymentOnly) {
      if (s <= 4) return 0;
      return s - 1;
    }
    if (!skipPlanStep) return s;
    return s <= 1 ? 1 : s - 1;
  };

  const renderPlanPicker = () => {
    const hasSelection = !!plan;
    const planCount = plansCatalog.length;
    const BENEFITS_PREVIEW = 4;

    const selectPlanFromRow = (p: PublicPlanRow) => {
      setPlan(mapPublicPlanRowToCheckout(p));
      setBillingInterval('monthly');
      setUsersCount(1);
      setPlanBenefitsOpen(false);
    };

    const benefits = Array.isArray(plan?.benefits) ? plan!.benefits : [];
    const visibleBenefits = planBenefitsOpen ? benefits : benefits.slice(0, BENEFITS_PREVIEW);
    const hasMoreBenefits = benefits.length > BENEFITS_PREVIEW;

    return (
      <div className="space-y-3">
        <div>
          {plansLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : plansCatalog.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('no_plans')}</p>
          ) : (
            <div
              className={cn(
                'flex w-full flex-col gap-2',
                planCount > 1 && 'lg:flex-row lg:items-stretch lg:gap-2'
              )}
            >
              {plansCatalog.map((p) => {
                const selected = plan?.id === p.id;
                const collapsed = hasSelection && !selected;
                const trialBadge = freeAccessDaysBadge(p.is_free, p.free_access_days);
                const previewCents = getCheckoutListPriceCents(p, {
                  usersCount: 1,
                  billingInterval: 'monthly',
                });
                const periodShort =
                  p.plan_type === 'custom' ? 'mês' : p.billing_interval === 'yearly' ? 'ano' : 'mês';
                const selectable = !selected;
                const rowTrial =
                  selected && plan ? freeAccessDaysBadge(plan.is_free, plan.free_access_days) : null;

                return (
                  <div
                    key={p.id}
                    role={selectable ? 'button' : undefined}
                    tabIndex={selectable ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (!selectable) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectPlanFromRow(p);
                      }
                    }}
                    onClick={() => {
                      if (!selected) selectPlanFromRow(p);
                    }}
                    className={cn(
                      'min-w-0 rounded-lg border-2 text-left transition-all duration-300 ease-out',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                      selected
                        ? 'border-primary bg-primary/[0.07] shadow-sm ring-1 ring-primary/20 lg:z-[1]'
                        : 'cursor-pointer border-border bg-card hover:border-primary/45',
                      collapsed &&
                        'lg:max-w-[min(22%,12rem)] lg:shrink-0 lg:basis-[min(22%,12rem)] lg:opacity-[0.88] hover:opacity-100',
                      !hasSelection && planCount === 1 && 'mx-auto w-full max-w-xl',
                      !hasSelection && planCount === 2 && 'w-full lg:flex-1',
                      !hasSelection && planCount >= 3 && 'w-full lg:min-w-[11rem] lg:flex-1',
                      hasSelection && selected && 'w-full lg:min-w-0 lg:max-w-[82%] lg:flex-[1_1_78%]',
                      hasSelection && selected && planCount > 1 && 'order-first lg:order-none'
                    )}
                  >
                    {collapsed ? (
                      <div className="flex flex-col gap-1 p-3 lg:px-2.5 lg:py-2.5">
                        <div className="text-sm font-semibold leading-snug text-foreground">{p.name}</div>
                        {trialBadge && (
                          <span className="w-fit rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-medium text-primary lg:hidden">
                            {trialBadge}
                          </span>
                        )}
                        <div className="text-sm font-bold tabular-nums text-primary">
                          {formatVitrinePriceLabel(previewCents)}
                          <span className="font-normal text-muted-foreground">/{periodShort}</span>
                        </div>
                      </div>
                    ) : selected && plan ? (
                      <div className="space-y-3 p-3 sm:p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-base font-semibold leading-tight text-foreground sm:text-lg">
                              {plan.name}
                            </h3>
                            {plan.description && (
                              <p className="mt-1 text-xs text-muted-foreground line-clamp-1 sm:text-sm sm:line-clamp-2">
                                {plan.description}
                              </p>
                            )}
                          </div>
                          {rowTrial ? (
                            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                              {rowTrial}
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xl font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
                          {formatVitrinePriceLabel(
                            getCheckoutListPriceCents(plan, { usersCount, billingInterval })
                          )}
                          <span className="text-base font-semibold text-muted-foreground"> /{periodLabel}</span>
                        </p>

                        <div className="grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-2 sm:gap-4">
                          <div>
                            <p className="mb-1 text-[11px] font-medium text-muted-foreground">{t('period')}</p>
                            {hasIntervalSelector ? (
                              <div className="flex max-w-[16rem] items-center gap-1">
                                <button
                                  type="button"
                                  aria-label="Intervalo anterior"
                                  onClick={() => {
                                    const prev = BILLING_INTERVALS[Math.max(0, intervalIdx - 1)];
                                    if (prev) setBillingInterval(prev.key);
                                  }}
                                  disabled={!canPrevInterval}
                                  className="rounded-md border border-border bg-muted/40 p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                                >
                                  <ChevronLeft className="h-4 w-4" />
                                </button>
                                <span className="min-w-[6.5rem] flex-1 text-center text-sm font-semibold">
                                  {intervalLabel}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Próximo intervalo"
                                  onClick={() => {
                                    const next =
                                      BILLING_INTERVALS[
                                        Math.min(BILLING_INTERVALS.length - 1, intervalIdx + 1)
                                      ];
                                    if (next) setBillingInterval(next.key);
                                  }}
                                  disabled={!canNextInterval}
                                  className="rounded-md border border-border bg-muted/40 p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                                >
                                  <ChevronRight className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-foreground">{intervalLabel}</p>
                            )}
                          </div>
                          <div>
                            <p className="mb-1 text-[11px] font-medium text-muted-foreground">{t('users')}</p>
                            {isCustom ? (
                              <div className="flex w-fit items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
                                <button
                                  type="button"
                                  aria-label="Menos um usuário"
                                  onClick={() => setUsersCount((c) => Math.max(1, c - 1))}
                                  disabled={usersCount <= 1}
                                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                                >
                                  <Minus className="h-4 w-4" />
                                </button>
                                <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">
                                  {usersCount}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Mais um usuário"
                                  onClick={() => setUsersCount((c) => c + 1)}
                                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-muted-foreground">{t('defined_by_plan')}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 sm:p-4">
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="text-sm font-semibold text-foreground sm:text-base">{p.name}</div>
                          {trialBadge && (
                            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                              {trialBadge}
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{p.description}</p>
                        )}
                        <p className="mt-2 text-lg font-bold text-primary">
                          {formatVitrinePriceLabel(previewCents)}
                          <span className="text-xs font-normal text-muted-foreground"> /{periodShort}</span>
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {plan && (
          <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2.5 sm:px-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                O que inclui
              </p>
              {hasMoreBenefits ? (
                <button
                  type="button"
                  onClick={() => setPlanBenefitsOpen((o) => !o)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  aria-expanded={planBenefitsOpen}
                >
                  {planBenefitsOpen ? 'Ocultar' : `Ver todos (${benefits.length})`}
                  <ChevronDown
                    className={cn('h-3.5 w-3.5 transition-transform', planBenefitsOpen && 'rotate-180')}
                  />
                </button>
              ) : null}
            </div>
            {benefits.length > 0 ? (
              <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-1.5 p-0 sm:grid-cols-2">
                {visibleBenefits.map((b, i) => {
                  const IconC = b.icon ? BENEFIT_ICON_MAP[b.icon] ?? Check : Check;
                  return (
                    <li key={i} className="flex items-start gap-2 text-xs text-foreground sm:text-sm">
                      <IconC className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="leading-snug">{b.label}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Detalhes do plano seguem no contrato e no pós-contratação.
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderCompanyStep = () => {
    if (authLoading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span>{t('checking_session')}</span>
        </div>
      );
    }

    if (isCheckoutUpgrade) {
      return (
        <form
          id="checkout-company-form"
          onSubmit={async (e) => {
            e.preventDefault();
            await handleNext();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="phone">{t('phone_optional')}</Label>
            <Input
              id="phone"
              value={company.phone}
              onChange={(e) => setCompany((c) => ({ ...c, phone: formatPhoneBrDigits(e.target.value) }))}
              placeholder="(11) 99999-9999"
              inputMode="tel"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Conta já autenticada — avance para o resumo e pagamento.
          </p>
        </form>
      );
    }

    return (
      <form
        id="checkout-company-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await handleNext();
        }}
        className="space-y-3 sm:space-y-4"
      >
        <div className="space-y-1">
          <Label htmlFor="company_name" className="text-sm text-muted-foreground">
            Nome da empresa *
          </Label>
          <Input
            id="company_name"
            value={company.company_name}
            onChange={(e) => setCompany((c) => ({ ...c, company_name: e.target.value }))}
            placeholder="Razão social ou nome fantasia"
            required
            autoComplete="organization"
            className="h-10 sm:h-11"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm text-muted-foreground">{t('logos_optional')}</Label>
          <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:gap-3">
            <div className="min-w-0 space-y-1">
              <Label className="text-xs text-muted-foreground sm:text-sm">{t('logo_dark')}</Label>
              <CompanyLogoUpload
                logoUrl={logoDarkPreview}
                uploading={uploadingLogo === 'dark' || uploadingLogo === 'flush'}
                acceptedTypes={['image/png', 'image/jpeg', 'image/jpg', 'image/webp']}
                onUpload={(file) => handleCompanyLogoPick(file, 'dark')}
                compact
              />
              {logoDarkPreview ? (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  onClick={() => handleCompanyLogoPick(null, 'dark')}
                >
                  Remover
                </button>
              ) : null}
            </div>
            <div className="min-w-0 space-y-1">
              <Label className="text-xs text-muted-foreground sm:text-sm">{t('logo_light')}</Label>
              <CompanyLogoUpload
                logoUrl={logoLightPreview}
                uploading={uploadingLogo === 'light' || uploadingLogo === 'flush'}
                acceptedTypes={['image/png', 'image/jpeg', 'image/jpg', 'image/webp']}
                onUpload={(file) => handleCompanyLogoPick(file, 'light')}
                surface="light"
                compact
              />
              {logoLightPreview ? (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  onClick={() => handleCompanyLogoPick(null, 'light')}
                >
                  Remover
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </form>
    );
  };

  const renderAdminStep = () => {
    if (authLoading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span>{t('checking_session')}</span>
        </div>
      );
    }

    return (
      <CheckoutAdminCard
        name={company.responsible_name}
        email={company.email}
        whatsapp={adminWhatsapp}
        password={password}
        passwordConfirm={passwordConfirm}
        photoUrl={adminAvatarPreview}
        onName={(value) => setCompany((c) => ({ ...c, responsible_name: value }))}
        onEmail={(value) => setCompany((c) => ({ ...c, email: value }))}
        onWhatsapp={(value) => setAdminWhatsapp(formatPhoneBrDigits(value))}
        onPassword={setPassword}
        onPasswordConfirm={setPasswordConfirm}
        onPhoto={handleAdminPhotoPick}
        onSubmit={handleNext}
      />
    );
  };

  const renderSummary = () => {
    if (seatAddonBillingContextActive) {
      if (seatAddonQuote) {
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground sm:text-sm">
              Valor de hoje é pró-rata dos dias restantes; na renovação vale o novo total.
            </p>
            <div className="space-y-1.5 rounded-lg border bg-muted/20 px-3 py-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('plan')}</span>
                <span className="font-medium text-right">{plan?.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('seats')}</span>
                <span className="font-medium">
                  {seatAddonQuote.current_contracted} → {seatAddonQuote.new_total} (+
                  {seatAddonQuote.additional_seats})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('days_left')}</span>
                <span className="font-medium">{seatAddonQuote.remaining_period_days}</span>
              </div>
              <div className="mt-1.5 flex justify-between gap-2 border-t pt-2">
                <span className="text-muted-foreground">{t('due_now')}</span>
                <span className="text-base font-semibold">
                  {formatPrice(seatAddonQuote.amount_cents_now)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{t('next_cycles')}</span>
                <span className="font-medium">
                  {formatPrice(seatAddonQuote.new_recurring_period_cents)}
                </span>
              </div>
              <p className="pt-0.5 text-[11px] text-muted-foreground">
                Ciclo: {seatAddonQuote.period_start} → {seatAddonQuote.period_end}
              </p>
            </div>
          </div>
        );
      }
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <span dangerouslySetInnerHTML={{ __html: t('seat_addon_note') }} />
          </p>
          {result ? (
            <p className="text-sm font-medium">Valor: {formatPrice(result.amount_cents)}</p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando cobrança…
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="space-y-1.5 rounded-lg border bg-muted/20 px-3 py-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">{t('plan')}</span>
            <span className="font-medium text-right">{plan?.name}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">{t('interval')}</span>
            <span className="font-medium text-right">{intervalLabel}</span>
          </div>
          {isCustom && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">{t('users')}</span>
              <span className="font-medium text-right">{usersCount}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">{t('company')}</span>
            <span className="max-w-[65%] truncate text-right font-medium" title={company.company_name}>
              {company.company_name || '—'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">{t('admin')}</span>
            <span
              className="max-w-[65%] truncate text-right font-medium"
              title={company.responsible_name}
            >
              {company.responsible_name || '—'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">{t('email_label')}</span>
            <span className="max-w-[65%] break-all text-right font-medium">{company.email || '—'}</span>
          </div>
          {!isCheckoutUpgrade && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">{t('whatsapp')}</span>
              <span className="font-medium text-right">{adminWhatsapp || '—'}</span>
            </div>
          )}
          <div className="mt-1.5 flex justify-between gap-2 border-t pt-2 text-base font-semibold">
            <span>{t('total')}</span>
            <span>{formatPrice(amountCents)}</span>
          </div>
        </div>

        {showTrialOnSummary && plan && (
          <div className="rounded-xl border border-primary/40 bg-primary/[0.08] p-3 sm:p-4">
            <p className="mb-2.5 text-center text-xs leading-snug text-muted-foreground sm:text-sm">
              Avaliação de{' '}
              <strong className="text-foreground">{effectiveCheckoutTrialDays(plan)} dias</strong> sem
              cobrança agora.
            </p>
            <Button
              type="button"
              size="lg"
              disabled={loading}
              onClick={() => void handleStartTrial()}
              className={cn(
                'h-11 w-full text-sm font-bold sm:h-12 sm:text-base',
                'bg-gradient-to-r from-primary to-[hsl(220_88%_48%)] text-primary-foreground hover:opacity-[0.96]'
              )}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Abrindo trial…
                </>
              ) : (
                <>
                  <Gift className="mr-2 h-4 w-4 shrink-0" />
                  Testar {effectiveCheckoutTrialDays(plan)} dias grátis
                </>
              )}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Sem cobrança neste passo · você escolhe quando pagar
            </p>
          </div>
        )}
      </div>
    );
  };

  const renderPayment = () => {
    const payTrialBadge = plan ? freeAccessDaysBadge(plan.is_free, plan.free_access_days) : null;
    const billingDocDigits = billingCpf.replace(/\D/g, '');
    const resumeBillingDocLocked =
      (resumePaymentOnly || seatAddonBillingContextActive) &&
      !resumeBillingDocUnlocked &&
      billingDocDigits.length > 0 &&
      isValidCpfOrCnpj(billingDocDigits);
    const methodLocked = loading || paymentConfirmed;
    const displayPm = effectivePaymentDisplayMethod(result, paymentMethod);
    const displayAmountCents = seatAddonBillingContextActive
      ? (seatAddonPayNowCents ?? result?.amount_cents ?? 0)
      : (result?.amount_cents ?? seatAddonQuote?.amount_cents_now ?? amountCents);
    const accountLabel = company.company_name?.trim() || company.email?.trim() || null;

    return (
      <div className="space-y-3">
        {/* Resumo financeiro único */}
        {plan && (
          <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-semibold text-foreground">
                  {seatAddonBillingContextActive ? 'Assentos adicionais' : plan.name}
                </span>
                {!seatAddonBillingContextActive && payTrialBadge ? (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                    {payTrialBadge}
                  </span>
                ) : null}
              </div>
              <span className="shrink-0 text-base font-semibold tabular-nums text-foreground">
                {formatPrice(displayAmountCents)}
                {!seatAddonBillingContextActive ? (
                  <span className="text-xs font-normal text-muted-foreground"> / {periodLabel}</span>
                ) : null}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {seatAddonBillingContextActive ? (
                seatAddonQuote ? (
                  <>
                    Pró-rata · renovação {formatPrice(seatAddonQuote.new_recurring_period_cents)} (
                    {seatAddonQuote.new_total} assentos)
                    {accountLabel ? ` · ${accountLabel}` : null}
                  </>
                ) : (
                  'Carregando valor proporcional…'
                )
              ) : (
                <>
                  {isCustom
                    ? `${intervalLabel}${usersCount > 0 ? ` · ${usersCount} usuário${usersCount !== 1 ? 's' : ''}` : ''}`
                    : intervalLabel}
                  {accountLabel ? ` · ${accountLabel}` : null}
                </>
              )}
            </p>
          </div>
        )}

        {!paymentConfirmed && (
          <div className="space-y-2">
            {!seatAddonBillingContextActive && !stripeCurrency && pixAutomatic?.available ? (
              <div className="rounded-md border border-border/50 px-2 py-1.5">
                <PixAutomaticConsentSwitch
                  state={{
                    available: true,
                    switch_on: pixSwitchOn,
                    status: pixAutomatic.status,
                    has_active: pixAutomatic.has_active,
                  }}
                  disabled={pixAutoEnabling || paymentConfirmed || methodLocked}
                  onToggle={async (nextOn) => {
                    if (nextOn) {
                      setPixAutoUserOptedOff(false);
                      const res = await enableMyPixAutomatic(result?.billing_id ?? null);
                      if (res.error) {
                        if (res.code === 'needs_open_billing') {
                          toast.message('Gere a cobrança do plano antes de autorizar o Pix Automático.');
                        } else if (String(res.error).includes('404')) {
                          toast.error(
                            'Não foi possível ativar o Pix Automático agora. Você pode pagar esta fatura normalmente.'
                          );
                        } else {
                          toast.error(res.error);
                        }
                        return;
                      }
                      toast.success('Pix Automático preparado — use o PIX para autorizar.');
                      setPaymentMethod('PIX');
                      const pref = await getMyPixAutomatic();
                      if (pref.data?.pix_automatic) setPixAutomatic(pref.data.pix_automatic);
                      const qrImage = res.data.pix_qr_code ?? pref.data?.pix_automatic?.qr_image ?? null;
                      const qrPayload =
                        res.data.pix_copy_paste ?? pref.data?.pix_automatic?.qr_payload ?? null;
                      if (qrImage || qrPayload) {
                        setResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                payment_method: 'PIX',
                                pix_qr_code: qrImage ?? prev.pix_qr_code,
                                pix_copy_paste: qrPayload ?? prev.pix_copy_paste,
                              }
                            : prev
                        );
                      }
                    } else {
                      setPixAutoUserOptedOff(true);
                      const res = await disableMyPixAutomatic(result?.billing_id ?? null);
                      if (res.error) {
                        toast.error(res.error);
                        return;
                      }
                      toast.success('Pix Automático desligado para as próximas cobranças.');
                      if (res.data?.pix_automatic) setPixAutomatic(res.data.pix_automatic);
                      if (res.data?.pix_copy_paste || res.data?.pix_qr_code) {
                        setResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                payment_method: 'PIX',
                                pix_qr_code: res.data!.pix_qr_code ?? prev.pix_qr_code,
                                pix_copy_paste: res.data!.pix_copy_paste ?? prev.pix_copy_paste,
                              }
                            : prev
                        );
                      } else if (result?.billing_id) {
                        void runPlanPayment('PIX');
                      }
                    }
                  }}
                />
              </div>
            ) : null}

            <div>
              {stripeCurrency && !seatAddonBillingContextActive ? (
                <p className="text-sm text-muted-foreground">
                  Pagamento em {stripeCurrency} no cartão, pela Stripe. PIX e boleto ficam disponíveis só em real.
                </p>
              ) : (
                <>
              <Label className="text-xs font-medium sm:text-sm">{t('pay_method')}</Label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:gap-2">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = pm.icon;
                  const isSelected = paymentMethod === pm.value;
                  const busy = loading && hasChargeReady && isSelected;
                  return (
                    <button
                      key={pm.value}
                      type="button"
                      disabled={methodLocked}
                      title={pm.description}
                      onClick={() =>
                        hasChargeReady ? void runPlanPayment(pm.value) : setPaymentMethod(pm.value)
                      }
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-lg border-2 px-1.5 py-2 text-center transition-colors disabled:opacity-60 sm:flex-row sm:justify-center sm:gap-2 sm:px-3 sm:py-2.5',
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card hover:border-primary/50 hover:bg-muted/50'
                      )}
                    >
                      {busy ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <Icon className="h-5 w-5 shrink-0" />
                      )}
                      <span className="text-[11px] font-semibold leading-tight sm:text-sm">{pm.label}</span>
                      <span className="sr-only">{pm.description}</span>
                    </button>
                  );
                })}
              </div>
              {hasChargeReady ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Troque o método se precisar — geramos ou reutilizamos a cobrança.
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  <span dangerouslySetInnerHTML={{ __html: t('choose_method') }} />
                </p>
              )}
                </>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3 rounded-lg border border-border/60 bg-card/50 p-3 sm:p-4">
          {!paymentConfirmed && !hasChargeReady && (
            <div>
              <Label htmlFor="billing_cpf_cnpj">
                CPF ou CNPJ
                {paymentMethod === 'PIX' ? ' *' : ''}
              </Label>
              {resumeBillingDocLocked && (
                <p className="mb-1 text-[11px] text-muted-foreground">
                  Documento da conta. Use “Alterar” só se precisar corrigir.
                </p>
              )}
              <Input
                id="billing_cpf_cnpj"
                value={billingCpf}
                readOnly={resumeBillingDocLocked}
                onChange={(e) => {
                  if (resumeBillingDocLocked) return;
                  setCpfCnpjError('');
                  setBillingCpf(formatCpfCnpjDigits(e.target.value));
                }}
                placeholder="000.000.000-00 ou 00.000.000/0000-00"
                autoComplete="off"
                inputMode="numeric"
                aria-invalid={!!cpfCnpjError}
                className={
                  cpfCnpjError
                    ? 'border-destructive'
                    : resumeBillingDocLocked
                      ? 'bg-muted/50 text-muted-foreground'
                      : undefined
                }
              />
              {resumeBillingDocLocked && (
                <Button
                  type="button"
                  variant="link"
                  className="mt-0.5 h-auto p-0 text-xs"
                  onClick={() => setResumeBillingDocUnlocked(true)}
                >
                  Alterar documento
                </Button>
              )}
              {cpfCnpjError ? (
                <p className="mt-1 text-sm text-destructive" role="alert">
                  {cpfCnpjError}
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-muted-foreground">{t('pix_cpf_required')}</p>
              )}
            </div>
          )}

          {loading && result && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              Atualizando dados de pagamento…
            </p>
          )}

          {paymentConfirmed && plan && (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <div className="rounded-full bg-green-500/20 p-3">
                <Check className="h-10 w-10 text-green-600" />
              </div>
              <div>
                <p className="text-base font-semibold text-foreground">{t('paid_title')}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{t('paid_body')}</p>
              </div>
            </div>
          )}

          {!paymentConfirmed &&
            result &&
            plan &&
            displayPm === 'PIX' &&
            hasRenderablePayloadForMethod(result, 'PIX') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200 sm:text-sm">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
                  <span className="font-medium">{t('pix_waiting')}</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start sm:gap-4">
                  {result.pix_qr_code ? (
                    <button
                      type="button"
                      onClick={() => setPixQrEnlarged(true)}
                      className="group relative mx-auto w-fit rounded-lg border bg-white p-2 dark:bg-muted/30 sm:mx-0"
                      aria-label="Ampliar QR Code PIX"
                    >
                      <img
                        src={result.pix_qr_code}
                        alt="QR Code PIX"
                        className="h-40 w-40 object-contain sm:h-[10.5rem] sm:w-[10.5rem]"
                      />
                      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm">
                        <ZoomIn className="h-3 w-3" aria-hidden />
                        Ampliar
                      </span>
                    </button>
                  ) : null}
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-medium text-foreground sm:text-sm">
                      {seatAddonBillingContextActive ? (
                        <>
                          {formatPrice(result.amount_cents)} — proporcional neste ciclo
                        </>
                      ) : (
                        <>
                          {formatPrice(result.amount_cents)} / {periodLabel}
                        </>
                      )}
                    </p>
                    {result.pix_copy_paste ? (
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">{t('pix_copy')}</Label>
                        <div className="flex gap-2">
                          <Input
                            readOnly
                            value={result.pix_copy_paste}
                            className="h-9 font-mono text-[11px]"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-9 w-9 shrink-0"
                            onClick={() => copyToClipboard(result.pix_copy_paste!)}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    <p className="text-[11px] text-muted-foreground">
                      Após o pagamento o acesso é liberado automaticamente.
                    </p>
                  </div>
                </div>
              </div>
            )}

          {!paymentConfirmed &&
            result &&
            plan &&
            displayPm === 'BOLETO' &&
            hasRenderablePayloadForMethod(result, 'BOLETO') && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                  <span className="font-medium">{t('boleto_waiting')}</span>
                </div>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {seatAddonBillingContextActive ? (
                    <>
                      {formatPrice(result.amount_cents)} pró-rata · Fatura{' '}
                      {result.invoice_number ?? result.billing_id}
                    </>
                  ) : (
                    <>
                      Fatura <strong>{result.invoice_number ?? result.billing_id}</strong> —{' '}
                      {formatPrice(result.amount_cents)}
                    </>
                  )}
                </p>
                {result.bank_slip_digitable_line?.trim() && (
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">{t('boleto_line')}</Label>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={result.bank_slip_digitable_line}
                        className="h-9 font-mono text-[11px]"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 shrink-0"
                        onClick={() => copyToClipboard(result.bank_slip_digitable_line!)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {result.bank_slip_url && (
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" asChild>
                      <a href={result.bank_slip_url} target="_blank" rel="noopener noreferrer">
                        PDF do boleto
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                  {result.invoice_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 text-xs text-muted-foreground"
                      asChild
                    >
                      <a href={result.invoice_url} target="_blank" rel="noopener noreferrer">
                        Abrir fatura
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            )}

          {!paymentConfirmed &&
            result &&
            plan &&
            displayPm === 'CREDIT_CARD' &&
            hasRenderablePayloadForMethod(result, 'CREDIT_CARD') && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {seatAddonBillingContextActive ? (
                    <>
                      {formatPrice(result.amount_cents)} pró-rata · Fatura{' '}
                      {result.invoice_number ?? result.billing_id}
                    </>
                  ) : (
                    <>
                      Fatura <strong>{result.invoice_number ?? result.billing_id}</strong> —{' '}
                      {formatPrice(result.amount_cents)}
                    </>
                  )}
                </p>
                <p className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                  Preencha o cartão abaixo (mesmo fluxo seguro das faturas).
                </p>
                <InlineCreditCardPaymentForm
                  fieldIdPrefix="plan_checkout_"
                  form={planCardForm}
                  setForm={setPlanCardForm}
                  onSubmit={handlePlanPayWithCard}
                  paying={payingPlanCard}
                  emphasizeSubmit
                  showHostedCheckoutFallback={false}
                />
              </div>
            )}
        </div>
      </div>
    );
  };

  const currentStepTitle =
    step === 5 && paymentConfirmed
      ? 'Pagamento confirmado'
      : seatAddonBillingContextActive && step === 4
        ? 'Resumo — assentos adicionais'
        : STEP_DEFS.find((s) => s.id === step)
          ? t(STEP_DEFS.find((s) => s.id === step)!.titleKey)
          : '';
  const checkoutDisplayPm = effectivePaymentDisplayMethod(result, paymentMethod);
  /** Bloqueia passos 1–3 até sessão + checkout-context concluírem (evita disputa com fluxo normal). */
  const showResumeBlockingLoader =
    (isResumeMode || isRenewMode) &&
    !resumeContextError &&
    (authLoading || resumeContextLoading || !resumePaymentOnly);

  const hubContextError = !!(resumeContextError && (isResumeMode || isRenewMode));

  const currentStepDesc = showResumeBlockingLoader
    ? ''
    : hubContextError
      ? ''
      : isResumeMode || (isRenewMode && resumePaymentOnly)
        ? paymentConfirmed
          ? 'Pagamento confirmado.'
          : result && checkoutDisplayPm === 'PIX' && (result.pix_qr_code || result.pix_copy_paste)
            ? 'Aguardando confirmação do PIX.'
            : 'Conclua o pagamento da sua conta.'
          : step === 1
          ? t('step1_desc')
            : step === 2
            ? isCheckoutUpgrade
              ? 'Confirme o telefone (opcional) e continue.'
              : 'Nome da empresa e logos opcionais (claro/escuro).'
            : step === CHECKOUT_MODULES_STEP
              ? 'O painel mostra só o que estiver ligado. Dá para mudar depois em Configurações.'
              : step === 3
              ? 'Dados de acesso do administrador.'
              : step === 4
                ? seatAddonBillingContextActive
                  ? 'Confira os valores antes de pagar.'
                  : 'Confira antes de pagar.'
                : step === 5
                  ? paymentConfirmed
                    ? 'Pagamento confirmado.'
                    : result && checkoutDisplayPm === 'PIX' && (result.pix_qr_code || result.pix_copy_paste)
                      ? 'Aguardando confirmação do PIX.'
                      : 'Escolha o método e conclua o pagamento.'
                  : '';

  const shellTitle = isResumeMode
    ? t('shell_resume')
    : isRenewMode
      ? t('shell_renew')
      : seatAddonBillingContextActive
        ? t('shell_seats')
        : plan
          ? t('shell_named', { name: plan.name })
          : t('shell_pick');

  const stepperActiveIndex = Math.max(
    0,
    visibleSteps.findIndex((s) => displayStepIndex(s.id) === displayStepIndex(step))
  );

  const billingDocDigitsForPay = billingCpf.replace(/\D/g, '');
  const canGenerateCharge =
    step === 5 &&
    !hasChargeReady &&
    !paymentConfirmed &&
    (paymentMethod !== 'PIX' || isValidCpfOrCnpj(billingDocDigitsForPay));

  const waitingPixPayload =
    step === 5 &&
    !paymentConfirmed &&
    !!result &&
    checkoutDisplayPm === 'PIX' &&
    hasRenderablePayloadForMethod(result, 'PIX');

  const waitingBoletoPayload =
    step === 5 &&
    !paymentConfirmed &&
    !!result &&
    checkoutDisplayPm === 'BOLETO' &&
    hasRenderablePayloadForMethod(result, 'BOLETO');

  const hideShellFooter = showResumeBlockingLoader || !!hubContextError || paymentConfirmed;

  const renderFooterActions = () => {
    const backBtn = (
      <Button
        type="button"
        variant="outline"
        onClick={handleBack}
        disabled={loading || identityCheckLoading || plansLoading}
      >
        {t('back')}
      </Button>
    );

    if (step === 1) {
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {backBtn}
          <Button type="button" onClick={() => void handleNext()} disabled={!plan || plansLoading} className="motion-safe:active:scale-[0.98]">
            {t('next')}
          </Button>
        </div>
      );
    }

    if (step === 2) {
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {backBtn}
          <Button type="submit" form="checkout-company-form" disabled={authLoading}>
            {t('next')}
          </Button>
        </div>
      );
    }

    if (step === CHECKOUT_MODULES_STEP) {
      const goToNext = (useAll: boolean) => {
        if (useAll || checkoutModulesLoadFailed) {
          setCheckoutModulesUseAll(true);
          setCheckoutModuleEnabled(Object.fromEntries(checkoutModules.map((card) => [card.key, true])));
        } else {
          setCheckoutModulesUseAll(false);
        }
        setStep(isCheckoutUpgrade ? 4 : 3);
      };
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {backBtn}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => goToNext(true)} disabled={checkoutModulesLoading}>
              Pular
            </Button>
            <Button type="button" variant="outline" onClick={() => goToNext(true)} disabled={checkoutModulesLoading}>
              Usar tudo do plano
            </Button>
            <Button type="button" onClick={() => goToNext(false)} disabled={checkoutModulesLoading}>
              {t('next')}
            </Button>
          </div>
        </div>
      );
    }

    if (step === 3) {
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {backBtn}
          <Button type="submit" form="checkout-admin-form" disabled={identityCheckLoading || authLoading}>
            {identityCheckLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Validando…
              </>
            ) : (
              t('next')
            )}
          </Button>
        </div>
      );
    }

    if (step === 4 && seatAddonBillingContextActive) {
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/meu-plano', { replace: true })}
            disabled={seatAddonPayPrimingLoading}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={(!seatAddonQuote && !result) || seatAddonPayPrimingLoading}
            onClick={() => void handleSeatAddonGoToPayment()}
          >
            {seatAddonPayPrimingLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Atualizando…
              </>
            ) : (
              'Ir para pagamento'
            )}
          </Button>
        </div>
      );
    }

    if (step === 4) {
      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {backBtn}
          {showTrialOnSummary ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                blockAutoHydrateRef.current = false;
                setStep(5);
              }}
            >
              Pagar agora (opcional)
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                blockAutoHydrateRef.current = false;
                setStep(5);
              }}
            >
              Ir para pagamento
            </Button>
          )}
        </div>
      );
    }

    if (step === 5) {
      const leaveCheckout = () => {
        if (!isCheckoutUpgrade && plan && planHasCheckoutTrial(plan)) {
          void handleStartTrial();
          return;
        }
        if (isCheckoutUpgrade) {
          navigate('/meu-plano');
          return;
        }
        navigate('/landing');
      };
      const left =
        seatAddonBillingContextActive && !paymentConfirmed ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/meu-plano', { replace: true })}
            disabled={loading}
          >
            Cancelar — Meu plano
          </Button>
        ) : (
          backBtn
        );

      if (!hasChargeReady && !paymentConfirmed) {
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {left}
            <Button
              type="button"
              disabled={!canGenerateCharge || loading}
              onClick={() => void runPlanPayment(paymentMethod)}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Gerando…
                </>
              ) : (
                stripeCurrency ? t('pay_card') : t('generate_charge')
              )}
            </Button>
          </div>
        );
      }

      if (waitingPixPayload || waitingBoletoPayload) {
        const deferIsTrial = !isCheckoutUpgrade && !!plan && planHasCheckoutTrial(plan);
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {left}
            <Button type="button" variant="secondary" onClick={leaveCheckout} disabled={loading}>
              {loading && deferIsTrial ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Ativando trial…
                </>
              ) : waitingBoletoPayload && !deferIsTrial ? (
                'Concluir'
              ) : deferIsTrial ? (
                `Concluir depois · trial ${effectiveCheckoutTrialDays(plan!)} dias`
              ) : (
                'Concluir depois'
              )}
            </Button>
          </div>
        );
      }

      return (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {left}
          <span className="text-xs text-muted-foreground sm:text-sm">{t('complete_above')}</span>
        </div>
      );
    }

    return null;
  };

  return (
    <CheckoutAppShell
      header={<CheckoutShellHeader title={shellTitle} isLoggedIn={!!user} />}
      stepper={
        !showResumeBlockingLoader && !hubContextError ? (
          <CheckoutCompactStepper steps={visibleSteps} activeIndex={stepperActiveIndex} />
        ) : undefined
      }
      hideFooter={hideShellFooter}
      footerActions={renderFooterActions()}
    >
      <div className={cn('mb-3', step === 3 && 'mx-auto w-full max-w-md text-center lg:max-w-4xl lg:text-left')}>
        <h2
          ref={stepTitleRef}
          tabIndex={-1}
          className="rounded-sm text-lg font-semibold leading-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {showResumeBlockingLoader
            ? 'Preparando pagamento'
            : hubContextError
              ? isRenewMode
                ? 'Renovação indisponível'
                : 'Retomada indisponível'
              : currentStepTitle}
        </h2>
        {!showResumeBlockingLoader && !hubContextError && currentStepDesc ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{currentStepDesc}</p>
        ) : null}
        {showResumeBlockingLoader ? (
          <p className="mt-0.5 text-sm text-muted-foreground">
            Carregando dados da sua conta para gerar a cobrança.
          </p>
        ) : null}
        {hubContextError ? (
          <p className="mt-0.5 text-sm text-muted-foreground">
            Tente novamente mais tarde ou use outro caminho no painel.
          </p>
        ) : null}
      </div>

      <div
        key={
          showResumeBlockingLoader
            ? 'loading'
            : hubContextError
              ? 'error'
              : paymentConfirmed
                ? 'paid'
                : `step-${step}`
        }
        className={cn(
          'rounded-xl border border-border/60 bg-card/40 p-4 shadow-sm sm:p-5',
          'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200',
          step === 3 && 'mx-auto w-full max-w-md overflow-hidden p-0 sm:p-0 lg:max-w-4xl',
        )}
      >
        {showResumeBlockingLoader ? (
          <div
            className="flex min-h-[40vh] flex-col items-center justify-center gap-3 py-12 text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-10 w-10 animate-spin" />
            <p className="text-sm">
              {authLoading ? 'Verificando sessão…' : 'Carregando dados da sua conta…'}
            </p>
          </div>
        ) : hubContextError ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-4 py-12 text-center">
            <p className="max-w-md text-sm text-destructive" role="alert">
              {resumeContextError}
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Não foi possível continuar o pagamento com os dados atuais. Volte ao hub comercial ou entre em contato
              com o suporte.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="default" onClick={() => navigate('/meu-plano')}>
                {t('back')}
              </Button>
              {!isRenewMode ? (
                <Button type="button" variant="outline" onClick={() => navigate('/dashboard')}>
                  Ir ao painel
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {step === 1 && renderPlanPicker()}
            {step === 2 && renderCompanyStep()}
            {step === CHECKOUT_MODULES_STEP && (
              <div className="space-y-4">
                {checkoutModulesLoading ? (
                  <div className="flex min-h-40 items-center justify-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin" aria-label="Carregando módulos" />
                  </div>
                ) : checkoutModulesLoadFailed ? (
                  <p className="text-sm text-muted-foreground">
                    Não foi possível carregar a lista. Você pode usar tudo do plano e ajustar depois em Configurações.
                  </p>
                ) : checkoutModules.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Seu plano não tem módulos opcionais. O painel segue com o que já está incluso.</p>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {checkoutModules.filter((card) => checkoutModuleEnabled[card.key] !== false).length} de{' '}
                      {checkoutModules.length} ligados
                    </p>
                    <WorkspaceModuleChoiceList
                      modules={checkoutModules.map((card) => ({
                        ...card,
                        enabled: checkoutModuleEnabled[card.key] !== false,
                        includedInPlan: true,
                        canEdit: true,
                      }))}
                      tone="settings"
                      desktopColumns={3}
                      onToggle={(module, enabled) => {
                        setCheckoutModulesUseAll(false);
                        setCheckoutModuleEnabled((current) => ({ ...current, [module.key]: enabled }));
                      }}
                    />
                  </>
                )}
              </div>
            )}
            {step === 3 && renderAdminStep()}
            {step === 4 && renderSummary()}
            {step === 5 && renderPayment()}
          </>
        )}
      </div>

      {pixQrEnlarged && result?.pix_qr_code ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="QR Code PIX ampliado"
          onClick={() => setPixQrEnlarged(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPixQrEnlarged(false);
          }}
        >
          <div
            className="relative rounded-xl bg-white p-4 shadow-xl dark:bg-muted"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute -right-2 -top-2 h-8 w-8 rounded-full bg-background shadow"
              onClick={() => setPixQrEnlarged(false)}
              aria-label="Fechar QR ampliado"
            >
              <X className="h-4 w-4" />
            </Button>
            <img
              src={result.pix_qr_code}
              alt="QR Code PIX ampliado"
              className="h-64 w-64 object-contain sm:h-72 sm:w-72"
            />
          </div>
        </div>
      ) : null}
    </CheckoutAppShell>
  );
}
