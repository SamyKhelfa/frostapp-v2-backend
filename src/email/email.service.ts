import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly apiUrl = 'https://api.brevo.com/v3/smtp/email';
  private readonly apiKey = process.env.BREVO_API_KEY;
  private readonly senderEmail = process.env.BREVO_SENDER_EMAIL;
  private readonly senderName = process.env.BREVO_SENDER_NAME ?? 'Frost';

  onModuleInit() {
    if (!this.apiKey) this.logger.warn('BREVO_API_KEY manquante');
    if (!this.senderEmail) this.logger.warn('BREVO_SENDER_EMAIL manquant');
  }

  /**
   * `params` contient des liens secrets et `to` une donnée personnelle.
   * Ni l'un ni l'autre ne doit apparaître dans les journaux.
   */
  async sendEmail(
    to: string,
    templateId: number,
    params: Record<string, any> = {},
  ): Promise<void> {
    if (!this.apiKey || !this.senderEmail) {
      this.logger.error(
        `Modèle ${templateId} non envoyé : Brevo non configuré`,
      );
      return;
    }

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': this.apiKey,
        },
        body: JSON.stringify({
          sender: { name: this.senderName, email: this.senderEmail },
          to: [{ email: to }],
          templateId,
          params,
        }),
      });

      if (!response.ok) {
        const { code } = await response.json().catch(() => ({ code: '' }));
        throw new Error(`Brevo a répondu ${response.status} ${code ?? ''}`);
      }

      this.logger.log(`Modèle ${templateId} envoyé`);
    } catch (error) {
      this.logger.error(`Modèle ${templateId} non envoyé : ${error.message}`);

      throw new HttpException(
        `Failed to send email: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
