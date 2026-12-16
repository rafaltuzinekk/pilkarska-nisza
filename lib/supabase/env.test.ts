import { describe, expect, it } from "vitest";
import { readSupabaseServerEnv } from "./env";

const URL = "https://przyklad.supabase.co";
const KEY = "sb_secret_test";

describe("readSupabaseServerEnv", () => {
  it("zwraca komplet zmiennych bez zbędnych spacji", () => {
    expect(
      readSupabaseServerEnv({ NEXT_PUBLIC_SUPABASE_URL: ` ${URL} `, SUPABASE_SECRET_KEY: KEY }),
    ).toEqual({ url: URL, secretKey: KEY });
  });

  it("wymienia wszystkie brakujące zmienne (pusta = brak)", () => {
    expect(() => readSupabaseServerEnv({ SUPABASE_SECRET_KEY: "  " })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY.*\.env\.local/,
    );
  });

  it("nie ujawnia wartości klucza w komunikacie", () => {
    let message = "";
    try {
      readSupabaseServerEnv({ SUPABASE_SECRET_KEY: KEY });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(message).not.toContain(KEY);
  });
});
