import { describe, expect, it } from "vitest";
import { getNiszaEdition } from "./edition";
import {
  createNiszaGame,
  NISZA_ANSWER_MS,
  NISZA_READ_MS,
  niszaReducer,
  parseNiszaDetails,
  parseNiszaRounds,
  roundsToPersist,
  totalScore,
  type NiszaAction,
  type NiszaGameState,
  type NiszaRoundResult,
} from "./game";

const questions = getNiszaEdition().questions;

/** Odpala kolejne akcje na stanie. */
function run(state: NiszaGameState, ...actions: NiszaAction[]): NiszaGameState {
  return actions.reduce(niszaReducer, state);
}

/** Gra po starcie i fazie czytania: pytanie 1, zegar ruszył w chwili T0 + 3 s. */
const T0 = 1_000;
const ANSWER_START = T0 + NISZA_READ_MS;
const DEADLINE = ANSWER_START + NISZA_ANSWER_MS;

function inQuestion(): NiszaGameState {
  return run(
    createNiszaGame(questions),
    { type: "start", now: T0 },
    { type: "beginAnswer", now: ANSWER_START, index: 0 },
  );
}

const type = (value: string): NiszaAction => ({ type: "input", value });
const enter = (now = ANSWER_START + 1_000): NiszaAction => ({ type: "submit", now });

describe("start i faza czytania", () => {
  it("gra zaczyna się od ekranu startowego", () => {
    const state = createNiszaGame(questions);
    expect(state.phase).toBe("intro");
    expect(state.index).toBe(0);
    expect(state.rounds).toEqual([]);
  });

  it("„Rozpocznij” włącza 3-sekundowe czytanie bez zegara odpowiedzi", () => {
    const state = run(createNiszaGame(questions), { type: "start", now: T0 });
    expect(state.phase).toBe("reading");
    expect(state.readUntil).toBe(T0 + 3_000);
    expect(state.deadline).toBeNull();
  });

  it("w czasie czytania nie da się pisać ani wysłać odpowiedzi", () => {
    const reading = run(createNiszaGame(questions), { type: "start", now: T0 });
    const after = run(reading, type("Real Madryt"), enter(T0 + 500));
    expect(after).toBe(reading);
  });

  it("zbyt wczesne lub nieaktualne beginAnswer jest ignorowane", () => {
    const reading = run(createNiszaGame(questions), { type: "start", now: T0 });
    expect(run(reading, { type: "beginAnswer", now: T0 + 2_999, index: 0 })).toBe(reading);
    expect(run(reading, { type: "beginAnswer", now: T0 + 5_000, index: 1 })).toBe(reading);
  });

  it("po 3 s rusza zegar 25 s liczony od planowego końca czytania", () => {
    const state = run(
      createNiszaGame(questions),
      { type: "start", now: T0 },
      // Spóźnione wywołanie (np. schowana karta) nie wydłuża czasu na odpowiedź.
      { type: "beginAnswer", now: ANSWER_START + 4_000, index: 0 },
    );
    expect(state.phase).toBe("question");
    expect(state.deadline).toBe(DEADLINE);
  });

  it("odświeżenie w fazie czytania liczy pytanie jako przerwane (0 pkt)", () => {
    const reading = run(createNiszaGame(questions), { type: "start", now: T0 });
    const persisted = roundsToPersist(reading);
    expect(persisted).toHaveLength(1);
    expect(persisted[0]).toMatchObject({
      questionId: questions[0].id,
      points: 0,
      endReason: "abandoned",
    });
  });
});

describe("exact — zatwierdzenie 1. Enterem", () => {
  it("dokładna nazwa kończy rundę z punktami progu", () => {
    const state = run(inQuestion(), type("Steaua Bukareszt"), enter());
    expect(state.phase).toBe("roundResult");
    expect(state.rounds).toHaveLength(1);
    expect(state.rounds[0]).toMatchObject({
      answerName: "Steaua Bukareszt",
      tier: "ZLOTA_PILKA",
      points: 100,
      priorPercent: 0.1,
      endReason: "answered",
    });
  });

  it("bez polskich znaków i w innej wielkości liter też jest exact", () => {
    const state = run(inQuestion(), type("  real   MADRYT "), enter());
    expect(state.phase).toBe("roundResult");
    expect(state.rounds[0].answerName).toBe("Real Madryt");
  });
});

describe("suggest — podmiana tekstu i 2. Enter", () => {
  it("1. Enter podmienia tekst na nazwę kanoniczną i nie kończy rundy", () => {
    const state = run(inQuestion(), type("MU"), enter());
    expect(state.phase).toBe("question");
    expect(state.input).toBe("Manchester United");
    expect(state.suggestion?.canonicalName).toBe("Manchester United");
    expect(state.feedback).toBe("suggest");
    expect(state.rounds).toEqual([]);
  });

  it("2. Enter bez zmiany tekstu zatwierdza sugestię", () => {
    const state = run(inQuestion(), type("MU"), enter(), enter());
    expect(state.phase).toBe("roundResult");
    expect(state.rounds[0]).toMatchObject({ answerName: "Manchester United", points: 10 });
  });

  it("przycisk zachowuje się jak Enter (ta sama akcja submit)", () => {
    const state = run(inQuestion(), type("Steua Bukareszt"), enter(), enter());
    expect(state.rounds[0]).toMatchObject({ answerName: "Steaua Bukareszt", points: 100 });
  });

  it("edycja tekstu po sugestii ją resetuje", () => {
    const suggested = run(inQuestion(), type("MU"), enter());
    const edited = run(suggested, type("Manchester Unite"));
    expect(edited.suggestion).toBeNull();
    expect(edited.feedback).toBeNull();
    expect(edited.phase).toBe("question");

    // Kolejny Enter ponownie dopasowuje (tu: literówka → znowu sugestia, bez zaliczenia).
    const again = run(edited, enter());
    expect(again.phase).toBe("question");
    expect(again.suggestion?.canonicalName).toBe("Manchester United");
  });

  it("powrót do dokładnej nazwy po edycji nie traci sugestii", () => {
    const state = run(inQuestion(), type("MU"), enter(), type("Manchester United"));
    expect(state.suggestion?.canonicalName).toBe("Manchester United");
  });

  it("koniec czasu przed 2. Enterem = 0 pkt", () => {
    const state = run(inQuestion(), type("MU"), enter(), {
      type: "timeout",
      now: DEADLINE,
      index: 0,
    });
    expect(state.phase).toBe("roundResult");
    expect(state.rounds[0]).toMatchObject({
      answerName: null,
      tier: null,
      points: 0,
      endReason: "timeout",
    });
  });

  it("2. Enter po upływie czasu też daje 0 pkt", () => {
    const state = run(inQuestion(), type("MU"), enter(), enter(DEADLINE + 10));
    expect(state.phase).toBe("roundResult");
    expect(state.rounds[0]).toMatchObject({ points: 0, endReason: "timeout" });
  });
});

describe("none — odpowiedź spoza puli", () => {
  it("nie kończy rundy, zwiększa licznik odrzuceń i zostawia tekst", () => {
    const state = run(inQuestion(), type("Arsenal"), enter());
    expect(state.phase).toBe("question");
    expect(state.feedback).toBe("rejected");
    expect(state.rejectCount).toBe(1);
    expect(state.input).toBe("Arsenal");
    expect(state.rounds).toEqual([]);
  });

  it("gracz zgaduje dalej i może trafić", () => {
    const state = run(
      inQuestion(),
      type("Arsenal"),
      enter(),
      type("Malmö FF"),
      enter(),
      type("Real Madryt"),
      enter(),
    );
    expect(state.phase).toBe("roundResult");
    expect(state.rounds[0].answerName).toBe("Real Madryt");
  });

  it("pisanie chowa komunikat o błędzie", () => {
    const state = run(inQuestion(), type("Arsenal"), enter(), type("Re"));
    expect(state.feedback).toBeNull();
    expect(state.rejectCount).toBe(1);
  });

  it("pusty Enter niczego nie robi", () => {
    const start = run(inQuestion(), type("   "));
    expect(run(start, enter())).toBe(start);
  });
});

describe("zegar i przejścia między rundami", () => {
  it("timeout przed czasem lub z innego pytania jest ignorowany", () => {
    const state = inQuestion();
    expect(run(state, { type: "timeout", now: DEADLINE - 1, index: 0 })).toBe(state);
    expect(run(state, { type: "timeout", now: DEADLINE, index: 3 })).toBe(state);
  });

  it("timeout po trafieniu nie psuje wyniku rundy", () => {
    const answered = run(inQuestion(), type("Real Madryt"), enter());
    expect(run(answered, { type: "timeout", now: DEADLINE, index: 0 })).toBe(answered);
  });

  it("next prowadzi do fazy czytania kolejnego pytania, a zdublowany next nic nie robi", () => {
    const answered = run(inQuestion(), type("Real Madryt"), enter());
    const next = run(answered, { type: "next", now: 50_000, from: 0 });
    expect(next.phase).toBe("reading");
    expect(next.index).toBe(1);
    expect(next.readUntil).toBe(53_000);
    expect(next.input).toBe("");
    expect(run(next, { type: "next", now: 50_001, from: 0 })).toBe(next);
  });

  it("5 rund → faza finished i suma punktów", () => {
    const answers = ["Steaua Bukareszt", "Włochy", "Robert Lewandowski", "Ruch Chorzów", "zzz"];
    let state = createNiszaGame(questions);
    let now = 0;
    answers.forEach((answer, i) => {
      state = run(
        state,
        i === 0 ? { type: "start", now } : { type: "next", now, from: i - 1 },
        { type: "beginAnswer", now: now + NISZA_READ_MS, index: i },
        type(answer),
        enter(now + NISZA_READ_MS + 1_000),
      );
      if (state.phase === "question") {
        state = run(state, { type: "timeout", now: state.deadline!, index: i });
      }
      now += 60_000;
    });
    expect(state.phase).toBe("roundResult");
    expect(state.rounds.map((r) => r.points)).toEqual([100, 55, 10, 30, 0]);
    expect(totalScore(state.rounds)).toBe(195);

    const finished = run(state, { type: "next", now, from: 4 });
    expect(finished.phase).toBe("finished");
    expect(roundsToPersist(finished)).toBe(finished.rounds);
  });
});

describe("wznowienie po odświeżeniu", () => {
  const abandoned = (i: number): NiszaRoundResult => ({
    questionId: questions[i].id,
    orderIndex: questions[i].orderIndex,
    answerId: null,
    answerName: null,
    tier: null,
    points: 0,
    priorPercent: null,
    endReason: "abandoned",
  });

  it("gra wraca do ekranu startowego przy kolejnym pytaniu", () => {
    const state = createNiszaGame(questions, [abandoned(0), abandoned(1)]);
    expect(state.phase).toBe("intro");
    expect(state.index).toBe(2);
    const started = run(state, { type: "start", now: T0 });
    expect(started.phase).toBe("reading");
    expect(started.index).toBe(2);
  });

  it("5 zapisanych rund → od razu finished", () => {
    const state = createNiszaGame(questions, [0, 1, 2, 3, 4].map(abandoned));
    expect(state.phase).toBe("finished");
    expect(run(state, { type: "start", now: T0 })).toBe(state);
  });

  it("w trakcie pytania zapis zawiera bieżące pytanie jako przerwane", () => {
    const state = run(inQuestion(), type("Real"));
    expect(roundsToPersist(state)).toEqual([abandoned(0)]);
    const answered = run(state, type("Real Madryt"), enter());
    expect(roundsToPersist(answered)).toEqual(answered.rounds);
    expect(roundsToPersist(answered)[0].endReason).toBe("answered");
  });
});

describe("parseNiszaRounds / parseNiszaDetails", () => {
  const answered = run(inQuestion(), type("Real Madryt"), enter()).rounds;

  it("odczytuje poprawne rundy (po przejściu przez JSON)", () => {
    expect(parseNiszaRounds(JSON.parse(JSON.stringify(answered)))).toEqual(answered);
    expect(parseNiszaDetails({ editionNumber: 1, rounds: answered })).toEqual({
      editionNumber: 1,
      rounds: answered,
    });
  });

  it("odrzuca wadliwe dane", () => {
    expect(parseNiszaRounds(null)).toBeNull();
    expect(parseNiszaRounds([{ ...answered[0], tier: "BRAMKARZ" }])).toBeNull();
    expect(parseNiszaRounds([{ ...answered[0], points: -5 }])).toBeNull();
    expect(parseNiszaRounds([{ ...answered[0], endReason: "cheat" }])).toBeNull();
    expect(parseNiszaRounds(Array(6).fill(answered[0]))).toBeNull();
    expect(parseNiszaDetails({ rounds: answered })).toBeNull();
  });
});
