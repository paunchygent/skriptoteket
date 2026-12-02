/**
 * Classroom planner status derivation.
 *
 * Purpose:
 *   Derive teacher-facing planner save state from the independent draft and
 *   roster smart-rule lanes, mapped onto the shared UiSaveStatus kind. This
 *   keeps shell status presentation separate from planner orchestration.
 *
 * Relationships:
 *   - consumed by `useClassroomState.ts`
 *   - reads lane-local save/hydration state without becoming a persistence
 *     source of truth
 *
 * Decided (Olof Q4, TASK-SKRIPT-REP-0078 phase B): the planner's autosave
 * status is UiSaveStatus. Non-save labels ("Arbetar", "Smarta regler
 * otillgängliga", "Ingen ändring") are gone from the status line: smart-rule
 * hydration failure already shows its own load-failure line, and busy actions
 * show busy buttons.
 */

import { computed, type ComputedRef, type Ref } from "vue";

import type { UiSaveStatusKind } from "../../components/ui";
import type { SaveStatus } from "./classroomPlannerTypes";
import type { SmartRuleHydrationStatus } from "./useRosterSmartRuleLane";

export type PlannerStatusTone = "neutral" | "success" | "warning" | "danger";

type CreatePlannerStatusModelOptions = {
  draftPersistenceStatus: Ref<SaveStatus>;
  draftPersistenceMessage: Ref<string | null>;
  draftIsSaving: ComputedRef<boolean>;
  smartRulePersistenceStatus: Ref<SaveStatus>;
  smartRulePersistenceMessage: Ref<string | null>;
  smartRuleHydrationStatus: Ref<SmartRuleHydrationStatus>;
  smartRuleHydrationMessage: Ref<string | null>;
  smartRuleIsSaving: ComputedRef<boolean>;
  hasPendingAutosave: ComputedRef<boolean>;
  isWorkspaceBusy: ComputedRef<boolean>;
};

export function resolvePlannerSaveKind(options: {
  draftStatus: SaveStatus;
  smartRuleStatus: SaveStatus;
  isSaving: boolean;
}): UiSaveStatusKind {
  if (options.draftStatus === "conflict" || options.smartRuleStatus === "conflict") {
    return "conflict";
  }
  if (options.draftStatus === "error" || options.smartRuleStatus === "error") {
    return "failed";
  }
  if (
    options.draftStatus === "saving"
    || options.smartRuleStatus === "saving"
    || options.isSaving
  ) {
    return "saving";
  }
  if (options.draftStatus === "saved" || options.smartRuleStatus === "saved") {
    return "saved";
  }
  return "none";
}

export function createPlannerStatusModel(options: CreatePlannerStatusModelOptions) {
  const plannerConflictMessage = computed(() => {
    if (options.draftPersistenceStatus.value === "conflict") {
      return options.draftPersistenceMessage.value;
    }
    if (options.smartRulePersistenceStatus.value === "conflict") {
      return options.smartRulePersistenceMessage.value;
    }
    return null;
  });

  const plannerSaveKind = computed<UiSaveStatusKind>(() => {
    return resolvePlannerSaveKind({
      draftStatus: options.draftPersistenceStatus.value,
      smartRuleStatus: options.smartRulePersistenceStatus.value,
      isSaving:
        options.draftIsSaving.value
        || options.smartRuleIsSaving.value
        || options.hasPendingAutosave.value,
    });
  });

  const plannerStatusLabel = computed<string | null>(() => {
    if (plannerConflictMessage.value) {
      return "Konflikt";
    }
    if (
      options.draftPersistenceStatus.value === "error"
      || options.smartRulePersistenceStatus.value === "error"
    ) {
      return "Inte sparad";
    }
    if (plannerSaveKind.value === "saving") {
      return "Sparar";
    }
    if (plannerSaveKind.value === "saved") {
      return "Sparad";
    }
    return null;
  });

  const plannerStatusTone = computed<PlannerStatusTone>(() => {
    if (
      plannerConflictMessage.value
      || options.draftPersistenceStatus.value === "error"
      || options.smartRulePersistenceStatus.value === "error"
    ) {
      return "danger";
    }
    if (plannerSaveKind.value === "saving") {
      return "warning";
    }
    if (plannerSaveKind.value === "saved") {
      return "success";
    }
    return "neutral";
  });

  const plannerStatusMessage = computed(() => {
    if (plannerConflictMessage.value) {
      return plannerConflictMessage.value;
    }
    if (options.draftPersistenceStatus.value === "error") {
      return options.draftPersistenceMessage.value;
    }
    if (options.smartRulePersistenceStatus.value === "error") {
      return options.smartRulePersistenceMessage.value;
    }
    return null;
  });

  return {
    plannerConflictMessage,
    plannerSaveKind,
    plannerStatusLabel,
    plannerStatusTone,
    plannerStatusMessage,
  };
}
