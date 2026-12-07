import { REVISION_SHEET } from "../../config/import-kinds.ts";
import { OCR_PROMPT } from "../../config/ocr-prompt.ts";
import { REVISION_SHEET_PROMPT } from "../../config/revision-sheet-prompt.ts";
import { cleanMultiline, fillTemplate } from "../../shared/text-cleaning.ts";
import { ROW_SEPARATOR, type SegmentPromptInput } from "./build-segment-prompt.ts";

function buildRevisionSheetPrompt(input: SegmentPromptInput): string {
  const textLayer = cleanMultiline(input.textRows.join(ROW_SEPARATOR), input.maxTextCharacters);
  return fillTemplate(REVISION_SHEET_PROMPT.instructions, {
    imageFile: input.imageFile,
    width: Math.round(input.width),
    height: Math.round(input.height),
    textLayer: textLayer || OCR_PROMPT.emptyTextLayer,
    choiceCount: REVISION_SHEET.choiceCount,
    minCorrect: REVISION_SHEET.minCorrect,
    maxCorrect: REVISION_SHEET.maxCorrect,
  }).trimEnd();
}

export { buildRevisionSheetPrompt };
