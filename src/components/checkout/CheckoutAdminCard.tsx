import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Eye, EyeOff, Lock, Mail, MessageCircle, User } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
  name: string;
  email: string;
  whatsapp: string;
  password: string;
  passwordConfirm: string;
  photoUrl: string | null;
  onName: (value: string) => void;
  onEmail: (value: string) => void;
  onWhatsapp: (value: string) => void;
  onPassword: (value: string) => void;
  onPasswordConfirm: (value: string) => void;
  onPhoto: (file: File | null) => void;
  onSubmit: () => void | Promise<void>;
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function SecretField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const { t } = useTranslation('checkout');
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          name={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
          minLength={6}
          className="h-11 border-foreground/25 bg-background pr-10"
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t('hide_password') : t('show_password')}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function CheckoutAdminCard({
  name,
  email,
  whatsapp,
  password,
  passwordConfirm,
  photoUrl,
  onName,
  onEmail,
  onWhatsapp,
  onPassword,
  onPasswordConfirm,
  onPhoto,
  onSubmit,
}: Props) {
  const { t } = useTranslation('checkout');
  const fileRef = useRef<HTMLInputElement>(null);
  const initials = initialsFromName(name);

  return (
    <form
      id="checkout-admin-form"
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit();
      }}
      className="flex flex-col lg:flex-row"
    >
      <div className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-5 lg:bg-gradient-to-r lg:from-primary/25 lg:via-primary/10 lg:to-transparent lg:px-6 lg:py-4">
        <div className="relative h-20 bg-gradient-to-br from-primary/40 via-primary/15 to-transparent lg:hidden" />

        <div className="relative -mt-11 flex flex-col items-center px-5 lg:mt-0 lg:w-[5.5rem] lg:shrink-0 lg:px-0">
          <div className="relative h-[5.5rem] w-[5.5rem]">
            <button
              type="button"
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-4 border-background bg-muted text-primary shadow-md"
              onClick={() => fileRef.current?.click()}
              aria-label={t('admin_photo')}
            >
              {photoUrl ? (
                <img src={photoUrl} alt="" className="h-full w-full object-cover" />
              ) : initials ? (
                <span className="text-xl font-semibold tracking-wide">{initials}</span>
              ) : (
                <User className="h-8 w-8" aria-hidden />
              )}
            </button>
            <span className="pointer-events-none absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground shadow">
              <Camera className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              onPhoto(file);
              e.target.value = '';
            }}
          />
          {photoUrl ? (
            <button
              type="button"
              className="mt-1.5 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              onClick={() => onPhoto(null)}
            >
              {t('admin_photo_remove')}
            </button>
          ) : (
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{t('admin_photo_hint')}</p>
          )}
        </div>

        <div className="min-w-0 flex-1 px-5 pb-5 pt-3 lg:px-0 lg:py-0">
        <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-md border border-foreground/25 bg-background px-3">
          <User className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <Label htmlFor="responsible_name" className="sr-only">
            {t('admin_name')}
          </Label>
          <Input
            id="responsible_name"
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder={t('admin_name_placeholder')}
            required
            autoComplete="name"
            className="h-11 border-0 bg-transparent px-0 text-base font-semibold shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div className="flex items-center gap-2 rounded-md border border-foreground/25 bg-background px-3">
          <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <Label htmlFor="email" className="sr-only">
            {t('email')}
          </Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => onEmail(e.target.value)}
            placeholder="email@empresa.com"
            required
            autoComplete="email"
            className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div className="flex items-center gap-2 rounded-md border border-foreground/25 bg-background px-3">
          <MessageCircle className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <Label htmlFor="admin_whatsapp" className="sr-only">
            WhatsApp
          </Label>
          <Input
            id="admin_whatsapp"
            value={whatsapp}
            onChange={(e) => onWhatsapp(e.target.value)}
            placeholder="(11) 99999-9999"
            inputMode="tel"
            autoComplete="tel"
            required
            title="DDD + número"
            className="h-11 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-border/60 px-5 py-4 lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0 lg:py-4">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Lock className="h-3.5 w-3.5" aria-hidden />
          {t('password_hint')}
        </p>
        <SecretField
          id="password"
          label={t('password')}
          value={password}
          onChange={onPassword}
          autoComplete="new-password"
        />
        <SecretField
          id="password_confirm"
          label={t('password_confirm')}
          value={passwordConfirm}
          onChange={onPasswordConfirm}
          autoComplete="new-password"
        />
      </div>
    </form>
  );
}
