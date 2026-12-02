import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ReagentPrepChefStepSource from "./ReagentPrepChefStepSource.vue";

const form = {
  chemicalFormula: "NaCl",
  targetMolarity: "0,1",
  volPerGroupMl: "100",
  studentCount: 20,
  studentsPerGroup: 2,
  safetyFactor: "0",
  sourceType: "solid" as const,
  stockMolarity: "1",
  solutePurity: "1",
};

const fieldErrors = {
  targetMolarity: null,
  volPerGroupMl: null,
  studentCount: null,
  studentsPerGroup: null,
  safetyFactor: null,
  stockMolarity: null,
  solutePurity: null,
};

function mountSource(overrides: Record<string, unknown> = {}) {
  return mount(ReagentPrepChefStepSource, {
    props: {
      form: { ...form },
      isCalculating: false,
      isExporting: false,
      canCalculate: true,
      actionErrorMessage: null,
      fieldErrors: { ...fieldErrors },
      prerequisiteErrors: [],
      ...overrides,
    },
  });
}

describe("ReagentPrepChefStepSource inline messages", () => {
  it("renders prerequisite errors and hides them on dismiss until they change", async () => {
    const wrapper = mountSource({ prerequisiteErrors: ["Ange en kemisk formel i steget Ämne."] });
    try {
      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toContain("Ange en kemisk formel i steget Ämne.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(wrapper.text()).not.toContain("Ange en kemisk formel");

      await wrapper.setProps({ prerequisiteErrors: ["Annat fel.", "Ytterligare ett fel."] });
      const shown = wrapper.get('[role="alert"]');
      expect(shown.text()).toContain("Annat fel.");
    } finally {
      wrapper.unmount();
    }
  });

  it("renders the action error and shows a new error after dismiss", async () => {
    const wrapper = mountSource({ actionErrorMessage: "Beräkningen misslyckades." });
    try {
      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toContain("Beräkningen misslyckades.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);

      await wrapper.setProps({ actionErrorMessage: "Exporten misslyckades." });
      expect(wrapper.get('[role="alert"]').text()).toContain("Exporten misslyckades.");
    } finally {
      wrapper.unmount();
    }
  });
});
