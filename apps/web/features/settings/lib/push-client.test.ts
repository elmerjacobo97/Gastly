import { describe, expect, it } from "vitest";

import { decodeBase64Url } from "@/features/settings/lib/push-client";

describe("decodeBase64Url", () => {
  it("decodes url-safe characters without padding", () => {
    expect([...decodeBase64Url("-_8")]).toEqual([251, 255]);
  });
});
