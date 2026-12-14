export { connect, DEFAULT_MIGRATIONS, runMigrations } from "./connect.ts";
export * as schema from "./schema.ts";
export {
  type Database,
  type NoteRecord,
  PgStore,
  PgWikiSearch,
  STATISTICS_LIMIT,
  type StatisticInput,
  type WikiHit,
} from "./store.ts";
