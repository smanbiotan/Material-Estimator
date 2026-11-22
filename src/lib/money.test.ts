import { describe, expect, it } from "vitest";
import {
  bpToPercentString,
  centavosToPlain,
  divCeil,
  divRoundHalfUp,
  formatMoney,
  percentToBp,
  toCentavos,
  toMilli,
} from "./money.ts";

describe("divRoundHalfUp", () => {
  it("rounds .5 up for positive numbers", () => {
    expect(divRoundHalfUp(5n, 2n)).toBe(3n);
    expect(divRoundHalfUp(4n, 2n)).toBe(2n);
    expect(divRoundHalfUp(149n, 100n)).toBe(1n);
    expect(divRoundHalfUp(150n, 100n)).toBe(2n);
  });
  it("rounds half away from zero for negatives", () => {
    expect(divRoundHalfUp(-5n, 2n)).toBe(-3n);
    expect(divRoundHalfUp(-149n, 100n)).toBe(-1n);
  });
  it("handles zero and rejects division by zero", () => {
    expect(divRoundHalfUp(0n, 7n)).toBe(0n);
    expect(() => divRoundHalfUp(1n, 0n)).toThrow();
  });
});

describe("divCeil", () => {
  it("rounds up partial results only", () => {
    expect(divCeil(10n, 5n)).toBe(2n);
    expect(divCeil(11n, 5n)).toBe(3n);
    expect(divCeil(0n, 5n)).toBe(0n);
  });
});

describe("toCentavos", () => {
  it("parses typical prices", () => {
    expect(toCentavos("245.50")).toBe(24550);
    expect(toCentavos("1,234")).toBe(123400);
    expect(toCentavos(".5")).toBe(50);
  });
  it("rounds half-up beyond 2 decimals", () => {
    expect(toCentavos("1.005")).toBe(101);
    expect(toCentavos("1.004")).toBe(100);
  });
  it("handles zero and rejects garbage", () => {
    expect(toCentavos("0")).toBe(0);
    expect(toCentavos("")).toBeNull();
    expect(toCentavos("12a")).toBeNull();
    expect(toCentavos(".")).toBeNull();
  });
});

describe("percent <-> basis points", () => {
  it("converts percent strings to bp", () => {
    expect(percentToBp("5")).toBe(500);
    expect(percentToBp("5.25")).toBe(525);
    expect(percentToBp("-2.5")).toBe(-250);
    expect(percentToBp("0")).toBe(0);
  });
  it("formats bp as percent", () => {
    expect(bpToPercentString(500)).toBe("5");
    expect(bpToPercentString(550)).toBe("5.5");
    expect(bpToPercentString(525)).toBe("5.25");
    expect(bpToPercentString(-250)).toBe("-2.5");
    expect(bpToPercentString(0)).toBe("0");
  });
});

describe("display helpers", () => {
  it("formats centavos", () => {
    expect(centavosToPlain(24550)).toBe("245.50");
    expect(centavosToPlain(5)).toBe("0.05");
    expect(centavosToPlain(-5)).toBe("-0.05");
    expect(formatMoney(123456)).toContain("1,234.56");
  });
});

describe("toMilli", () => {
  it("removes float noise", () => {
    expect(toMilli(2.0000000004)).toBe(2000);
    expect(toMilli(0.1 + 0.2)).toBe(300);
  });
  it("rounds half-up at 3 decimals", () => {
    expect(toMilli(21.6)).toBe(21600);
    expect(toMilli(1.0005)).toBe(1001);
    expect(toMilli(1.0004)).toBe(1000);
  });
  it("handles zero and rejects non-finite", () => {
    expect(toMilli(0)).toBe(0);
    expect(() => toMilli(Number.NaN)).toThrow();
  });
});
