import { NotificationsProcessor } from '../processors/notifications.processor';
import {
  NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME,
  NOTIFICATION_QUEUE_PROCESSOR_NAME,
} from '../constants/notification.contant';
import { Queue } from 'bullmq';
import { OverdueEvent } from '../types/notification.type';

describe('NotificationsProcessor', () => {
  const makeQueue = () =>
    ({
      addBulk: jest.fn(),
    }) as unknown as Queue;

  const makeJob = (name: string, data: unknown) =>
    ({
      name,
      data,
      id: '1',
      opts: {},
      updateProgress: jest.fn().mockResolvedValue(undefined),
    }) as unknown;

  it('process-chunk enqueues send-reminder jobs via addBulk', async () => {
    const queue = makeQueue();
    (queue.addBulk as unknown as jest.Mock).mockResolvedValue(undefined);

    const notificationsService = {
      process: jest.fn(),
    } as unknown as { process: jest.Mock };

    const dlqService = {
      move: jest.fn(),
    } as unknown as { move: jest.Mock };

    const processor = new NotificationsProcessor(
      notificationsService as unknown as never,
      dlqService as unknown as never,
      queue,
    );

    const events: OverdueEvent[] = [
      { userId: 'u1', phone: '+97150000001', amount: 100, channel: 'SMS' },
      { userId: 'u2', phone: '+97150000002', amount: 200, channel: 'SMS' },
    ];

    const job = makeJob(NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME, events);
    await processor.process(job as never);

    expect(queue.addBulk).toHaveBeenCalledTimes(1);

    const bulkArg = (queue.addBulk as unknown as jest.Mock).mock.calls[0][0];
    expect(bulkArg).toHaveLength(2);
    expect(bulkArg[0].name).toBe(NOTIFICATION_QUEUE_PROCESSOR_NAME);
    expect(bulkArg[0].data.userId).toBe('u1');
  });

  it('send-reminder processes a single event', async () => {
    const queue = makeQueue();

    const notificationsService = {
      process: jest.fn().mockResolvedValue(undefined),
    } as unknown as { process: jest.Mock };

    const dlqService = {
      move: jest.fn(),
    } as unknown as { move: jest.Mock };

    const processor = new NotificationsProcessor(
      notificationsService as unknown as never,
      dlqService as unknown as never,
      queue,
    );

    const event: OverdueEvent = {
      userId: 'u1',
      phone: '+97150000001',
      amount: 100,
      channel: 'SMS',
    };

    const job = makeJob(NOTIFICATION_QUEUE_PROCESSOR_NAME, event);
    await processor.process(job as never);

    expect(notificationsService.process).toHaveBeenCalledTimes(1);
    expect(notificationsService.process).toHaveBeenCalledWith(event);
  });

  it('send-reminder throws when payload is an array', async () => {
    const queue = makeQueue();

    const notificationsService = {
      process: jest.fn(),
    } as unknown as { process: jest.Mock };

    const dlqService = {
      move: jest.fn(),
    } as unknown as { move: jest.Mock };

    const processor = new NotificationsProcessor(
      notificationsService as unknown as never,
      dlqService as unknown as never,
      queue,
    );

    const job = makeJob(NOTIFICATION_QUEUE_PROCESSOR_NAME, [
      { userId: 'u1', phone: '+97150000001', amount: 100, channel: 'SMS' },
    ]);

    await expect(processor.process(job as never)).rejects.toThrow(
      'Invalid job payload: expected single event for send-reminder',
    );
    expect(notificationsService.process).not.toHaveBeenCalled();
  });
});
