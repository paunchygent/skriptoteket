/** Rules tool rail: rule feedback renders dismissible in both tool flows. */
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import PlannerRulesToolRail from "./PlannerRulesToolRail.vue";

describe("PlannerRulesToolRail", () => {
  it("announces pending-rule feedback and hides it on dismissal, then shows new feedback", async () => {
    const wrapper = mount(PlannerRulesToolRail, {
      props: {
        activeTool: "keep_near",
        canEdit: true,
        pendingSelectionCount: 1,
        feedbackMessage: "Välj minst två elever på kartan.",
      },
    });

    const notice = wrapper.get('[data-test="rules-feedback"]');
    expect(notice.attributes("role")).toBe("status");
    expect(notice.text()).toContain("Välj minst två elever på kartan.");

    await notice.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="rules-feedback"]').exists()).toBe(false);

    await wrapper.setProps({ feedbackMessage: "Regeln kunde inte skapas." });
    const nextNotice = wrapper.get('[data-test="rules-feedback"]');
    expect(nextNotice.attributes("role")).toBe("status");
    expect(nextNotice.text()).toContain("Regeln kunde inte skapas.");
    wrapper.unmount();
  });

  it("announces fixed-seat feedback and hides it on dismissal", async () => {
    const wrapper = mount(PlannerRulesToolRail, {
      props: {
        activeTool: "fixed_seat",
        canEdit: true,
        feedbackMessage: "Välj en elev på kartan.",
      },
    });

    const notice = wrapper.get('[data-test="rules-feedback"]');
    expect(notice.attributes("role")).toBe("status");
    expect(notice.text()).toContain("Välj en elev på kartan.");

    await notice.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="rules-feedback"]').exists()).toBe(false);
    wrapper.unmount();
  });
});
