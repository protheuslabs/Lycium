/** Trusted bootstrap for a disposable, opaque-origin test worker. */
export function studioTestWorkerDocument(bundle: string, token: string) {
  const bytes = new TextEncoder().encode(bundle + "\n//# sourceURL=lycium-test-bundle.js");
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const data = btoa(binary);
  const bootstrap = `try {
    const worker = new Worker("data:text/javascript;base64,${data}", {type: "module"});
    worker.onmessage = event => { parent.postMessage(event.data, "*"); worker.terminate(); };
    worker.onerror = event => { parent.postMessage({type: "lycium-studio-test", token: ${JSON.stringify(token)}, results: [{name: "Worker execution", passed: false, error: event.message || "Test worker failed."}]}, "*"); worker.terminate(); };
  } catch (error) {
    parent.postMessage({type: "lycium-studio-test", token: ${JSON.stringify(token)}, results: [{name: "Worker initialization", passed: false, error: String(error)}]}, "*");
  }`;
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; worker-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"></head><body><script>${bootstrap}</script></body></html>`;
}
