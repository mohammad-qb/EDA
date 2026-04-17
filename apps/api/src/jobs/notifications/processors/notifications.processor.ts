import {
  Processor,
  OnWorkerEvent,
  InjectQueue,
  WorkerHost,
} from '@nestjs/bullmq';
import {
  NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME,
  NOTIFICATION_QUEUE_NAME,
  NOTIFICATION_QUEUE_PROCESSOR_NAME,
} from '../constants/notification.contant';
import { NotificationsService } from '../../../services/notifications/notifications.service';
import { Job, Queue } from 'bullmq';
import { OverdueEvent } from '../types/notification.type';
import { DlqService } from '../services/dlq.service';

@Processor(NOTIFICATION_QUEUE_NAME)
export class NotificationsProcessor extends WorkerHost {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly dlqService: DlqService,
    @InjectQueue(NOTIFICATION_QUEUE_NAME) private queue: Queue,
  ) {
    super();
  }

  async process(job: Job<OverdueEvent | OverdueEvent[]>) {
    if (job.name === NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME) {
      const events = Array.isArray(job.data) ? job.data : [job.data];
      const batchTs = Date.now();
      await this.queue.addBulk(
        events.map((event, index) => ({
          name: NOTIFICATION_QUEUE_PROCESSOR_NAME,
          data: event,
          opts: {
            jobId: `${event.userId}-${batchTs}-${index}`,
          },
        })),
      );
    }
    if (job.name === NOTIFICATION_QUEUE_PROCESSOR_NAME) {
      if (Array.isArray(job.data)) {
        throw new Error(
          'Invalid job payload: expected single event for send-reminder',
        );
      }
      await this.notificationsService.process(job.data);
    }

    await job.updateProgress(job.id as string);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<OverdueEvent>) {
    console.log(`[notifications] completed ${job.id}`);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<OverdueEvent> | undefined, err: Error) {
    console.error(`[notifications] failed ${job?.id}`, err.message);
    if (job && job.attemptsMade >= (job.opts?.attempts || 1)) {
      await this.dlqService.move(job);
    }
  }
}
