import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { UiLoadingLine } from "../../../components/ui";
import ReagentPrepChefStepResult from "./ReagentPrepChefStepResult.vue";
import ReagentPrepChefStepRisk from "./ReagentPrepChefStepRisk.vue";
import ReagentPrepChefStepSource from "./ReagentPrepChefStepSource.vue";
import type { ReagentPrepChefPrepSheet } from "./types";

const sheet = {
  chemistry: {
    formula_clean: "NaCl", molar_mass_g_mol: "58.44", moles_required: "0.1",
    mass_g: "5.844", solute_purity: "1", source_type: "solid", target_molarity: "0.1",
  },
  logistics: {
    base_total_volume_ml: "1000", safety_factor_pct: "0", total_groups: 10,
    total_volume_ml: "1000",
  },
  meta: { app_version: "app:0.1.0", generated_at: "2026-10-17T12:00:00Z" },
  safety: { level: "curated", display_name: "Natriumklorid", hazard_codes: [], ppe: [] },
  instructions: [], warnings: [],
} satisfies ReagentPrepChefPrepSheet;

const sites = [
  {
    name: "source calculation", errorProp: "actionErrorMessage",
    mount: () => mount(ReagentPrepChefStepSource, { props: {
      form: {
        chemicalFormula: "NaCl", targetMolarity: "0.1", volPerGroupMl: "100",
        studentCount: 20, studentsPerGroup: 2, safetyFactor: "0", sourceType: "solid",
        stockMolarity: "1", solutePurity: "1",
      },
      isCalculating: false, isExporting: false, canCalculate: true, actionErrorMessage: null,
      fieldErrors: {
        targetMolarity: null, volPerGroupMl: null, studentCount: null, studentsPerGroup: null,
        safetyFactor: null, stockMolarity: null, solutePurity: null,
      },
      prerequisiteErrors: [],
    } }),
  },
  {
    name: "result export/save", errorProp: "actionErrorMessage",
    mount: () => mount(ReagentPrepChefStepResult, { global: { stubs: { RouterLink: true } }, props: {
      prep: sheet, instructions: [], warnings: ["Kontrollera mängden."], safety: null,
      safetyPpe: [], isExporting: false, isSavingPdfToVault: false, canExport: true,
      lastSavedPdfVaultRef: null, actionErrorMessage: null,
    } }),
  },
];

function mountRiskDraft(overrides: Record<string, unknown> = {}) {
  return mount(ReagentPrepChefStepRisk, { global: { stubs: { RouterLink: true } }, props: {
    riskDraft: null, riskWarnings: [], isRiskLoading: false, isRiskSaving: false,
    isRiskExporting: false, isSavingRiskPdfToVault: false, lastSavedRiskPdfVaultRef: null,
    riskErrorMessage: null, riskSaveErrorMessage: null, missingRiskContextMessage: null,
    canExportRisk: false, riskContext: {}, riskOverrides: {}, riskMeasuresDraft: {},
    ...overrides,
  } });
}

describe("Reagent Prep Chef failure announcements", () => {
  it.each(sites)("announces $name failures and clears the alert on recovery", async (site) => {
    const wrapper = site.mount();
    try {
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      await wrapper.setProps({ [site.errorProp]: "Åtgärden misslyckades." });
      const alert = wrapper.get('[role="alert"]');
      expect(alert.text()).toContain("Åtgärden misslyckades.");
      expect(alert.attributes("aria-live")).toBe("assertive");
      expect(alert.attributes("aria-atomic")).toBe("true");
      await wrapper.setProps({ [site.errorProp]: null });
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(wrapper.text()).not.toContain("Åtgärden misslyckades.");
    } finally {
      wrapper.unmount();
    }
  });

  it("announces risk draft load failures through the shared load failure and clears on recovery", async () => {
    const wrapper = mountRiskDraft({});
    try {
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
      await wrapper.setProps({ riskErrorMessage: "Åtgärden misslyckades." });
      const failed = wrapper.get('[data-ui="load-failed"]');
      expect(failed.attributes("role")).toBe("alert");
      expect(failed.text()).toContain("Åtgärden misslyckades.");
      await wrapper.setProps({ riskErrorMessage: null });
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
      expect(wrapper.text()).not.toContain("Åtgärden misslyckades.");
    } finally {
      wrapper.unmount();
    }
  });

  it("keeps risk loading informational rather than assertive", () => {
    const wrapper = mountRiskDraft({ isRiskLoading: true });
    try {
      const line = wrapper.get('[data-ui="loading-line"]');
      expect(line.attributes("role")).toBe("status");
      expect(wrapper.findComponent(UiLoadingLine).props("label")).toBe("Laddar riskutkast");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(wrapper.find('[aria-live="assertive"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it("dismisses result warnings until they change", async () => {
    const wrapper = mount(ReagentPrepChefStepResult, { global: { stubs: { RouterLink: true } }, props: {
      prep: sheet, instructions: [], warnings: ["Kontrollera mängden."], safety: null,
      safetyPpe: [], isExporting: false, isSavingPdfToVault: false, canExport: true,
      lastSavedPdfVaultRef: null, actionErrorMessage: null,
    } });
    try {
      expect(wrapper.get('[role="status"]').text()).toContain("Kontrollera mängden.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.text()).not.toContain("Kontrollera mängden.");
      await wrapper.setProps({ warnings: ["Annan varning."] });
      expect(wrapper.get('[role="status"]').text()).toContain("Annan varning.");
    } finally {
      wrapper.unmount();
    }
  });

  it("dismisses the result action error until a new error arrives", async () => {
    const wrapper = mount(ReagentPrepChefStepResult, { global: { stubs: { RouterLink: true } }, props: {
      prep: sheet, instructions: [], warnings: [], safety: null,
      safetyPpe: [], isExporting: false, isSavingPdfToVault: false, canExport: true,
      lastSavedPdfVaultRef: null, actionErrorMessage: "Exporten misslyckades.",
    } });
    try {
      expect(wrapper.get('[role="alert"]').text()).toContain("Exporten misslyckades.");
      await wrapper.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      await wrapper.setProps({ actionErrorMessage: "Sparandet misslyckades." });
      expect(wrapper.get('[role="alert"]').text()).toContain("Sparandet misslyckades.");
    } finally {
      wrapper.unmount();
    }
  });
});

describe("Reagent Prep Chef busy actions", () => {
  it("marks the source calculation busy while it runs", () => {
    const wrapper = mount(ReagentPrepChefStepSource, { props: {
      form: {
        chemicalFormula: "NaCl", targetMolarity: "0.1", volPerGroupMl: "100",
        studentCount: 20, studentsPerGroup: 2, safetyFactor: "0", sourceType: "solid",
        stockMolarity: "1", solutePurity: "1",
      },
      isCalculating: true, isExporting: false, canCalculate: true, actionErrorMessage: null,
      fieldErrors: {
        targetMolarity: null, volPerGroupMl: null, studentCount: null, studentsPerGroup: null,
        safetyFactor: null, stockMolarity: null, solutePurity: null,
      },
      prerequisiteErrors: [],
    } });
    try {
      const busy = wrapper.get('button[aria-busy="true"]');
      expect(busy.attributes("aria-label")).toBe("Beräknar…");
      expect(busy.text()).toBe("Beräkna");
    } finally {
      wrapper.unmount();
    }
  });

  it("marks the result export and vault save busy while they run", () => {
    const wrapper = mount(ReagentPrepChefStepResult, { global: { stubs: { RouterLink: true } }, props: {
      prep: sheet, instructions: [], warnings: [], safety: null,
      safetyPpe: [], isExporting: true, isSavingPdfToVault: true, canExport: true,
      lastSavedPdfVaultRef: null, actionErrorMessage: null,
    } });
    try {
      expect(
        wrapper
          .findAll('button[aria-busy="true"]')
          .map((button) => button.attributes("aria-label")),
      ).toEqual(["Exporterar…", "Sparar…"]);
    } finally {
      wrapper.unmount();
    }
  });
});
