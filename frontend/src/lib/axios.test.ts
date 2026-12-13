import { describe, expect, it } from "vitest";
import { buildApiBaseUrl } from "./axios";

describe("buildApiBaseUrl", () => {
  it("adds the API prefix to a backend origin", () => {
    expect(
      buildApiBaseUrl("https://backend-bugtrace-8p7l.vercel.app"),
    ).toBe("https://backend-bugtrace-8p7l.vercel.app/api");
  });

  it("does not duplicate an existing API prefix", () => {
    expect(buildApiBaseUrl(" http://localhost:3000/api/ ")).toBe(
      "http://localhost:3000/api",
    );
  });

  it("rejects a missing backend URL", () => {
    expect(() => buildApiBaseUrl("  ")).toThrow(
      "VITE_API_URL must be configured with the backend URL",
    );
  });
});
