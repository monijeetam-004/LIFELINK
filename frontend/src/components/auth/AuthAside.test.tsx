import { describe, expect, it } from "vitest";
import { canReceive } from "./AuthAside";
import { BLOOD_TYPES, BLOOD_LABEL, type BloodType } from "../../lib/domain";

// Standard red-cell compatibility table (recipient -> acceptable donors).
const TEXTBOOK: Record<string, string[]> = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

describe("sign-in compatibility chart", () => {
  it.each(BLOOD_TYPES)("matches the reference table for %s recipients", (r: BloodType) => {
    const got = BLOOD_TYPES.filter((d) => canReceive(r, d)).map((d) => BLOOD_LABEL[d]).sort();
    expect(got).toEqual([...TEXTBOOK[BLOOD_LABEL[r]]].sort());
  });
});
