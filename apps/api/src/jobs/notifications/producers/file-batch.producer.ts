import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME,
  NOTIFICATION_QUEUE_NAME,
} from '../constants/notification.contant';
import { OverdueEvent } from '../types/notification.type';

interface OverdueAccountRecord {
  userId: string;
  phone: string;
  amount: number;
}

@Injectable()
export class FileBatchProducer implements OnApplicationBootstrap {
  private readonly logger = new Logger(FileBatchProducer.name);
  private hasEnqueuedOnBootstrap = false;

  constructor(
    @InjectQueue(NOTIFICATION_QUEUE_NAME) private readonly queue: Queue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.hasEnqueuedOnBootstrap) {
      return;
    }

    if (process.env.AUTO_ENQUEUE_FROM_FILE === 'false') {
      this.logger.log(
        'AUTO_ENQUEUE_FROM_FILE=false; skipping file batch enqueue.',
      );
      return;
    }

    this.hasEnqueuedOnBootstrap = true;

    try {
      await this.enqueueFromFile();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Bootstrap enqueueFromFile failed: ${message}`);
      throw err;
    }
  }

  async enqueueFromFile(options?: {
    filePath?: string;
    chunkSize?: number;
    delayMsBetweenChunks?: number;
  }): Promise<void> {
    const filePath = options?.filePath ?? (await this.resolveDefaultFilePath());
    const chunkSize = options?.chunkSize ?? 1000;
    const delayMsBetweenChunks = options?.delayMsBetweenChunks ?? 50;

    if (chunkSize <= 0) {
      throw new Error(`chunkSize must be > 0 (got ${chunkSize})`);
    }

    let raw: string;
    try {
      raw = await fs.readFile(filePath, 'utf8');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to read file at ${filePath}: ${message}`);
      throw err;
    }

    let records: OverdueAccountRecord[];
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error('JSON root is not an array');
      }
      records = parsed as OverdueAccountRecord[];
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to parse JSON from ${filePath}: ${message}`);
      throw err;
    }

    this.logger.log(
      `Enqueuing ${records.length} overdue accounts from ${filePath} in chunks of ${chunkSize}`,
    );

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, ms));

    for (
      let i = 0, chunkIndex = 0;
      i < records.length;
      i += chunkSize, chunkIndex++
    ) {
      const slice = records.slice(i, i + chunkSize);

      const events: OverdueEvent[] = slice.map((r) => ({
        userId: String(r.userId),
        phone: String(r.phone),
        amount: Number(r.amount),
        channel: 'SMS',
      }));

      try {
        await this.queue.add(NOTIFICATION_QUEUE_CHUNK_PROCESS_NAME, events, {
          jobId: `process-chunk-${chunkIndex}-${Date.now()}`,
          removeOnComplete: true,
          removeOnFail: 1000,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `Failed to enqueue chunk ${chunkIndex} (records ${i}..${
            Math.min(i + chunkSize, records.length) - 1
          }): ${message}`,
        );
        throw err;
      }

      if (i + chunkSize < records.length) {
        await sleep(delayMsBetweenChunks);
      }
    }

    this.logger.log('Finished enqueueing all chunks.');
  }

  private async resolveDefaultFilePath(): Promise<string> {
    const candidates = [
      path.resolve(process.cwd(), 'overdue-accounts.json'),
      path.resolve(process.cwd(), '..', 'overdue-accounts.json'),
      path.resolve(process.cwd(), '..', '..', 'overdue-accounts.json'),
    ];

    for (const candidate of candidates) {
      try {
        await fs.access(candidate);
        return candidate;
      } catch {
        // ignore
      }
    }

    return candidates[0];
  }
}
