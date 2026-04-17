import { Module } from '@nestjs/common';
import { BullMQModule } from '../jobs/notifications/queue/bullmq.module';
import { BatchProducer } from '../jobs/notifications/producers/batch.producer';
import { NotificationsService } from '../services/notifications/notifications.service';
import { NotificationsProcessor } from '../jobs/notifications/processors/notifications.processor';
import { MessagingService } from '../jobs/notifications/services/messaging.service';
import { NotificationRulesService } from '../jobs/notifications/rules/notification-rules.service';
import { LogService } from '../jobs/notifications/services/log.service';
import { DlqService } from '../jobs/notifications/services/dlq.service';
import { FileBatchProducer } from '../jobs/notifications/producers/file-batch.producer';

@Module({
  imports: [BullMQModule],
  providers: [
    BatchProducer,
    FileBatchProducer,
    NotificationsService,
    NotificationsProcessor,
    MessagingService,
    NotificationRulesService,
    LogService,
    DlqService,
  ],
})
export class AppModule {}
