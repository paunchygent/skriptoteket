/**
 * Exam workspace Öppna drawer: the import's progress panel carries the
 * elapsed time of the phase (TASK-SKRIPT-39-04-23; TASK-SKRIPT-REP-0078
 * phase B). A running conversion renders one progress panel through its
 * phases with the received-questions caption and the m:ss meta; the upload
 * wait renders the loading line with no drop zone and no retry hint.
 */

import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Plugin } from "vue";

import { listUnreadableExamWorkspaceDocuments } from "../../../api/examWorkspaceUnreadableFiles";
import ExamWorkspaceOpenDrawer from "./ExamWorkspaceOpenDrawer.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";
import {
  EXAM_WORKSPACE_UNREADABLE_FILES_KEY,
  useExamWorkspaceUnreadableFiles,
} from "./useExamWorkspaceUnreadableFiles";

const unreadableApiMocks = vi.hoisted(() => ({
  downloadSavedExamFile: vi.fn(),
  listUnreadableExamWorkspaceDocuments: vi.fn(),
  removeSavedExamFile: vi.fn(),
}));

vi.mock("../../../api/examWorkspaceUnreadableFiles", () => unreadableApiMocks);

const STATUS = '[data-test="exam-workspace-conversion-status"]';
const PANEL = `${STATUS}[data-ui="progress-panel"]`;

type DrawerOverrides = {
  conversionElapsed: string | null;
  conversionMessage: string | null;
  conversionProgress?: { received: number; total: number } | null;
  conversionPhase?: "reading" | "finding" | "sorting" | "converting" | null;
  isConverting?: boolean;
  isImporting?: boolean;
};

function mountDrawer(overrides: DrawerOverrides) {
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
      conversionProgress: null,
      conversionPhase: null,
      currentExports: [],
      currentLineageId: null,
      documents: [],
      importBlocked: false,
      isBusy: true,
      isOpenBlockedByOtherOperation: false,
      isConverting: true,
      isImporting: false,
      isDirty: false,
      notes: [],
      ordering: "newest",
      saveDetail: null,
      saveState: "saved",
      sourceFileError: null,
      ...overrides,
    },
    global: { plugins: [createPinia(), examWorkspaceProvidersPlugin(), provideUnreadable] },
  });
}

describe("ExamWorkspaceOpenDrawer elapsed time", () => {
  beforeEach(() => {
    vi.mocked(listUnreadableExamWorkspaceDocuments).mockResolvedValue({ documents: [] });
  });

  it("shows the phase panel with the received caption and the clock in its meta line", async () => {
    const wrapper = mountDrawer({
      conversionElapsed: "1:52",
      conversionMessage: "AI-svar mottagna för 12 av 120 frågor.",
      conversionPhase: "converting",
      conversionProgress: { received: 12, total: 120 },
    });
    await flushPromises();

    const panel = wrapper.get(PANEL);
    expect(panel.text()).toContain("Provet konverteras");
    expect(panel.text()).toContain("AI-svar mottagna för 12 av 120 frågor.");
    expect(panel.text()).toContain("1:52");
  });

  it("renders one panel through the phases with no clock before the count is known", async () => {
    const wrapper = mountDrawer({
      conversionElapsed: null,
      conversionMessage: "Läser filen",
      conversionPhase: "reading",
    });
    await flushPromises();

    const panel = wrapper.get(PANEL);
    const element = panel.element;
    expect(panel.text()).toContain("Provet konverteras");
    expect(panel.text()).not.toContain("AI-svar mottagna");

    await wrapper.setProps({
      conversionElapsed: "0:07",
      conversionMessage: "AI-svar mottagna för 3 av 40 frågor.",
      conversionPhase: "converting",
      conversionProgress: { received: 3, total: 40 },
    });
    expect(wrapper.get(PANEL).element).toBe(element);
    expect(wrapper.get(PANEL).text()).toContain("0:07");
  });
});

describe("ExamWorkspaceOpenDrawer upload wait", () => {
  beforeEach(() => {
    vi.mocked(listUnreadableExamWorkspaceDocuments).mockResolvedValue({ documents: [] });
  });

  it("shows the loading line with no drop zone or retry hint while the file uploads", async () => {
    vi.useFakeTimers();
    try {
      const wrapper = mountDrawer({
        conversionElapsed: null,
        conversionMessage: "Laddar upp filen",
        conversionPhase: null,
        isConverting: false,
        isImporting: true,
      });
      await flushPromises();
      vi.advanceTimersByTime(300);
      await wrapper.vm.$nextTick();

      const status = wrapper.get(`${STATUS}[data-ui="loading-line"]`);
      expect(status.text()).toContain("Laddar upp filen");
      expect(wrapper.find('[data-test="exam-workspace-drop-zone"]').exists()).toBe(false);
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
