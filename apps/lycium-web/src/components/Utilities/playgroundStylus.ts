export function compilePlaygroundStylus(source: string): Promise<string> {
  if (typeof Worker === "undefined") return Promise.reject(new Error("Stylus requires a browser worker."));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./playgroundStylus.worker.ts", import.meta.url));
    const finish = () => { clearTimeout(timeout); worker.terminate(); };
    const timeout = setTimeout(() => { finish(); reject(new Error("Stylus compilation timed out.")); }, 5000);
    worker.onmessage = (event: MessageEvent<{ type?: string; css?: string; error?: string }>) => {
      if (event.data?.type !== "stylus-result") return;
      finish();
      if (typeof event.data.css === "string") resolve(event.data.css);
      else reject(new Error(event.data.error || "Stylus compilation failed without a diagnostic."));
    };
    worker.onerror = () => { finish(); reject(new Error("Stylus compiler worker failed.")); };
    worker.postMessage(source);
  });
}
