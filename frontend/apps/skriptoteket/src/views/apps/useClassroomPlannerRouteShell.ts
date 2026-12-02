/**
 * Classroom planner route-shell orchestration.
 *
 * This composable coordinates Klassrumskartan's overview-first shell while the
 * extracted helper modules own workspace transitions, overview CRUD flows, and
 * exit-to-origin behavior.
 */

import { onMounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { useRouter } from "vue-router";

import { fetchClassroomPlannerCatalog } from "./classroomPlannerCatalogApi";
import { useClassroomPlannerOverviewStore } from "./classroomPlannerOverviewStore";
import { normalizeClassroomPlannerUiError } from "./classroomPlannerRouteShellErrors";
import { createClassroomPlannerExitFlow } from "./classroomPlannerRouteShellExit";
import { createClassroomPlannerOverviewCrudFlow } from "./classroomPlannerRouteShellOverviewCrud";
import { createClassroomPlannerWorkspaceFlow } from "./classroomPlannerRouteShellWorkspace";
import { useGroupingExportFlow } from "./useGroupingExportFlow";
import { useSeatingExportFlow } from "./useSeatingExportFlow";
import { useGroupingShareFlow } from "./useGroupingShareFlow";
import { useSeatingShareFlow } from "./useSeatingShareFlow";
import { useClassroomState } from "./useClassroomState";

export function useClassroomPlannerRouteShell() {
  const router = useRouter();
  const plannerState = useClassroomState();
  const overviewStore = useClassroomPlannerOverviewStore();

  overviewStore.reset();

  const {
    availableRosters,
    availableTemplates,
    selectedRosterId,
    selectedWorkspaceTemplateId,
    currentScreen,
    plannerInitialView,
    isBootstrapping,
    isLoadingClassWorkspace,
    bootstrapError,
    plannerActionError,
    classWorkspaceSummary,
    visibleOverviewGroupingDraft,
    visibleOverviewSeatingDraft,
  } = storeToRefs(overviewStore);

  const isSeatingLifecycleBusy = ref(false);
  const busySeatingHistoryDraftId = ref<string | null>(null);
  const workspaceTransitionLabel = ref<string | null>(null);
  const workspaceNotice = ref<string | null>(null);

  async function fetchCatalog(): Promise<void> {
    const catalog = await fetchClassroomPlannerCatalog();
    overviewStore.setCatalog(catalog.rosters, catalog.templates);
  }

  async function loadClassWorkspaceSummary(rosterId: string): Promise<void> {
    classWorkspaceSummary.value = await plannerState.getClassWorkspaceSummary(rosterId);
  }

  async function openClassWorkspace(rosterId: string): Promise<void> {
    plannerActionError.value = null;
    selectedRosterId.value = rosterId;
    overviewStore.dismissedOverviewGroupingDraftId = null;
    overviewStore.dismissedOverviewSeatingDraftId = null;
    isLoadingClassWorkspace.value = true;
    try {
      await loadClassWorkspaceSummary(rosterId);
      overviewStore.syncWorkspaceTemplateSelection({ preserveCurrent: true });
      currentScreen.value = "class-workspace";
    } catch (error: unknown) {
      classWorkspaceSummary.value = null;
      selectedWorkspaceTemplateId.value = null;
      plannerActionError.value = normalizeClassroomPlannerUiError(
        error,
        "Kunde inte öppna klassarbetsytan just nu.",
      );
    } finally {
      isLoadingClassWorkspace.value = false;
    }
  }

  async function openInitialHomeWorkspace(preferredRosterId: string | null): Promise<void> {
    const nextRosterId = overviewStore.resolveHomeRosterId(preferredRosterId);
    if (!nextRosterId) {
      overviewStore.clearOverviewWorkspaceState();
      currentScreen.value = "class-workspace";
      return;
    }

    await openClassWorkspace(nextRosterId);
  }

  async function refreshClassWorkspaceSummaryForSelectedRoster(): Promise<void> {
    const rosterId = plannerState.roster?.id ?? selectedRosterId.value;
    if (!rosterId) {
      return;
    }

    classWorkspaceSummary.value = await plannerState.getClassWorkspaceSummary(rosterId);
    overviewStore.syncWorkspaceTemplateSelection({ preserveCurrent: true });
  }

  const workspaceFlow = createClassroomPlannerWorkspaceFlow(
    {
      selectedRosterId,
      selectedWorkspaceTemplateId,
      currentScreen,
      plannerInitialView,
      plannerActionError,
      classWorkspaceSummary,
      isSeatingLifecycleBusy,
      busySeatingHistoryDraftId,
      workspaceTransitionLabel,
      workspaceNotice,
    },
    {
      loadClassWorkspaceSummary,
      refreshClassWorkspaceSummaryForSelectedRoster,
      openInitialHomeWorkspace,
      syncWorkspaceTemplateSelection: overviewStore.syncWorkspaceTemplateSelection,
    },
    plannerState,
  );

  const overviewCrudFlow = createClassroomPlannerOverviewCrudFlow(
    {
      availableRosters,
      availableTemplates,
      selectedRosterId,
      selectedWorkspaceTemplateId,
      currentScreen,
      classWorkspaceSummary,
      plannerActionError,
    },
    {
      openClassWorkspace,
      openInitialHomeWorkspace,
      syncWorkspaceTemplateSelection: overviewStore.syncWorkspaceTemplateSelection,
      replaceActivePlannerRoster: plannerState.replaceCurrentRoster,
      replaceActivePlannerTemplate: plannerState.replaceCurrentTemplate,
    },
  );

  const exitFlow = createClassroomPlannerExitFlow({
    plannerActionError,
    currentScreen,
    router,
    plannerState,
    clearOverviewWorkspaceState: overviewStore.clearOverviewWorkspaceState,
  });
  const groupingExportFlow = useGroupingExportFlow({
    plannerState,
  });
  const seatingExportFlow = useSeatingExportFlow({
    plannerState,
  });
  const groupingShareFlow = useGroupingShareFlow({
    plannerState,
  });
  const seatingShareFlow = useSeatingShareFlow({
    plannerState,
  });

  async function prepareOverviewDistributionScope(
    scope: "grouping" | "seating",
  ): Promise<boolean> {
    return await workspaceFlow.prepareOverviewDistributionScope(scope);
  }

  async function startOverviewDefaultGroupingExport(): Promise<void> {
    if (await prepareOverviewDistributionScope("grouping")) {
      await groupingExportFlow.startDefaultExport();
    }
  }

  async function startOverviewGroupingExportOption(
    option: Parameters<typeof groupingExportFlow.startExportOption>[0],
  ): Promise<void> {
    if (await prepareOverviewDistributionScope("grouping")) {
      await groupingExportFlow.startExportOption(option);
    }
  }

  async function startOverviewGroupingShareLink(): Promise<void> {
    if (await prepareOverviewDistributionScope("grouping")) {
      await groupingShareFlow.startShare();
    }
  }

  async function startOverviewDefaultSeatingExport(): Promise<void> {
    if (await prepareOverviewDistributionScope("seating")) {
      await seatingExportFlow.startDefaultExport();
    }
  }

  async function startOverviewSeatingExportOption(
    option: Parameters<typeof seatingExportFlow.startExportOption>[0],
  ): Promise<void> {
    if (await prepareOverviewDistributionScope("seating")) {
      await seatingExportFlow.startExportOption(option);
    }
  }

  async function startOverviewSeatingShareLink(): Promise<void> {
    if (await prepareOverviewDistributionScope("seating")) {
      await seatingShareFlow.startShare();
    }
  }

  async function bootstrapPlanner(): Promise<void> {
    isBootstrapping.value = true;
    bootstrapError.value = null;
    try {
      exitFlow.initializeEntryOrigin();
      const [, resumableDraft] = await Promise.all([
        fetchCatalog(),
        plannerState.getResumableDraft(),
      ]);
      await openInitialHomeWorkspace(selectedRosterId.value ?? resumableDraft?.draft.roster_id ?? null);
    } catch (error: unknown) {
      bootstrapError.value = normalizeClassroomPlannerUiError(
        error,
        "Kunde inte ladda Klassrumskartan.",
      );
    } finally {
      isBootstrapping.value = false;
    }
  }

  onMounted(() => {
    void bootstrapPlanner();
  });

  return {
    availableRosters,
    availableTemplates,
    selectedRosterId,
    selectedWorkspaceTemplateId,
    currentScreen,
    plannerInitialView,
    isBootstrapping,
    isLoadingClassWorkspace,
    bootstrapError,
    retryBootstrap: bootstrapPlanner,
    plannerActionError,
    classWorkspaceSummary,
    visibleOverviewGroupingDraft,
    visibleOverviewSeatingDraft,
    isRosterModalOpen: overviewCrudFlow.isRosterModalOpen,
    isTemplateModalOpen: overviewCrudFlow.isTemplateModalOpen,
    activeRosterModal: overviewCrudFlow.activeRosterModal,
    activeTemplateModal: overviewCrudFlow.activeTemplateModal,
    overviewDeleteRosterTarget: overviewCrudFlow.overviewDeleteRosterTarget,
    overviewDeleteTemplateTarget: overviewCrudFlow.overviewDeleteTemplateTarget,
    overviewDeleteRosterError: overviewCrudFlow.overviewDeleteRosterError,
    overviewDeleteTemplateError: overviewCrudFlow.overviewDeleteTemplateError,
    isDeletingOverviewRoster: overviewCrudFlow.isDeletingOverviewRoster,
    isDeletingOverviewTemplate: overviewCrudFlow.isDeletingOverviewTemplate,
    isSeatingLifecycleBusy,
    busySeatingHistoryDraftId,
    isGroupingExportBusy: groupingExportFlow.isBusy,
    groupingExportStatusLabel: groupingExportFlow.statusLabel,
    groupingExportErrorMessage: groupingExportFlow.errorMessage,
    isSeatingExportBusy: seatingExportFlow.isBusy,
    seatingExportStatusLabel: seatingExportFlow.statusLabel,
    seatingExportErrorMessage: seatingExportFlow.errorMessage,
    isGroupingShareBusy: groupingShareFlow.isBusy,
    isGroupingShareLoading: groupingShareFlow.isLoading,
    groupingShareStatusLabel: groupingShareFlow.statusLabel,
    groupingShareErrorMessage: groupingShareFlow.errorMessage,
    groupingShareCopiedId: groupingShareFlow.copiedShareId,
    groupingShareRevokingId: groupingShareFlow.revokingShareId,
    groupingShares: groupingShareFlow.shares,
    isSeatingShareBusy: seatingShareFlow.isBusy,
    isSeatingShareLoading: seatingShareFlow.isLoading,
    seatingShareStatusLabel: seatingShareFlow.statusLabel,
    seatingShareErrorMessage: seatingShareFlow.errorMessage,
    seatingShareCopiedId: seatingShareFlow.copiedShareId,
    seatingShareRevokingId: seatingShareFlow.revokingShareId,
    seatingShares: seatingShareFlow.shares,
    workspaceTransitionLabel,
    workspaceNotice,
    isExitConfirmationOpen: exitFlow.isExitConfirmationOpen,
    isExitingWithoutSave: exitFlow.isExitingWithoutSave,
    dismissOverviewGroupingDraft: overviewStore.dismissOverviewGroupingDraft,
    dismissOverviewSeatingDraft: overviewStore.dismissOverviewSeatingDraft,
    exitPlannerApp: exitFlow.exitPlannerApp,
    openRosterCreate: overviewCrudFlow.openRosterCreate,
    closeRosterModal: overviewCrudFlow.closeRosterModal,
    openSelectedRosterEdit: overviewCrudFlow.openSelectedRosterEdit,
    openSelectedRosterDelete: overviewCrudFlow.openSelectedRosterDelete,
    selectWorkspaceRoster: overviewCrudFlow.selectWorkspaceRoster,
    openTemplateCreate: overviewCrudFlow.openTemplateCreate,
    closeTemplateModal: overviewCrudFlow.closeTemplateModal,
    selectWorkspaceTemplate: overviewCrudFlow.selectWorkspaceTemplate,
    openOverviewTemplateEdit: overviewCrudFlow.openOverviewTemplateEdit,
    openSelectedTemplateDelete: overviewCrudFlow.openSelectedTemplateDelete,
    openGroupingWorkspace: workspaceFlow.openGroupingWorkspace,
    openSeatingWorkspace: workspaceFlow.openSeatingWorkspace,
    openRulesWorkspace: workspaceFlow.openRulesWorkspace,
    changeGroupingRoster: workspaceFlow.changeGroupingRoster,
    changeGroupingTemplate: workspaceFlow.changeGroupingTemplate,
    changeSeatingTemplate: workspaceFlow.changeSeatingTemplate,
    startNewGroupingDraft: workspaceFlow.startNewGroupingDraft,
    startNewSeatingDraft: workspaceFlow.startNewSeatingDraft,
    openGroupingHistoryDraft: workspaceFlow.openGroupingHistoryDraft,
    deleteGroupingHistoryDraft: workspaceFlow.deleteGroupingHistoryDraft,
    openSeatingHistoryDraft: workspaceFlow.openSeatingHistoryDraft,
    deleteSeatingHistoryDraft: workspaceFlow.deleteSeatingHistoryDraft,
    prepareOverviewDistributionScope,
    startOverviewDefaultGroupingExport,
    startOverviewGroupingExportOption,
    startOverviewGroupingShareLink,
    startOverviewDefaultSeatingExport,
    startOverviewSeatingExportOption,
    startOverviewSeatingShareLink,
    startDefaultGroupingExport: groupingExportFlow.startDefaultExport,
    startGroupingExportOption: groupingExportFlow.startExportOption,
    startDefaultSeatingExport: seatingExportFlow.startDefaultExport,
    startSeatingExportOption: seatingExportFlow.startExportOption,
    startGroupingShareLink: groupingShareFlow.startShare,
    copyGroupingShareLink: groupingShareFlow.copyShareLink,
    revokeGroupingShareLink: groupingShareFlow.revokeOwnedShare,
    startSeatingShareLink: seatingShareFlow.startShare,
    copySeatingShareLink: seatingShareFlow.copyShareLink,
    revokeSeatingShareLink: seatingShareFlow.revokeOwnedShare,
    selectPlannerWorkspaceMode: workspaceFlow.selectPlannerWorkspaceMode,
    upsertRoster: overviewCrudFlow.upsertRoster,
    removeRosterFromOverview: overviewCrudFlow.removeRosterFromOverview,
    closeOverviewRosterDelete: overviewCrudFlow.closeOverviewRosterDelete,
    upsertTemplate: overviewCrudFlow.upsertTemplate,
    removeTemplateFromOverview: overviewCrudFlow.removeTemplateFromOverview,
    closeOverviewTemplateDelete: overviewCrudFlow.closeOverviewTemplateDelete,
    confirmOverviewTemplateDelete: overviewCrudFlow.confirmOverviewTemplateDelete,
    confirmOverviewRosterDelete: overviewCrudFlow.confirmOverviewRosterDelete,
    dismissWorkspaceNotice: workspaceFlow.dismissWorkspaceNotice,
    closeExitConfirmation: exitFlow.closeExitConfirmation,
    confirmExitWithoutWaiting: exitFlow.confirmExitWithoutWaiting,
  };
}
