
let writeQueue: Promise<unknown> =
  Promise.resolve();

/**
 * Serialize database write operations.
 */
export function enqueueDatabaseWrite<T>(
  operation: () => Promise<T>
): Promise<T> {

  const result =
    writeQueue.then(operation);

  // Keep processing operations after failures.
  writeQueue = result.catch(() => {});

  return result;
}
