/**
 * Like setInterval, but keeps its pace in a background tab. Browsers slow the
 * timers of a hidden page (to about once a minute after a few minutes), which
 * would freeze the countdown in the tab title. The timers of a web worker are
 * not slowed that way, so the beat comes from one. Falls back to setInterval
 * where a worker cannot be made. Returns a function that stops it.
 */
export function tick(callback: () => void, ms: number): () => void {
  let stopped = false;
  let worker: Worker | null = null;
  let url: string | null = null;
  let fallback: ReturnType<typeof setInterval> | null = null;

  const fallBackToInterval = () => {
    if (!stopped && fallback === null) fallback = setInterval(callback, ms);
  };

  try {
    url = URL.createObjectURL(
      new Blob([`setInterval(() => postMessage(0), ${ms});`], {
        type: "text/javascript",
      }),
    );
    worker = new Worker(url);
    worker.onmessage = () => callback();
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      fallBackToInterval();
    };
  } catch {
    // no Worker, or a content security policy that forbids blob workers
    fallBackToInterval();
  }

  return () => {
    stopped = true;
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    if (fallback !== null) clearInterval(fallback);
  };
}
