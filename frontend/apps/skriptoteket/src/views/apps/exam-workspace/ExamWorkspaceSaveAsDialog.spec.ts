/**
 * Exam workspace Spara som dialog: the taken name renders through SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   A name another file already uses renders as a dismissible failure
 *   SystemMessage (role="alert") at the field. Closing it hides it; a later
 *   refusal shows it again.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ExamWorkspaceSaveAsDialog from "./ExamWorkspaceSaveAsDialog.vue";

const TAKEN_COPY = "Namnet används redan av en annan fil. Välj ett annat namn.";

function mountDialog(takenName: string | null) {
  return mount(ExamWorkspaceSaveAsDialog, {
    attachTo: document.body,
    props: { busy: false, currentName: "Prov", takenName },
  });
}

describe("ExamWorkspaceSaveAsDialog taken name", () => {
  it("hides the refusal on dismiss and shows a later refusal again", async () => {
    const wrapper = mountDialog("Prov (kopia)");

    const message = wrapper.get('[data-test="exam-workspace-save-as-error"]');
    expect(message.attributes("role")).toBe("alert");
    expect(message.text()).toContain(TAKEN_COPY);
    await message.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="exam-workspace-save-as-error"]').exists()).toBe(false);

    await wrapper.setProps({ takenName: null });
    await wrapper.setProps({ takenName: "Prov (kopia)" });
    expect(wrapper.get('[data-test="exam-workspace-save-as-error"]').text()).toContain(TAKEN_COPY);
    wrapper.unmount();
  });
});

describe("ExamWorkspaceSaveAsDialog submit button", () => {
  it("shows the submit as a busy shared button while saving", async () => {
    const wrapper = mountDialog(null);

    await wrapper.setProps({ busy: true });

    const button = wrapper.get('[data-test="exam-workspace-save-as-submit"]');
    expect(button.attributes("data-ui")).toBe("dense-action-button");
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.text()).toContain("Spara kopia");
    wrapper.unmount();
  });
});
