import { expect, it } from "vitest";
import { inspectStudioRuntimeEnvironment } from "./codeStudioRuntimeEnvironment";

it("distinguishes isolation prerequisites from an installed Node runtime", () => {
  const ready = { secureContext: true, crossOriginIsolated: true, sharedArrayBuffer: true, workers: true, serviceWorkers: true, indexedDB: true };
  expect(inspectStudioRuntimeEnvironment(ready)).toMatchObject({ isolationPrerequisitesMet: true, nodeRuntimeAvailable: false, blockers: [] });
  expect(inspectStudioRuntimeEnvironment({ ...ready, crossOriginIsolated: false, sharedArrayBuffer: false }))
    .toMatchObject({ isolationPrerequisitesMet: false, nodeRuntimeAvailable: false, blockers: [expect.stringContaining("isolation"), expect.stringContaining("SharedArrayBuffer")] });
});
