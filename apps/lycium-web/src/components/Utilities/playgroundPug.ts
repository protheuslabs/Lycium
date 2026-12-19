export function compilePlaygroundPug(source: string): Promise<string> {
  if (typeof Worker === "undefined") return Promise.reject(new Error("Pug requires a browser worker."));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./playgroundPug.worker.ts", import.meta.url));
    let frame: HTMLIFrameElement | undefined;
    const finish = () => { clearTimeout(timeout); worker.terminate(); frame?.remove(); window.removeEventListener("message", receive); };
    const receive = (event: MessageEvent) => {
      if (!frame || event.source !== frame.contentWindow || event.origin !== "null") return;
      finish();
      if (typeof event.data?.html === "string") resolve(event.data.html);
      else reject(new Error(String(event.data?.error ?? "Pug rendering failed.")));
    };
    const timeout = setTimeout(() => { finish(); reject(new Error("Pug compilation timed out.")); }, 5000);
    worker.onmessage = (event: MessageEvent<{ js?: string; error?: string }>) => {
      if (typeof event.data.js !== "string") { finish(); reject(new Error(event.data.error ?? "Pug compilation failed.")); return; }
      // Execute template expressions in an opaque-origin frame with network disabled.
      const code = JSON.stringify(event.data.js).replace(/</g, "\\u003c");
      frame = document.createElement("iframe");
      frame.hidden = true; frame.setAttribute("sandbox", "allow-scripts");
      frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'"><script>try { const html = new Function(${code} + "; return template({});")(); parent.postMessage({html}, "*"); } catch(e) { parent.postMessage({error: String(e)}, "*"); }<\/script>`;
      window.addEventListener("message", receive); document.body.append(frame);
    };
    worker.onerror = () => { finish(); reject(new Error("Pug compiler worker failed.")); };
    worker.postMessage(source);
  });
}
