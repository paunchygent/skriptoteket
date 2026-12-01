/**
 * Exam workspace Öppna drawer: the refused source file renders through SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   A file the drawer refused renders as a dismissible failure SystemMessage
 *   (role="alert"). Closing it hides it; a new refusal text shows it again.
 */

import { flushPromises, mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Plugin } from "vue";

import ExamWorkspaceOpenDrawer from "./ExamWorkspaceOpenDrawer.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";
import {
  EXAM_WORKSPACE_UNREADABLE_FILES_KEY,
  useExamWorkspaceUnreadableFiles,
} from "./useExamWorkspaceUnreadableFiles";
import { buildSavedExamSummary } from "./useExamWorkspaceDocument.specSupport";

const unreadableApiMocks = vi.hoisted(() => ({
  downloadSavedExamFile: vi.fn(),
  listUnreadableExamWorkspaceDocuments: vi.fn(),
  removeSavedExamFile: vi.fn(),
}));

vi.mock("../../../api/examWorkspaceUnreadableFiles", () => unreadableApiMocks);

function mountDrawer(sourceFileError: string | null): VueWrapper {
  setActivePinia(createPinia());
  const unreadable = useExamWorkspaceUnreadableFiles();
  const provideUnreadable: Plugin = {
    install(app) {
      app.provide(EXAM_WORKSPACE_UNREADABLE_FILES_KEY, unreadable);
    },
  };
  return mount(ExamWorkspaceOpenDrawer, {
    props: {
      conversionError: null,
      conversionElapsed: null,
      conversionMessage: null,
      conversionProgress: null,
      currentExports: [],
      currentLineageId: null,
      documents: [buildSavedExamSummary()],
      importBlocked: false,
      isBusy: false,
      isConverting: false,
      isDirty: false,
      isImporting: false,
      isOpenBlockedByOtherOperation: false,
      notes: [],
      ordering: "newest",
      saveDetail: null,
      saveState: "saved",
      sourceFileError,
    },
    global: {
      plugins: [createPinia(), examWorkspaceProvidersPlugin(), provideUnreadable],
    },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  for (const fn of Object.values(unreadableApiMocks)) fn.mockReset();
  unreadableApiMocks.listUnreadableExamWorkspaceDocuments.mockResolvedValue({ documents: [] });
});

describe("ExamWorkspaceOpenDrawer source file message", () => {
  it("hides the refusal on dismiss and shows a new refusal again", async () => {
    const wrapper = mountDrawer("Filen kunde inte läsas. Försök igen.");
    await flushPromises();

    const message = wrapper.get('[data-test="exam-workspace-source-file-error"]');
    expect(message.attributes("role")).toBe("alert");
    expect(message.text()).toContain("Filen kunde inte läsas.");
    await message.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="exam-workspace-source-file-error"]').exists()).toBe(false);

    await wrapper.setProps({ sourceFileError: "Filen är för stor. Försök igen." });
    await flushPromises();
    expect(wrapper.get('[data-test="exam-workspace-source-file-error"]').text()).toContain(
      "Filen är för stor.",
    );
    wrapper.unmount();
  });
});

afterEach(() => {
  document.body.replaceChildren();
});
