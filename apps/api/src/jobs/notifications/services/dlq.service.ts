import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  NOTIFICATION_DLQ_NAME,
  NOTIFICATION_DLQ_PROCESSOR_NAME,
} from '../constants/notification.contant';
import { Job, Queue } from 'bullmq';
import { OverdueEvent } from '../types/notification.type';

@Injectable()
export class DlqService {
  constructor(@InjectQueue(NOTIFICATION_DLQ_NAME) private  queue: Queue ) {
  }

  async move(job: Job<OverdueEvent>){
    await  this.queue.add(NOTIFICATION_DLQ_PROCESSOR_NAME, job, {
      jobId: `dlq-${job.id}`
    });
  }
}
