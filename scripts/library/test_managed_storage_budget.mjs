import assert from "node:assert/strict";
import { projectManagedStorageBudget } from "./managed_storage_budget.mjs";

const underCap = projectManagedStorageBudget({
  currentBytes: 50,
  projectedBytes: 20,
  baselineBytes: 40,
  maxAdditionalBytes: 40,
});
assert.deepEqual(underCap, {
  projectedTotalBytes: 70,
  projectedAdditionalBytes: 30,
  remainingBudgetBytes: 10,
});

assert.throws(
  () => projectManagedStorageBudget({
    currentBytes: 70,
    projectedBytes: 11,
    baselineBytes: 40,
    maxAdditionalBytes: 40,
  }),
  /exceeds the authorized budget/,
);
assert.throws(
  () => projectManagedStorageBudget({
    currentBytes: 50,
    projectedBytes: -1,
    baselineBytes: 40,
    maxAdditionalBytes: 40,
  }),
  /projectedBytes must be a non-negative safe integer/,
);

process.stdout.write("Managed storage budget projection tests passed.\n");
