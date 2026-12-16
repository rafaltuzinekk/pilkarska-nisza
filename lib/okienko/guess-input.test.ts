import { describe, expect, it } from "vitest";
import { isValidGuess } from "./api";
import { caretAfterDigits, formatGuessDigits, toGuessDigits } from "./guess-input";

const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

describe("toGuessDigits", () => {
  it("zostawia same cyfry bez zer wiodących", () => {
    expect(toGuessDigits("1 440 896", "widzowie")).toBe("1440896");
    expect(toGuessDigits("007 goli", "gole")).toBe("7");
    expect(toGuessDigits("0", "gole")).toBe("0");
    expect(toGuessDigits("000", "gole")).toBe("0");
    expect(toGuessDigits("abc", "gole")).toBe("");
  });

  it("najdłuższy wpis nadal przejdzie walidację serwera", () => {
    const digits = toGuessDigits("9".repeat(30), "gole");
    expect(digits).toHaveLength(12);
    expect(isValidGuess(Number(digits))).toBe(true);
  });

  it("rok ma najwyżej 4 cyfry", () => {
    expect(toGuessDigits("19705", "rok")).toBe("1970");
  });
});

describe("formatGuessDigits", () => {
  it("grupuje duże liczby", () => {
    expect(plain(formatGuessDigits("1440896", "widzowie"))).toBe("1 440 896");
    expect(plain(formatGuessDigits("14400", null))).toBe("14 400");
  });

  it("rok zawsze bez spacji", () => {
    expect(formatGuessDigits("1970", "rok")).toBe("1970");
  });

  it("puste pole", () => {
    expect(formatGuessDigits("", "gole")).toBe("");
  });
});

describe("caretAfterDigits", () => {
  it("staje za właściwą cyfrą mimo spacji", () => {
    expect([0, 1, 2, 4, 5].map((n) => caretAfterDigits("12 345", n))).toEqual([0, 1, 2, 5, 6]);
    expect(caretAfterDigits("12", 9)).toBe(2);
  });
});
