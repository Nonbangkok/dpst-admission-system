/**
 * Message to show for a failed action. Database errors carry a `cause` and their
 * own message is the raw SQL, so those fall back to the given text.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && !error.cause ? error.message : fallback;
}
