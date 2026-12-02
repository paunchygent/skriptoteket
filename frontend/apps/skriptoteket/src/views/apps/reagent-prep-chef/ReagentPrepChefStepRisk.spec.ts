import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { UiLoadingLine } from "../../../components/ui";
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
      riskSaveErrorMessage: null,
      riskActionErrorMessage: null,
      riskConflictMessage: null,
      missingRiskContextMessage: null,
      canExportRisk: false,
      riskContext: {},
      riskOverrides: {},
      riskMeasuresDraft: {},
      ...overrides,
    },
  });
}

function messageWith(wrapper: ReturnType<typeof mountRisk>, text: string) {
  const match = wrapper
    .findAll('[data-ui="system-message"]')
    .find((message) => message.text().includes(text));
  if (!match) {
    throw new Error(`Expected a system message containing ${text}.`);
  }
  return match;
}

describe("ReagentPrepChefStepRisk inline messages", () => {
  it("renders warnings and hides them on dismiss until they change", async () => {
    const wrapper = mountRisk({ riskWarnings: ["Kontrollera ventilationen."] });
    try {
      expect(messageWith(wrapper, "Varningar").text()).toContain("Kontrollera ventilationen.");
      await messageWith(wrapper, "Varningar").get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.text()).not.toContain("Kontrollera ventilationen.");

      await wrapper.setProps({ riskWarnings: ["Annan varning."] });
      expect(messageWith(wrapper, "Varningar").text()).toContain("Annan varning.");
    } finally {
      wrapper.unmount();
    }
  });

  it("renders the missing context message and shows a new text after dismiss", async () => {
    const wrapper = mountRisk({ missingRiskContextMessage: "Fyll i deltagare." });
    try {
      expect(messageWith(wrapper, "Fyll i deltagare").exists()).toBe(true);
      await messageWith(wrapper, "Fyll i deltagare")
        .get('button[aria-label="Stäng"]')
        .trigger("click");
      expect(wrapper.text()).not.toContain("Fyll i deltagare.");

      await wrapper.setProps({ missingRiskContextMessage: "Fyll i datum." });
      expect(messageWith(wrapper, "Fyll i datum").exists()).toBe(true);
    } finally {
      wrapper.unmount();
    }
  });
});

describe("ReagentPrepChefStepRisk shared feedback", () => {
  it("shows the shared loading line while the risk draft loads", () => {
    const wrapper = mountRisk({ isRiskLoading: true, riskDraft: null });
    try {
      const line = wrapper.get('[data-ui="loading-line"]');
      expect(line.attributes("role")).toBe("status");
      expect(wrapper.findComponent(UiLoadingLine).props("label")).toBe("Laddar riskutkast");
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it("shows the shared load failure with a retry that reloads the draft", async () => {
    const wrapper = mountRisk({ riskDraft: null, riskErrorMessage: "Kunde inte hämta riskutkast." });
    try {
      const failed = wrapper.get('[data-ui="load-failed"]');
      expect(failed.attributes("role")).toBe("alert");
      expect(failed.text()).toContain("Kunde inte hämta riskutkast.");
      await wrapper.get('[data-ui="load-failed-retry"]').trigger("click");
      expect(wrapper.emitted("refresh")).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });

  it("reports the draft save through the shared save status", async () => {
    const saving = mountRisk({ isRiskSaving: true });
    try {
      expect(saving.get('[data-ui="save-status-line"]').text()).toBe("Sparar…");
    } finally {
      saving.unmount();
    }

    const saved = mountRisk({});
    try {
      expect(saved.get('[data-ui="save-status-line"]').text()).toBe("Sparat");
    } finally {
      saved.unmount();
    }

    const failed = mountRisk({ riskSaveErrorMessage: "Nätverket bröts." });
    try {
      expect(failed.find('[data-save-status="failed"]').exists()).toBe(true);
      await failed.get('[data-ui="system-message-action"]').trigger("click");
      expect(failed.emitted("retrySave")).toHaveLength(1);
    } finally {
      failed.unmount();
    }
  });

  it("shows an export failure above the draft and clears it through the writable ref", async () => {
    const wrapper = mountRisk({ riskActionErrorMessage: "Exporten misslyckades." });
    try {
      const failure = messageWith(wrapper, "Exporten misslyckades.");
      expect(failure.attributes("role")).toBe("alert");
      expect(wrapper.text()).toContain("Lokal kontext");
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);

      await failure.get('button[aria-label="Stäng"]').trigger("click");
      expect(wrapper.emitted("update:riskActionErrorMessage")).toEqual([[null]]);

      await wrapper.setProps({ riskActionErrorMessage: null });
      expect(wrapper.text()).not.toContain("Exporten misslyckades.");
      expect(wrapper.text()).toContain("Lokal kontext");
    } finally {
      wrapper.unmount();
    }
  });

  it("shows a save conflict with a reload action that reloads the draft", async () => {
    const wrapper = mountRisk({
      riskConflictMessage: "Riskutkastet ändrades i en annan flik. Ladda om och försök igen.",
    });
    try {
      const conflict = wrapper.get('[data-save-status="conflict"]');
      expect(conflict.text()).toContain("Riskutkastet ändrades i en annan flik");
      expect(wrapper.text()).toContain("Lokal kontext");
      expect(wrapper.find('[data-ui="load-failed"]').exists()).toBe(false);

      await conflict.get('[data-ui="system-message-action"]').trigger("click");
      expect(wrapper.emitted("refresh")).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });

  it("marks the update, export and vault actions busy while they run", () => {
    const updating = mountRisk({ isRiskLoading: true, riskDraft: null });
    try {
      expect(
        updating
          .findAll('button[aria-busy="true"]')
          .map((button) => button.attributes("aria-label")),
      ).toEqual(["Uppdaterar…"]);
    } finally {
      updating.unmount();
    }

    const exporting = mountRisk({
      isRiskExporting: true,
      isSavingRiskPdfToVault: true,
      canExportRisk: true,
    });
    try {
      expect(
        exporting
          .findAll('button[aria-busy="true"]')
          .map((button) => button.attributes("aria-label")),
      ).toEqual(["Exporterar…", "Sparar…"]);
    } finally {
      exporting.unmount();
    }
  });
});
