import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import {
  NOTIFICATION_DLQ_NAME,
  NOTIFICATION_QUEUE_NAME,
} from '../constants/notification.contant';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: 'localhost',
        port: 6379,
      },
    }),
    BullModule.registerQueue(
      {
        name: NOTIFICATION_QUEUE_NAME,
      },
      {
        name: NOTIFICATION_DLQ_NAME,
      },
    ),
  ],
  exports: [BullModule],
})
export class BullMQModule {}
