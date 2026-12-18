import { describe, it, expect } from "vitest";
import {
  generateSalt,
  generateSixDigitOtp,
  hashBookingDraft,
  hashOtpCode,
  isDisposableEmail,
  verifyOtpHash,
} from "@/lib/security/otp";

describe("OTP security utilities", () => {
  it("generates a 6-digit numeric string", () => {
    const code = generateSixDigitOtp();
    expect(code).toMatch(/^\d{6}$/);
  });

  it("verifies salted HMAC hashes and rejects wrong codes", () => {
    const salt = generateSalt();
    const code = "482910";
    const hash = hashOtpCode(code, salt);

    expect(verifyOtpHash("482910", salt, hash)).toBe(true);
    expect(verifyOtpHash("482911", salt, hash)).toBe(false);
    expect(verifyOtpHash("000000", generateSalt(), hash)).toBe(false);
  });

  it("blocks known disposable email domains", () => {
    expect(isDisposableEmail("guest@mailinator.com")).toBe(true);
    expect(isDisposableEmail("claire@gmail.com")).toBe(false);
  });

  it("binds booking draft hash to exact services, staff, and start time", () => {
    const base = hashBookingDraft({
      serviceIds: ["b", "a"],
      staffId: "staff-maya",
      startTimeIso: "2026-12-21T15:00:00.000Z",
    });
    const reordered = hashBookingDraft({
      serviceIds: ["a", "b"],
      staffId: "staff-maya",
      startTimeIso: "2026-12-21T15:00:00.000Z",
    });
    const alteredTime = hashBookingDraft({
      serviceIds: ["a", "b"],
      staffId: "staff-maya",
      startTimeIso: "2026-12-21T15:30:00.000Z",
    });

    expect(base).toBe(reordered);
    expect(base).not.toBe(alteredTime);
  });
});
