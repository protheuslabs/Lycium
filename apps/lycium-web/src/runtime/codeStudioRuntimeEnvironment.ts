/** Observations only: browser feature presence does not establish Node compatibility. */
export function inspectStudioRuntimeEnvironment(environment: {
  secureContext: boolean; crossOriginIsolated: boolean; sharedArrayBuffer: boolean;
  workers: boolean; serviceWorkers: boolean; indexedDB: boolean;
} = {
  secureContext: globalThis.isSecureContext === true,
  crossOriginIsolated: globalThis.crossOriginIsolated === true,
  sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
  workers: typeof Worker !== "undefined",
  serviceWorkers: typeof navigator !== "undefined" && "serviceWorker" in navigator,
  indexedDB: typeof indexedDB !== "undefined",
}) {
  const blockers = [
    ...(!environment.secureContext ? ["A secure context is required."] : []),
    ...(!environment.crossOriginIsolated ? ["Cross-origin isolation is not enabled."] : []),
    ...(!environment.sharedArrayBuffer ? ["SharedArrayBuffer is unavailable."] : []),
    ...(!environment.workers ? ["Web Workers are unavailable."] : []),
    ...(!environment.serviceWorkers ? ["Service Workers are unavailable."] : []),
  ];
  return { ...environment, isolationPrerequisitesMet: blockers.length === 0, blockers,
    nodeRuntimeAvailable: false as const, reason: "No Node process runtime is integrated; runtime licensing and deployment require separate approval." };
}
