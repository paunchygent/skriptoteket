import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";

import RunResultPanel from "./RunResultPanel.vue";

function mountPanel(overrides: Record<string, unknown> = {}) {
  return mount(RunResultPanel, {
    props: {
      run: { run_id: "run-1", status: "failed", error_summary: "Fel vid körning." },
      idBase: "panel",
      isSubmittingAction: false,
      canSubmitActions: true,
      actionErrorMessage: null,
      ...overrides,
    },
    global: { stubs: { UiActionForm: true } },
  });
}

describe("RunResultPanel shared feedback", () => {
  it("renders the run error through a dismissible SystemMessage that shows again", async () => {
    const wrapper = mountPanel();

    const box = wrapper.get('[data-ui="system-message"]');
    expect(box.attributes("role")).toBe("alert");
    expect(box.text()).toContain("Ett fel uppstod");
    expect(box.text()).toContain("Fel vid körning.");

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-ui="system-message"]').exists()).toBe(false);

    await wrapper.setProps({
      run: { run_id: "run-1", status: "failed", error_summary: "Ett nytt fel." },
    });
    expect(wrapper.get('[data-ui="system-message"]').text()).toContain("Ett nytt fel.");
    wrapper.unmount();
  });

  it("renders a prop action error dismissibly and shows a new error again", async () => {
    const wrapper = mountPanel({
      run: {
        run_id: "run-1",
        status: "succeeded",
        ui_payload: {
          next_actions: [{ action_id: "retry", label: "Försök igen", kind: "form", fields: [] }],
        },
      },
      actionErrorMessage: "Åtgärden misslyckades.",
    });

    const box = wrapper.get('[role="alert"]');
    expect(box.text()).toContain("Åtgärden misslyckades.");

    await box.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);

    await wrapper.setProps({ actionErrorMessage: "Ett nytt åtgärdsfel." });
    expect(wrapper.get('[role="alert"]').text()).toContain("Ett nytt åtgärdsfel.");
    wrapper.unmount();
  });
});
