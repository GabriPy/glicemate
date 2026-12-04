import { config } from '../../config/index.js';
import type { OutgoingEmail } from './types.js';

/**
 * Template email localizzati. Le stringhe NON sono hardcoded altrove:
 * il brand (${config.APP_NAME}) arriva dalla configurazione centrale.
 */

type Locale = string;

interface RenderedTemplate {
  subject: string;
  text: string;
  html: string;
}

interface TemplateStrings {
  verifySubject: string;
  verifyIntro: string;
  verifyButton: string;
  verifyFooter: string;
  resetSubject: string;
  resetIntro: string;
  resetButton: string;
  resetFooter: string;
  ignoreNotice: string;
  footerRights: string;
  inviteSubject: string;
  inviteIntro: (name: string) => string;
  inviteButton: string;
  inviteFooter: string;
}

const STRINGS: Record<string, TemplateStrings> = {
  it: {
    verifySubject: `Conferma il tuo indirizzo email su ${config.APP_NAME}`,
    verifyIntro: `Benvenuto su ${config.APP_NAME}. Conferma il tuo indirizzo email per attivare l'account.`,
    verifyButton: 'Conferma email',
    verifyFooter: 'Il link scade tra 24 ore.',
    resetSubject: `Reimposta la password di ${config.APP_NAME}`,
    resetIntro: `Hai richiesto di reimpostare la password del tuo account ${config.APP_NAME}.`,
    resetButton: 'Reimposta password',
    resetFooter: 'Il link scade tra 60 minuti.',
    ignoreNotice:
      'Se non hai richiesto questa operazione, puoi ignorare questa email.',
    footerRights: 'Hai ricevuto questa email perche\' e\' stata richiesta da un account su',
    inviteSubject: `Invito a seguire una glicemia su ${config.APP_NAME}`,
    inviteIntro: (name) =>
      `${name} ti ha invitato a seguire i suoi dati glicemici in sola lettura su ${config.APP_NAME}. Crea un account visualizzatore (email e password) per accettare l'invito.`,
    inviteButton: 'Crea account e accetta',
    inviteFooter: 'Il link scade tra 7 giorni.',
  },
  en: {
    verifySubject: `Confirm your email address on ${config.APP_NAME}`,
    verifyIntro: `Welcome to ${config.APP_NAME}. Confirm your email address to activate your account.`,
    verifyButton: 'Confirm email',
    verifyFooter: 'The link expires in 24 hours.',
    resetSubject: `Reset your ${config.APP_NAME} password`,
    resetIntro: `You requested to reset the password of your ${config.APP_NAME} account.`,
    resetButton: 'Reset password',
    resetFooter: 'The link expires in 60 minutes.',
    ignoreNotice:
      'If you did not request this action, you can safely ignore this email.',
    footerRights: 'You received this email because it was requested by an account on',
    inviteSubject: `Invitation to follow a glucose stream on ${config.APP_NAME}`,
    inviteIntro: (name) =>
      `${name} invited you to follow their glucose data in read-only mode on ${config.APP_NAME}. Create a viewer account (email and password) to accept the invitation.`,
    inviteButton: 'Create account and accept',
    inviteFooter: 'The link expires in 7 days.',
  },
};

function stringsFor(locale: Locale): TemplateStrings {
  return STRINGS[locale] ?? STRINGS.it!;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(bodyHtml: string, footerHtml: string): string {
  const appName = escapeHtml(config.APP_NAME);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#0f1115;font-family:system-ui,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1115;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#171a21;border-radius:16px;overflow:hidden;border:1px solid #262b36;">
            <tr>
              <td style="padding:24px 32px;border-bottom:1px solid #262b36;">
                <span style="color:#f5f7fa;font-size:20px;font-weight:700;letter-spacing:.2px;">${appName}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;color:#cbd2dc;font-size:15px;line-height:1.6;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #262b36;color:#8b93a1;font-size:12px;line-height:1.5;">
                ${footerHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function button(url: string, label: string): string {
  return `<a href="${escapeHtml(url)}" style="display:inline-block;margin:20px 0;padding:12px 22px;background:#3ba55d;color:#0b0d11;font-weight:600;border-radius:10px;text-decoration:none;">${escapeHtml(label)}</a>`;
}

export function renderVerifyEmail(
  locale: Locale,
  url: string,
): RenderedTemplate {
  const s = stringsFor(locale);
  const body = `<p>${escapeHtml(s.verifyIntro)}</p>${button(url, s.verifyButton)}<p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.verifyFooter)}</p><p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.ignoreNotice)}</p>`;
  const footer = `${escapeHtml(s.footerRights)} ${escapeHtml(config.APP_NAME)}.`;
  return {
    subject: s.verifySubject,
    text: `${s.verifyIntro}\n\n${url}\n\n${s.verifyFooter}`,
    html: layout(body, footer),
  };
}

export function renderResetPassword(
  locale: Locale,
  url: string,
): RenderedTemplate {
  const s = stringsFor(locale);
  const body = `<p>${escapeHtml(s.resetIntro)}</p>${button(url, s.resetButton)}<p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.resetFooter)}</p><p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.ignoreNotice)}</p>`;
  const footer = `${escapeHtml(s.footerRights)} ${escapeHtml(config.APP_NAME)}.`;
  return {
    subject: s.resetSubject,
    text: `${s.resetIntro}\n\n${url}\n\n${s.resetFooter}`,
    html: layout(body, footer),
  };
}

export function toOutgoingEmail(
  to: string,
  rendered: RenderedTemplate,
): OutgoingEmail {
  return { to, subject: rendered.subject, text: rendered.text, html: rendered.html };
}

/** Invito a seguire i dati di un utente in sola lettura (caregiver). */
export function renderCaregiverInvite(
  locale: Locale,
  ownerName: string,
  url: string,
): RenderedTemplate {
  const s = stringsFor(locale);
  const body = `<p>${escapeHtml(s.inviteIntro(ownerName))}</p>${button(url, s.inviteButton)}<p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.inviteFooter)}</p>`;
  const footer = `${escapeHtml(s.footerRights)} ${escapeHtml(config.APP_NAME)}.`;
  return {
    subject: s.inviteSubject,
    text: `${s.inviteIntro(ownerName)}\n\n${url}\n\n${s.inviteFooter}`,
    html: layout(body, footer),
  };
}

/**
 * Avvisi glicemici. I testi sono VOLUTAMENTE generici e NON contengono alcun
 * dato sanitario (nessun valore glicemico, di insulina o carboidrati, nessuna
 * nota): comunicano solo che la glicemia e' fuori range e invitano ad aprire
 * l'app, dove l'utente trova i dettagli. Vale sia per le email sia per i push.
 */
const ALERT_STRINGS: Record<
  string,
  { subject: string; body: string; action: string; notice: string }
> = {
  it: {
    subject: `Glicemia fuori range su ${config.APP_NAME}`,
    body: 'Glicemia fuori range. Apri Glicemate per maggiori informazioni.',
    action: 'Apri Glicemate',
    notice:
      'Questo avviso non sostituisce gli allarmi del sensore e non fornisce consigli di dosaggio.',
  },
  en: {
    subject: `Glucose out of range on ${config.APP_NAME}`,
    body: 'Glucose out of range. Open Glicemate for more information.',
    action: 'Open Glicemate',
    notice:
      'This alert does not replace your sensor alarms and provides no dosing advice.',
  },
};

/** Corpo localizzato dell'avviso glicemico (senza dati sanitari). */
export function glucoseAlertBody(locale: Locale): string {
  return (ALERT_STRINGS[locale] ?? ALERT_STRINGS.it!).body;
}

/** Oggetto localizzato dell'avviso glicemico (senza dati sanitari). */
export function glucoseAlertSubject(locale: Locale): string {
  return (ALERT_STRINGS[locale] ?? ALERT_STRINGS.it!).subject;
}

/**
 * Avviso glicemico (fuori range) come email. Nessun valore clinico nel corpo:
 * solo un testo generico e un invito ad aprire l'app.
 */
export function renderGlucoseAlert(
  locale: Locale,
  url: string,
): RenderedTemplate {
  const s = ALERT_STRINGS[locale] ?? ALERT_STRINGS.it!;
  const body = `<p>${escapeHtml(s.body)}</p>${button(url, s.action)}<p style="color:#8b93a1;font-size:13px;">${escapeHtml(s.notice)}</p>`;
  const footer = `${escapeHtml(s.notice)} ${escapeHtml(config.APP_NAME)}.`;
  return {
    subject: s.subject,
    text: `${s.body}\n\n${url}\n\n${s.notice}`,
    html: layout(body, footer),
  };
}
