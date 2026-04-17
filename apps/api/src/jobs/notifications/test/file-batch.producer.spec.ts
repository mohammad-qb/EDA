import { FileBatchProducer } from '../producers/file-batch.producer';
import * as fs from 'node:fs/promises';
import { Queue } from 'bullmq';

jest.mock('node:fs/promises');

describe('FileBatchProducer', () => {
  const fsMock = jest.mocked(fs);

  const makeQueue = () =>
    ({
      add: jest.fn(),
    }) as unknown as Queue;

  beforeEach(() => {
    jest.resetAllMocks();
    delete process.env.AUTO_ENQUEUE_FROM_FILE;
  });

  it('enqueueFromFile enqueues chunks of 1000 and waits between chunks', async () => {
    const queue = makeQueue();
    (queue.add as unknown as jest.Mock).mockResolvedValue(undefined);

    const records = Array.from({ length: 2500 }, (_, i) => ({
      userId: `user-${String(i + 1).padStart(5, '0')}`,
      phone: '+97151234567',
      amount: 100 + i,
    }));

    fsMock.readFile.mockResolvedValue(JSON.stringify(records));
    fsMock.access.mockResolvedValue(undefined);

    const setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation(((
      handler: Parameters<typeof setTimeout>[0],
    ) => {
      if (typeof handler === 'function') {
        handler();
      }
      return 0 as unknown as NodeJS.Timeout;
    }) as typeof setTimeout);

    const producer = new FileBatchProducer(queue);
    await producer.enqueueFromFile({
      filePath: '/tmp/overdue-accounts.json',
      chunkSize: 1000,
      delayMsBetweenChunks: 50,
    });

    expect(queue.add).toHaveBeenCalledTimes(3);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(2);

    const firstPayload = (queue.add as unknown as jest.Mock).mock.calls[0][1];
    const lastPayload = (queue.add as unknown as jest.Mock).mock.calls[2][1];

    expect(Array.isArray(firstPayload)).toBe(true);
    expect(firstPayload).toHaveLength(1000);
    expect(lastPayload).toHaveLength(500);

    setTimeoutSpy.mockRestore();
  });

  it('enqueueFromFile throws if file cannot be read', async () => {
    const queue = makeQueue();
    fsMock.readFile.mockRejectedValue(new Error('ENOENT'));
    fsMock.access.mockResolvedValue(undefined);

    const producer = new FileBatchProducer(queue);

    await expect(
      producer.enqueueFromFile({ filePath: '/tmp/overdue-accounts.json' }),
    ).rejects.toThrow('ENOENT');
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('enqueueFromFile throws if JSON is invalid', async () => {
    const queue = makeQueue();
    fsMock.readFile.mockResolvedValue('{not-json');
    fsMock.access.mockResolvedValue(undefined);

    const producer = new FileBatchProducer(queue);

    await expect(
      producer.enqueueFromFile({ filePath: '/tmp/overdue-accounts.json' }),
    ).rejects.toBeInstanceOf(Error);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('onApplicationBootstrap skips when AUTO_ENQUEUE_FROM_FILE=false', async () => {
    process.env.AUTO_ENQUEUE_FROM_FILE = 'false';

    const queue = makeQueue();
    const producer = new FileBatchProducer(queue);

    const spy = jest.spyOn(producer, 'enqueueFromFile').mockResolvedValue();

    await producer.onApplicationBootstrap();

    expect(spy).not.toHaveBeenCalled();
  });

  it('onApplicationBootstrap enqueues once', async () => {
    const queue = makeQueue();
    const producer = new FileBatchProducer(queue);

    const spy = jest.spyOn(producer, 'enqueueFromFile').mockResolvedValue();

    await producer.onApplicationBootstrap();
    await producer.onApplicationBootstrap();

    expect(spy).toHaveBeenCalledTimes(1);
  });
});
