import { and, asc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { QUEUE_PAGE_SIZE, type QueueFilters } from "./queue-params";

// Oldest submission first; never-submitted drafts go last.
const submittedOrder = sql`coalesce(${applications.submittedAt}, 'infinity'::timestamptz)`;

function queueWhere(filters: Pick<QueueFilters, "q" | "status">): SQL | undefined {
  const search = filters.q
    ? or(
        like(applications.firstName, `%${filters.q}%`),
        like(applications.lastName, `%${filters.q}%`),
        like(applications.nationalId, `%${filters.q}%`),
        like(applications.schoolName, `%${filters.q}%`)
      )
    : undefined;
  const status = filters.status ? eq(applications.status, filters.status) : undefined;
  return and(search, status);
}

/** One page of the review queue plus the total number of matching applications. */
export async function getReviewQueuePage(filters: QueueFilters) {
  const where = queueWhere(filters);
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(applications)
    .where(where);

  const pageCount = Math.max(1, Math.ceil(total / QUEUE_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);

  const rows = await db
    .select({
      id: applications.id,
      firstName: applications.firstName,
      lastName: applications.lastName,
      nationalId: applications.nationalId,
      schoolName: applications.schoolName,
      gpax: applications.gpax,
      status: applications.status,
      submittedAt: applications.submittedAt,
      announcementOrder: applications.announcementOrder,
    })
    .from(applications)
    .where(where)
    .orderBy(submittedOrder, asc(applications.id))
    .limit(QUEUE_PAGE_SIZE)
    .offset((page - 1) * QUEUE_PAGE_SIZE);

  return { rows, total, page, pageCount };
}

/** The application after `currentId` in the same filtered queue, or null at the end. */
export async function findNextInQueue(
  currentId: number,
  filters: Pick<QueueFilters, "q" | "status">
): Promise<number | null> {
  const after = sql`(${submittedOrder}, ${applications.id}) > (
    select coalesce(a.submitted_at, 'infinity'::timestamptz), a.id from applications a where a.id = ${currentId}
  )`;
  const [next] = await db
    .select({ id: applications.id })
    .from(applications)
    .where(and(queueWhere(filters), after))
    .orderBy(submittedOrder, asc(applications.id))
    .limit(1);
  return next?.id ?? null;
}
