import { describe, expect, it } from "vitest";

import { runRepro } from "./repro.js";

describe("AtomRpc query key collision", () => {
  it("keeps distinct payloads in distinct registry entries", async () => {
    const result = await runRepro();

    expect(result.firstPayload).not.toEqual(result.secondPayload);
    expect(result.firstKey).not.toBe(result.secondKey);
    expect(result.registrySerializableKeys).toHaveLength(2);
    expect(result.registrySerializableKeys).toContain(result.firstKey);
    expect(result.registrySerializableKeys).toContain(result.secondKey);
    expect(result.firstValue).toEqual(result.firstPayload);
    expect(result.secondValue).toEqual(result.secondPayload);
    expect(result.secondValue).not.toEqual(result.firstPayload);
  });
});
