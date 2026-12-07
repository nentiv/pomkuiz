import { describe, expect, it } from "vitest";
import { REVISION_SHEET } from "../../server/config/import-kinds.ts";
import { assembleQuestions } from "../../server/features/ocr/assemble-questions.ts";
import { parseRevisionSheet } from "../../server/features/ocr/parse-revision-sheet.ts";
import { reviewAssembledQuestion } from "../../server/features/ocr/question-checks.ts";
import type { GeneratedCard } from "../../server/features/ocr/revision-sheet-schema.ts";

const SIZE = { width: 800, height: 1200 };

const choice = (text: string, correct: boolean) => ({ text, correct, explanation: correct ? null : "Faux." });

const card = (fields: Partial<GeneratedCard> = {}): GeneratedCard => ({
  question: "Glycolyse ?",
  answer: "Cytoplasme · glucose → 2 pyruvates",
  details: "10 réactions.",
  prompt: "À propos de la glycolyse :",
  choices: [
    choice("Elle se déroule dans le cytoplasme", true),
    choice("Elle se déroule dans la matrice mitochondriale", false),
    choice("Elle produit 2 pyruvates par glucose", true),
    choice("Elle nécessite obligatoirement de l'oxygène", false),
    choice("Elle comporte 10 réactions", true),
  ],
  figures: [],
  region: { top: 10, bottom: 400 },
  confidence: "high",
  issues: [],
  ...fields,
});

const review = (cards: GeneratedCard[]) =>
  assembleQuestions([{ segmentIndex: 0, extraction: parseRevisionSheet({ cards }, SIZE) }]).map((assembled) =>
    reviewAssembledQuestion(assembled, "revision-sheet"),
  );

describe("revision sheet generation", () => {
  it("turns each card into a lettered multiple-answer question with the card as correction", () => {
    const [question] = parseRevisionSheet({ cards: [card()] }, SIZE).questions;
    expect(question?.type).toBe(REVISION_SHEET.questionType);
    expect(question?.choices.map((item) => item.label)).toEqual(["a", "b", "c", "d", "e"]);
    expect(question?.explanation).toBe("Cytoplasme · glucose → 2 pyruvates\n10 réactions.");
    expect(question?.correctAnswerStatement).toBeNull();
  });

  it("keeps two cards as two questions and raises no Moodle-specific issue", () => {
    expect(review([card(), card({ question: "Krebs ?" })])).toEqual([[], []]);
  });

  it("flags a wrong number of propositions, too many true ones and duplicates", () => {
    const allTrue = card().choices.map((item) => ({ ...item, correct: true }));
    const [issues] = review([card({ choices: [...allTrue.slice(0, 3), allTrue[0]!] })]);
    expect(issues).toEqual(
      expect.arrayContaining([
        `4 propositions au lieu de ${REVISION_SHEET.choiceCount}.`,
        "Proposition en double : « elle se déroule dans le cytoplasme ».",
      ]),
    );
    const [everything] = review([card({ choices: allTrue })]);
    expect(everything).toContain(
      `5 bonne(s) réponse(s) : attendu entre ${REVISION_SHEET.minCorrect} et ${REVISION_SHEET.maxCorrect}.`,
    );
  });

  it("rejects output that does not follow the schema", () => {
    expect(() => parseRevisionSheet({ cards: [{ question: "?" }] }, SIZE)).toThrowError(
      expect.objectContaining({ code: "claudeInvalidOutput" }),
    );
  });
});
