// Pure streak logic. Timestamps are passed in so everything is testable.
// Framing rule: a slip begins a new streak; the old number is kept only
// as a private best, never thrown back at the user.

const DAY_MS = 86400000;

export function newStreak(now) {
  return { startedAt: now, keptCount: 0, slipCount: 0, bestDays: 0 };
}

export function streakDays(streak, now) {
  return Math.max(0, Math.floor((now - streak.startedAt) / DAY_MS));
}

export function recordKept(streak, now) {
  return {
    ...streak,
    keptCount: streak.keptCount + 1,
    bestDays: Math.max(streak.bestDays, streakDays(streak, now)),
  };
}

// The one sentence every surface uses for the streak. Never says
// "day zero" and never throws a lost number at anyone.
export function dayLine(streak, now) {
  if (!streak) return 'Today can be the first day of your vow.';
  const days = streakDays(streak, now);
  if (days === 0) return 'Today is the first day of your vow.';
  if (days === 1) return 'Day 1 of your vow.';
  return `Day ${days} of your vow.`;
}

export function recordSlip(streak, now) {
  return {
    ...streak,
    startedAt: now,
    slipCount: streak.slipCount + 1,
    bestDays: Math.max(streak.bestDays, streakDays(streak, now)),
  };
}
