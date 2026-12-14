import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

// Type commun à la connexion PostgreSQL de production et à PGlite utilisé dans les tests.
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
