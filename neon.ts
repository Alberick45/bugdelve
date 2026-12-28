import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Phase 1A uses custom username/password auth in server/auth.mjs.
  // Neon Auth intentionally disabled. Postgres is the Neon project DB.
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
});
