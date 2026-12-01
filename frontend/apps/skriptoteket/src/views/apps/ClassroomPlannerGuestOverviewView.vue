<script setup lang="ts">
/**
 * Classroom planner public guest view.
 *
 * This view hosts the public guest Klassrumskartan shell. It keeps the
 * browser-owned overview authoring surface, restores the checkpoint-3 guest
 * planner lane, and injects the guest-local planner state into the shared
 * grouping/seating presentation subtree.
 */

import { computed, reactive } from "vue";
import { useRouter } from "vue-router";

import { sharedAuthCeremonyUrl } from "../../api/sharedAuth";
import { SystemMessage } from "../../components/ui";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import CreateRosterModal from "./components/CreateRosterModal.vue";
import PlannerConfirmationDialog from "./components/PlannerConfirmationDialog.vue";
import PlannerClassWorkspace from "./components/PlannerClassWorkspace.vue";
import CreateRoomTemplateModal from "./components/CreateRoomTemplateModal.vue";
import ClassroomPlannerGuestWorkspaceShell from "./ClassroomPlannerGuestWorkspaceShell.vue";
import { provideClassroomState, type ClassroomStateLike } from "./useClassroomState";
import { CLASSROOM_PLANNER_APP_ID } from "./classroomPlannerNavigation";
import { useClassroomPlannerGuestController } from "./useClassroomPlannerGuestController";
import { usePublicGroupingExportFlow } from "./usePublicGroupingExportFlow";
import { usePublicGroupingShareFlow } from "./usePublicGroupingShareFlow";
import { usePublicSeatingExportFlow } from "./usePublicSeatingExportFlow";
import { usePublicSeatingShareFlow } from "./usePublicSeatingShareFlow";

type OverviewDistributionScope = "grouping" | "seating";

const router = useRouter();
const guestController = useClassroomPlannerGuestController();
const providedGuestPlannerState = reactive(guestController.guestPlannerState);
const groupingExportFlow = usePublicGroupingExportFlow({
  plannerState: guestController.guestPlannerState,
  getSnapshot: guestController.ensureReadySnapshot,
  persistSnapshotMutation: guestController.persistSnapshotMutation,
});
const seatingExportFlow = usePublicSeatingExportFlow({
  plannerState: guestController.guestPlannerState,
  getSnapshot: guestController.ensureReadySnapshot,
  persistSnapshotMutation: guestController.persistSnapshotMutation,
});
const groupingShareFlow = usePublicGroupingShareFlow({
  plannerState: guestController.guestPlannerState,
  getSnapshot: guestController.ensureReadySnapshot,
});
const seatingShareFlow = usePublicSeatingShareFlow({
  plannerState: guestController.guestPlannerState,
  getSnapshot: guestController.ensureReadySnapshot,
});

provideClassroomState(providedGuestPlannerState as unknown as ClassroomStateLike);
const loginUrl = computed(() =>
  sharedAuthCeremonyUrl({
    nextPath: `/apps/${CLASSROOM_PLANNER_APP_ID}`,
    origin: window.location.origin,
  }),
);
const registerUrl = computed(() =>
  sharedAuthCeremonyUrl({
    kind: "register",
    nextPath: `/apps/${CLASSROOM_PLANNER_APP_ID}`,
    origin: window.location.origin,
  }),
);

const { message: dismissiblePlannerActionError, dismiss: dismissPlannerActionError } =
  useDismissibleMessage(() => guestController.plannerActionError.value);

async function exitPublicPlanner(): Promise<void> {
  await router.push({ name: "home" });
}

async function prepareOverviewDistributionScope(scope: OverviewDistributionScope): Promise<boolean> {
  return await guestController.prepareOverviewDistributionScope(scope);
}

async function startOverviewDefaultGroupingExport(): Promise<void> {
  if (await prepareOverviewDistributionScope("grouping")) {
    await groupingExportFlow.startDefaultExport();
  }
}

async function startOverviewGroupingExportOption(
  option: Parameters<typeof groupingExportFlow.startExport>[0],
): Promise<void> {
  if (await prepareOverviewDistributionScope("grouping")) {
    await groupingExportFlow.startExport(option);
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
  option: Parameters<typeof seatingExportFlow.startExport>[0],
): Promise<void> {
  if (await prepareOverviewDistributionScope("seating")) {
    await seatingExportFlow.startExport(option);
  }
}

async function startOverviewSeatingShareLink(): Promise<void> {
  if (await prepareOverviewDistributionScope("seating")) {
    await seatingShareFlow.startShare();
  }
}

function guestRosterDeleteConfirmation(name: string) {
  return {
    eyebrow: "Ta bort klasslista",
    title: "Är du säker?",
    message: `Klasslistan ${name} tas bort från den publika arbetsytan i den här webbläsaren.`,
    confirmLabel: "Ta bort klasslista",
  };
}

function guestTemplateDeleteConfirmation(name: string) {
  return {
    eyebrow: "Ta bort klassrum",
    title: "Är du säker?",
    message: `Klassrummet ${name} tas bort från den publika arbetsytan i den här webbläsaren.`,
    confirmLabel: "Ta bort klassrum",
  };
}
</script>

<template>
  <div
    class="classroom-planner-stage w-full max-w-[90rem] self-center"
    :class="guestController.currentScreen.value === 'planner' ? 'flex flex-1 min-h-0 flex-col gap-6' : 'space-y-6'"
  >
    <header class="border-b border-navy/20 pb-4">
      <div>
        <h1 class="page-title">
          Klassrumskartan
        </h1>
      </div>
    </header>

    <SystemMessage
      v-if="!guestController.guestAuthoringClosed.value"
      id="classroom-planner-public-guest-message"
      :dismissible="false"
      model-value="guest-message"
      tone="info"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-test="public-guest-system-message"
    >
      Vissa funktioner kräver att du registrerar ett konto. Tryck
      <a
        :href="registerUrl"
        class="font-[var(--huleedu-link-weight)] underline"
      >
        här
      </a>
      för att skapa ett.
    </SystemMessage>

    <div
      v-if="guestController.isBootstrapping.value"
      class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel px-4 py-12 text-center text-sm font-semibold uppercase tracking-[var(--huleedu-tracking-label)] text-navy"
    >
      Laddar planeringsmiljön...
    </div>

    <section
      v-else-if="guestController.guestAuthoringClosed.value"
      class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel px-4 py-8 md:px-6 md:py-10"
      data-test="public-guest-authoring-closed-state"
    >
      <div class="mx-auto flex max-w-3xl flex-col gap-4 text-center text-navy">
        <div class="space-y-2">
          <h2 class="min-h-[1.2em] font-sans text-nested-title text-navy">
            Logga in för att fortsätta
          </h2>
          <p class="text-supporting text-navy/80">
            Klassrumskartan har redan använts inloggad i den här webbläsaren. Därför går det inte
            att skapa nya klasser eller klassrum här som gäst.
          </p>
          <p class="text-supporting text-navy/70">
            Om du inte har ett konto ännu, eller om det här är någon annans webbläsare, kan du
            skapa ett nytt konto.
          </p>
        </div>

        <div class="public-guest-authoring-actions">
          <a
            :href="loginUrl"
            class="btn-primary public-guest-authoring-action"
            data-test="public-guest-authoring-closed-login"
          >
            Logga in
          </a>
          <a
            :href="registerUrl"
            class="btn-ghost public-guest-authoring-action"
            data-test="public-guest-authoring-closed-register"
          >
            Skapa konto
          </a>
        </div>
      </div>
    </section>

    <SystemMessage
      v-else-if="guestController.bootstrapError.value"
      :dismissible="false"
      :model-value="guestController.bootstrapError.value"
      tone="failure"
    />

    <SystemMessage
      v-else-if="dismissiblePlannerActionError"
      :model-value="dismissiblePlannerActionError"
      tone="failure"
      dismissible
      @dismiss="dismissPlannerActionError"
    />

    <div
      v-else
      class="relative"
      :class="guestController.currentScreen.value === 'planner' ? 'flex min-h-0 flex-1 flex-col' : undefined"
    >
      <Transition name="planner-shell-swap">
        <PlannerClassWorkspace
          v-if="guestController.currentScreen.value === 'class-workspace'"
          :key="guestController.classWorkspaceSummary.value?.roster.id ?? 'guest-class-workspace'"
          :workspace-summary="guestController.classWorkspaceSummary.value"
          :available-rosters="guestController.availableRosters.value"
          :available-templates="guestController.availableTemplates.value"
          :selected-roster-id="guestController.selectedRosterId.value"
          :selected-template-id="guestController.selectedTemplateId.value"
          :is-loading-workspace="false"
          :visible-grouping-draft="null"
          :visible-seating-draft="null"
          :overview-capabilities="guestController.overviewCapabilities"
          :grouping-export-busy="groupingExportFlow.isBusy.value"
          :grouping-export-error-message="groupingExportFlow.errorMessage.value"
          :grouping-share-busy="groupingShareFlow.isBusy.value"
          :grouping-share-status-label="groupingShareFlow.statusLabel.value"
          :grouping-share-error-message="groupingShareFlow.errorMessage.value"
          :grouping-share-revoking-id="groupingShareFlow.revokingShareId.value"
          :grouping-shares="groupingShareFlow.shares.value"
          :seating-export-busy="seatingExportFlow.isBusy.value"
          :seating-export-error-message="seatingExportFlow.errorMessage.value"
          :seating-share-busy="seatingShareFlow.isBusy.value"
          :seating-share-status-label="seatingShareFlow.statusLabel.value"
          :seating-share-error-message="seatingShareFlow.errorMessage.value"
          :seating-share-revoking-id="seatingShareFlow.revokingShareId.value"
          :seating-shares="seatingShareFlow.shares.value"
          @exit-app="void exitPublicPlanner()"
          @create-roster="guestController.openRosterCreate"
          @edit-roster="guestController.openSelectedRosterEdit"
          @delete-current-roster="guestController.openSelectedRosterDelete"
          @select-roster="void guestController.selectWorkspaceRoster($event)"
          @create-template="guestController.openTemplateCreate"
          @select-template="void guestController.selectWorkspaceTemplate($event)"
          @edit-current-template="guestController.openOverviewTemplateEdit"
          @delete-current-template="guestController.openSelectedTemplateDelete"
          @open-grouping="void guestController.openGroupingWorkspace()"
          @open-seating="void guestController.openSeatingWorkspace($event.templateId)"
          @open-rules="void guestController.openRulesWorkspace()"
          @prepare-overview-distribution="void prepareOverviewDistributionScope($event)"
          @export-overview-grouping-default="void startOverviewDefaultGroupingExport()"
          @export-overview-grouping-option="void startOverviewGroupingExportOption($event)"
          @share-overview-grouping-link="void startOverviewGroupingShareLink()"
          @copy-overview-grouping-share="void groupingShareFlow.copyShareLink($event)"
          @revoke-overview-grouping-share="void groupingShareFlow.revokePublicShare($event)"
          @export-overview-seating-default="void startOverviewDefaultSeatingExport()"
          @export-overview-seating-option="void startOverviewSeatingExportOption($event)"
          @share-overview-seating-link="void startOverviewSeatingShareLink()"
          @copy-overview-seating-share="void seatingShareFlow.copyShareLink($event)"
          @revoke-overview-seating-share="void seatingShareFlow.revokePublicShare($event)"
        />

        <ClassroomPlannerGuestWorkspaceShell
          v-else
          key="guest-planner"
          class="flex-1 min-h-0"
          :available-rosters="guestController.availableRosters.value"
          :available-templates="guestController.availableTemplates.value"
          :selected-roster-id="guestController.selectedRosterId.value"
          :selected-template-id="guestController.selectedTemplateId.value"
          :initial-view="guestController.plannerInitialView.value"
          :grouping-export-busy="groupingExportFlow.isBusy.value"
          :grouping-export-status-label="groupingExportFlow.statusLabel.value"
          :grouping-export-error-message="groupingExportFlow.errorMessage.value"
          :grouping-share-busy="groupingShareFlow.isBusy.value"
          :grouping-share-status-label="groupingShareFlow.statusLabel.value"
          :grouping-share-error-message="groupingShareFlow.errorMessage.value"
          :grouping-revoking-share-id="groupingShareFlow.revokingShareId.value"
          :grouping-shares="groupingShareFlow.shares.value"
          :seating-export-busy="seatingExportFlow.isBusy.value"
          :seating-export-status-label="seatingExportFlow.statusLabel.value"
          :seating-export-error-message="seatingExportFlow.errorMessage.value"
          :seating-share-busy="seatingShareFlow.isBusy.value"
          :seating-share-status-label="seatingShareFlow.statusLabel.value"
          :seating-share-error-message="seatingShareFlow.errorMessage.value"
          :seating-revoking-share-id="seatingShareFlow.revokingShareId.value"
          :seating-shares="seatingShareFlow.shares.value"
          @change-grouping-roster="void guestController.changeGroupingRoster($event)"
          @change-grouping-template="void guestController.changeGroupingTemplate($event)"
          @change-seating-template="void guestController.changeSeatingTemplate($event)"
          @new-grouping-draft="void guestController.startNewGroupingDraft()"
          @new-seating-draft="void guestController.startNewSeatingDraft($event)"
          @edit-roster="guestController.openSelectedRosterEdit"
          @export-grouping-default="void groupingExportFlow.startDefaultExport()"
          @export-grouping-option="void groupingExportFlow.startExport($event)"
          @share-grouping-link="void groupingShareFlow.startShare()"
          @copy-grouping-share="void groupingShareFlow.copyShareLink($event)"
          @revoke-grouping-share="void groupingShareFlow.revokePublicShare($event)"
          @export-seating-default="void seatingExportFlow.startDefaultExport()"
          @export-seating-option="void seatingExportFlow.startExport($event)"
          @share-seating-link="void seatingShareFlow.startShare()"
          @copy-seating-share="void seatingShareFlow.copyShareLink($event)"
          @revoke-seating-share="void seatingShareFlow.revokePublicShare($event)"
          @edit-current-template="guestController.openOverviewTemplateEdit"
          @select-workspace-mode="void guestController.selectPlannerWorkspaceMode($event)"
          @exit-app="void exitPublicPlanner()"
        />
      </Transition>
    </div>

    <CreateRosterModal
      v-if="guestController.isRosterModalOpen.value"
      :roster="guestController.activeRosterModal.value"
      :delete-confirmation="guestController.activeRosterModal.value ? guestRosterDeleteConfirmation(guestController.activeRosterModal.value.name) : null"
      :import-preview-api-path="guestController.rosterImportPreviewApiPath"
      :save-roster="guestController.saveRoster"
      :delete-roster="guestController.deleteRoster"
      @close="guestController.closeRosterModal"
      @saved="guestController.applySavedRoster"
      @deleted="guestController.applyDeletedRoster"
    />

    <CreateRoomTemplateModal
      v-if="guestController.isTemplateModalOpen.value"
      :template="guestController.activeTemplateModal.value"
      :delete-confirmation="guestController.activeTemplateModal.value ? guestTemplateDeleteConfirmation(guestController.activeTemplateModal.value.name) : null"
      :save-template="guestController.saveTemplate"
      :delete-template="guestController.deleteTemplate"
      @close="guestController.closeTemplateModal"
      @saved="guestController.applySavedTemplate"
      @deleted="guestController.applyDeletedTemplate"
    />

    <PlannerConfirmationDialog
      v-if="guestController.overviewDeleteRosterTarget.value"
      v-bind="guestRosterDeleteConfirmation(guestController.overviewDeleteRosterTarget.value.name)"
      :error-message="guestController.overviewDeleteRosterError.value"
      :is-submitting="guestController.isDeletingOverviewRoster.value"
      @cancel="guestController.closeOverviewRosterDelete"
      @confirm="void guestController.confirmOverviewRosterDelete()"
      @dismiss-error="guestController.overviewDeleteRosterError.value = null"
    />

    <PlannerConfirmationDialog
      v-if="guestController.overviewDeleteTemplateTarget.value"
      v-bind="guestTemplateDeleteConfirmation(guestController.overviewDeleteTemplateTarget.value.name)"
      :error-message="guestController.overviewDeleteTemplateError.value"
      :is-submitting="guestController.isDeletingOverviewTemplate.value"
      @cancel="guestController.closeOverviewTemplateDelete"
      @confirm="void guestController.confirmOverviewTemplateDelete()"
      @dismiss-error="guestController.overviewDeleteTemplateError.value = null"
    />
  </div>
</template>

<style scoped>
.public-guest-authoring-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: var(--huleedu-space-2);
}

.public-guest-authoring-action {
  width: 100%;
}

@media (min-width: 640px) {
  .public-guest-authoring-actions {
    flex-direction: row;
  }

  .public-guest-authoring-action {
    width: 10.5rem;
  }
}
</style>
