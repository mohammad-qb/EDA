import { Injectable } from '@nestjs/common';
import { MessagingService } from '../../jobs/notifications/services/messaging.service';
import { LogService } from '../../jobs/notifications/services/log.service';
import { NotificationRulesService } from '../../jobs/notifications/rules/notification-rules.service';
import { InjectQueue } from '@nestjs/bullmq';
import {
  NOTIFICATION_QUEUE_NAME,
  NOTIFICATION_QUEUE_PROCESSOR_NAME,
} from '../../jobs/notifications/constants/notification.contant';
import { Queue } from 'bullmq';
import { OverdueEvent } from '../../jobs/notifications/types/notification.type';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly messagingService: MessagingService,
    private readonly logService: LogService,
    private readonly rulesService: NotificationRulesService,
    @InjectQueue(NOTIFICATION_QUEUE_NAME) private queue: Queue,
  ) {}

  async process(event: OverdueEvent) {
    const now = new Date();

    //* rule check
    if (
      !this.rulesService.canSend(event.userId) &&
      !this.rulesService.isRestrictedTime(now)
    ) {
      const delay = this.rulesService.getNextAvailableDelay(event.userId);

      await this.queue.add(NOTIFICATION_QUEUE_PROCESSOR_NAME, event, {
        delay,
        jobId: `${event.userId}-${Date.now()}`,
      });
    }
    //* send notification

    await this.messagingService.send(event);
    //* log it
    this.logService.record(event.userId);
  }
}
