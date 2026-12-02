/**
 * Exam workspace edit lease notice (TASK-SKRIFT-REP-0078, S03).
 *
 * Expected behavior:
 *   A read-only tab shows `Provet kan bara redigeras i den andra fliken
 *   tills du tar över.` as a warning SystemMessage with a `Ta över` action;
 *   pressing it emits the takeover the lease session runs. While the
 *   takeover waits the same slot shows `Väntar på att kunna redigera här …`
 *   and the action is disabled. The notice carries no close button: it must
 *   stay until the lease changes.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ExamWorkspaceEditLeaseNotice from "./ExamWorkspaceEditLeaseNotice.vue";

describe("ExamWorkspaceEditLeaseNotice", () => {
  it("shows the lease notice as a warning message with a Ta över action", async () => {
    const wrapper = mount(ExamWorkspaceEditLeaseNotice, { props: { waiting: false } });

    const message = wrapper.get('[data-test="exam-workspace-edit-lease"]');
    expect(message.attributes("role")).toBe("status");
    expect(wrapper.get('[data-test="exam-workspace-edit-lease-text"]').text()).toBe(
      "Provet kan bara redigeras i den andra fliken tills du tar över.",
    );
    const action = wrapper.get('[data-ui="system-message-action"]');
    expect(action.text()).toBe("Ta över");
    expect(action.attributes("disabled")).toBeUndefined();

    await action.trigger("click");
    expect(wrapper.emitted("takeover")).toHaveLength(1);
    expect(wrapper.find('button[aria-label="Stäng"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("shows the waiting text and disables Ta över while the takeover waits", () => {
    const wrapper = mount(ExamWorkspaceEditLeaseNotice, { props: { waiting: true } });

    expect(wrapper.get('[data-test="exam-workspace-edit-lease-text"]').text()).toBe(
      "Väntar på att kunna redigera här …",
    );
    expect(
      wrapper.get('[data-ui="system-message-action"]').attributes("disabled"),
    ).toBeDefined();
    wrapper.unmount();
  });
});
