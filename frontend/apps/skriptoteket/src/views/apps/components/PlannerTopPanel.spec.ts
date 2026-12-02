/**
 * Planner top-panel tests.
 *
 * These tests lock the workspace header's close affordance and its shared
 * save-status line: the autosave state renders through UiSaveStatus, while
 * the generic message slots keep serving overview guidance copy.
 */

import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";

import { UiSaveStatus } from "../../../components/ui";
import PlannerTopPanel from "./PlannerTopPanel.vue";

function mountTopPanel(props?: Partial<InstanceType<typeof PlannerTopPanel>["$props"]>) {
  return mount(PlannerTopPanel, {
    props: {
      title: "SA25D",
      contextLabel: "Sal 101",
      modeValue: "rules",
      ...props,
    },
  });
}

describe("PlannerTopPanel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders the shared save status with the planner save kind", () => {
    const wrapper = mountTopPanel({ saveKind: "saving" });
    const saveStatus = wrapper.getComponent(UiSaveStatus);

    expect(saveStatus.props("kind")).toBe("saving");
    expect(wrapper.get('[data-ui="save-status-line"]').text()).toContain("Sparar");
  });

  it("shows no save-status line without a save kind", () => {
    const wrapper = mountTopPanel();

    expect(wrapper.find('[data-ui="save-status-line"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="planner-top-panel-save-status"]').exists()).toBe(true);
  });

  it("renders the conflict notice with the existing conflict text and reloads", async () => {
    const wrapper = mountTopPanel({
      saveKind: "conflict",
      conflictMessage: "Utkastet har ändrats i en annan flik.",
    });
    const conflict = wrapper.get('[data-save-status="conflict"]');

    expect(conflict.text()).toContain("Utkastet har ändrats i en annan flik.");
    await conflict.get('[data-ui="system-message-action"]').trigger("click");
    expect(wrapper.emitted("reload")).toEqual([[]]);
    expect(wrapper.emitted("retry")).toBeUndefined();
  });

  it("renders the failed-save notice with the caller message and retries", async () => {
    const wrapper = mountTopPanel({
      saveKind: "failed",
      saveLabels: { failedMessage: "Kunde inte spara utkastet." },
    });
    const failed = wrapper.get('[data-save-status="failed"]');

    expect(failed.text()).toContain("Kunde inte spara utkastet.");
    await failed.get('[data-ui="system-message-action"]').trigger("click");
    expect(wrapper.emitted("retry")).toEqual([[]]);
    expect(wrapper.emitted("reload")).toBeUndefined();
  });

  it("forwards the save action disabled state to the shared status", () => {
    const wrapper = mountTopPanel({ saveKind: "failed", saveActionDisabled: true });
    const saveStatus = wrapper.getComponent(UiSaveStatus);

    expect(saveStatus.props("actionDisabled")).toBe(true);
  });

  it("keeps the overview message slots beside the save status", () => {
    const wrapper = mountTopPanel({
      statusMessage: "Välj klassrum för att komma igång.",
      supportingText: "Slumpa eller placera eleverna.",
      compactStatusMessage: "Börja med att skapa en klasslista.",
    });

    expect(wrapper.get('[data-test="planner-top-panel-status-message"]').text()).toContain(
      "Välj klassrum för att komma igång.",
    );
    expect(wrapper.get('[data-test="planner-top-panel-supporting-text"]').text()).toContain(
      "Slumpa eller placera eleverna.",
    );
    expect(wrapper.get('[data-test="planner-top-panel-compact-status-message"]').text()).toContain(
      "Börja med att skapa en klasslista.",
    );
  });

  it("keeps the exit action as an accessible icon button", async () => {
    const wrapper = mountTopPanel();
    const exitButton = wrapper.get('[data-test="planner-exit"]');

    expect(exitButton.text()).toBe("");
    expect(exitButton.attributes("aria-label")).toBe("Avsluta");
    expect(exitButton.attributes("title")).toBe("Avsluta");

    await exitButton.trigger("click");

    expect(wrapper.emitted("exit")).toHaveLength(1);
  });

  it("opens the phone mode sheet and uses the same disabled workspace contract", async () => {
    const wrapper = mountTopPanel({
      modeValue: "grouping",
      seatingDisabledReason: "Skapa eller välj först ett klassrum.",
    });

    expect(wrapper.get('[data-test="planner-phone-active-mode"]').text()).toBe("Grupper");

    await wrapper.get('[data-test="planner-phone-mode-sheet-trigger"]').trigger("click");

    const sheet = document.body.querySelector('[data-test="planner-phone-mode-sheet"]');
    const seatingRow = document.body.querySelector<HTMLButtonElement>(
      '[data-test="planner-phone-mode-sheet-seating"]',
    );
    const rulesRow = document.body.querySelector<HTMLButtonElement>(
      '[data-test="planner-phone-mode-sheet-rules"]',
    );
    expect(sheet).not.toBeNull();
    expect(seatingRow?.disabled).toBe(true);
    expect(seatingRow?.title).toBe("Skapa eller välj först ett klassrum.");

    rulesRow?.click();
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("update:modeValue")).toEqual([["rules"]]);
    expect(document.body.querySelector('[data-test="planner-phone-mode-sheet"]')).toBeNull();
  });

  it("uses canonical symbols for phone workspace choices", async () => {
    const wrapper = mountTopPanel({
      modeValue: "overview",
    });

    await wrapper.get('[data-test="planner-phone-mode-sheet-trigger"]').trigger("click");

    const overviewRow = document.body.querySelector('[data-test="planner-phone-mode-sheet-overview"]');
    const groupingRow = document.body.querySelector('[data-test="planner-phone-mode-sheet-grouping"]');
    const seatingRow = document.body.querySelector('[data-test="planner-phone-mode-sheet-seating"]');
    const rulesRow = document.body.querySelector('[data-test="planner-phone-mode-sheet-rules"]');
    expect(overviewRow?.innerHTML).toContain("lucide-layout-dashboard");
    expect(groupingRow?.innerHTML).toContain("tabler-icon-users-group");
    expect(seatingRow?.innerHTML).toContain("lucide-layout-grid");
    expect(rulesRow?.innerHTML).toContain("lucide-list-checks");
    expect(overviewRow?.innerHTML).not.toContain("lucide-clipboard-list");
    expect(seatingRow?.innerHTML).not.toContain("lucide-presentation");
    expect(seatingRow?.innerHTML).not.toContain("lucide-armchair");
  });
});
