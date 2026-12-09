// One queue for the workout screen's database calls. Taps can come faster than SQLite answers
// (three quick "+" taps, a ✓ right after), and a service that opens a transaction must not see
// other queries interleaved (see SqlDatabase.transaction), so calls run strictly one at a time
// and in tap order.

let tail: Promise<unknown> = Promise.resolve();

/** Runs `fn` after every call queued before it; resolves or rejects with its result. */
export function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = tail.then(fn, fn);
  tail = run.catch(() => undefined);
  return run;
}
