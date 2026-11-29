// Bounded async execution helper (Phase 1 — opt-in).
// Callers keep their existing provider calls; this only adds a wall-clock budget
// and an AbortSignal so stalled upstream work cannot hold a request forever.
export function createAbortBudget(milliseconds) {
  const controller = new AbortController();
  const ms = Number.isFinite(milliseconds) && milliseconds > 0 ? milliseconds : 0;
  let timer = null;
  if (ms) timer = setTimeout(() => { try { controller.abort('timeout'); } catch (_) {} }, ms);
  return {
    signal: controller.signal,
    clear() { if (timer) clearTimeout(timer); timer = null; },
  };
}

/**
 * Run fn with a timeout. fn receives { signal }.
 * Resolves with fn's value; rejects with an Error whose `code` is stable.
 */
export function runWithTimeout(fn, { milliseconds = 0, code = 'upstream_timeout' } = {}) {
  if (typeof fn !== 'function') return Promise.reject(new TypeError('invalid_task'));
  const budget = createAbortBudget(milliseconds);
  if (!milliseconds) {
    return Promise.resolve().then(() => fn({ signal: budget.signal }));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      budget.clear();
      reject(error);
    };
    budget.signal.addEventListener('abort', () => {
      const error = new Error(code);
      error.code = code;
      fail(error);
    }, { once: true });
    Promise.resolve()
      .then(() => fn({ signal: budget.signal }))
      .then((value) => {
        if (settled) return;
        settled = true;
        budget.clear();
        resolve(value);
      })
      .catch(fail);
  });
}
