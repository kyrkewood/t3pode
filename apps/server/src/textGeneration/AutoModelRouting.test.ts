import { TextGenerationError } from "@t3tools/contracts/git";
import { AUTO_MODEL_SLUG } from "@t3tools/contracts/modelRouting";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as TestClock from "effect/testing/TestClock";

import { routeAutoModel } from "./AutoModelRouting.ts";

const instanceId = ProviderInstanceId.make("claudeAgent");
const now = Date.parse("2026-12-01T12:00:00.000Z");

function claude(overrides: Partial<ServerProvider> = {}): ServerProvider {
  return {
    instanceId,
    driver: ProviderDriverKind.make("claudeAgent"),
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt: "2026-12-01T11:00:00.000Z",
    models: [
      {
        slug: "claude-opus-5-5",
        name: "Opus",
        isCustom: false,
        isDefault: true,
        capabilities: null,
      },
      { slug: "claude-haiku-5-5", name: "Haiku", isCustom: false, capabilities: null },
    ],
    slashCommands: [],
    skills: [],
    ...overrides,
  };
}

const route = (input: {
  readonly provider?: ServerProvider;
  readonly classify: Parameters<typeof routeAutoModel>[0]["classify"];
  readonly text?: string;
}) =>
  routeAutoModel({
    selection: { instanceId, model: AUTO_MODEL_SLUG },
    providers: [input.provider ?? claude()],
    message: { text: input.text ?? "Fix the typo in README", attachments: [] },
    now,
    classify: input.classify,
  });

it.effect("runs the tier the classifier picks and records its reason", () =>
  Effect.gen(function* () {
    const result = yield* route({
      classify: () => Effect.succeed({ tier: "quick", reason: " Typo fix in one file " }),
    });
    expect(result).toEqual({
      modelSelection: { instanceId, model: "claude-haiku-5-5" },
      modelRoute: { tier: "quick", reason: "Typo fix in one file" },
    });
  }),
);

it.effect("starts on standard without a reason when the classifier fails", () =>
  Effect.gen(function* () {
    const result = yield* route({
      classify: () =>
        Effect.fail(new TextGenerationError({ operation: "generateModelRoute", detail: "down" })),
    });
    expect(result).toEqual({
      modelSelection: { instanceId, model: "claude-opus-5-5" },
      modelRoute: { tier: "standard", reason: null },
    });
  }),
);

it.effect("starts on standard when the classifier outlasts its 10 second budget", () =>
  Effect.gen(function* () {
    const fiber = yield* route({ classify: () => Effect.never }).pipe(Effect.forkChild);
    yield* TestClock.adjust("10 seconds");
    expect(yield* Fiber.join(fiber)).toEqual({
      modelSelection: { instanceId, model: "claude-opus-5-5" },
      modelRoute: { tier: "standard", reason: null },
    });
  }),
);

it.effect("skips the classifier for an empty first message", () =>
  Effect.gen(function* () {
    const result = yield* route({ text: "  ", classify: () => Effect.die("not called") });
    expect(result.modelRoute).toEqual({ tier: "standard", reason: null });
  }),
);

it.effect("moves off a tier whose model has no usage left and says which tier it wanted", () =>
  Effect.gen(function* () {
    const result = yield* route({
      provider: claude({
        usageLimits: {
          checkedAt: "2026-12-01T11:00:00.000Z",
          windows: [
            {
              id: "opus_weekly",
              kind: "weekly",
              label: "Opus",
              usedPercent: 100,
              windowDurationMins: 10_080,
              resetsAt: "2026-12-03T00:00:00.000Z",
              modelIds: ["claude-opus-5-5"],
            },
          ],
        },
      }),
      classify: () => Effect.succeed({ tier: "deep", reason: "Race with no known cause" }),
    });
    expect(result).toEqual({
      modelSelection: { instanceId, model: "claude-haiku-5-5" },
      modelRoute: { tier: "quick", reason: "Race with no known cause", requestedTier: "deep" },
    });
  }),
);

it.effect("refuses a provider whose catalog cannot tell tiers apart", () =>
  Effect.gen(function* () {
    const error = yield* route({
      provider: claude({
        models: [{ slug: "default", name: "Default", isCustom: false, capabilities: null }],
      }),
      classify: () => Effect.die("not called"),
    }).pipe(Effect.flip);
    expect(error._tag).toBe("AutoModelUnavailableError");
  }),
);
