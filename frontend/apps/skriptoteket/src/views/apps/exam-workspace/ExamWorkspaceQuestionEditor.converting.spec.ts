/**
 * Exam workspace question editor converting notice (TASK-SKRIPT-REP-0078, S05).
 *
 * Expected behavior:
 *   While the question still converts, the editor shows the shared loading
 *   line naming the conversion instead of the notice box, and hides it once
 *   the conversion lands.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import type { NativeExamItem } from "../../../api/examWorkspace";
import ExamWorkspaceQuestionEditor from "./ExamWorkspaceQuestionEditor.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";
import { buildMatchingItem } from "./examWorkspaceMatchingItem.specSupport";

function buildItem(overrides: Partial<NativeExamItem>): NativeExamItem {
  return {
    ...buildMatchingItem(),
    answer_key: { correct_choice_ids: [], match_pairs: [], origin: "not_applicable" },
    kind: "free_text",
    match_left: [],
    match_right: [],
    ...overrides,
  };
}

function mountEditor(converting: boolean) {
  return mount(ExamWorkspaceQuestionEditor, {
    global: { plugins: [examWorkspaceProvidersPlugin()] },
    props: {
      item: buildItem({}),
      label: "1",
      origin: "digiexam_import",
      parent: null,
      child: null,
      converting,
      disabled: converting,
      notice: null,
      importOpen: false,
    },
  });
}

describe("ExamWorkspaceQuestionEditor converting notice", () => {
  it("shows the conversion as a shared loading line while converting", () => {
    const wrapper = mountEditor(true);

    const notice = wrapper.get('[data-test="exam-workspace-converting-notice"]');
    expect(notice.attributes("data-ui")).toBe("loading-line");
    expect(wrapper.findComponent({ name: "UiLoadingLine" }).props("label")).toBe(
      "Frågan konverteras",
    );
    wrapper.unmount();
  });

  it("hides the conversion line once the question has converted", () => {
    const wrapper = mountEditor(false);

    expect(wrapper.find('[data-test="exam-workspace-converting-notice"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
