import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider, ServerProviderModel } from "@t3tools/contracts/server";
import { describe, expect, it } from "vite-plus/test";

import { chooseRoutedTier, resolveModelRouteTiers } from "./modelRouting.ts";

const claude = ProviderInstanceId.make("claudeAgent");

function model(slug: string, overrides: Partial<ServerProviderModel> = {}): ServerProviderModel {
  return { slug, name: slug, isCustom: false, capabilities: null, ...overrides };
}

const effort = (defaultId: string) => ({
  capabilities: {
    optionDescriptors: [
      {
        id: "effort",
        label: "Reasoning",
        type: "select" as const,
        options: ["low", "medium", "high", "max", "ultrathink"].map((id) => ({
          id,
          label: id,
          ...(id === defaultId ? { isDefault: true } : {}),
        })),
        promptInjectedValues: ["ultrathink"],
      },
    ],
  },
});

function provider(models: ReadonlyArray<ServerProviderModel>): ServerProvider {
  return {
    instanceId: claude,
    driver: ProviderDriverKind.make("claudeAgent"),
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt: "2026-12-01T00:00:00.000Z",
    models,
    slashCommands: [],
    skills: [],
  };
}

describe("resolveModelRouteTiers", () => {
  it("uses the cheap text model for quick and one effort level up for deep", () => {
    const tiers = resolveModelRouteTiers(
      provider([
        model("claude-opus-5-5", { isDefault: true, ...effort("medium") }),
        model("claude-haiku-5-5", effort("medium")),
      ]),
    );
    expect(tiers).toEqual({
      quick: { instanceId: claude, model: "claude-haiku-5-5" },
      standard: { instanceId: claude, model: "claude-opus-5-5" },
      deep: {
        instanceId: claude,
        model: "claude-opus-5-5",
        options: [{ id: "effort", value: "high" }],
      },
    });
  });

  it("lowers effort for quick when the provider lists no cheap model", () => {
    const tiers = resolveModelRouteTiers(
      provider([model("claude-opus-5-5", { isDefault: true, ...effort("medium") })]),
    );
    expect(tiers?.quick).toEqual({
      instanceId: claude,
      model: "claude-opus-5-5",
      options: [{ id: "effort", value: "low" }],
    });
  });

  it("never picks a prompt keyword such as ultrathink as an effort level", () => {
    const tiers = resolveModelRouteTiers(
      provider([model("claude-opus-5-5", { isDefault: true, ...effort("max") })]),
    );
    expect(tiers?.deep).toEqual({ instanceId: claude, model: "claude-opus-5-5" });
  });

  it("offers no Auto when every tier would run the same thing", () => {
    expect(resolveModelRouteTiers(provider([model("default", { isDefault: true })]))).toBeNull();
    expect(resolveModelRouteTiers(provider([]))).toBeNull();
  });

  it("skips legacy models", () => {
    const tiers = resolveModelRouteTiers(
      provider([
        model("claude-opus-5-5", { isDefault: true, ...effort("medium") }),
        model("claude-haiku-5-5", { isLegacy: true }),
      ]),
    );
    expect(tiers?.quick.model).toBe("claude-opus-5-5");
  });
});

describe("chooseRoutedTier", () => {
  it.each([
    ["quick", ["quick"], "standard"],
    ["standard", ["standard", "deep"], "quick"],
    ["deep", ["deep"], "standard"],
    ["standard", [], "standard"],
    ["quick", ["quick", "standard", "deep"], "quick"],
  ] as const)("%s with %j exhausted runs %s", (requested, exhausted, expected) => {
    expect(
      chooseRoutedTier(requested, (tier) => (exhausted as ReadonlyArray<string>).includes(tier)),
    ).toBe(expected);
  });
});
