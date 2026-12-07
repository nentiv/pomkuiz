import { REVISION_SHEET } from "../../config/import-kinds.ts";
import { compileSchema } from "../../shared/json-schema-validation.ts";
import type { ExtractedQuestion, SegmentExtraction } from "./extraction-schema.ts";
import { parseExtraction, type ImageSize } from "./parse-extraction.ts";
import { REVISION_SHEET_SCHEMA, type GeneratedCard, type RevisionSheetGeneration } from "./revision-sheet-schema.ts";

const CHOICE_LABELS = "abcdefghijklmnopqrstuvwxyz";
const CORRECTION_JOINER = "\n";

const validate = compileSchema<RevisionSheetGeneration>(REVISION_SHEET_SCHEMA);

function correctionOf(card: GeneratedCard): string | null {
  const parts = [card.answer, card.details ?? ""].map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(CORRECTION_JOINER) : null;
}

function cardToQuestion(card: GeneratedCard): ExtractedQuestion {
  return {
    number: null,
    continuesFromPrevious: false,
    continuesOnNext: false,
    type: REVISION_SHEET.questionType,
    prompt: card.prompt,
    choices: card.choices.map((choice, index) => ({
      label: CHOICE_LABELS[index] ?? String(index + 1),
      text: choice.text,
      correct: choice.correct,
      explanation: choice.explanation,
    })),
    explanation: correctionOf(card),
    correctAnswerStatement: null,
    figures: card.figures,
    region: card.region,
    confidence: card.confidence,
    issues: card.issues,
  };
}

function parseRevisionSheet(raw: unknown, size: ImageSize): SegmentExtraction {
  const generation = validate.assert(raw, "claudeInvalidOutput");
  return parseExtraction({ questions: generation.cards.map(cardToQuestion) }, size);
}

export { parseRevisionSheet };
