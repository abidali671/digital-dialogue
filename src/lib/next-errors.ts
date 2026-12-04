/**
 * True when `notFound()` threw.
 * Catch blocks must rethrow this or Next renders a 200 (or follows the catch's redirect).
 *
 * Next.js 15 throws digest `NEXT_HTTP_ERROR_FALLBACK;404`.
 * Older versions used `NEXT_NOT_FOUND`.
 */
const NOT_FOUND_DIGESTS = new Set([
  "NEXT_HTTP_ERROR_FALLBACK;404",
  "NEXT_NOT_FOUND",
]);

export function isNextNotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  if (
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    NOT_FOUND_DIGESTS.has((error as { digest: string }).digest)
  ) {
    return true;
  }

  if (error instanceof Error && error.cause !== undefined) {
    return isNextNotFound(error.cause);
  }

  return false;
}
