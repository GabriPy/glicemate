import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import { securityReports } from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { getEmailProvider } from '../../services/email/index.js';
import { securityReportSchema } from './schemas.js';

export async function securityRoutes(app: FastifyInstance): Promise<void> {
  // Modulo pubblico: non richiede autenticazione, ma è rate-limited e CSRF
  // protetto come tutte le POST.
  app.post(
    '/security/report',
    { config: { rateLimit: { max: 3, timeWindow: '1 hour' } } },
    async (request) => {
      const body = securityReportSchema.parse(request.body);

      await db.insert(securityReports).values({
        reporterName: body.name || null,
        reporterEmail: body.email,
        category: body.category,
        subject: body.subject,
        description: body.description,
        affectedUrl: body.affectedUrl || null,
        steps: body.steps || null,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent']?.slice(0, 255) ?? null,
      });

      // Notifica best-effort solo se configurata e con provider SMTP reale.
      if (config.SECURITY_REPORT_EMAIL && config.EMAIL_PROVIDER === 'smtp') {
        try {
          await getEmailProvider().send({
            to: config.SECURITY_REPORT_EMAIL,
            subject: `[Security report] ${body.subject}`,
            text: [
              `Categoria: ${body.category}`,
              `Email reporter: ${body.email}`,
              body.name ? `Nome: ${body.name}` : null,
              body.affectedUrl ? `URL: ${body.affectedUrl}` : null,
              '',
              body.description,
              body.steps ? `\nPassi:\n${body.steps}` : '',
            ]
              .filter(Boolean)
              .join('\n'),
            html: '',
          });
        } catch (err) {
          // La segnalazione resta nel database anche se l'email fallisce.
          request.log.error({ err }, 'Invio notifica security report fallito');
        }
      }

      return { ok: true };
    },
  );
}
