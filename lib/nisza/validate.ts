/**
 * Walidacja dziennej edycji Piłkarskiej Niszy: przyda się przy danych mock, a później
 * przy imporcie pytań do Supabase. Zwraca listę błędów po polsku; pusta lista = OK.
 */

import { normalizeText } from "../fuzzyMatch";
import { isDateKey } from "../time";
import {
  isNiszaTier,
  NISZA_MAX_SCORE,
  NISZA_QUESTION_COUNT,
  NISZA_TIERS,
  type NiszaEdition,
  type NiszaQuestion,
} from "./types";

function validateQuestion(q: NiszaQuestion): string[] {
  const errors: string[] = [];
  const where = `Pytanie ${q.orderIndex} (${q.id})`;

  if (!q.prompt?.trim()) errors.push(`${where}: brak treści pytania`);
  if (!q.hintCategory?.trim()) errors.push(`${where}: brak kategorii`);
  if (!Array.isArray(q.answers) || q.answers.length === 0) {
    errors.push(`${where}: pusta pula odpowiedzi`);
    return errors;
  }

  const ids = new Set<string>();
  /** Znormalizowana nazwa/alias → id odpowiedzi, która go używa. */
  const owners = new Map<string, string>();
  let goldenCount = 0;

  for (const a of q.answers) {
    const at = `${where}, odpowiedź „${a.canonicalName}” (${a.id})`;

    if (ids.has(a.id)) errors.push(`${at}: zduplikowane id`);
    ids.add(a.id);

    if (!isNiszaTier(a.tier)) {
      errors.push(`${at}: nieznany próg „${String(a.tier)}”`);
    } else {
      if (a.points !== NISZA_TIERS[a.tier].points) {
        errors.push(`${at}: ${a.points} pkt nie zgadza się z progiem ${a.tier} (${NISZA_TIERS[a.tier].points})`);
      }
      if (a.isGolden !== (a.tier === "ZLOTA_PILKA")) {
        errors.push(`${at}: isGolden niezgodne z progiem ${a.tier}`);
      }
    }
    if (a.isGolden) goldenCount++;

    if (!(a.priorPercent >= 0 && a.priorPercent <= 100)) {
      errors.push(`${at}: priorPercent poza zakresem 0–100`);
    }

    for (const name of [a.canonicalName, ...a.aliases]) {
      const key = normalizeText(name);
      if (!key) {
        errors.push(`${at}: pusta nazwa lub alias „${name}”`);
        continue;
      }
      const owner = owners.get(key);
      if (owner !== undefined && owner !== a.id) {
        errors.push(`${at}: „${name}” koliduje z odpowiedzią ${owner}`);
      }
      owners.set(key, a.id);
    }
  }

  if (goldenCount !== 1) {
    errors.push(`${where}: Złotych Piłek jest ${goldenCount}, a musi być dokładnie 1`);
  } else {
    const golden = q.answers.find((a) => a.isGolden)!;
    const rarer = q.answers.filter((a) => !a.isGolden && a.priorPercent <= golden.priorPercent);
    if (rarer.length > 0) {
      errors.push(
        `${where}: Złota Piłka „${golden.canonicalName}” nie jest najrzadsza (${rarer
          .map((a) => a.canonicalName)
          .join(", ")})`,
      );
    }
  }

  return errors;
}

export function validateNiszaEdition(edition: NiszaEdition): string[] {
  const errors: string[] = [];

  if (!Number.isInteger(edition.editionNumber) || edition.editionNumber < 1) {
    errors.push("Numer edycji musi być dodatnią liczbą całkowitą");
  }
  if (!isDateKey(edition.dateKey)) errors.push(`Niepoprawny klucz dnia „${edition.dateKey}”`);

  if (edition.questions.length !== NISZA_QUESTION_COUNT) {
    errors.push(`Edycja ma ${edition.questions.length} pytań zamiast ${NISZA_QUESTION_COUNT}`);
  }
  const orderIndexes = edition.questions.map((q) => q.orderIndex).sort((a, b) => a - b);
  const expected = Array.from({ length: NISZA_QUESTION_COUNT }, (_, i) => i + 1);
  if (orderIndexes.join(",") !== expected.join(",")) {
    errors.push(`Numery pytań to [${orderIndexes.join(", ")}] zamiast [${expected.join(", ")}]`);
  }
  const questionIds = new Set(edition.questions.map((q) => q.id));
  if (questionIds.size !== edition.questions.length) errors.push("Zduplikowane id pytań");

  for (const q of edition.questions) errors.push(...validateQuestion(q));

  // Kubełki histogramu: posortowane, ciągłe, rozłączne, od 0 do 500.
  const buckets = edition.mockHistogramBuckets;
  if (buckets.length === 0) {
    errors.push("Brak kubełków histogramu");
  } else {
    if (buckets[0].min !== 0) errors.push("Histogram musi zaczynać się od 0 pkt");
    if (buckets[buckets.length - 1].max !== NISZA_MAX_SCORE) {
      errors.push(`Histogram musi kończyć się na ${NISZA_MAX_SCORE} pkt`);
    }
    buckets.forEach((b, i) => {
      if (b.max < b.min) errors.push(`Kubełek ${i}: max < min`);
      if (!(Number.isInteger(b.players) && b.players >= 0)) {
        errors.push(`Kubełek ${i}: liczba graczy musi być nieujemną liczbą całkowitą`);
      }
      if (i > 0 && b.min !== buckets[i - 1].max + 1) {
        errors.push(`Kubełek ${i}: przerwa lub nakładanie się z poprzednim (${buckets[i - 1].max} → ${b.min})`);
      }
    });
  }

  return errors;
}
