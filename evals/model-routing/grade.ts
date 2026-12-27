import type { ModelRouteTier } from "@t3tools/contracts/modelRouting";

export interface RoutingSample {
  readonly id: string;
  readonly sample: number;
  /** Null when the model's reply did not decode, which counts as a miss. */
  readonly tier: ModelRouteTier | null;
  readonly reason: string | null;
  readonly error?: string;
}

/** A case fails when half or more of its samples land outside its allowed tiers. */
export function grade(
  allowed: ReadonlyArray<ModelRouteTier>,
  samples: ReadonlyArray<Pick<RoutingSample, "tier">>,
) {
  const misses = samples.filter((sample) => sample.tier === null || !allowed.includes(sample.tier));
  return { pass: samples.length > 0 && misses.length * 2 < samples.length, misses: misses.length };
}
