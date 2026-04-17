import { Injectable } from '@nestjs/common';

@Injectable()
export class LogService {
  private logs = new Map<string, Date>();
  getLastSent(userId: string): Date | null {
    return this.logs.get(userId) || null;
  }

  record(userId: string): void {
    this.logs.set(userId, new Date());
  }

  alreadyProcessed(userId: string): boolean {
    const last = this.getLastSent(userId);
    if (!last) return false;

    return Date.now() - last.getTime() < 1000; // duplicate protection
  }
}
