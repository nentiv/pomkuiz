import { CONTRACT_LIMITS } from "@pomkuiz/quiz-contract";
import { DEFAULT_IMPORT_KIND, REVISION_SHEET, type ImportKind } from "../../config/import-kinds.ts";
import { ISSUE_MESSAGES } from "../../config/user-messages.ts";
import { fillTemplate } from "../../shared/text-cleaning.ts";
import type { AssembledQuestion } from "./assemble-questions.ts";
import { findInvalidFormulas } from "./validate-latex.ts";
import { statementDisagrees } from "./correct-answer-statement.ts";

type QuestionCheck = (assembled: AssembledQuestion) => string[];

const countCorrect = (assembled: AssembledQuestion) =>
  assembled.question.choices.filter((choice) => choice.correct).length;

function duplicates(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

function commonIssues({ question }: AssembledQuestion): string[] {
  const issues: string[] = [];
  if (!question.prompt && question.figures.every((figure) => figure.target !== "prompt"))
    issues.push(ISSUE_MESSAGES.emptyPrompt);
  for (const label of duplicates(question.choices.map((choice) => choice.label)))
    issues.push(fillTemplate(ISSUE_MESSAGES.duplicateLabel, { label }));
  if (question.confidence === "low") issues.push(ISSUE_MESSAGES.lowConfidence);
  const texts = [
    question.prompt,
    question.explanation ?? "",
    ...question.choices.flatMap((choice) => [choice.text, choice.explanation ?? ""]),
  ];
  for (const formula of findInvalidFormulas(texts))
    issues.push(fillTemplate(ISSUE_MESSAGES.invalidFormula, { formula }));
  return issues;
}

function moodleReviewIssues(assembled: AssembledQuestion): string[] {
  const { question } = assembled;
  const issues: string[] = [];
  const correctCount = countCorrect(assembled);
  if (question.type === "single" && correctCount !== 1)
    issues.push(fillTemplate(ISSUE_MESSAGES.singleNeedsOneCorrect, { count: correctCount }));
  if (question.type === "multiple" && correctCount === 0) issues.push(ISSUE_MESSAGES.multipleNeedsCorrect);
  if (question.choices.length < CONTRACT_LIMITS.minChoices)
    issues.push(fillTemplate(ISSUE_MESSAGES.tooFewChoices, { minimum: CONTRACT_LIMITS.minChoices }));
  if (question.correctAnswerStatement === null) issues.push(ISSUE_MESSAGES.missingStatement);
  else if (statementDisagrees(question.choices, question.correctAnswerStatement))
    issues.push(fillTemplate(ISSUE_MESSAGES.statementMismatch, { statement: question.correctAnswerStatement }));
  if (assembled.segments.length > 1)
    issues.push(fillTemplate(ISSUE_MESSAGES.mergedAcrossSegments, { count: assembled.segments.length }));
  if (assembled.orphanContinuation) issues.push(ISSUE_MESSAGES.orphanContinuation);
  return issues;
}

function revisionSheetIssues(assembled: AssembledQuestion): string[] {
  const { choices } = assembled.question;
  const issues: string[] = [];
  if (choices.length !== REVISION_SHEET.choiceCount)
    issues.push(
      fillTemplate(ISSUE_MESSAGES.wrongChoiceCount, { count: choices.length, expected: REVISION_SHEET.choiceCount }),
    );
  const correctCount = countCorrect(assembled);
  if (correctCount < REVISION_SHEET.minCorrect || correctCount > REVISION_SHEET.maxCorrect)
    issues.push(
      fillTemplate(ISSUE_MESSAGES.correctCountOutOfRange, {
        count: correctCount,
        min: REVISION_SHEET.minCorrect,
        max: REVISION_SHEET.maxCorrect,
      }),
    );
  for (const text of duplicates(choices.map((choice) => choice.text.trim().toLowerCase())))
    issues.push(fillTemplate(ISSUE_MESSAGES.duplicateChoice, { text }));
  return issues;
}

const KIND_CHECKS: Readonly<Record<ImportKind, QuestionCheck>> = Object.freeze({
  "moodle-review": moodleReviewIssues,
  "revision-sheet": revisionSheetIssues,
});

function reviewAssembledQuestion(assembled: AssembledQuestion, kind: ImportKind = DEFAULT_IMPORT_KIND): string[] {
  return [...KIND_CHECKS[kind](assembled), ...commonIssues(assembled)];
}

export { reviewAssembledQuestion };
