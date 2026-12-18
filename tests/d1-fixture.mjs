import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../migrations/0001_developers.sql", import.meta.url), "utf8"));
  const db = {
    prepare(query) {
      const statement = sqlite.prepare(query);
      return {
        bind(...args) {
          return {
            first: () => statement.get(...args),
            all: () => ({ results: statement.all(...args) }),
            run: () => statement.columns().length ? { results: statement.all(...args) } : { meta: statement.run(...args) },
          };
        },
      };
    },
    batch: (statements) => statements.map((s) => s.run()),
  };
  return { sqlite, db };
}
