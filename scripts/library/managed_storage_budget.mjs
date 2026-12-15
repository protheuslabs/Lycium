export function projectManagedStorageBudget({
  currentBytes,
  projectedBytes,
  baselineBytes,
  maxAdditionalBytes,
}) {
  for (const [name, value] of Object.entries({
    currentBytes,
    projectedBytes,
    baselineBytes,
    maxAdditionalBytes,
  })) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`${name} must be a non-negative safe integer`);
    }
  }

  const projectedTotalBytes = currentBytes + projectedBytes;
  const projectedAdditionalBytes = projectedTotalBytes - baselineBytes;
  const remainingBudgetBytes = baselineBytes + maxAdditionalBytes - projectedTotalBytes;
  if (projectedAdditionalBytes > maxAdditionalBytes) {
    throw new Error(
      `Projected managed storage exceeds the authorized budget by ${projectedAdditionalBytes - maxAdditionalBytes} bytes`,
    );
  }

  return {
    projectedTotalBytes,
    projectedAdditionalBytes,
    remainingBudgetBytes,
  };
}
