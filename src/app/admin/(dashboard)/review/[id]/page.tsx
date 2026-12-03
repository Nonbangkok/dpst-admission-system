import React from "react";
import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/server/auth/admin-session";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { eq } from "drizzle-orm";
import ReviewCanvas from "@/features/admin-review/components/review-canvas";
import { parseQueueFilters, queueQueryString } from "@/features/admin-review/queue-params";
import { findNextInQueue } from "@/features/admin-review/queue";

export const revalidate = 0; // Disable static cache for absolute precision

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

interface PageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function AdminReviewDetailPage({ params, searchParams }: PageProps) {
  // Layouts don't protect page data: check the session before any data access
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const resolvedParams = await params;
  const appId = Number(resolvedParams.id);

  if (isNaN(appId)) {
    return notFound();
  }

  // Fetch applicant, their course grades, and all associated secure documents
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, appId),
    columns: { passwordHash: false, resetPin: false, resetPinExpiresAt: false },
    with: {
      grades: true,
      attachments: true,
    },
  });

  if (!app) {
    return notFound();
  }

  // Keep the reviewer's queue (filters + page) for "back" and "next application"
  const filters = parseQueueFilters(await searchParams);
  const filterQuery = queueQueryString({ q: filters.q, status: filters.status });
  const nextId = await findNextInQueue(app.id, filters);

  return (
    <ReviewCanvas
      application={app}
      backHref={`/admin/review${queueQueryString(filters)}`}
      nextHref={nextId === null ? null : `/admin/review/${nextId}${filterQuery}`}
    />
  );
}
