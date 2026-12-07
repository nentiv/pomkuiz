const IMPORT_KINDS = ["moodle-review", "revision-sheet"] as const;
type ImportKind = (typeof IMPORT_KINDS)[number];

const DEFAULT_IMPORT_KIND: ImportKind = "moodle-review";

const REVISION_SHEET = Object.freeze({
  choiceCount: 5,
  minCorrect: 1,
  maxCorrect: 4,
  questionType: "multiple" as const,
});

export { DEFAULT_IMPORT_KIND, IMPORT_KINDS, REVISION_SHEET };
export type { ImportKind };
