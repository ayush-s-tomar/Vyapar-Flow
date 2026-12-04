import { describe, expect, it } from "vitest";
import { demoCases } from "../shared/transactions";
import { runSieCapability } from "./sie";
import { approveTransaction, evaluateOutboundGuard, resolveCatalogueReference } from "./transactionEngine";

describe("VyaparFlow transaction safety", () => {
  it("labels the credential-free path as synthetic demo fallback", async () => {
    const baseUrl = process.env.SIE_BASE_URL;
    const apiKey = process.env.SIE_API_KEY;
    delete process.env.SIE_BASE_URL;
    delete process.env.SIE_API_KEY;
    try {
      const result = await runSieCapability("extract", { text: "atta 5kg" }, () => ({ ok: true }));
      expect(result.trace.provider).toBe("synthetic-demo");
    } finally {
      if (baseUrl) process.env.SIE_BASE_URL = baseUrl;
      if (apiKey) process.env.SIE_API_KEY = apiKey;
    }
  });

  it("does not guess an unknown catalogue reference", () => {
    const result = resolveCatalogueReference("mystery item 99");
    expect(result.status).toBe("no_match");
    expect(result.sku).toBeNull();
  });

  it("keeps a credit-held case unapprovable", () => {
    expect(() => approveTransaction("vf-005")).toThrow(/cannot be approved/i);
  });

  it("requires approval before a commit-capable case can be recorded", () => {
    const transaction = demoCases.find(item => item.id === "vf-001")!;
    expect(evaluateOutboundGuard(transaction).status).toBe("passed");
    const record = approveTransaction("vf-001", "test-operator");
    expect(record.status).toBe("approved");
    expect(record.actor).toBe("test-operator");
  });
});
