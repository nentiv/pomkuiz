import type { ClaudeClient, StructuredRequest } from "../../server/features/ocr/claude-client.ts";
import { REVISION_SHEET } from "../../server/config/import-kinds.ts";
import type { ExtractedQuestion } from "../../server/features/ocr/extraction-schema.ts";
import { REVISION_SHEET_SCHEMA, type GeneratedCard } from "../../server/features/ocr/revision-sheet-schema.ts";

const TEXT_LAYER = /<text_layer>\n([\s\S]*?)\n<\/text_layer>/;
const SIZE = /\((\d+)x(\d+) pixels\)/;
const QUESTION_LABEL = /^Question\s+(\d+)$/;
const CHOICE = /^([a-z])\.\s+(.*)$/;
const STATEMENT = /^(La reponse correcte est|Les reponses correctes sont)\s*:\s*(.*)$/;
const FIGURE_HINT = "suivante";
const CARD_QUESTION = /\?\s*$/;
const ANSWER_SEPARATOR = ", ";
const DECOY_PREFIX = "Leurre";

function emptyQuestion(number: number | null, continuesFromPrevious: boolean, height: number): ExtractedQuestion {
  return {
    number,
    continuesFromPrevious,
    continuesOnNext: false,
    type: "single",
    prompt: "",
    choices: [],
    explanation: null,
    correctAnswerStatement: null,
    figures: [],
    region: { top: 0, bottom: height },
    confidence: "high",
    issues: [],
  };
}

function parseFakeExtraction(prompt: string) {
  const [, widthText = "0", heightText = "0"] = SIZE.exec(prompt) ?? [];
  const width = Number(widthText);
  const height = Number(heightText);
  const rows = (TEXT_LAYER.exec(prompt)?.[1] ?? "").split("\n");
  const questions: ExtractedQuestion[] = [];
  let current: ExtractedQuestion | null = null;
  for (const row of rows) {
    const cells = row
      .split("\t")
      .map((cell) => cell.trim())
      .filter(Boolean);
    for (const cell of cells) {
      const label = QUESTION_LABEL.exec(cell);
      if (label) {
        current = emptyQuestion(Number(label[1]), false, height);
        questions.push(current);
        continue;
      }
      if (!current) {
        current = emptyQuestion(null, true, height);
        questions.push(current);
      }
      const choice = CHOICE.exec(cell);
      const statement = STATEMENT.exec(cell);
      if (choice)
        current.choices.push({ label: choice[1] ?? "", text: choice[2] ?? "", correct: false, explanation: null });
      else if (statement) {
        current.correctAnswerStatement = cell;
        current.type = statement[1]?.startsWith("Les") ? "multiple" : "single";
        const named = statement[2] ?? "";
        for (const item of current.choices) item.correct = named.split(", ").includes(item.text);
      } else if (current.choices.length === 0) {
        current.prompt = [current.prompt, cell].filter(Boolean).join("\n");
        if (cell.includes(FIGURE_HINT))
          current.figures.push({ left: 0, top: 0, right: width, bottom: height, target: "prompt" });
      }
    }
  }
  const last = questions.at(-1);
  if (last && last.correctAnswerStatement === null) last.continuesOnNext = true;
  for (const question of questions)
    if (question.correctAnswerStatement === null && !question.continuesOnNext) question.type = "multiple";
  return { questions };
}

function promptRows(prompt: string) {
  const [, widthText = "0", heightText = "0"] = SIZE.exec(prompt) ?? [];
  const rows = (TEXT_LAYER.exec(prompt)?.[1] ?? "").split("\n").map((row) => row.trim());
  return { width: Number(widthText), height: Number(heightText), rows: rows.filter(Boolean) };
}

function fakeCard(question: string, answer: string, details: string[], height: number): GeneratedCard {
  const truths = answer.split(ANSWER_SEPARATOR).slice(0, REVISION_SHEET.maxCorrect);
  const decoys = Array.from(
    { length: REVISION_SHEET.choiceCount - truths.length },
    (_, index) => `${DECOY_PREFIX} ${index + 1}`,
  );
  return {
    question,
    answer,
    details: details.join("\n") || null,
    prompt: `A propos de : ${question}`,
    choices: [
      ...truths.map((text) => ({ text, correct: true, explanation: null })),
      ...decoys.map((text) => ({ text, correct: false, explanation: "Faux." })),
    ],
    figures: [],
    region: { top: 0, bottom: height },
    confidence: "high",
    issues: [],
  };
}

function generateFakeSheet(prompt: string) {
  const { height, rows } = promptRows(prompt);
  const cards: GeneratedCard[] = [];
  rows.forEach((row, index) => {
    if (!CARD_QUESTION.test(row)) return;
    const end = rows.findIndex((candidate, position) => position > index && CARD_QUESTION.test(candidate));
    const [answer = "", ...details] = rows.slice(index + 1, end === -1 ? undefined : end);
    cards.push(fakeCard(row, answer, details, height));
  });
  return { cards };
}

function createFakeOcrClient(options: { failFirst?: number } = {}): ClaudeClient & { calls: StructuredRequest[] } {
  const calls: StructuredRequest[] = [];
  let failures = options.failFirst ?? 0;
  return {
    calls,
    async status() {
      return { executable: "/fake/claude", loggedIn: true, authMethod: "claude.ai", subscription: "pro" };
    },
    async requestStructured(request) {
      calls.push(request);
      if (failures > 0) {
        failures -= 1;
        return { questions: "not-an-array" };
      }
      return request.schema === REVISION_SHEET_SCHEMA
        ? generateFakeSheet(request.prompt)
        : parseFakeExtraction(request.prompt);
    },
  };
}

export { createFakeOcrClient };
