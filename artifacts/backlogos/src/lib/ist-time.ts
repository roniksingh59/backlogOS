export type ISTGreeting = 'Good morning' | 'Good afternoon' | 'Good evening';

/**
 * Returns the current hour (0-23) in Indian Standard Time (Asia/Kolkata, UTC+5:30).
 */
export function getISTHour(date: Date = new Date()): number {
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).format(date);
    const parsed = Number.parseInt(formatted, 10);
    if (Number.isFinite(parsed)) {
      return parsed % 24;
    }
  } catch {
    // Fallback to fixed UTC+5:30 offset if Intl timezone lookup fails
  }
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  const istMinutes = (utcMinutes + 330) % 1440;
  return Math.floor(istMinutes / 60);
}

/**
 * Returns a greeting based on Indian Standard Time (Asia/Kolkata):
 * - 05:00 – 11:59 IST -> Good morning
 * - 12:00 – 16:59 IST -> Good afternoon
 * - 17:00 – 04:59 IST -> Good evening
 */
export function getISTGreeting(date: Date = new Date()): ISTGreeting {
  const hour = getISTHour(date);
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Formats total accumulated logged-in seconds cleanly for profile display.
 */
export function formatLoggedInDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (safeSeconds === 0) return '0m';
  if (safeSeconds < 60) return '< 1m';

  const totalMinutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h ${minutes}m` : `${days}d ${minutes}m`;
  }

  if (hours >= 1) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }

  return `${minutes}m`;
}
