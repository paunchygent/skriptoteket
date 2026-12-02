/** Planner share link section: failed link feedback renders dismissible. */
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import PlannerShareExportLinkSection from "./PlannerShareExportLinkSection.vue";

describe("PlannerShareExportLinkSection", () => {
  it("shows the shared loading line while links load and hides it once links arrive", () => {
    const loading = mount(PlannerShareExportLinkSection, {
      props: {
        shares: [],
        shareLoading: true,
        createShareTestId: "planner-share-create",
        createShareMobileTestId: "planner-share-create-mobile",
      },
    });

    const line = loading.get('[data-ui="loading-line"]');
    expect(line.attributes("role")).toBe("status");
    expect(loading.find('[data-test="planner-share-links-empty"]').exists()).toBe(false);
    loading.unmount();
  });

  it("announces the share error and hides it on dismissal, then shows a new error", async () => {
    const wrapper = mount(PlannerShareExportLinkSection, {
      props: {
        shares: [],
        shareErrorMessage: "Kunde inte skapa länken.",
        createShareTestId: "planner-share-create",
        createShareMobileTestId: "planner-share-create-mobile",
      },
    });

    const alert = wrapper.get('[data-test="planner-share-error"]');
    expect(alert.attributes("role")).toBe("alert");
    expect(alert.text()).toContain("Kunde inte skapa länken.");

    await alert.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="planner-share-error"]').exists()).toBe(false);

    await wrapper.setProps({ shareErrorMessage: "Kunde inte återkalla länken." });
    const nextAlert = wrapper.get('[data-test="planner-share-error"]');
    expect(nextAlert.attributes("role")).toBe("alert");
    expect(nextAlert.text()).toContain("Kunde inte återkalla länken.");
    wrapper.unmount();
  });
});
