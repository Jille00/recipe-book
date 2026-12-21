import { beforeEach, describe, expect, it, vi } from "vitest";

// Runs the real queries against a fake driver, so the SQL they send can be
// checked without a database.
const { state } = vi.hoisted(() => ({
  state: { queries: [] as string[], error: null as Error | null },
}));

vi.mock("@/lib/db", async () => {
  const { drizzle } = await import("drizzle-orm/pg-proxy");
  const schema = await import("@/lib/db/schema");
  const db = drizzle(
    async (query) => {
      state.queries.push(query);
      if (state.error) throw state.error;
      return { rows: [] };
    },
    { schema }
  );
  return { ...schema, db };
});

import { addFavorite } from "./favorites";
import { getRecipeByCode, getRecipeById, getRecipeBySlug } from "./recipes";

const ID = "00000000-0000-4000-8000-000000000000";

beforeEach(() => {
  state.queries = [];
  state.error = null;
});

describe("single recipe queries", () => {
  // The edit form saves back what these load: leaving the colour out erased
  // the cook's pick on every edit.
  it.each([
    ["getRecipeBySlug", () => getRecipeBySlug(ID, "soup")],
    ["getRecipeById", () => getRecipeById(ID)],
    ["getRecipeByCode", () => getRecipeByCode("abc")],
  ])("%s loads the picked colour", async (_name, run) => {
    await run();
    expect(state.queries).toHaveLength(1);
    expect(state.queries[0]).toContain('"recipe"."colour"');
  });
});

describe("addFavorite", () => {
  it("returns false when the recipe was deleted in the meantime", async () => {
    // Drizzle wraps this, so the code ends up on the error's cause.
    state.error = Object.assign(new Error("fk"), { code: "23503" });
    await expect(addFavorite(ID, ID)).resolves.toBe(false);
  });

  it("rethrows any other database error", async () => {
    state.error = Object.assign(new Error("boom"), { code: "08006" });
    await expect(addFavorite(ID, ID)).rejects.toThrow();
  });
});
