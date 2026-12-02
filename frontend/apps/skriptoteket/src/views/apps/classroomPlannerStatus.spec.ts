/** Planner save-status mapping: draft/smart-rule SaveStatus becomes UiSaveStatus kind. */
import { computed, ref } from "vue";
import { describe, expect, it } from "vitest";

import {
  createPlannerStatusModel,
  resolvePlannerSaveKind,
} from "./classroomPlannerStatus";
import type { SaveStatus } from "./classroomPlannerTypes";
import type { SmartRuleHydrationStatus } from "./useRosterSmartRuleLane";

function buildModel(options?: {
  draftStatus?: SaveStatus;
  draftMessage?: string | null;
  smartRuleStatus?: SaveStatus;
  smartRuleMessage?: string | null;
  hydrationStatus?: SmartRuleHydrationStatus;
  hydrationMessage?: string | null;
  smartRuleIsSaving?: boolean;
  hasPendingAutosave?: boolean;
  isWorkspaceBusy?: boolean;
}) {
  const draftPersistenceStatus = ref<SaveStatus>(options?.draftStatus ?? "idle");
  const draftPersistenceMessage = ref<string | null>(options?.draftMessage ?? null);
  const draftIsSaving = computed(() => draftPersistenceStatus.value === "saving");
  const smartRulePersistenceStatus = ref<SaveStatus>(options?.smartRuleStatus ?? "idle");
  const smartRulePersistenceMessage = ref<string | null>(options?.smartRuleMessage ?? null);
  const smartRuleHydrationStatus = ref<SmartRuleHydrationStatus>(
    options?.hydrationStatus ?? "ready",
  );
  const smartRuleHydrationMessage = ref<string | null>(options?.hydrationMessage ?? null);
  const smartRuleIsSaving = computed(() => options?.smartRuleIsSaving ?? false);
  const hasPendingAutosave = computed(() => options?.hasPendingAutosave ?? false);
  const isWorkspaceBusy = computed(() => options?.isWorkspaceBusy ?? false);

  return createPlannerStatusModel({
    draftPersistenceStatus,
    draftPersistenceMessage,
    draftIsSaving,
    smartRulePersistenceStatus,
    smartRulePersistenceMessage,
    smartRuleHydrationStatus,
    smartRuleHydrationMessage,
    smartRuleIsSaving,
    hasPendingAutosave,
    isWorkspaceBusy,
  });
}

describe("resolvePlannerSaveKind", () => {
  it.each([
    ["draft", { draftStatus: "conflict", smartRuleStatus: "saved" }],
    ["smart-rule", { draftStatus: "saved", smartRuleStatus: "conflict" }],
  ] as const)("maps a %s conflict to conflict", (_lane, statuses) => {
    expect(resolvePlannerSaveKind({ ...statuses, isSaving: false })).toBe("conflict");
  });

  it.each([
    ["draft", { draftStatus: "error", smartRuleStatus: "idle" }],
    ["smart-rule", { draftStatus: "idle", smartRuleStatus: "error" }],
  ] as const)("maps a %s error to failed", (_lane, statuses) => {
    expect(resolvePlannerSaveKind({ ...statuses, isSaving: false })).toBe("failed");
  });

  it("prefers conflict over error and error over saving", () => {
    expect(
      resolvePlannerSaveKind({ draftStatus: "conflict", smartRuleStatus: "error", isSaving: true }),
    ).toBe("conflict");
    expect(
      resolvePlannerSaveKind({ draftStatus: "error", smartRuleStatus: "saving", isSaving: true }),
    ).toBe("failed");
  });

  it.each([
    ["draft saving", { draftStatus: "saving", smartRuleStatus: "idle", isSaving: false }],
    ["smart-rule saving", { draftStatus: "idle", smartRuleStatus: "saving", isSaving: false }],
    ["pending autosave", { draftStatus: "idle", smartRuleStatus: "idle", isSaving: true }],
  ] as const)("maps %s to saving", (_lane, options) => {
    expect(resolvePlannerSaveKind(options)).toBe("saving");
  });

  it("maps a settled save to saved and a quiet lane pair to none", () => {
    expect(
      resolvePlannerSaveKind({ draftStatus: "saved", smartRuleStatus: "idle", isSaving: false }),
    ).toBe("saved");
    expect(
      resolvePlannerSaveKind({ draftStatus: "idle", smartRuleStatus: "idle", isSaving: false }),
    ).toBe("none");
  });
});

describe("createPlannerStatusModel", () => {
  it("keeps the save labels and drops the non-save labels", () => {
    expect(buildModel({ draftStatus: "saving" }).plannerStatusLabel.value).toBe("Sparar");
    expect(buildModel({ draftStatus: "saved" }).plannerStatusLabel.value).toBe("Sparad");
    expect(
      buildModel({ draftStatus: "error", draftMessage: "Fel." }).plannerStatusLabel.value,
    ).toBe("Inte sparad");
    expect(
      buildModel({ draftStatus: "conflict", draftMessage: "Konflikt." }).plannerStatusLabel.value,
    ).toBe("Konflikt");
  });

  it("returns no label for busy, hydration failure, or quiet lanes", () => {
    expect(buildModel({ isWorkspaceBusy: true }).plannerStatusLabel.value).toBeNull();
    expect(
      buildModel({ hydrationStatus: "error", hydrationMessage: "Smarta regler otillgängliga" })
        .plannerStatusLabel.value,
    ).toBeNull();
    expect(buildModel().plannerStatusLabel.value).toBeNull();
  });

  it("keeps conflict and save-error messages but drops the hydration message", () => {
    expect(
      buildModel({ draftStatus: "conflict", draftMessage: "Konflikt." }).plannerStatusMessage.value,
    ).toBe("Konflikt.");
    expect(
      buildModel({ smartRuleStatus: "error", smartRuleMessage: "Fel." }).plannerStatusMessage.value,
    ).toBe("Fel.");
    expect(
      buildModel({ hydrationStatus: "error", hydrationMessage: "Smarta regler otillgängliga" })
        .plannerStatusMessage.value,
    ).toBeNull();
    expect(buildModel().plannerStatusMessage.value).toBeNull();
  });

  it("exposes the shared save kind with conflict detail", () => {
    const conflict = buildModel({ draftStatus: "conflict", draftMessage: "Konflikt." });
    expect(conflict.plannerSaveKind.value).toBe("conflict");
    expect(conflict.plannerConflictMessage.value).toBe("Konflikt.");
    expect(buildModel({ draftStatus: "saving" }).plannerSaveKind.value).toBe("saving");
    expect(buildModel().plannerSaveKind.value).toBe("none");
    expect(buildModel().plannerConflictMessage.value).toBeNull();
  });
});
