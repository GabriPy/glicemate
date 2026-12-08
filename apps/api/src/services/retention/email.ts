import { config } from '../../config/index.js';
import type { OutgoingEmail } from '../email/types.js';

type Locale = string;
type Kind = 'paused' | 'warning' | 'final' | 'caregiver-ended';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const STRINGS = {
  it: {
    pausedSubject: 'Sincronizzazione sospesa per inattività',
    paused:
      'Non accedi a Glicemate da 90 giorni. Abbiamo sospeso la sincronizzazione Gluroo e le notifiche per ridurre i dati conservati. Accedi per riattivarle.',
    warningSubject: 'Il tuo account Glicemate è inattivo',
    warning: (date: string) =>
      `Non accedi a Glicemate da diverso tempo. Se non accedi entro il ${date}, l'account e i dati collegati verranno cancellati. Puoi esportare i dati o accedere per riattivare l'account.`,
    finalSubject: 'Ultimo avviso: account Glicemate in scadenza',
    final: (date: string) =>
      `Mancano meno di 30 giorni alla cancellazione del tuo account Glicemate, prevista il ${date}. Accedi o esporta i dati prima di quella data.`,
    caregiverSubject: 'Condivisione Glicemate terminata',
    caregiver:
      'La condivisione dei dati Glicemate che seguivi è terminata perché l’account del proprietario è stato cancellato per inattività.',
  },
  en: {
    pausedSubject: 'Sync paused due to inactivity',
    paused:
      'You have not accessed Glicemate for 90 days. We paused Gluroo sync and notifications to reduce stored data. Sign in to reactivate them.',
    warningSubject: 'Your Glicemate account is inactive',
    warning: (date: string) =>
      `You have not accessed Glicemate for a long time. If you do not sign in by ${date}, your account and related data will be deleted. You can export your data or sign in to reactivate the account.`,
    finalSubject: 'Final notice: your Glicemate account is expiring',
    final: (date: string) =>
      `Your Glicemate account is due to be deleted in less than 30 days, on ${date}. Sign in or export your data before that date.`,
    caregiverSubject: 'Glicemate sharing ended',
    caregiver:
      'The Glicemate data sharing you followed has ended because the owner account was deleted for inactivity.',
  },
} as const;

export function renderInactivityEmail(
  kind: Kind,
  locale: Locale,
  deletionDate?: Date,
): Omit<OutgoingEmail, 'to'> {
  const s = STRINGS[locale === 'en' ? 'en' : 'it'];
  const base = config.APP_BASE_URL;
  const url = `${base.replace(/\/+$/, '')}/`;
  const subject =
    kind === 'paused'
      ? s.pausedSubject
      : kind === 'warning'
        ? s.warningSubject
        : kind === 'final'
          ? s.finalSubject
          : s.caregiverSubject;
  const text =
    kind === 'paused'
      ? `${s.paused}\n\n${url}`
      : kind === 'warning' && deletionDate
        ? `${s.warning(formatDate(deletionDate, locale))}\n\n${url}`
        : kind === 'final' && deletionDate
          ? `${s.final(formatDate(deletionDate, locale))}\n\n${url}`
          : s.caregiver;
  return {
    subject,
    text,
    html: `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p>`,
  };
}

export function renderCaregiverShareEnded(locale: Locale): Omit<OutgoingEmail, 'to'> {
  return renderInactivityEmail('caregiver-ended', locale);
}
