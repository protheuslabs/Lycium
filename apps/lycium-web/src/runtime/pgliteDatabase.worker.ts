import { PGlite } from "@electric-sql/pglite";
import { worker } from "@electric-sql/pglite/worker";

void worker({
  async init(options) {
    if (!options.dataDir?.startsWith("idb://lycium-database-studio-")) {
      throw new Error("Database Studio requires a project-scoped IndexedDB database directory.");
    }
    return new PGlite({
      dataDir: options.dataDir,
      ...(options.loadDataDir ? { loadDataDir: options.loadDataDir } : {}),
    });
  },
});
