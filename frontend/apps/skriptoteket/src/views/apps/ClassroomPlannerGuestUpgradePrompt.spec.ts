/**
 * Klassrumskartan authenticated guest-upgrade prompt tests.
 *
 * These tests lock the first-visit modal copy so the prompt stays focused on
 * the teacher's decision instead of regressing into a storage-ledger surface.
 */

import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import ClassroomPlannerGuestUpgradePrompt from "./ClassroomPlannerGuestUpgradePrompt.vue";

describe("ClassroomPlannerGuestUpgradePrompt", () => {
  it("renders a modal with a compact human summary and natural actions", async () => {
    const wrapper = mount(ClassroomPlannerGuestUpgradePrompt, {
      props: {
        summary: {
          snapshot_id: "guest-snapshot-1",
          profile: "public_browser_workspace_with_upgrade",
          created_at: "2026-04-04T08:00:00.000Z",
          updated_at: "2026-04-04T08:00:00.000Z",
          expires_at: "2026-04-18T08:00:00.000Z",
          roster_count: 1,
          template_count: 1,
          smart_rule_set_count: 0,
          checkpoint_count: 0,
          has_grouping_draft: true,
          has_seating_draft: false,
        },
        previewReceipt: null,
        errorMessage: null,
      },
    });

    expect(wrapper.find("[data-test='guest-upgrade-modal']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Arbete från gästläge hittat");
    expect(wrapper.text()).toContain("Vill du importera det?");
    expect(wrapper.get("[data-test='guest-upgrade-summary-line']").text()).toContain(
      "1 klass, 1 klassrum och 1 utkast finns att föra över till ditt konto.",
    );
    expect(wrapper.text()).not.toContain("Snapshot-id");
    expect(wrapper.text()).not.toContain("Regler / checkpoints");
    expect(wrapper.text()).not.toContain("Rensa lokal gästarbetsyta");
    expect(wrapper.get("[data-test='guest-upgrade-import-button']").text()).toBe("Importera");
    expect(wrapper.get("[data-test='guest-upgrade-postpone-button']").text()).toBe("Inte nu");
    const discardButton = wrapper.get("[data-test='guest-upgrade-discard-button']");
    expect(discardButton.text()).toBe("");
    expect(discardButton.attributes("aria-label")).toBe("Kasta gästarbetet");
    expect(discardButton.attributes("title")).toBe("Kasta gästarbetet");
    expect(discardButton.find("svg").exists()).toBe(true);

    const actions = wrapper.get("[data-test='guest-upgrade-actions']");
    expect(actions.classes()).toContain("flex-nowrap");
    expect(actions.classes()).not.toContain("flex-wrap");
    expect(actions.findAll("button")).toHaveLength(3);
    expect(actions.get("[data-test='guest-upgrade-import-button']").classes()).toContain("whitespace-nowrap");
    expect(actions.get("[data-test='guest-upgrade-postpone-button']").classes()).toContain("whitespace-nowrap");

    await wrapper.get("[data-test='guest-upgrade-import-button']").trigger("click");
    await wrapper.get("[data-test='guest-upgrade-postpone-button']").trigger("click");
    await wrapper.get("[data-test='guest-upgrade-discard-button']").trigger("click");

    expect(wrapper.emitted("import")).toHaveLength(1);
    expect(wrapper.emitted("postpone")).toHaveLength(1);
    expect(wrapper.emitted("discard")).toHaveLength(1);
  });

  it("shows the simplified conflict copy when some work could not be saved", () => {
    const wrapper = mount(ClassroomPlannerGuestUpgradePrompt, {
      props: {
        summary: {
          snapshot_id: "guest-snapshot-1",
          profile: "public_browser_workspace_with_upgrade",
          created_at: "2026-04-04T08:00:00.000Z",
          updated_at: "2026-04-04T08:00:00.000Z",
          expires_at: "2026-04-18T08:00:00.000Z",
          roster_count: 1,
          template_count: 0,
          smart_rule_set_count: 0,
          checkpoint_count: 0,
          has_grouping_draft: false,
          has_seating_draft: false,
        },
        previewReceipt: null,
        errorMessage: "Allt gick inte att spara. Det som blev kvar finns fortfarande i den här webbläsaren.",
      },
    });

    expect(wrapper.get("[data-test='guest-upgrade-error-message']").text()).toContain(
      "Allt gick inte att spara. Det som blev kvar finns fortfarande i den här webbläsaren.",
    );
  });

  it("announces the error as an alert and hides it on dismissal, then shows a new error", async () => {
    const wrapper = mount(ClassroomPlannerGuestUpgradePrompt, {
      props: {
        summary: null,
        previewReceipt: null,
        errorMessage: "Allt gick inte att spara.",
      },
    });

    const alert = wrapper.get("[data-test='guest-upgrade-error-message']");
    expect(alert.attributes("role")).toBe("alert");
    expect(alert.text()).toContain("Allt gick inte att spara.");

    await alert.get('button[aria-label="Stäng"]').trigger("click");
    expect(wrapper.find("[data-test='guest-upgrade-error-message']").exists()).toBe(false);

    await wrapper.setProps({ errorMessage: "Importen avbröts." });
    const nextAlert = wrapper.get("[data-test='guest-upgrade-error-message']");
    expect(nextAlert.attributes("role")).toBe("alert");
    expect(nextAlert.text()).toContain("Importen avbröts.");
  });
});
