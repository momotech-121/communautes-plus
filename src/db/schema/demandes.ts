import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { statutDemandeAccesEnum } from "./enums";

// Demandes d'accès déposées depuis le formulaire public. Une demande ne donne aucun droit :
// seul un administrateur la transforme en compte. Aucune adresse IP n'est conservée.
export const accessRequests = pgTable(
  "access_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    communityName: text("community_name").notNull(),
    roleInCommunity: text("role_in_community"),
    message: text("message"),
    status: statutDemandeAccesEnum("status").notNull().default("en_attente"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
    // Compte créé à l'acceptation, pour retrouver la fiche depuis la demande.
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("access_requests_status_idx").on(t.status, t.createdAt),
    // Une seule demande en attente par adresse : les envois répétés ne remplissent pas la file.
    uniqueIndex("access_requests_email_en_attente_uniq").on(t.email).where(sql`${t.status} = 'en_attente'`),
  ],
);