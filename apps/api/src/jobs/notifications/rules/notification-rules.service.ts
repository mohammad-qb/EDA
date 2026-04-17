import { Injectable } from '@nestjs/common';
import { LogService } from '../services/log.service';
import { addDays, getHours, isBefore, max, set } from 'date-fns';

@Injectable()
export class NotificationRulesService {
  constructor(private readonly logService: LogService) {}
  canSend(userId: string): boolean {
    const lastSent = this.logService.getLastSent(userId);
    if (!lastSent) return true;

    const now = new Date();
    const nextAllowed = addDays(lastSent, 3);
    return !isBefore(now, nextAllowed);
  }

  isRestrictedTime(date: Date): boolean {
    const hour = getHours(date);

    if (hour >= 22 || hour < 8) return true;
    return hour >= 13 && hour <= 14;
  }

  getNextAvailableDelay(userId: string): number {
    const now = new Date();

    let next = now;

    // Handle 3-day rule
    const lastSent = this.logService.getLastSent(userId);
    if (lastSent) {
      const nextAllowed = addDays(lastSent, 3);
      next = max([next, nextAllowed]);
    }

    // Handle restricted time
    if (this.isRestrictedTime(next)) {
      next = addDays(
        set(next, { hours: 8, minutes: 0, seconds: 0, milliseconds: 0 }),
        1,
      );
    }

    return next.getTime() - now.getTime();
  }
}
