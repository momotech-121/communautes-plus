import { sql } from "drizzle-orm";
import { bigint, check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { communities } from "./communities";
import { statutEvenementEnum, typeEvenementEnum } from "./enums";

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
      .notNull()
      .references(() => communities.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    type: typeEvenementEnum("type").notNull().default("atelier"),
    location: text("location"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: statutEvenementEnum("status").notNull().default("brouillon"),
    objectives: text("objectives").notNull().default(""),
    outcomes: text("outcomes").notNull().default(""),
    // Nombres agrégés : pas d'identités collectées par défaut.
    attendanceCount: integer("attendance_count"),
    youthCount: integer("youth_count"),
    reportText: text("report_text").notNull().default(""),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    // Renseignés quand l'Institut valide l'événement déclaré par un responsable.
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    validatedBy: uuid("validated_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("events_community_start_idx").on(t.communityId, t.startsAt),
    index("events_start_idx").on(t.startsAt),
    index("events_status_idx").on(t.status),
    check("events_dates_coherentes", sql`${t.endsAt} >= ${t.startsAt}`),
    check("events_participants_positifs", sql`${t.attendanceCount} is null or ${t.attendanceCount} >= 0`),
    check(
      "events_jeunes_coherents",
      sql`${t.youthCount} is null or (${t.youthCount} >= 0 and ${t.youthCount} <= coalesce(${t.attendanceCount}, ${t.youthCount}))`,
    ),
  ],
);

export const eventAttachments = pgTable(
  "event_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("event_attachments_event_idx").on(t.eventId), check("event_attachments_taille", sql`${t.sizeBytes} > 0`)],
);
