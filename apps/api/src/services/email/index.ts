import { config } from '../../config/index.js';
import { ConsoleEmailProvider } from './console.js';
import { SmtpEmailProvider } from './smtp.js';
import type { EmailProvider } from './types.js';

let instance: EmailProvider | null = null;

/** Factory singleton del provider email, scelto da EMAIL_PROVIDER. */
export function getEmailProvider(): EmailProvider {
  if (instance) return instance;
  instance =
    config.EMAIL_PROVIDER === 'smtp'
      ? new SmtpEmailProvider()
      : new ConsoleEmailProvider();
  return instance;
}

export type { EmailProvider, OutgoingEmail } from './types.js';
export {
  renderVerifyEmail,
  renderResetPassword,
  renderGlucoseAlert,
  renderCaregiverInvite,
  glucoseAlertBody,
  glucoseAlertSubject,
  toOutgoingEmail,
} from './templates.js';
