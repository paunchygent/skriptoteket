/**
 * Exam workspace inline notice through the shared SystemMessage.
 *
 * Expected behavior (TASK-SKRIPT-REP-0078, S03/S07):
 *   The last command's inline outcome renders as a SystemMessage: failure
 *   tone with role="alert" for a refused change, info tone with role="status"
 *   otherwise (a change the teacher can take back names the header's Ångra).
 *   The message is dismissible with the shared "Stäng" control; dismissal
 *   emits `dismiss` and the parent's clear hides the notice.
 */

import { defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ExamWorkspaceInlineNotice from "./ExamWorkspaceInlineNotice.vue";
import type { ExamWorkspaceNotice } from "./useExamWorkspaceStructure";

function closeButton(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('[data-test="exam-workspace-delete-notice"]').get('button[aria-label="Stäng"]');
}

/** The real caller pattern: the notice clears when the editor dismisses it. */
function mountHost(notice: ExamWorkspaceNotice | null) {
  const held = ref(notice);
  const Host = defineComponent({
    setup() {
      return () =>
        held.value
          ? h(ExamWorkspaceInlineNotice, {
              notice: held.value,
              onDismiss: () => {
                held.value = null;
              },
            })
          : null;
    },
  });
  return { held, wrapper: mount(Host) };
}

describe("ExamWorkspaceInlineNotice", () => {
  it("renders a refused change as a failure message without the undo sentence", () => {
    const wrapper = mount(ExamWorkspaceInlineNotice, {
      props: { notice: { kind: "refused", text: "Provet måste ha en fråga kvar." } },
    });

    const message = wrapper.get('[data-test="exam-workspace-delete-notice"]');
    expect(message.attributes("role")).toBe("alert");
    expect(message.text()).toContain("Provet måste ha en fråga kvar.");
    expect(message.text()).not.toContain("Ångra");
  });

  it("renders a type change as an info message naming the header's Ångra", () => {
    const wrapper = mount(ExamWorkspaceInlineNotice, {
      props: { notice: { kind: "type", text: "Frågetypen byttes." } },
    });

    const message = wrapper.get('[data-test="exam-workspace-type-notice"]');
    expect(message.attributes("role")).toBe("status");
    expect(message.text()).toContain("Ångra återställer det.");
  });

  it("emits dismiss from the shared close control and the parent's clear hides it", async () => {
    const { wrapper } = mountHost({ kind: "refused", text: "Provet måste ha en fråga kvar." });
    await nextTick();

    expect(wrapper.find('[data-test="exam-workspace-delete-notice"]').exists()).toBe(true);
    await closeButton(wrapper).trigger("click");

    expect(wrapper.find('[data-test="exam-workspace-delete-notice"]').exists()).toBe(false);
  });

  it("emits dismiss from the shared close control on its own", async () => {
    const wrapper = mount(ExamWorkspaceInlineNotice, {
      props: { notice: { kind: "type", text: "Frågetypen byttes." } },
    });

    await wrapper
      .get('[data-test="exam-workspace-type-notice"]')
      .get('button[aria-label="Stäng"]')
      .trigger("click");
    expect(wrapper.emitted("dismiss")).toHaveLength(1);
  });
});
