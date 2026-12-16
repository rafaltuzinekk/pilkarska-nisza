import { describe, expect, it } from "vitest";
import type { OkienkoResultResponse, OkienkoRound, OkienkoSubmitResponse } from "./api";
import { EMPTY_RESULT } from "./client-api";
import { createOkienkoGame, isFinished, okienkoReducer, type OkienkoGameState } from "./game";
import type { OkienkoOrderIndex, OkienkoPublicQuestion } from "./types";

const questions = ([1, 2, 3, 4, 5] as OkienkoOrderIndex[]).map(
  (orderIndex): OkienkoPublicQuestion => ({
    id: `q${orderIndex}`,
    orderIndex,
    prompt: `Pytanie ${orderIndex}`,
    unitLabel: "gole",
  }),
);

const round = (orderIndex: number, points = 50): OkienkoRound => ({
  questionId: `q${orderIndex}`,
  orderIndex,
  guess: 8,
  correctValue: 16,
  difference: -8,
  ratio: 0.5,
  direction: "low",
  points,
  zone: "OBOK_SLUPKA",
  zoneLabel: "",
  note: null,
  stats: {
    players: 1,
    median: 8,
    average: 8,
    percentile: null,
    distribution: [],
    playerBucketIndex: 0,
  },
});

const progress = (...indexes: number[]): OkienkoResultResponse => ({
  rounds: indexes.map((i) => round(i)),
  totalScore: indexes.length * 50,
  answeredCount: indexes.length,
  completed: indexes.length === 5,
  editionStats: indexes.length === 5 ? { players: 2, percentile: 99 } : null,
});

const response = (orderIndex: number, totalScore: number): OkienkoSubmitResponse => ({
  inserted: true,
  round: round(orderIndex),
  totalScore,
  answeredCount: orderIndex,
  completed: orderIndex === 5,
  editionStats: orderIndex === 5 ? { players: 2, percentile: 80 } : null,
});

describe("createOkienkoGame", () => {
  it("0 strzałów → ekran startowy", () => {
    expect(createOkienkoGame(questions, EMPTY_RESULT)).toMatchObject({ phase: "intro", index: 0 });
  });

  it.each([1, 2, 3, 4])("po %i strzałach → od razu kolejne pytanie z punktami", (count) => {
    const answered = [1, 2, 3, 4, 5].slice(0, count);
    expect(createOkienkoGame(questions, progress(...answered))).toMatchObject({
      phase: "question",
      index: count,
      totalScore: count * 50,
    });
  });

  it("luka w odpowiedziach → pierwsze pytanie bez strzału", () => {
    expect(createOkienkoGame(questions, progress(1, 3))).toMatchObject({ index: 1 });
  });

  it("komplet → od razu podsumowanie", () => {
    const state = createOkienkoGame(questions, progress(1, 2, 3, 4, 5));
    expect(state).toMatchObject({ phase: "summary", totalScore: 250 });
    expect(isFinished(state)).toBe(true);
  });
});

describe("okienkoReducer", () => {
  it("pełna gra: start → 5 × (pytanie, wynik) → podsumowanie", () => {
    let state: OkienkoGameState = createOkienkoGame(questions, EMPTY_RESULT);
    state = okienkoReducer(state, { type: "start" });
    for (let i = 0; i < 5; i++) {
      expect(state).toMatchObject({ phase: "question", index: i });
      state = okienkoReducer(state, { type: "answered", response: response(i + 1, (i + 1) * 50) });
      expect(state).toMatchObject({ phase: "result", index: i, totalScore: (i + 1) * 50 });
      state = okienkoReducer(state, { type: "next", from: i });
    }
    expect(state).toMatchObject({ phase: "summary", editionStats: { percentile: 80 } });
    expect(state.rounds).toHaveLength(5);
  });

  it("podwójne „dalej” i odpowiedź na inne pytanie niczego nie zmieniają", () => {
    const start = createOkienkoGame(questions, progress(1));
    expect(okienkoReducer(start, { type: "answered", response: response(4, 100) })).toBe(start);

    const result = okienkoReducer(start, { type: "answered", response: response(2, 100) });
    const next = okienkoReducer(result, { type: "next", from: 1 });
    expect(next).toMatchObject({ phase: "question", index: 2 });
    expect(okienkoReducer(next, { type: "next", from: 1 })).toBe(next);
  });

  it("zaznacza, że liczy się wcześniejszy strzał", () => {
    const start = createOkienkoGame(questions, progress(1));
    const repeated = { ...response(2, 100), inserted: false };
    expect(okienkoReducer(start, { type: "answered", response: repeated }).repeated).toBe(true);
  });

  it("odświeżenie podmienia statystyki, ale nie cofa postępu", () => {
    const done = createOkienkoGame(questions, progress(1, 2, 3, 4, 5));
    const fresh = { ...progress(1, 2, 3, 4, 5), editionStats: { players: 9, percentile: 40 } };
    expect(okienkoReducer(done, { type: "refresh", result: fresh }).editionStats).toEqual({
      players: 9,
      percentile: 40,
    });
    expect(okienkoReducer(done, { type: "refresh", result: EMPTY_RESULT })).toBe(done);
  });
});
