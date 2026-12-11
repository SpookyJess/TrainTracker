const DAY_MS = 86_400_000;

function toUtcMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Monday (YYYY-MM-DD) of the week containing `day`. UTC arithmetic: DST cannot shift it. */
export function weekStartKey(day: string): string {
  const ms = toUtcMs(day);
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return fromUtcMs(ms - sinceMonday * DAY_MS);
}

/**
 * Weekly streaks. Weeks run Monday to Sunday, counted from the week of the earliest
 * trained day up to the week containing `today`. Days after `today` are ignored.
 * The current, unfinished week adds one only when already met and never breaks the run.
 */
export function streaks(
  trainedDays: ReadonlySet<string>,
  goal: number,
  today: string,
): { current: number; best: number } {
  const perWeek = new Map<string, number>();
  for (const day of trainedDays) {
    if (day > today) continue;
    const wk = weekStartKey(day);
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1);
  }
  if (perWeek.size === 0) return { current: 0, best: 0 };

  const first = [...perWeek.keys()].sort()[0];
  const thisWeek = weekStartKey(today);
  let best = 0;
  let run = 0;
  let current = 0;
  for (let ms = toUtcMs(first); ms <= toUtcMs(thisWeek); ms += 7 * DAY_MS) {
    const wk = fromUtcMs(ms);
    const met = (perWeek.get(wk) ?? 0) >= goal;
    if (wk === thisWeek) {
      // The unfinished week only counts when met; otherwise it neither adds nor breaks.
      if (met) {
        run += 1;
        best = Math.max(best, run);
        current = run;
      } else {
        current = run;
      }
    } else if (met) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return { current, best };
}

export type PlanStatus = 'pending' | 'done' | 'skipped' | 'missed';

export function planStatus(input: {
  day: string;
  today: string;
  stored: 'done' | 'skipped' | null;
  fulfilled: boolean;
}): PlanStatus {
  if (input.fulfilled || input.stored === 'done') return 'done';
  if (input.stored === 'skipped') return 'skipped';
  return input.day < input.today ? 'missed' : 'pending';
}
