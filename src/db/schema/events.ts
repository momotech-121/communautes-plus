import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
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
    // Publication explicite dans l'agenda public.
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // Inscriptions du public : fermées par défaut, capacité facultative.
    registrationOpen: boolean("registration_open").notNull().default(false),
    capacity: integer("capacity"),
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
    check("events_capacite_positive", sql`${t.capacity} is null or ${t.capacity} > 0`),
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

// Présences déclarées par les participants en scannant le QR code de l'Institut.
// Strict nécessaire : un nom (pour éviter les doublons) et la tranche d'âge (pour les
// jeunes bénéficiaires). Ni contact, ni adresse IP. Visible du seul responsable de la
// communauté et de l'Institut.
export const eventCheckins = pgTable(
  "event_checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    // Nom normalisé (minuscules, sans accents ni espaces doublés) : une personne, une présence.
    nameKey: text("name_key").notNull(),
    isYouth: boolean("is_youth").notNull(),
    // Coordonnées facultatives, laissées par la personne pour être recontactée.
    // Le téléphone est stocké au format international (+22890123456). Effacées un an après l'événement.
    email: text("email"),
    phone: text("phone"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("event_checkins_personne_uniq").on(t.eventId, t.nameKey), index("event_checkins_event_idx").on(t.eventId, t.createdAt)],
);

// Affiche (une au plus) et photos d'un événement. Toujours des images réencodées par
// le serveur en WebP, sans métadonnées. Elles deviennent visibles du public quand
// l'événement est publié ; avant, elles suivent les règles de portée de l'événement.
export const eventMedia = pgTable(
  "event_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"affiche" | "photo">().notNull(),
    storageKey: text("storage_key").notNull().unique(),
    thumbKey: text("thumb_key").notNull().unique(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    caption: text("caption").notNull().default(""),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("event_media_kind", sql`${t.kind} in ('affiche', 'photo')`),
    check("event_media_dimensions", sql`${t.width} > 0 and ${t.height} > 0 and ${t.sizeBytes} > 0`),
    uniqueIndex("event_media_une_affiche").on(t.eventId).where(sql`${t.kind} = 'affiche'`),
    index("event_media_event_idx").on(t.eventId, t.kind, t.createdAt),
  ],
);

// Inscriptions du public à un événement publié. Strict nécessaire : nom, adresse pour
// que l'organisateur puisse prévenir, tranche d'âge ; téléphone facultatif, au format
// international (+22890123456). Visibles du seul responsable de la
// communauté et de l'Institut ; effacées un an après la fin de l'événement.
export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    isYouth: boolean("is_youth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("event_registrations_email_uniq").on(t.eventId, t.email),
    index("event_registrations_event_idx").on(t.eventId, t.createdAt),
  ],
);
