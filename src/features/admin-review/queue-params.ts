export const QUEUE_STATUSES = ["draft", "submitted", "approved", "rejected", "ranked", "exported"] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export const QUEUE_PAGE_SIZE = 25;

export interface QueueFilters {
  q: string;
  status: QueueStatus | "";
  page: number;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function isQueueStatus(value: string): value is QueueStatus {
  return (QUEUE_STATUSES as readonly string[]).includes(value);
}

/** Reads the review-queue filters from URL search params, dropping anything invalid. */
export function parseQueueFilters(params: RawParams): QueueFilters {
  const q = first(params.q).trim().slice(0, 100);
  const status = first(params.status);
  const page = Number.parseInt(first(params.page), 10);
  return {
    q,
    status: isQueueStatus(status) ? status : "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** "?q=…&status=…&page=…" with defaults left out, or "" when there is nothing to keep. */
export function queueQueryString(filters: Partial<QueueFilters>): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}
