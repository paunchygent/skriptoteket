/** Planner share file section: failed export feedback renders dismissible. */
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import PlannerShareExportFileSection from "./PlannerShareExportFileSection.vue";

describe("PlannerShareExportFileSection", () => {
  it("announces the export error and hides it on dismissal, then shows a new error", async () => {
    const wrapper = mount(PlannerShareExportFileSection, {
      props: {
        fileOptions: [{ id: "xlsx", label: "Excel", option: "xlsx", isDefault: true }],
        exportErrorMessage: "Exporten misslyckades.",
        fileOptionTestIdPrefix: "planner-export-file",
      },
    });

    const alert = wrapper.get('[data-test="planner-export-error"]');
    expect(alert.attributes("role")).toBe("alert");
    expect(alert.text()).toContain("Exporten misslyckades.");

    await alert.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find('[data-test="planner-export-error"]').exists()).toBe(false);

    await wrapper.setProps({ exportErrorMessage: "Filen kunde inte hämtas." });
    const nextAlert = wrapper.get('[data-test="planner-export-error"]');
    expect(nextAlert.attributes("role")).toBe("alert");
    expect(nextAlert.text()).toContain("Filen kunde inte hämtas.");
    wrapper.unmount();
  });
});
