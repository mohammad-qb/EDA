import { Injectable } from '@nestjs/common';
import { OverdueEvent } from '../types/notification.type';

@Injectable()
export class MessagingService {
  async send(event: OverdueEvent): Promise<string> {
    switch (event.channel) {
      case 'SMS':
        return this.sendSMSMessage(event);
      case 'Whatsapp':
        return this.sendWhatsappMessage(event);
      default:
        return `Unable to recognize the channel ${event.channel}`;
    }
  }

  private sendSMSMessage(event: OverdueEvent): string {
    console.log(
      `Sending a SMS to ${event.phone}`,
      JSON.stringify(event, null, 2),
    );
    return 'Sms sent successfully';
  }

  private sendWhatsappMessage(event: OverdueEvent): string {
    console.log(
      `Sending a WhatsApp to ${event.phone}`,
      JSON.stringify(event, null, 2),
    );
    return 'Whatsapp sent successfully';
  }
}
