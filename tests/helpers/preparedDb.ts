import { PGlite } from "@electric-sql/pglite";

/**
 * Prepares a database once per test file, then hands every test its own fresh copy. Starting PostgreSQL from nothing
 * takes about five times as long as restoring a copy. A copy keeps tables, rows and grants, but nothing of the session
 * (`set role`): do that on each copy.
 */
export const preparedDb = (prepare: (db: PGlite) => Promise<void>): (() => Promise<PGlite>) => {
  let saved: Promise<Blob> | null = null;
  const save = async (): Promise<Blob> => {
    const db = new PGlite();
    try {
      await prepare(db);
      await db.exec("checkpoint");
      return await db.dumpDataDir("none");
    } finally {
      await db.close();
    }
  };
  return async () => PGlite.create({ loadDataDir: await (saved ??= save()) });
};
