import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ReagentPrepChefStepRisk from "./ReagentPrepChefStepRisk.vue";
import type { ReagentPrepChefRiskAssessmentResult } from "./types";

const draft = {
  sheet: { safety: { level: "unknown", message: "Konsultera SDS innan användning." } },
  risks: [],
  requires_confirmation: false,
  sds: { markdown_available: false },
} as unknown as ReagentPrepChefRiskAssessmentResult["draft"];

function mountRisk(overrides: Record<string, unknown> = {}) {
  return mount(ReagentPrepChefStepRisk, {
    global: { stubs: { RouterLink: true } },
    props: {
      riskDraft: draft,
      riskWarnings: [],
      isRiskLoading: false,
      isRiskSaving: false,
      isRiskExporting: false,
      isSavingRiskPdfToVault: false,
      lastSavedRiskPdfVaultRef: null,
      riskErrorMessage: null,
      missingRiskContextMessage: null,
      canExportRisk: false,
      riskContext: {},
      riskOverrides: {},
      riskMeasuresDraft: {},
      ...overrides,
    },
  });
}

describe("ReagentPrepChefStepRisk inline messages", () => {
  it("renders warnings and hides them on dismiss until they change", async () => {
    const wrapper = mountRisk({ riskWarnings: ["Kontrollera ventilationen."] });
    try {
      const status = wrapper.get('[role="status"]');
      expect(status.text()).toContain("Varningar");
      expect(status.text()).toContain("Kontrollera ventilationen.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.text()).not.toContain("Kontrollera ventilationen.");

      await wrapper.setProps({ riskWarnings: ["Annan varning."] });
      expect(wrapper.get('[role="status"]').text()).toContain("Annan varning.");
    } finally {
      wrapper.unmount();
    }
  });

  it("renders the missing context message and shows a new text after dismiss", async () => {
    const wrapper = mountRisk({ missingRiskContextMessage: "Fyll i deltagare." });
    try {
      expect(wrapper.get('[role="status"]').text()).toContain("Fyll i deltagare.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.text()).not.toContain("Fyll i deltagare.");

      await wrapper.setProps({ missingRiskContextMessage: "Fyll i datum." });
      expect(wrapper.get('[role="status"]').text()).toContain("Fyll i datum.");
    } finally {
      wrapper.unmount();
    }
  });
});
