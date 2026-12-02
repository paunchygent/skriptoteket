/**
 * Exam workspace Exportera drawer: the run notice and result render through SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   The export notice renders as a dismissible failure SystemMessage and the
 *   export result as a dismissible success SystemMessage. Closing one hides
 *   it; a new notice or result text shows it again.
 */

import { mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { createPinia } from "pinia";
import { describe, expect, it } from "vitest";

import ExamWorkspaceExportDrawer from "./ExamWorkspaceExportDrawer.vue";
import { examWorkspaceProvidersPlugin } from "./examWorkspaceProviders.specSupport";

function mountDrawer(options: { notice: string | null; result: string | null }): VueWrapper {
  return mount(ExamWorkspaceExportDrawer, {
    props: {
      blockers: [],
      busy: false,
      checklist: [],
      exportingTarget: null,
      notice: options.notice,
      questionLabel: () => null,
      result: options.result,
      savedExports: {},
      suggestBusy: false,
      zeroPoints: false,
    },
    global: {
      plugins: [createPinia(), examWorkspaceProvidersPlugin()],
    },
  });
}

describe("ExamWorkspaceExportDrawer run messages", () => {
  it("hides the export notice on dismiss and shows a new notice again", async () => {
    const wrapper = mountDrawer({ notice: "Exporten misslyckades. Försök igen.", result: null });

    const message = wrapper.get('[data-test="exam-workspace-export-notice"]');
    expect(message.attributes("role")).toBe("alert");
    expect(message.text()).toContain("Exporten misslyckades.");
    await message.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="exam-workspace-export-notice"]').exists()).toBe(false);

    await wrapper.setProps({ notice: "Målet är upptaget. Försök igen." });
    expect(wrapper.get('[data-test="exam-workspace-export-notice"]').text()).toContain(
      "Målet är upptaget.",
    );
    wrapper.unmount();
  });

  it("hides the export result on dismiss and shows a new result again", async () => {
    const wrapper = mountDrawer({ notice: null, result: "QTI-paketet är skapat." });

    const message = wrapper.get('[data-test="exam-workspace-export-result"]');
    expect(message.attributes("role")).toBe("status");
    expect(message.text()).toContain("QTI-paketet är skapat.");
    await message.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="exam-workspace-export-result"]').exists()).toBe(false);

    await wrapper.setProps({ result: "Word-filen är skapad." });
    expect(wrapper.get('[data-test="exam-workspace-export-result"]').text()).toContain(
      "Word-filen är skapad.",
    );
    wrapper.unmount();
  });
});

describe("ExamWorkspaceExportDrawer run button", () => {
  it("shows the run as a busy shared button while an export runs", async () => {
    const wrapper = mountDrawer({ notice: null, result: null });

    await wrapper.setProps({ exportingTarget: "qti" });

    const button = wrapper.get('[data-test="exam-workspace-export-run"]');
    expect(button.attributes("data-ui")).toBe("dense-action-button");
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("aria-label")).toBe("Exporterar …");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.text()).toContain("Ladda ner");
    wrapper.unmount();
  });
});
