import { describe, expect, it } from "vitest";
import {
  callbackTotalAmountMatches,
  decodeEsewaCallbackData,
  ESEWA_SIGNED_FIELD_NAMES,
  signEsewaFields,
  verifyEsewaCallbackSignature,
  verifyEsewaSignature,
  type EsewaCallbackPayload,
} from "./esewa-signature.js";

const FIELDS = { totalAmount: 499, transactionUuid: "txn-abc-123", productCode: "EPAYTEST" };

describe("eSewa initiate signature", () => {
  it("matches eSewa's own documented example vector - key=value pairs, not bare values", () => {
    const signature = signEsewaFields({
      totalAmount: 110,
      transactionUuid: "241028",
      productCode: "EPAYTEST",
    });
    expect(signature).toBe("i94zsd3oXF6ZsSr/kGqT4sSzYQzjj1W/waxjWyRwaME=");
  });

  it("verifies a signature it produced itself", () => {
    const signature = signEsewaFields(FIELDS);
    expect(verifyEsewaSignature(FIELDS, signature)).toBe(true);
  });

  it("rejects a signature computed over a different amount", () => {
    const signature = signEsewaFields(FIELDS);
    expect(verifyEsewaSignature({ ...FIELDS, totalAmount: 999 }, signature)).toBe(false);
  });

  it("rejects a signature computed over a different transaction uuid", () => {
    const signature = signEsewaFields(FIELDS);
    expect(verifyEsewaSignature({ ...FIELDS, transactionUuid: "txn-different" }, signature)).toBe(
      false,
    );
  });

  it("rejects an arbitrary forged signature", () => {
    expect(verifyEsewaSignature(FIELDS, "not-a-real-signature")).toBe(false);
  });
});

const REAL_ESEWA_CALLBACK_PAYLOAD: EsewaCallbackPayload = {
  transaction_code: "000GWAK",
  status: "COMPLETE",
  total_amount: "499.0",
  transaction_uuid: "315c7b06-1533-4323-81c7-aff884e65beb",
  product_code: "EPAYTEST",
  signed_field_names:
    "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names",
  signature: "BKDf3lwHLTT/9E1p1FXCDw3yTAV6rtA3Hy3APdjAaNs=",
};

describe("eSewa callback signature", () => {
  it("verifies a real captured eSewa sandbox callback payload - a golden vector, not a self-produced one", () => {
    expect(verifyEsewaCallbackSignature(REAL_ESEWA_CALLBACK_PAYLOAD)).toBe(true);
  });

  it("signs over exactly the fields listed in signed_field_names, in that order - not a fixed 3-field set", () => {
    expect(REAL_ESEWA_CALLBACK_PAYLOAD.signed_field_names).not.toBe(ESEWA_SIGNED_FIELD_NAMES);
    expect(verifyEsewaCallbackSignature(REAL_ESEWA_CALLBACK_PAYLOAD)).toBe(true);
  });

  it("rejects when a signed field's value is tampered with", () => {
    expect(
      verifyEsewaCallbackSignature({ ...REAL_ESEWA_CALLBACK_PAYLOAD, status: "PENDING" }),
    ).toBe(false);
  });

  it("rejects when signed_field_names omits total_amount, transaction_uuid, or product_code", () => {
    expect(
      verifyEsewaCallbackSignature({
        ...REAL_ESEWA_CALLBACK_PAYLOAD,
        signed_field_names: "transaction_code,status,signed_field_names",
      }),
    ).toBe(false);
  });

  it("rejects an arbitrary forged signature", () => {
    expect(
      verifyEsewaCallbackSignature({ ...REAL_ESEWA_CALLBACK_PAYLOAD, signature: "forged" }),
    ).toBe(false);
  });
});

describe("callbackTotalAmountMatches", () => {
  it("compares the callback's string amount numerically against the stored attempt", () => {
    expect(callbackTotalAmountMatches(REAL_ESEWA_CALLBACK_PAYLOAD, 499)).toBe(true);
    expect(callbackTotalAmountMatches(REAL_ESEWA_CALLBACK_PAYLOAD, 500)).toBe(false);
  });
});

describe("decodeEsewaCallbackData", () => {
  it("decodes a valid base64-encoded JSON payload", () => {
    const encoded = Buffer.from(JSON.stringify(REAL_ESEWA_CALLBACK_PAYLOAD)).toString("base64");

    const decoded = decodeEsewaCallbackData(encoded);
    expect(decoded).toEqual(REAL_ESEWA_CALLBACK_PAYLOAD);
  });

  it("returns null for malformed base64", () => {
    expect(decodeEsewaCallbackData("%%%not-base64%%%")).toBeNull();
  });

  it("returns null for base64 that isn't JSON", () => {
    const encoded = Buffer.from("not json").toString("base64");
    expect(decodeEsewaCallbackData(encoded)).toBeNull();
  });

  it("returns null when required fields are missing", () => {
    const encoded = Buffer.from(JSON.stringify({ status: "COMPLETE" })).toString("base64");
    expect(decodeEsewaCallbackData(encoded)).toBeNull();
  });
});
