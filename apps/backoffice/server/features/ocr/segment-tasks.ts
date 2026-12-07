import type { ImportKind } from "../../config/import-kinds.ts";
import { buildRevisionSheetPrompt } from "./build-revision-sheet-prompt.ts";
import { buildSegmentPrompt, type SegmentPromptInput } from "./build-segment-prompt.ts";
import { EXTRACTION_SCHEMA, type SegmentExtraction } from "./extraction-schema.ts";
import { parseExtraction, type ImageSize } from "./parse-extraction.ts";
import { parseRevisionSheet } from "./parse-revision-sheet.ts";
import { REVISION_SHEET_SCHEMA } from "./revision-sheet-schema.ts";

interface SegmentTask {
  schema: object;
  parse(raw: unknown, size: ImageSize): SegmentExtraction;
  buildPrompt(input: SegmentPromptInput): string;
}

const SEGMENT_TASKS: Readonly<Record<ImportKind, SegmentTask>> = Object.freeze({
  "moodle-review": { schema: EXTRACTION_SCHEMA, parse: parseExtraction, buildPrompt: buildSegmentPrompt },
  "revision-sheet": {
    schema: REVISION_SHEET_SCHEMA,
    parse: parseRevisionSheet,
    buildPrompt: buildRevisionSheetPrompt,
  },
});

export { SEGMENT_TASKS };
export type { SegmentTask };
