import { CONFIDENCE_LEVELS, type Confidence, type ExtractedFigure } from "./extraction-schema.ts";

interface GeneratedChoice {
  text: string;
  correct: boolean;
  explanation: string | null;
}

interface GeneratedCard {
  question: string;
  answer: string;
  details: string | null;
  prompt: string;
  choices: GeneratedChoice[];
  figures: ExtractedFigure[];
  region: { top: number; bottom: number };
  confidence: Confidence;
  issues: string[];
}

interface RevisionSheetGeneration {
  cards: GeneratedCard[];
}

const nullableString = { type: ["string", "null"] };
const pixel = { type: "number" };

const REVISION_SHEET_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["cards"],
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "answer", "details", "prompt", "choices", "figures", "region", "confidence", "issues"],
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
          details: nullableString,
          prompt: { type: "string" },
          choices: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["text", "correct", "explanation"],
              properties: {
                text: { type: "string" },
                correct: { type: "boolean" },
                explanation: nullableString,
              },
            },
          },
          figures: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["left", "top", "right", "bottom", "target"],
              properties: { left: pixel, top: pixel, right: pixel, bottom: pixel, target: { type: "string" } },
            },
          },
          region: {
            type: "object",
            additionalProperties: false,
            required: ["top", "bottom"],
            properties: { top: pixel, bottom: pixel },
          },
          confidence: { type: "string", enum: [...CONFIDENCE_LEVELS] },
          issues: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
});

export { REVISION_SHEET_SCHEMA };
export type { GeneratedCard, GeneratedChoice, RevisionSheetGeneration };
