import { describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { mountWithContext } from "../../test/utils";
import { SystemMessage, UiDenseActionButton } from "../ui";
import WorkflowActionModal from "./WorkflowActionModal.vue";

const baseProps = {
  isOpen: true,
  actionMeta: {
    title: "Begär publicering",
    description: "Skicka verktyget för granskning.",
    confirmLabel: "Begär publicering",
    noteLabel: "Meddelande",
    notePlaceholder: "Valfritt meddelande",
  },
  note: "",
  showNoteField: false,
  error: null,
  blockedItems: [],
  blockedIntro: "Följande behöver vara klart innan du kan begära publicering:",
  blockedHelpLabel: "Öppna hjälp",
  isSubmitting: false,
  confirmButtonTone: "primary",
} as const;

function visibleErrorMessages(wrapper: ReturnType<typeof mountWithContext>) {
  return wrapper
    .findAllComponents(SystemMessage)
    .filter((item) => item.text().length > 0);
}

describe("WorkflowActionModal", () => {
  it("keeps the error id linked from aria-describedby and dismisses locally", async () => {
    const wrapper = mountWithContext(WorkflowActionModal, {
      props: { ...baseProps, error: "Kunde inte skicka." },
      attachTo: document.body,
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-describedby")).toBe("workflow-modal-error");

    let messages = visibleErrorMessages(wrapper);
    expect(messages).toHaveLength(1);
    expect(messages[0].attributes("id")).toBe("workflow-modal-error");
    expect(messages[0].attributes("role")).toBe("alert");
    expect(messages[0].text()).toContain("Kunde inte skicka.");
    await messages[0].get('button[aria-label="Stäng"]').trigger("click");
    await nextTick();

    expect(visibleErrorMessages(wrapper)).toHaveLength(0);
    expect(wrapper.emitted("update:error")).toEqual([[null]]);
    await wrapper.setProps({ error: "Kunde inte skicka igen." });
    await nextTick();
    messages = visibleErrorMessages(wrapper);
    expect(messages).toHaveLength(1);
    expect(messages[0].text()).toContain("Kunde inte skicka igen.");
    wrapper.unmount();
  });
});

describe("WorkflowActionModal submit feedback", () => {
  it("shows the shared busy button while submitting", () => {
    const wrapper = mountWithContext(WorkflowActionModal, {
      props: { ...baseProps, isSubmitting: true },
      attachTo: document.body,
    });

    const actions = wrapper.findAllComponents(UiDenseActionButton);
    const busy = actions.find((action) => action.props("busy") === true);
    expect(busy, "Missing busy confirm button").toBeDefined();
    expect(busy!.props("busyLabel")).toBe("Arbetar...");
    expect(busy!.attributes("aria-busy")).toBe("true");
    wrapper.unmount();
  });
});
