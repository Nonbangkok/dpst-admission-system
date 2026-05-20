import {
  numeric,
  pgEnum,
  pgTable,
  integer,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const applicationStatus = pgEnum("application_status", [
  "draft",
  "submitted",
  "approved",
  "rejected",
  "frozen",
  "ranked",
  "exported",
]);

export const applications = pgTable(
  "applications",
  {
    id: serial("id").primaryKey(),
    status: applicationStatus("status").notNull().default("draft"),
    nationalId: varchar("national_id", { length: 13 }).notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    announcementOrder: integer("announcement_order").notNull(),
    gpax: numeric("gpax", { precision: 4, scale: 2 }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    frozenAt: timestamp("frozen_at", { withTimezone: true }),
    rankedAt: timestamp("ranked_at", { withTimezone: true }),
    exportedAt: timestamp("exported_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("applications_national_id_unique").on(table.nationalId),
    uniqueIndex("applications_announcement_order_unique").on(
      table.announcementOrder,
    ),
  ],
);
