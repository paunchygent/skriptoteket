/**
 * Classroom planner guest workspace shell tests.
 *
 * These tests verify that the guest shell keeps the shared workspace chrome,
 * exposes `Regler`, Smart, and export parity while still hiding account-only
 * history settings in the public browser-owned lane.
 */

import { mount } from "@vue/test-utils";
import { defineComponent, nextTick, reactive, ref } from "vue";
import { describe, expect, it, vi } from "vitest";

import ClassroomPlannerGuestWorkspaceShell from "./ClassroomPlannerGuestWorkspaceShell.vue";
import { PLANNER_NO_CLASSROOM_HINT } from "./plannerWorkspacePrerequisites";
import { provideClassroomState, type ClassroomStateLike } from "./useClassroomState";

vi.mock("../../components/help/useHelp", () => ({
  useHelp: () => ({
    setHelpContext: vi.fn(),
    clearHelpContext: vi.fn(),
  }),
}));

vi.mock("../../composables/useToast", () => ({
  useToast: () => ({
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  }),
}));

type GuestWorkspaceTestState = {
  draft: ClassroomStateLike["draft"];
  canUndo: boolean;
  canRedo: boolean;
  roster: ClassroomStateLike["roster"];
  template: ClassroomStateLike["template"];
  activeSeatingSmartTool: ClassroomStateLike["activeSeatingSmartTool"];
  smartGroupingRunMessage: ClassroomStateLike["smartGroupingRunMessage"];
  smartGroupingRunTone: ClassroomStateLike["smartGroupingRunTone"];
  smartSeatingRunMessage: ClassroomStateLike["smartSeatingRunMessage"];
  smartSeatingRunTone: ClassroomStateLike["smartSeatingRunTone"];
  plannerStatusLabel: ClassroomStateLike["plannerStatusLabel"];
  plannerStatusMessage: ClassroomStateLike["plannerStatusMessage"];
  plannerStatusTone: ClassroomStateLike["plannerStatusTone"];
  plannerConflictMessage: ClassroomStateLike["plannerConflictMessage"];
  pendingRelationshipStudentIds: string[];
  undoGroupingDraft: ReturnType<typeof vi.fn>;
  redoGroupingDraft: ReturnType<typeof vi.fn>;
  undoSeatingDraft: ReturnType<typeof vi.fn>;
  redoSeatingDraft: ReturnType<typeof vi.fn>;
  removePendingRuleCandidate: ReturnType<typeof vi.fn>;
  isStudentInPendingRuleCandidates: ReturnType<typeof vi.fn>;
  handleSeatingSmartToolStudentSelection: ReturnType<typeof vi.fn>;
  reloadActiveWorkspace: ReturnType<typeof vi.fn>;
  retryFailedSave: ReturnType<typeof vi.fn>;
};

function mountGuestWorkspaceShellHarness(options?: {
  initialView?: "groups" | "seats" | "rules";
  selectedTemplateId?: string | null;
}) {
  const initialView = ref<"groups" | "seats" | "rules">(options?.initialView ?? "seats");
  const selectedTemplateId = ref<string | null>(options?.selectedTemplateId ?? "template-1");
  const plannerState = reactive({
    draft: {
      id: "draft-seating-1",
      roster_id: "roster-1",
      draft_kind: "seating",
      status: "active",
      revision: 1,
      last_opened_at: "2026-04-08T18:00:00Z",
    },
    canUndo: false,
    canRedo: false,
    roster: {
      id: "roster-1",
      name: "SA24D",
      students: [],
    },
    template: {
      id: "template-1",
      name: "Sal 101",
      seats: [],
      fixtures: [],
    },
    activeSeatingSmartTool: null,
    smartGroupingRunMessage: null,
    smartGroupingRunTone: "neutral",
    smartSeatingRunMessage: null,
    smartSeatingRunTone: "neutral",
    plannerStatusLabel: null,
    plannerStatusMessage: null,
    plannerStatusTone: "neutral",
    plannerConflictMessage: null,
    pendingRelationshipStudentIds: [],
    undoGroupingDraft: vi.fn(async () => {}),
    redoGroupingDraft: vi.fn(async () => {}),
    undoSeatingDraft: vi.fn(async () => {}),
    redoSeatingDraft: vi.fn(async () => {}),
    removePendingRuleCandidate: vi.fn(),
    isStudentInPendingRuleCandidates: vi.fn(() => false),
    handleSeatingSmartToolStudentSelection: vi.fn(),
    reloadActiveWorkspace: vi.fn(),
    retryFailedSave: vi.fn(),
  }) as unknown as GuestWorkspaceTestState;

  const Harness = defineComponent({
    components: {
      ClassroomPlannerGuestWorkspaceShell,
    },
    setup() {
      provideClassroomState(plannerState as unknown as ClassroomStateLike);
      return {
        initialView,
        selectedTemplateId,
      };
    },
    template: `
      <ClassroomPlannerGuestWorkspaceShell
        :available-rosters="[{ id: 'roster-1', name: 'SA24D', students: [] }]"
        :available-templates="[{ id: 'template-1', name: 'Sal 101', grid_cols: 4, grid_rows: 4, seats: [], fixtures: [] }]"
        selected-roster-id="roster-1"
        :selected-template-id="selectedTemplateId"
        :initial-view="initialView"
      />
    `,
  });

  const wrapper = mount(Harness, {
    global: {
      stubs: {
        PlannerTopPanel: {
          props: [
            "modeValue",
            "seatingDisabledReason",
            "rulesDisabledReason",
            "contextLabel",
            "showRulesOption",
            "saveKind",
            "conflictMessage",
            "saveLabels",
            "saveActionDisabled",
          ],
          template: `
            <div
              data-test='planner-top-panel-mode'
              :data-seating-disabled-reason="seatingDisabledReason ?? ''"
              :data-rules-disabled-reason="rulesDisabledReason ?? ''"
              :data-context-label="contextLabel ?? ''"
              :data-show-rules-option="String(showRulesOption)"
              :data-save-kind="saveKind ?? 'none'"
              :data-conflict-message="conflictMessage ?? ''"
              :data-save-action-disabled="String(saveActionDisabled ?? false)"
            >
              {{ modeValue }}
              <button data-test='stub-save-reload' @click="$emit('reload')" />
              <button data-test='stub-save-retry' @click="$emit('retry')" />
            </div>
          `,
        },
        PlannerGroupingWorkspaceToolbar: {
          name: "PlannerGroupingWorkspaceToolbar",
          props: [
            "showHistoryAction",
            "showSmartControls",
            "smartSettingsOpen",
            "showExportActions",
          ],
          template: `
            <div
              data-test='grouping-toolbar-stub'
              :data-show-history-action="String(showHistoryAction)"
              :data-show-smart-controls="String(showSmartControls)"
              :data-smart-settings-open="String(smartSettingsOpen)"
              :data-show-export-actions="String(showExportActions)"
            />
          `,
        },
        PlannerGroupingWorkspacePane: {
          template: "<div data-test='grouping-pane-stub' />",
        },
        PlannerSeatingWorkspaceToolbar: {
          name: "PlannerSeatingWorkspaceToolbar",
          props: [
            "showHistoryAction",
            "showSmartControls",
            "smartSettingsOpen",
            "showExportActions",
          ],
          template: `
            <div
              data-test='seating-toolbar-stub'
              :data-show-history-action="String(showHistoryAction)"
              :data-show-smart-controls="String(showSmartControls)"
              :data-smart-settings-open="String(smartSettingsOpen)"
              :data-show-export-actions="String(showExportActions)"
            />
          `,
        },
        PlannerSeatingWorkspacePane: {
          template: "<div data-test='seating-pane-stub' />",
        },
        PlannerRulesWorkspacePane: {
          template: `
            <div data-test='rules-pane-stub'>
              <button data-test='rules-student' @click="$emit('student-selected', 'student-1')" />
            </div>
          `,
        },
        PlannerGroupingSettingsDrawer: {
          name: "PlannerGroupingSettingsDrawer",
          props: ["open", "showHistorySetting"],
          template: `
            <div
              data-test='grouping-settings-drawer-stub'
              :data-open="String(open)"
              :data-show-history-setting="String(showHistorySetting)"
            />
          `,
        },
        PlannerSeatingSettingsDrawer: {
          name: "PlannerSeatingSettingsDrawer",
          props: ["open", "showHistorySetting"],
          template: `
            <div
              data-test='seating-settings-drawer-stub'
              :data-open="String(open)"
              :data-show-history-setting="String(showHistorySetting)"
            />
          `,
        },
      },
    },
  });

  return {
    wrapper,
    initialView,
    selectedTemplateId,
    plannerState,
  };
}

describe("ClassroomPlannerGuestWorkspaceShell", () => {
  it("uses the shared sticky toolbar shell contract for both guest workspace modes", async () => {
    const { wrapper, initialView, plannerState } = mountGuestWorkspaceShellHarness();

    expect(
      wrapper.get('[data-ui="planner-workspace-toolbar-shell"][data-view="seats"]').classes(),
    ).toEqual(expect.arrayContaining(["planner-workspace-toolbar-shell"]));
    expect(
      wrapper.get('[data-ui="planner-workspace-toolbar-shell"][data-view="seats"]').classes(),
    ).not.toContain("md:-top-4");

    initialView.value = "groups";
    plannerState.draft = {
      id: "draft-grouping-1",
      draft_kind: "grouping",
    } as ClassroomStateLike["draft"];
    plannerState.template = null as ClassroomStateLike["template"];
    await nextTick();

    expect(
      wrapper.get('[data-ui="planner-workspace-toolbar-shell"][data-view="groups"]').classes(),
    ).toEqual(expect.arrayContaining(["planner-workspace-toolbar-shell"]));
    expect(
      wrapper.get('[data-ui="planner-workspace-toolbar-shell"][data-view="groups"]').classes(),
    ).not.toContain("md:-top-4");
  });

  it("renders the dedicated rules pane when the guest controller requests Regler", () => {
    const { wrapper } = mountGuestWorkspaceShellHarness({ initialView: "rules" });

    expect(wrapper.find("[data-test='rules-pane-stub']").exists()).toBe(true);
    expect(wrapper.find("[data-test='seating-pane-stub']").exists()).toBe(false);
    expect(wrapper.get("[data-test='planner-top-panel-mode']").text()).toBe("rules");
    expect(
      wrapper.get("[data-test='planner-top-panel-mode']").attributes("data-show-rules-option"),
    ).toBe("true");
  });

  it("removes already-selected guest rule candidates without replaying selection", async () => {
    const { wrapper, plannerState } = mountGuestWorkspaceShellHarness({ initialView: "rules" });
    plannerState.activeSeatingSmartTool = "keep_near";
    plannerState.pendingRelationshipStudentIds = ["student-1", "student-2"];
    plannerState.isStudentInPendingRuleCandidates.mockImplementation(
      (studentId: string) => studentId === "student-1",
    );
    await nextTick();

    await wrapper.get("[data-test='rules-student']").trigger("click");

    expect(plannerState.removePendingRuleCandidate).toHaveBeenCalledWith("student-1");
    expect(plannerState.handleSeatingSmartToolStudentSelection).not.toHaveBeenCalled();
  });

  it("keeps Smart and export visible while hiding account-only history controls in the guest shell", async () => {
    const { wrapper, initialView, plannerState } = mountGuestWorkspaceShellHarness();

    expect(
      wrapper.get("[data-test='seating-toolbar-stub']").attributes("data-show-smart-controls"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='seating-toolbar-stub']").attributes("data-show-export-actions"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='seating-toolbar-stub']").attributes("data-show-history-action"),
    ).toBe("false");

    wrapper.getComponent({ name: "PlannerSeatingWorkspaceToolbar" }).vm.$emit("open-settings");
    await nextTick();

    expect(
      wrapper.get("[data-test='seating-settings-drawer-stub']").attributes("data-open"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='seating-settings-drawer-stub']").attributes(
        "data-show-history-setting",
      ),
    ).toBe("false");

    plannerState.draft = {
      ...plannerState.draft,
      use_history: true,
    } as ClassroomStateLike["draft"];
    await nextTick();

    expect(
      wrapper.get("[data-test='seating-settings-drawer-stub']").attributes("data-open"),
    ).toBe("true");

    initialView.value = "groups";
    plannerState.draft = {
      id: "draft-grouping-1",
      draft_kind: "grouping",
    } as ClassroomStateLike["draft"];
    plannerState.template = null as ClassroomStateLike["template"];
    await nextTick();

    expect(
      wrapper.get("[data-test='grouping-toolbar-stub']").attributes("data-show-smart-controls"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='grouping-toolbar-stub']").attributes("data-show-export-actions"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='grouping-toolbar-stub']").attributes("data-show-history-action"),
    ).toBe("false");

    wrapper.getComponent({ name: "PlannerGroupingWorkspaceToolbar" }).vm.$emit("open-settings");
    await nextTick();

    expect(
      wrapper.get("[data-test='grouping-settings-drawer-stub']").attributes("data-open"),
    ).toBe("true");
    expect(
      wrapper.get("[data-test='grouping-settings-drawer-stub']").attributes(
        "data-show-history-setting",
      ),
    ).toBe("false");

    plannerState.draft = {
      ...plannerState.draft,
      use_history: true,
      grouping_seating_distance_enabled: true,
    } as ClassroomStateLike["draft"];
    await nextTick();

    expect(
      wrapper.get("[data-test='grouping-settings-drawer-stub']").attributes("data-open"),
    ).toBe("true");
  });

  it("passes the shared save kind and conflict recovery to the top panel", async () => {
    const { wrapper, plannerState } = mountGuestWorkspaceShellHarness();
    const topPanel = () => wrapper.get("[data-test='planner-top-panel-mode']");

    expect(topPanel().attributes("data-save-kind")).toBe("none");

    Object.assign(plannerState, {
      draftPersistenceStatus: "saving",
      smartRulePersistenceStatus: "idle",
    });
    await nextTick();
    expect(topPanel().attributes("data-save-kind")).toBe("saving");

    const message = "Utkastet har ändrats i en annan flik.";
    Object.assign(plannerState, { draftPersistenceStatus: "conflict" });
    plannerState.plannerConflictMessage = message;
    await nextTick();
    expect(topPanel().attributes("data-save-kind")).toBe("conflict");
    expect(topPanel().attributes("data-conflict-message")).toBe(message);

    await wrapper.get("[data-test='stub-save-reload']").trigger("click");
    expect(plannerState.reloadActiveWorkspace).toHaveBeenCalledExactlyOnceWith();

    Object.assign(plannerState, {
      draftPersistenceStatus: undefined,
      smartRulePersistenceStatus: undefined,
    });
    plannerState.plannerConflictMessage = null;
    await nextTick();
  });

  it("retries a failed guest save through the guest planner state", async () => {
    const { wrapper, plannerState } = mountGuestWorkspaceShellHarness();
    const topPanel = () => wrapper.get("[data-test='planner-top-panel-mode']");

    Object.assign(plannerState, {
      draftPersistenceStatus: "error",
      smartRulePersistenceStatus: "idle",
    });
    plannerState.plannerStatusMessage = "Kunde inte spara utkastet.";
    await nextTick();
    expect(topPanel().attributes("data-save-kind")).toBe("failed");
    expect(topPanel().attributes("data-save-action-disabled")).toBe("false");

    await wrapper.get("[data-test='stub-save-retry']").trigger("click");
    expect(plannerState.retryFailedSave).toHaveBeenCalledExactlyOnceWith();

    Object.assign(plannerState, {
      draftPersistenceStatus: "saved",
      smartRulePersistenceStatus: "idle",
    });
    plannerState.plannerStatusMessage = null;
    await nextTick();
    expect(topPanel().attributes("data-save-kind")).toBe("saved");
  });

  it("disables Sittplatser when grouping no longer has a classroom context", async () => {
    const { wrapper, plannerState, selectedTemplateId } = mountGuestWorkspaceShellHarness({
      initialView: "groups",
      selectedTemplateId: "template-1",
    });

    plannerState.draft = {
      id: "draft-grouping-1",
      draft_kind: "grouping",
    } as ClassroomStateLike["draft"];
    plannerState.template = null as ClassroomStateLike["template"];
    await nextTick();

    selectedTemplateId.value = null;
    await nextTick();

    expect(
      wrapper.get("[data-test='planner-top-panel-mode']").attributes("data-seating-disabled-reason"),
    ).toBe(PLANNER_NO_CLASSROOM_HINT);
  });

  it("keeps guest seating undo on the shared shortcut seam when the control is overflow-only", () => {
    const { wrapper, plannerState } = mountGuestWorkspaceShellHarness({
      initialView: "seats",
    });

    plannerState.canUndo = true;

    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
      }),
    );

    expect(plannerState.undoSeatingDraft).toHaveBeenCalledTimes(1);

    wrapper.unmount();
  });

  it("keeps guest grouping redo on the shared shortcut seam after switching workspaces", async () => {
    const { wrapper, initialView, plannerState } = mountGuestWorkspaceShellHarness({
      initialView: "groups",
    });

    initialView.value = "groups";
    plannerState.draft = {
      id: "draft-grouping-1",
      draft_kind: "grouping",
    } as ClassroomStateLike["draft"];
    plannerState.template = null as ClassroomStateLike["template"];
    plannerState.canRedo = true;
    await nextTick();

    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        shiftKey: true,
      }),
    );

    expect(plannerState.redoGroupingDraft).toHaveBeenCalledTimes(1);

    wrapper.unmount();
  });
});
