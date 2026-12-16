import { sql } from "drizzle-orm";
import { check, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { statutCommunauteEnum } from "./enums";

export const communities = pgTable(
  "communities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    // Ancienne colonne d'adresse externe, jamais affichée : le logo est désormais déposé (logoKey).
    logoUrl: text("logo_url"),
    // Logo déposé par la communauté : clé du WebP réencodé dans le stockage privé.
    logoKey: text("logo_key"),
    // Date du dernier logo, ajoutée à l'adresse de l'image pour renouveler le cache.
    logoUpdatedAt: timestamp("logo_updated_at", { withTimezone: true }),
    // Dimensions du logo en pixels : le cadre prend sa taille finale avant que l'image arrive.
    logoLargeur: integer("logo_largeur"),
    logoHauteur: integer("logo_hauteur"),
    domains: text("domains").array().notNull().default(sql`'{}'::text[]`),
    foundedOn: date("founded_on", { mode: "string" }),
    location: text("location"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    socialLinks: jsonb("social_links").$type<Record<string, string>>().notNull().default({}),
    status: statutCommunauteEnum("status").notNull().default("active"),
    estimatedMembers: integer("estimated_members"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    // Suppression logique : une communauté archivée garde son historique.
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    // Publication explicite dans l'espace public. Nul : rien n'est visible sans compte.
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // Position sur la carte, à l'échelle du quartier. Facultative, les deux ou aucune.
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
  },
  (t) => [
    // Doublon raisonnable : deux communautés actives ne peuvent pas porter le même nom.
    uniqueIndex("communities_name_actif_uniq")
      .on(sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    index("communities_status_idx").on(t.status),
    check("communities_position_complete", sql`(${t.latitude} is null) = (${t.longitude} is null)`),
    check("communities_effectif_positif", sql`${t.estimatedMembers} is null or ${t.estimatedMembers} >= 0`),
  ],
);

// Rattachement d'un responsable à une ou plusieurs communautés.
export const communityMemberships = pgTable(
  "community_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    communityId: uuid("community_id")
      .notNull()
      .references(() => communities.id, { onDelete: "cascade" }),
    membershipRole: text("membership_role").notNull().default("responsable"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("memberships_user_community_uniq").on(t.userId, t.communityId), index("memberships_community_idx").on(t.communityId)],
);
