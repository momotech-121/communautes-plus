import { sql } from "drizzle-orm";
import { bigint, check, date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { communities } from "./communities";
import { statutConventionEnum } from "./enums";

// Espace confidentiel : aucune route ni requête exposée aux responsables.
export const conventions = pgTable(
  "conventions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
      .notNull()
      .references(() => communities.id, { onDelete: "restrict" }),
    reference: text("reference").notNull().unique(),
    purpose: text("purpose").notNull(),
    signedAt: date("signed_at", { mode: "string" }),
    startsAt: date("starts_at", { mode: "string" }).notNull(),
    expiresAt: date("expires_at", { mode: "string" }).notNull(),
    // Statut enregistré. "Expire bientôt" et "expirée" sont déduits de expiresAt.
    status: statutConventionEnum("status").notNull().default("en_preparation"),
    // Jamais une URL : seulement la clé dans le stockage privé.
    privateStorageKey: text("private_storage_key"),
    fileName: text("file_name"),
    fileMimeType: text("file_mime_type"),
    fileSizeBytes: bigint("file_size_bytes", { mode: "number" }),
    internalNotes: text("internal_notes").notNull().default(""),
    followUpUserId: uuid("follow_up_user_id").references(() => users.id, { onDelete: "set null" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("conventions_community_idx").on(t.communityId),
    index("conventions_expires_idx").on(t.expiresAt),
    check("conventions_dates_coherentes", sql`${t.expiresAt} >= ${t.startsAt}`),
  ],
);
