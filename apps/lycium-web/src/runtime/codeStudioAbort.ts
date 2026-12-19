/** Stop waiting for shared work without terminating a compiler used by other builds. */
export function waitForStudioTask<T>(task: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return task;
  if (signal.aborted) {
    void task.catch(() => undefined);
    return Promise.reject(signal.reason ?? new DOMException("Operation cancelled.", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const abort = () => { signal.removeEventListener("abort", abort); reject(signal.reason ?? new DOMException("Operation cancelled.", "AbortError")); };
    signal.addEventListener("abort", abort, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
