import * as NodeUtil from "node:util";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { ChatAttachmentId, type ChatAttachment } from "@t3tools/contracts/chatAttachment";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { ClaudeSettings, CodexSettings } from "@t3tools/contracts/settings";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as ServerConfig from "../../apps/server/src/config.ts";
import { makeClaudeTextGeneration } from "../../apps/server/src/textGeneration/ClaudeTextGeneration.ts";
import { makeCodexTextGeneration } from "../../apps/server/src/textGeneration/CodexTextGeneration.ts";
import { cases } from "./cases.ts";
import { grade, type RoutingSample } from "./grade.ts";

const { values } = NodeUtil.parseArgs({
  options: {
    out: { type: "string" },
    model: { type: "string" },
    baseline: { type: "string" },
    case: { type: "string", multiple: true },
    samples: { type: "string", default: "3" },
    provider: { type: "string", default: "codex" },
  },
});
const { out, model } = values;
const samples = Number(values.samples);
const fixtures = cases.filter((fixture) => !values.case || values.case.includes(fixture.id));
const provider = values.provider;
if (
  !out ||
  !model ||
  !fixtures.length ||
  !Number.isSafeInteger(samples) ||
  samples < 1 ||
  (provider !== "codex" && provider !== "claude")
) {
  throw new Error(
    "Use --out <directory> --model <configured model> [--provider codex|claude] [--case <id>]... [--samples <count>] [--baseline <results.json>].",
  );
}

const Results = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      id: Schema.String,
      sample: Schema.Number,
      tier: Schema.NullOr(Schema.Literals(["quick", "standard", "deep"])),
      reason: Schema.NullOr(Schema.String),
      error: Schema.optional(Schema.String),
    }),
  ),
);
const decodeCodexSettings = Schema.decodeEffect(CodexSettings);
const decodeClaudeSettings = Schema.decodeEffect(ClaudeSettings);
const decodeResults = Schema.decodeEffect(Results);
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const unseenImage = (index: number): ChatAttachment => ({
  type: "image",
  id: ChatAttachmentId.make(`eval-image-${index}`),
  name: `screenshot-${index}.png`,
  mimeType: "image/png",
  sizeBytes: 1,
});

await Effect.runPromise(
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const cwd = yield* fs.makeTempDirectoryScoped({ prefix: "t3-routing-eval-" });
    const service =
      provider === "claude"
        ? yield* makeClaudeTextGeneration(yield* decodeClaudeSettings({}))
        : yield* makeCodexTextGeneration(yield* decodeCodexSettings({}));
    const instanceId = ProviderInstanceId.make(provider === "claude" ? "claudeAgent" : "codex");
    const baseline = values.baseline
      ? yield* fs.readFileString(values.baseline).pipe(Effect.flatMap(decodeResults))
      : [];
    const results: Array<RoutingSample> = [];
    const summary = [];
    for (const fixture of fixtures) {
      const rows: Array<RoutingSample> = [];
      for (let sample = 1; sample <= samples; sample++) {
        const routed = yield* service
          .generateModelRoute({
            cwd,
            message: fixture.message,
            attachments: Array.from({ length: fixture.attachments ?? 0 }, (_, i) => unseenImage(i)),
            modelSelection: { instanceId, model },
          })
          .pipe(Effect.result);
        rows.push(
          routed._tag === "Success"
            ? { id: fixture.id, sample, tier: routed.success.tier, reason: routed.success.reason }
            : { id: fixture.id, sample, tier: null, reason: null, error: routed.failure.detail },
        );
      }
      results.push(...rows);
      const firstError = rows.find((row) => row.error !== undefined)?.error;
      // A plan or session limit fails every later call too; stop before spending on them.
      if (rows.every((row) => row.error !== undefined)) {
        yield* Effect.logError(`Stopped at ${fixture.id}: every sample failed (${firstError}).`);
        break;
      }
      const current = grade(fixture.allowed, rows);
      const before = baseline.filter((row) => row.id === fixture.id);
      summary.push({
        id: fixture.id,
        allowed: fixture.allowed,
        tiers: rows.map((row) => row.tier),
        pass: current.pass,
        ...(before.length === 0
          ? {}
          : {
              baselineTiers: before.map((row) => row.tier),
              baselinePass: grade(fixture.allowed, before).pass,
            }),
      });
    }
    yield* fs.makeDirectory(out, { recursive: true });
    yield* fs.writeFileString(path.join(out, "results.json"), yield* encodeJson(results));
    yield* fs.writeFileString(path.join(out, "summary.json"), yield* encodeJson(summary));
    const failed = summary.filter((row) => !row.pass);
    yield* Effect.log(
      `${summary.length - failed.length}/${summary.length} cases pass` +
        (failed.length === 0 ? "" : `; failing: ${failed.map((row) => row.id).join(", ")}`),
    );
  }).pipe(
    Effect.provide(
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-routing-eval-state-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ),
    Effect.scoped,
  ),
);
