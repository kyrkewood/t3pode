import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ServerConfig } from "@t3tools/contracts/server";
import { describe, expect, it } from "vite-plus/test";

import {
  buildModelOptions,
  findModelOption,
  groupByProvider,
  withAutoModelOptions,
} from "./modelOptions.ts";

const makeConfig = (hiddenModels: ReadonlyArray<string>) =>
  ({
    providers: [
      {
        instanceId: "codex",
        driver: "codex",
        displayName: "Codex",
        enabled: true,
        installed: true,
        auth: { status: "authenticated" },
        models: ["a", "b", "c"].map((slug) => ({ slug, name: slug, isCustom: false })),
      },
    ],
    settings: {
      providerInstances: {},
      projectSettingsOverrides: {},
      providerModelPreferences: { codex: { hiddenModels, modelOrder: [] } },
    },
  }) as unknown as ServerConfig;

const select = (model: string) => ({ instanceId: "codex", model }) as ModelSelection;
const keys = (options: ReturnType<typeof buildModelOptions>) => options.map((o) => o.key);

describe("buildModelOptions", () => {
  it("reuses one list across visible selections", () => {
    const config = makeConfig(["c"]);
    const first = buildModelOptions(config, select("a"), null);
    expect(buildModelOptions(config, select("b"), null)).toBe(first);
    expect(keys(first)).toEqual(["codex:a", "codex:b"]);
  });

  it("keeps a selected hidden model listed", () => {
    const config = makeConfig(["c"]);
    buildModelOptions(config, select("a"), null);
    expect(keys(buildModelOptions(config, select("c"), null))).toEqual([
      "codex:a",
      "codex:b",
      "codex:c",
    ]);
    expect(keys(buildModelOptions(config, select("b"), null))).toEqual(["codex:a", "codex:b"]);
  });

  it("preserves official ACP provider icon URLs on options and groups", () => {
    const iconUrl = "https://cdn.agentclientprotocol.com/registry/v1/latest/devin.svg";
    const config = {
      providers: [
        {
          instanceId: "acpRegistry_devin",
          driver: "acpRegistry",
          displayName: "Devin",
          iconUrl,
          enabled: true,
          installed: true,
          auth: { status: "authenticated" },
          models: [{ slug: "swe-2-flash", name: "SWE-2 Flash", isCustom: false }],
        },
        {
          instanceId: "codex",
          driver: "codex",
          displayName: "Codex",
          enabled: true,
          installed: true,
          auth: { status: "authenticated" },
          models: [{ slug: "gpt", name: "GPT", isCustom: false }],
        },
      ],
      settings: {
        providerInstances: {
          acpRegistry_devin: { enabled: true, driver: "acpRegistry" },
        },
        projectSettingsOverrides: {},
        providerModelPreferences: {},
      },
    } as unknown as ServerConfig;

    const options = buildModelOptions(config, null, null);
    expect(options.map((o) => [o.providerKey, o.providerIconUrl])).toEqual([
      ["acpRegistry_devin", iconUrl],
      ["codex", null],
    ]);

    const groups = groupByProvider(options);
    expect(groups.map((g) => [g.providerKey, g.providerIconUrl])).toEqual([
      ["acpRegistry_devin", iconUrl],
      ["codex", null],
    ]);
  });

  it("leads providers with distinct tiers with Auto, which a saved selection finds", () => {
    const provider = (instanceId: string, slugs: ReadonlyArray<string>) => ({
      instanceId,
      driver: instanceId,
      enabled: true,
      installed: true,
      auth: { status: "authenticated" },
      models: slugs.map((slug, index) => ({ slug, name: slug, isDefault: index === 0 })),
    });
    const config = {
      providers: [
        provider("claudeAgent", ["claude-opus-5-5", "claude-haiku-5-5"]),
        provider("codex", ["gpt-6-astra"]),
      ],
      settings: {
        providerInstances: {},
        projectSettingsOverrides: {},
        providerModelPreferences: {},
      },
    } as unknown as ServerConfig;
    const auto = { instanceId: "claudeAgent", model: "t3-auto" } as ModelSelection;
    const plain = buildModelOptions(config, null, null);

    const options = withAutoModelOptions(config, plain, "Auto");

    expect(options.map((option) => [option.label, option.selection.model])).toEqual([
      ["Auto", "t3-auto"],
      ["claude-opus-5-5", "claude-opus-5-5"],
      ["claude-haiku-5-5", "claude-haiku-5-5"],
      ["gpt-6-astra", "gpt-6-astra"],
    ]);
    expect(findModelOption(config, plain, auto)).toBeNull();
    expect(findModelOption(config, options, auto)?.label).toBe("Auto");
  });
});
