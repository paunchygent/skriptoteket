/**
 * Exam workspace Provets uppgifter drawer: command messages through SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   A refused file rename and the missing-title guidance render as
 *   dismissible failure SystemMessages (role="alert"). Closing one hides it;
 *   a new refusal text, or a title that becomes non-empty and empty again,
 *   shows it again.
 */

import { flushPromises, mount } from "@vue/test-utils";
import type { DOMWrapper, VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import type { Pinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ExamCourse,
  ExamCourseCatalogResponse,
  ExamCourseContent,
  NativeExamDocument,
} from "../../../api/examWorkspace";
import { useAuthStore } from "../../../stores/auth";
import { buildDocument } from "../ExamWorkspaceSlice.specSupport";
import ExamWorkspaceDetailsDrawer from "./ExamWorkspaceDetailsDrawer.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";
import { buildSavedExamSummary } from "./useExamWorkspaceDocument.specSupport";

const apiMocks = vi.hoisted(() => ({
  getExamCourseCatalog: vi.fn(),
  getExamCourseContent: vi.fn(),
}));

vi.mock("../../../api/examWorkspace", () => apiMocks);

const COURSE: ExamCourse = {
  code: "ENGENG05",
  key: "eng5",
  name: "Engelska 5",
  reform: "GY11",
  school_form: "gymnasiet",
  subject_code: "ENG",
  subject_name: "Engelska",
};

const CATALOG: ExamCourseCatalogResponse = {
  courses: [COURSE],
  generated_at: "2026-10-18T00:00:00Z",
  registered_course_keys: [],
};

const CONTENT: ExamCourseContent = {
  course_key: "eng5",
  items: [{ id: "c1", text: "Reading and listening in English" }],
};

function mountDrawer(options: {
  pinia: Pinia;
  document: NativeExamDocument;
  renameFailure?: { stem: string; message: string } | null;
  contentBusy?: boolean;
}): VueWrapper {
  return mount(ExamWorkspaceDetailsDrawer, {
    props: {
      document: options.document,
      summary: buildSavedExamSummary({ course_key: null }),
      renameFile: async () => null,
      renameFailure: options.renameFailure ?? null,
      disabled: false,
      dirty: false,
      contentBusy: options.contentBusy ?? false,
      contentMessage: null,
      questionLabel: () => null,
    },
    global: {
      plugins: [options.pinia, examWorkspaceProvidersPlugin()],
    },
  });
}

function dismiss(message: Omit<DOMWrapper<Element>, "exists">) {
  return message.get('button[aria-label="Stäng"]').trigger("click");
}

let pinia: Pinia;
beforeEach(() => {
  pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = { id: "u1", email: "u@example.test", role: "admin", auth_provider: "local" };
  apiMocks.getExamCourseCatalog.mockReset().mockResolvedValue(CATALOG);
  apiMocks.getExamCourseContent.mockReset().mockResolvedValue(CONTENT);
});

describe("ExamWorkspaceDetailsDrawer command messages", () => {
  it("hides a refused rename on dismiss and shows a new refusal again", async () => {
    const wrapper = mountDrawer({
      pinia,
      document: buildDocument(),
      renameFailure: { stem: "Upptaget namn", message: "Namnet används redan." },
    });
    await flushPromises();

    const message = wrapper.get('[data-test="exam-workspace-metadata-name-error"]');
    expect(message.attributes("role")).toBe("alert");
    expect(message.text()).toContain("Namnet används redan.");
    await dismiss(message);
    expect(wrapper.find('[data-test="exam-workspace-metadata-name-error"]').exists()).toBe(false);

    await wrapper.setProps({
      renameFailure: { stem: "Upptaget namn", message: "Namnet används fortfarande." },
    });
    await flushPromises();
    expect(wrapper.get('[data-test="exam-workspace-metadata-name-error"]').text()).toContain(
      "Namnet används fortfarande.",
    );
    wrapper.unmount();
  });

  it("hides the missing-title guidance on dismiss and shows it again after re-emptying", async () => {
    const untitled: NativeExamDocument = { ...buildDocument(), title: "" };
    const wrapper = mountDrawer({ pinia, document: untitled });
    await flushPromises();

    const guidance = () => wrapper.find('[data-test="exam-workspace-metadata-title-guidance"]');
    expect(guidance().attributes("role")).toBe("alert");
    expect(guidance().text()).toContain("Skriv en titel innan du exporterar provet.");
    await dismiss(wrapper.get('[data-test="exam-workspace-metadata-title-guidance"]'));
    expect(guidance().exists()).toBe(false);

    await wrapper.setProps({ document: { ...untitled, title: "Prov" } });
    await flushPromises();
    await wrapper.setProps({ document: { ...untitled, title: "" } });
    await flushPromises();
    expect(guidance().text()).toContain("Skriv en titel innan du exporterar provet.");
    wrapper.unmount();
  });
});

describe("ExamWorkspaceDetailsDrawer load failures", () => {
  it("shows the catalog failure with a retry that loads the catalog again", async () => {
    apiMocks.getExamCourseCatalog.mockRejectedValueOnce(new Error("offline"));
    const wrapper = mountDrawer({ pinia, document: buildDocument() });
    await flushPromises();

    const failure = wrapper.get('[data-test="exam-workspace-course-catalog-error"]');
    expect(failure.attributes("data-ui")).toBe("load-failed");
    expect(failure.text()).toContain("Det gick inte att hämta kurserna.");
    expect(apiMocks.getExamCourseCatalog).toHaveBeenCalledTimes(1);

    await failure.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiMocks.getExamCourseCatalog).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-test="exam-workspace-course-catalog-error"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("shows the content failure with a retry that loads the content again", async () => {
    const withCourse: NativeExamDocument = {
      ...buildDocument(),
      header: { tags: [], course: { key: "eng5", name: "Engelska 5" } },
    };
    apiMocks.getExamCourseContent.mockRejectedValueOnce(new Error("offline"));
    const wrapper = mountDrawer({ pinia, document: withCourse });
    await flushPromises();

    const failure = wrapper.get('[data-test="exam-workspace-content-error"]');
    expect(failure.attributes("data-ui")).toBe("load-failed");
    expect(failure.text()).toContain("Kursens centrala innehåll kunde inte hämtas.");
    expect(apiMocks.getExamCourseContent).toHaveBeenCalledTimes(1);

    await failure.get('[data-ui="load-failed-retry"]').trigger("click");
    await flushPromises();

    expect(apiMocks.getExamCourseContent).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-test="exam-workspace-content-error"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="exam-workspace-content-c1"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("shows the suggest-content action as a busy shared button while content runs", async () => {
    const withCourse: NativeExamDocument = {
      ...buildDocument(),
      header: { tags: [], course: { key: "eng5", name: "Engelska 5" } },
    };
    const wrapper = mountDrawer({ pinia, document: withCourse, contentBusy: true });
    await flushPromises();

    const button = wrapper.get('[data-test="exam-workspace-content-suggest"]');
    expect(button.attributes("data-ui")).toBe("dense-action-button");
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.text()).toContain("Föreslå innehåll");
    wrapper.unmount();
  });
});
