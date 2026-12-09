import { describe, expect, it } from "vite-plus/test";
import { grade } from "./grade.ts";

describe("grade", () => {
  it.each([
    ["all allowed", ["quick"], ["quick", "quick", "quick"], true],
    ["one miss of three", ["quick"], ["quick", "standard", "quick"], true],
    ["half missed", ["deep"], ["deep", "standard"], false],
    ["undecodable replies miss", ["standard"], [null, null, "standard"], false],
    ["any allowed tier counts", ["standard", "deep"], ["deep", "standard", "standard"], true],
    ["no samples", ["quick"], [], false],
  ] as const)("%s", (_name, allowed, tiers, pass) => {
    expect(
      grade(
        allowed,
        tiers.map((tier) => ({ tier })),
      ).pass,
    ).toBe(pass);
  });
});
