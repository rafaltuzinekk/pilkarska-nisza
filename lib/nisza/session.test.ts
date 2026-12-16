import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isUuid } from "../uuid";
import {
  clearNiszaSessionId,
  findNiszaSessionId,
  getNiszaSessionId,
  NISZA_SESSION_KEY,
} from "./session";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });
  clearNiszaSessionId();
});

afterEach(() => vi.unstubAllGlobals());

describe("sessionId", () => {
  it("powstaje raz i jest zapisane", () => {
    const id = getNiszaSessionId();
    expect(isUuid(id)).toBe(true);
    expect(store.get(NISZA_SESSION_KEY)).toBe(id);
    expect(getNiszaSessionId()).toBe(id);
  });

  it("findNiszaSessionId zwraca istniejące id, ale nie tworzy nowego", () => {
    expect(findNiszaSessionId()).toBeNull();
    expect(store.size).toBe(0);
    const id = getNiszaSessionId();
    expect(findNiszaSessionId()).toBe(id);
  });

  it("po wyczyszczeniu jest nowe, a uszkodzony zapis zostaje zastąpiony", () => {
    const first = getNiszaSessionId();
    clearNiszaSessionId();
    expect(getNiszaSessionId()).not.toBe(first);
    store.set(NISZA_SESSION_KEY, "śmieci");
    expect(isUuid(getNiszaSessionId())).toBe(true);
  });

  it("bez localStorage jest stałe w trakcie wizyty", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError");
      },
    });
    expect(getNiszaSessionId()).toBe(getNiszaSessionId());
  });

  it("bez crypto.randomUUID (http w sieci lokalnej) nadal daje poprawny UUID v4", () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array<ArrayBuffer>) => real.getRandomValues(a) });
    expect(getNiszaSessionId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
