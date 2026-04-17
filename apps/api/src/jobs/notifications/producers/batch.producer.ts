import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME,
  NOTIFICATION_QUEUE_NAME,
} from '../constants/notification.contant';
import { Queue } from 'bullmq';
import { OverdueEvent } from '../types/notification.type';

@Injectable()
export class BatchProducer {
  constructor(@InjectQueue(NOTIFICATION_QUEUE_NAME) private queue: Queue) {}

  async processBatch(events: OverdueEvent[]) {
    const chunkSize = 1000;

    for (let i = 0; i < events.length; i += chunkSize) {
      const chunk = events.slice(i, i + chunkSize);
      await this.queue.add(NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME, chunk, {
        delay: i * 50,
        removeOnComplete: true,
      });
    }
  }
}
