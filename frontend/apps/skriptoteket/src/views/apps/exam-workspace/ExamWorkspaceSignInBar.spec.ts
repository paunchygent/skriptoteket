/**
 * Exam workspace guest sign-in bar (TASK-SKRIPT-REP-0078, S03).
 *
 * Expected behavior:
 *   The bar shows the sign-in prompt with its Logga in action. Dismissing
 *   the prompt through the SystemMessage close emits the bar's dismiss;
 *   there is no separate Stäng button.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ExamWorkspaceSignInBar from "./ExamWorkspaceSignInBar.vue";
import { GUEST_LIMIT_SIGN_IN } from "./examWorkspaceGuestCopy";

describe("ExamWorkspaceSignInBar", () => {
  it("shows the prompt and dismisses through the SystemMessage close", async () => {
    const wrapper = mount(ExamWorkspaceSignInBar, {
      props: { depart: async () => true, message: GUEST_LIMIT_SIGN_IN },
    });

    expect(wrapper.text()).toContain(GUEST_LIMIT_SIGN_IN);
    expect(wrapper.get('[data-ui="system-message-action"]').text()).toBe("Logga in");

    const buttons = wrapper.findAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons.map((button) => button.text().trim())).toEqual(["Logga in", ""]);

    await wrapper.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.emitted("dismiss")).toHaveLength(1);
    wrapper.unmount();
  });
});
