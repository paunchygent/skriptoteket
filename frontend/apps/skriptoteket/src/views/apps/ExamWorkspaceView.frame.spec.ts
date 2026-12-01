/**
 * Exam workspace host-frame behavior.
 *
 * Slice purpose:
 *   Provide the teacher exam workspace frame: a header, the Öppna drawer with
 *   file intake, and a workspace that stays on an empty state until a
 *   document is imported or opened.
 *
 * Expected behavior:
 *   The frame accepts .docx, .pdf, .dxe and .zip source files with Swedish
 *   guidance for rejected files and keeps service jargon out of all visible
 *   copy.
 */

import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import type { DOMWrapper, VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../api/client";
import { useAuthStore } from "../../stores/auth";
import { useToastStore } from "../../stores/toast";
import { createTestRouter, mountWithContext } from "../../test/utils";
import ExamWorkspaceView from "./ExamWorkspaceView.vue";
import { serverExamWorkspaceStore } from "./exam-workspace/examWorkspaceStore";
import { buildSavedExamSummary } from "./exam-workspace/useExamWorkspaceDocument.specSupport";
import {
  arrangeViewApis,
  buildResponse,
  chooseSourceFile,
  mounted,
  queuedImport,
  unmountViews,
} from "./ExamWorkspaceView.specSupport";

const FORBIDDEN_VISIBLE_WORDS = [
  "artefakt",
  "manifest",
  "bundle",
  "runtime",
  "Vault",
  "grant",
  "lease",
  "pipeline",
  "lineage",
];

/** Distinctive fragment of the removed admin-only note; the full note must not render. */
const REMOVED_ADMIN_NOTE = "bara tillgängliga för administratörer";

function findNotes(wrapper: VueWrapper): DOMWrapper<Element>[] {
  return wrapper
    .findAll("p, small, span")
    .filter((node) => node.text().includes(REMOVED_ADMIN_NOTE));
}

const apiMocks = vi.hoisted(() => ({
  copyExamWorkspaceDocument: vi.fn(),
  findExamWorkspaceAnswerKeySuggestions: vi.fn(),
  getExamWorkspaceDocument: vi.fn(),
  getExamWorkspaceHistory: vi.fn(),
  getExamWorkspaceHistoryStep: vi.fn(),
  importExamWorkspaceDigiExam: vi.fn(),
  importExamWorkspaceDocument: vi.fn(),
  importExamWorkspaceQti: vi.fn(),
  getExamWorkspaceConversionStatus: vi.fn(),
  listExamWorkspaceDocuments: vi.fn(),
  moveExamWorkspaceHistoryPosition: vi.fn(),
  storeExamWorkspaceUndoStep: vi.fn(),
}));
const exportApiMocks = vi.hoisted(() => ({
  downloadExamWorkspaceExport: vi.fn(),
}));

vi.mock("../../api/examWorkspaceExports", () => exportApiMocks);
vi.mock("../../api/examWorkspace", async () => ({
  ...apiMocks,
  getExamCourseCatalog: (await import("../../test/examCourseCatalog")).getExamCourseCatalog,
}));

afterEach(unmountViews);

beforeEach(() => {
  arrangeViewApis(apiMocks);
});

type FrameRole = "admin" | "user" | "contributor";

/**
 * Mount the frame as one signed-in role. Every signed-in user runs the Öppna
 * drawer's Word (.docx) import, so the role only varies the signed-in user.
 */
async function mountView(role: FrameRole = "admin") {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = {
    id: "teacher-1",
    email: "teacher@example.test",
    role,
    auth_provider: "local",
  };
  const wrapper = mountWithContext(ExamWorkspaceView, {
    props: { store: serverExamWorkspaceStore },
    global: { plugins: [pinia, createTestRouter()] },
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

describe("ExamWorkspaceView host frame", () => {
  it("renders the frame with the empty workspace state and the Öppna drawer open", async () => {
    const wrapper = await mountView();

    expect(wrapper.find('[data-test="exam-workspace-frame"]').exists()).toBe(true);
    expect(
      wrapper.find('[data-test="exam-workspace-frame"]').attributes("aria-label"),
    ).toBe("Provredigering");
    expect(wrapper.find('[data-test="exam-workspace-header"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-workspace"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-drawer-open"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-drop-zone"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-empty"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("Inget prov öppet");
    expect(wrapper.text()).toContain("Välj provfil");
    expect(wrapper.text()).toContain("Word (.docx)");
    expect(wrapper.text()).toContain("PDF (.pdf)");
    expect(wrapper.text()).toContain("DigiExam (.dxe)");
    expect(wrapper.text()).toContain("QTI (.zip)");
    expect(wrapper.get(".drop__formats").findAll(".xw-chip")).toHaveLength(0);
    expect(
      wrapper.get(".drop__formats").findAll(".drop__format").map((node) => node.text()),
    ).toEqual(["Word (.docx)", "PDF (.pdf)", "DigiExam (.dxe)", "QTI (.zip)"]);
    expect(
      wrapper.find<HTMLInputElement>('[data-test="exam-workspace-source-file-input"]').attributes(
        "accept",
      ),
    ).toBe(".docx,.pdf,.dxe,.zip");
    expect(wrapper.find('[data-test="exam-workspace-question-list"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="exam-workspace-save-state"]').exists()).toBe(false);
  });

  it("accepts a .docx source file and shows the imported document", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return { job_id: "job-1", lineage_id: "lineage-1", state: "queued", error_message: null,
      document_revision: null, phase: null, phase_started_at: null, questions_total: 0, questions_done: 0, questions_received: 0, units: [] };
    });
    const wrapper = await mountView();

    await chooseSourceFile(
      wrapper,
      new File(["prov"], "NO_Prov_HT25.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    );

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
    expect(wrapper.find('[data-test="exam-workspace-save-state"]').text()).toMatch(/^Sparat/);
    expect(wrapper.find('[data-test="exam-workspace-row-item_001"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-empty"]').exists()).toBe(false);
  });

  it("accepts a .pdf source file and shows the imported document", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return { job_id: "job-1", lineage_id: "lineage-1", state: "queued", error_message: null,
      document_revision: null, phase: null, phase_started_at: null, questions_total: 0, questions_done: 0, questions_received: 0, units: [] };
    });
    const wrapper = await mountView();

    await chooseSourceFile(
      wrapper,
      new File(["pdf"], "NO_Prov_HT25.pdf", { type: "application/pdf" }),
    );

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
    expect(wrapper.find('[data-test="exam-workspace-save-state"]').text()).toMatch(/^Sparat/);
    expect(wrapper.find('[data-test="exam-workspace-row-item_001"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exam-workspace-empty"]').exists()).toBe(false);
  });

  it("keeps single-exam intake explicit when several .docx files are dropped", async () => {
    const wrapper = await mountView();

    await wrapper.find('[data-test="exam-workspace-drop-zone"]').trigger("drop", {
      dataTransfer: {
        files: [
          new File(["a"], "Prov_A.docx", { type: "application/octet-stream" }),
          new File(["b"], "Prov_B.docx", { type: "application/octet-stream" }),
        ],
      },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Välj en provfil åt gången.");
  });

  it("imports a dropped .pdf while ignoring files that cannot be used", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return { job_id: "job-1", lineage_id: "lineage-1", state: "queued", error_message: null,
      document_revision: null, phase: null, phase_started_at: null, questions_total: 0, questions_done: 0, questions_received: 0, units: [] };
    });
    const wrapper = await mountView();

    await wrapper.find('[data-test="exam-workspace-drop-zone"]').trigger("drop", {
      dataTransfer: {
        files: [
          new File(["pdf"], "NO_Prov_HT25.pdf", { type: "application/pdf" }),
          new File(["text"], "anteckningar.txt", { type: "text/plain" }),
        ],
      },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    const [file] = apiMocks.importExamWorkspaceDocument.mock.calls[0] as [File];
    expect(file.name).toBe("NO_Prov_HT25.pdf");
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
  });

  it("keeps the frame free of service jargon before and after import", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return { job_id: "job-1", lineage_id: "lineage-1", state: "queued", error_message: null,
      document_revision: null, phase: null, phase_started_at: null, questions_total: 0, questions_done: 0, questions_received: 0, units: [] };
    });
    const wrapper = await mountView();

    for (const forbiddenWord of FORBIDDEN_VISIBLE_WORDS) {
      expect(wrapper.text()).not.toContain(forbiddenWord);
    }

    await chooseSourceFile(
      wrapper,
      new File(["prov"], "NO_Prov_HT25.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    );

    for (const forbiddenWord of FORBIDDEN_VISIBLE_WORDS) {
      expect(wrapper.text()).not.toContain(forbiddenWord);
    }
    expect(wrapper.text()).not.toContain("file-1");
  });

  it("sends a DigiExam .dxe file chosen in the Öppna drawer to the DigiExam importer, not the Word one", async () => {
    apiMocks.importExamWorkspaceDigiExam.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView();

    await chooseSourceFile(wrapper, new File(["dxe"], "Prov_HT25.dxe", { type: "application/octet-stream" }));

    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').exists()).toBe(false);
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDigiExam).toHaveBeenCalledTimes(1);
    const [file] = apiMocks.importExamWorkspaceDigiExam.mock.calls[0] as [File];
    expect(file.name).toBe("Prov_HT25.dxe");
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
  });

  it("sends a .zip chosen in the Öppna drawer to the QTI importer and opens the saved exam without any conversion", async () => {
    apiMocks.importExamWorkspaceQti.mockResolvedValue(
      buildSavedExamSummary({ name: "NO-prov HT25.zip", title: "NO-prov HT25" }),
    );
    apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
    const wrapper = await mountView();
    const failure = vi.spyOn(useToastStore(), "failure");

    await chooseSourceFile(wrapper, new File(["qti"], "Prov_HT25.zip", { type: "application/zip" }));

    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').exists()).toBe(false);
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceQti).toHaveBeenCalledTimes(1);
    const [file] = apiMocks.importExamWorkspaceQti.mock.calls[0] as [File];
    expect(file.name).toBe("Prov_HT25.zip");
    // The package is read at once: the saved exam opens by its lineage, and no conversion is polled.
    expect(apiMocks.getExamWorkspaceDocument).toHaveBeenCalledWith("lineage-1");
    expect(apiMocks.getExamWorkspaceConversionStatus).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
    expect(failure).not.toHaveBeenCalled();
  });

  it("shows the server's Swedish refusal as the inline error and the failure toast when a .zip import is rejected", async () => {
    apiMocks.importExamWorkspaceQti.mockRejectedValue(
      new ApiError({
        code: "QTI_PACKAGE_UNREADABLE",
        message: "Det gick inte att läsa QTI-paketet. Kontrollera att filen är en provexport.",
        status: 422,
      }),
    );
    const wrapper = await mountView();
    const failure = vi.spyOn(useToastStore(), "failure");

    await chooseSourceFile(wrapper, new File(["qti"], "Prov_HT25.zip", { type: "application/zip" }));

    expect(apiMocks.getExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(
      wrapper.find('[data-test="exam-workspace-conversion-status"]').text(),
    ).toContain("Det gick inte att läsa QTI-paketet. Kontrollera att filen är en provexport.");
    expect(failure).toHaveBeenCalledWith(
      "Det gick inte att läsa QTI-paketet. Kontrollera att filen är en provexport.",
    );
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("Inget prov öppet");
  });

  it("rejects a .txt with Swedish guidance naming every accepted format", async () => {
    const wrapper = await mountView();

    await chooseSourceFile(wrapper, new File(["text"], "anteckningar.txt", { type: "text/plain" }));

    expect(apiMocks.importExamWorkspaceQti).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').text()).toContain(
      "Det gick inte att använda filen. Välj en Word-fil (.docx), en PDF-fil (.pdf), en DigiExam-fil (.dxe) eller en QTI-fil (.zip).",
    );
  });
});

describe("ExamWorkspaceView non-admin AI in the Öppna drawer", () => {
  const ACCEPT = '[data-test="exam-workspace-source-file-input"]';
  const PICK = '[data-test="exam-workspace-pick-file"]';
  const DROP = '[data-test="exam-workspace-drop-zone"]';

  it("offers a user Word, PDF, DigiExam and QTI without the admin-only note, and still imports a .dxe", async () => {
    apiMocks.importExamWorkspaceDigiExam.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView("user");

    expect(wrapper.get(ACCEPT).attributes("accept")).toBe(".docx,.pdf,.dxe,.zip");
    expect(findNotes(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain("Word (.docx)");
    expect(wrapper.text()).toContain("PDF (.pdf)");
    expect(wrapper.get(PICK).attributes("disabled")).toBeUndefined();
    expect(wrapper.get(".drop__formats").findAll(".xw-chip")).toHaveLength(0);
    expect(
      wrapper.get(".drop__formats").findAll(".drop__format").map((node) => node.text()),
    ).toEqual(["Word (.docx)", "PDF (.pdf)", "DigiExam (.dxe)", "QTI (.zip)"]);

    await chooseSourceFile(wrapper, new File(["dxe"], "NO_Prov_HT25.dxe"));

    expect(apiMocks.importExamWorkspaceDigiExam).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
  });

  it("imports a Word file a user chooses through the picker", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView("user");

    await chooseSourceFile(wrapper, new File(["prov"], "NO_Prov_HT25.docx"));

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(findNotes(wrapper)).toHaveLength(0);
  });

  it("imports a Word and a PDF file a user drops on the zone", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView("user");

    await wrapper.get(DROP).trigger("drop", {
      dataTransfer: { files: [new File(["prov"], "NO_Prov_HT25.docx")] },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(findNotes(wrapper)).toHaveLength(0);

    await wrapper.get(DROP).trigger("drop", {
      dataTransfer: { files: [new File(["pdf"], "NO_Prov_HT25.pdf", { type: "application/pdf" })] },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(2);
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(findNotes(wrapper)).toHaveLength(0);
  });

  it("imports a Word and a PDF file for a contributor through both the picker and a drop", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView("contributor");

    await chooseSourceFile(wrapper, new File(["prov"], "NO_Prov_HT25.docx"));
    await wrapper.get(DROP).trigger("drop", {
      dataTransfer: { files: [new File(["prov"], "Prov_B.docx")] },
    });
    await flushPromises();
    await chooseSourceFile(wrapper, new File(["pdf"], "NO_Prov_HT25.pdf", { type: "application/pdf" }));
    await wrapper.get(DROP).trigger("drop", {
      dataTransfer: { files: [new File(["pdf"], "Prov_B.pdf", { type: "application/pdf" })] },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(findNotes(wrapper)).toHaveLength(0);
  });

  it("imports a .zip a user chooses through the picker alongside the Word control", async () => {
    apiMocks.importExamWorkspaceQti.mockResolvedValue(
      buildSavedExamSummary({ name: "NO-prov HT25.zip", title: "NO-prov HT25" }),
    );
    apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
    const wrapper = await mountView("user");

    expect(wrapper.get(ACCEPT).attributes("accept")).toBe(".docx,.pdf,.dxe,.zip");
    expect(wrapper.text()).toContain("QTI (.zip)");
    expect(wrapper.text()).toContain("Word (.docx)");
    expect(wrapper.text()).toContain("PDF (.pdf)");

    await chooseSourceFile(wrapper, new File(["qti"], "Prov_HT25.zip", { type: "application/zip" }));

    expect(apiMocks.importExamWorkspaceQti).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(apiMocks.getExamWorkspaceDocument).toHaveBeenCalledWith("lineage-1");
    expect(apiMocks.getExamWorkspaceConversionStatus).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
  });

  it("imports a .zip a user drops on the zone alongside the Word control", async () => {
    apiMocks.importExamWorkspaceQti.mockResolvedValue(
      buildSavedExamSummary({ name: "NO-prov HT25.zip", title: "NO-prov HT25" }),
    );
    apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
    const wrapper = await mountView("user");

    expect(wrapper.text()).toContain("QTI (.zip)");
    expect(wrapper.text()).toContain("Word (.docx)");
    expect(wrapper.text()).toContain("PDF (.pdf)");

    await wrapper.get(DROP).trigger("drop", {
      dataTransfer: { files: [new File(["qti"], "Prov_HT25.zip", { type: "application/zip" })] },
    });
    await flushPromises();

    expect(apiMocks.importExamWorkspaceQti).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDocument).not.toHaveBeenCalled();
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
    expect(apiMocks.getExamWorkspaceDocument).toHaveBeenCalledWith("lineage-1");
    expect(apiMocks.getExamWorkspaceConversionStatus).not.toHaveBeenCalled();
    expect(wrapper.find('[data-test="exam-workspace-title"]').text()).toBe("NO-prov HT25");
  });

  it("keeps every Word and PDF control for an admin and imports the .docx and the .pdf", async () => {
    apiMocks.importExamWorkspaceDocument.mockImplementation(async () => {
      apiMocks.getExamWorkspaceDocument.mockResolvedValueOnce(buildResponse());
      return queuedImport;
    });
    const wrapper = await mountView("admin");

    expect(wrapper.get(ACCEPT).attributes("accept")).toBe(".docx,.pdf,.dxe,.zip");
    expect(findNotes(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain("Word (.docx)");
    expect(wrapper.text()).toContain("PDF (.pdf)");

    await chooseSourceFile(wrapper, new File(["prov"], "NO_Prov_HT25.docx"));

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(1);
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();

    await chooseSourceFile(wrapper, new File(["pdf"], "NO_Prov_HT25.pdf", { type: "application/pdf" }));

    expect(apiMocks.importExamWorkspaceDocument).toHaveBeenCalledTimes(2);
    expect(apiMocks.importExamWorkspaceDigiExam).not.toHaveBeenCalled();
  });
});
