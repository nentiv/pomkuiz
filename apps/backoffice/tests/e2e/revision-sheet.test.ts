import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REVISION_SHEET } from "../../server/config/import-kinds.ts";
import type { Draft } from "../../server/features/review/draft-types.ts";
import { REVISION_SHEET_SCHEMA } from "../../server/features/ocr/revision-sheet-schema.ts";
import { createFakeOcrClient } from "../support/fake-ocr-client.ts";
import { buildRevisionSheetPdf, SHEET_CARDS } from "../support/fixture-pdf.ts";
import { createTestContext, multipartBody, waitForJob, type TestContext } from "../support/test-context.ts";

describe("fiche question → réponse → QCM type concours", () => {
  let context: TestContext;
  const client = createFakeOcrClient();

  beforeEach(async () => {
    context = await createTestContext(client);
  });

  afterEach(async () => {
    await context.close();
  });

  const upload = (kind: string) =>
    context.request({
      method: "POST",
      url: `/api/imports?kind=${kind}`,
      ...multipartBody("file", "Fiche test.pdf", "application/pdf", buildRevisionSheetPdf()),
    });

  it("generates one multiple-answer question per card", async () => {
    const created = await upload("revision-sheet");
    expect(created.statusCode).toBe(201);
    expect(created.json().import.kind).toBe("revision-sheet");
    const importId = created.json().import.id as string;
    expect((await waitForJob(context, importId)).status).toBe("completed");
    expect(client.calls.at(-1)?.schema).toBe(REVISION_SHEET_SCHEMA);
    expect(client.calls.at(-1)?.prompt).toContain(`exactly ${REVISION_SHEET.choiceCount} propositions`);

    const draft = (await context.request({ method: "GET", url: `/api/imports/${importId}/draft` })).json()
      .draft as Draft;
    expect(draft.questions.map((question) => question.number)).toEqual(SHEET_CARDS.map((_, index) => index + 1));
    const [basic] = draft.questions;
    expect(basic?.type).toBe("multiple");
    expect(basic?.choices).toHaveLength(REVISION_SHEET.choiceCount);
    expect(basic?.choices.filter((choice) => choice.correct).map((choice) => choice.text)).toEqual([
      "Lysine",
      "Arginine",
      "Histidine",
    ]);
    expect(basic?.explanation).toBe(`${SHEET_CARDS[0]?.answer}\n${SHEET_CARDS[0]?.details}`);
    expect(basic?.status).toBe("unverified");
    expect(basic?.issues).toEqual([]);
  });

  it("refuses an unknown import kind", async () => {
    expect((await upload("roman")).statusCode).toBe(400);
  });
});
