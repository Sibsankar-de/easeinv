export interface RetryOptions {
  retries?: number;
  delay?: number;
  onAttempt?: (attempt: number, retries: number) => void;
  onError?: (error: unknown, attempt: number, retries: number) => void;
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const { retries = 10, delay = 2000, onAttempt, onError } = options;

  if (retries < 1) {
    throw new RangeError("retries must be at least 1");
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      onAttempt?.(attempt, retries);
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      onError?.(error, attempt, retries);
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}
