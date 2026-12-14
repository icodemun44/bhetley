import { describe, expect, it } from "vitest";
import { BadgeKind } from "@bhetly/types";
import { createBadgeDefinitionSchema } from "./schemas.js";

function baseInput(overrides: Record<string, unknown> = {}) {
  return {
    kind: BadgeKind.Custom,
    titleKey: "quests.badge.example.title",
    descriptionKey: "quests.badge.example.description",
    iconKey: "quests.badge.example.icon",
    ...overrides,
  };
}

describe("createBadgeDefinitionSchema appearance fields", () => {
  it("accepts a badge with no appearance fields (legacy text-only)", () => {
    const result = createBadgeDefinitionSchema.safeParse(baseInput());
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.shape).toBeNull();
      expect(result.data.backgroundColor).toBeNull();
      expect(result.data.imageUrl).toBeNull();
    }
  });

  it("accepts a valid shape, hex colors, and a curated icon name", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({
        shape: "HEXAGON",
        backgroundColor: "#B4362A",
        borderColor: "#000000",
        iconName: "trophy",
      }),
    );
    expect(result.success).toBe(true);
  });

  it("rejects an unknown shape", () => {
    const result = createBadgeDefinitionSchema.safeParse(baseInput({ shape: "TRIANGLE" }));
    expect(result.success).toBe(false);
  });

  it("rejects a malformed hex color", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({ shape: "CIRCLE", backgroundColor: "red" }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects a hex color missing the leading #", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({ shape: "CIRCLE", backgroundColor: "B4362A" }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects an icon name outside the curated list", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({ shape: "CIRCLE", iconName: "skull-and-crossbones" }),
    );
    expect(result.success).toBe(false);
  });

  it("accepts a valid imageUrl and opaque designConfig", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({
        shape: "SHIELD",
        imageUrl: "https://example.com/badges/abc123.png",
        designConfig: { layers: [{ type: "image", x: 0, y: 0 }] },
      }),
    );
    expect(result.success).toBe(true);
  });

  it("rejects a non-URL imageUrl", () => {
    const result = createBadgeDefinitionSchema.safeParse(
      baseInput({ shape: "SHIELD", imageUrl: "not-a-url" }),
    );
    expect(result.success).toBe(false);
  });
});
