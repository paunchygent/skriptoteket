<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";

import { apiGet, isApiError } from "../../api/client";
import VaultPickerModal from "../../components/vault/VaultPickerModal.vue";
import { SystemMessage, UiDenseActionButton, UiGlyph, UiLoadFailed, UiLoadingLine } from "../../components/ui";
import { useToast } from "../../composables/useToast";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { useReagentPrepChefDefaults } from "../../composables/reagentPrepChef/useReagentPrepChefDefaults";
import { useReagentPrepChefForm } from "../../composables/reagentPrepChef/useReagentPrepChefForm";
import { useReagentPrepChefPrep } from "../../composables/reagentPrepChef/useReagentPrepChefPrep";
import { useReagentPrepChefRisk } from "../../composables/reagentPrepChef/useReagentPrepChefRisk";
import ReagentPrepChefStepClass from "./reagent-prep-chef/ReagentPrepChefStepClass.vue";
import ReagentPrepChefStepReagent from "./reagent-prep-chef/ReagentPrepChefStepReagent.vue";
import ReagentPrepChefStepResult from "./reagent-prep-chef/ReagentPrepChefStepResult.vue";
import ReagentPrepChefStepRisk from "./reagent-prep-chef/ReagentPrepChefStepRisk.vue";
import ReagentPrepChefStepSource from "./reagent-prep-chef/ReagentPrepChefStepSource.vue";
import ReagentPrepChefSdsModal from "./reagent-prep-chef/ReagentPrepChefSdsModal.vue";
import ReagentPrepChefSettingsPopover from "./reagent-prep-chef/ReagentPrepChefSettingsPopover.vue";

import type {
  AppDetailResponse,
  ReagentPrepChefChemicalOption,
  ReagentPrepChefChemicalsResult,
  StepId,
} from "./reagent-prep-chef/types";

const route = useRoute();
const toast = useToast();

const appId = computed(() => {
  const param = route.params.appId;
  return typeof param === "string" ? param : "";
});

const apiPrefix = computed(() => `/api/v1/apps/${encodeURIComponent(appId.value)}`);

const app = ref<AppDetailResponse | null>(null);
const chemicals = ref<ReagentPrepChefChemicalOption[]>([]);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);
const actionErrorMessage = ref<string | null>(null);
const step = ref<StepId>("reagent");

const { message: safetyNoticeKey, dismiss: dismissSafetyNotice } = useDismissibleMessage(
  () => "reagent-prep-chef-safety-notice",
);

const {
  form,
  selectedChemicalKey,
  chemicalQuery,
  chemicalSearchIsActive,
  chemicalSearchResults,
  derivedGroups,
  derivedTotalVolumeMl,
  fieldErrors,
  canCalculate,
  applyDefaults,
  buildRequestPayload,
  loadDraft,
  saveDraft,
  clearDraft,
  resetForm,
  resetSelection,
  selectChemicalFromSearch,
} = useReagentPrepChefForm(chemicals);

const prerequisiteErrors = computed(() => [
  ...(!form.chemicalFormula.trim() ? ["Ange en kemisk formel i steget Ämne."] : []),
  ...[
    fieldErrors.value.studentCount,
    fieldErrors.value.studentsPerGroup,
    fieldErrors.value.volPerGroupMl,
    fieldErrors.value.safetyFactor,
  ].filter((message): message is string => message !== null),
]);

const {
  prep,
  isCalculating,
  isExporting,
  isSavingPdfToVault,
  lastSavedPdfVaultRef,
  instructions,
  warnings,
  safety,
  safetyPpe,
  canExport,
  currentPrepPayload,
  calculate,
  exportPdf,
  savePdfToVault,
  resetPrep,
} = useReagentPrepChefPrep({
  apiPrefix,
  form,
  canCalculate,
  buildRequestPayload,
  actionErrorMessage,
});

const {
  defaults,
  isDefaultsLoading,
  isDefaultsSaving,
  isSavingDefaultsToVault,
  lastSavedDefaultsVaultRef,
  isLoadingDefaultsFromVault,
  isDefaultsVaultPickerOpen,
  defaultsVaultPickerDraft,
  fetchDefaults,
  saveDefaults,
  clearDefaults,
  saveDefaultsToVault,
  openDefaultsVaultPicker,
  closeDefaultsVaultPicker,
  onDefaultsVaultPickerConfirm,
} = useReagentPrepChefDefaults({
  apiPrefix,
  canCalculate,
  buildRequestPayload,
  applyDefaults,
  actionErrorMessage,
});

const {
  riskDraft,
  riskWarnings,
  isRiskLoading,
  isRiskSaving,
  riskSaveErrorMessage,
  riskActionErrorMessage,
  riskConflictMessage,
  isRiskExporting,
  isSavingRiskPdfToVault,
  lastSavedRiskPdfVaultRef,
  riskErrorMessage,
  riskContext,
  riskOverrides,
  riskMeasuresDraft,
  missingRiskContextMessage,
  canExportRisk,
  loadRiskDraft,
  saveRiskDraft,
  updateRiskMeasures,
  exportRiskPdf,
  saveRiskPdfToVault,
  openSds,
  closeSds,
  isSdsModalOpen,
  isSdsLoading,
  sdsDocument,
  resetRiskState,
} = useReagentPrepChefRisk({
  apiPrefix,
  prep,
  currentPrepPayload,
});

const sdsModalTitle = computed(() => {
  const ref = sdsDocument.value?.sds_ref;
  return ref ? `SDS: ${ref}` : "SDS";
});

const sdsPdfUrl = computed(() => {
  const ref = sdsDocument.value?.sds_ref;
  if (!ref || !sdsDocument.value?.pdf_available) return null;
  return `${apiPrefix.value}/sds/${encodeURIComponent(ref)}`;
});

function loadDefaultsIntoForm(): void {
  const preset = defaults.value?.defaults ?? null;
  if (!preset) {
    toast.info("Inga standardinställningar sparade än.");
    return;
  }
  applyDefaults(preset);
  toast.success("Standardinställningar laddade.");
}

async function fetchApp(): Promise<void> {
  app.value = await apiGet<AppDetailResponse>(
    `/api/v1/apps/${encodeURIComponent(appId.value)}`,
  );
}

async function fetchChemicals(): Promise<void> {
  const response = await apiGet<ReagentPrepChefChemicalsResult>(`${apiPrefix.value}/chemicals`);
  chemicals.value = response.chemicals ?? [];
}

async function load(): Promise<void> {
  if (!appId.value) {
    errorMessage.value = "Saknar app-id i länken.";
    isLoading.value = false;
    return;
  }

  isLoading.value = true;
  errorMessage.value = null;
  actionErrorMessage.value = null;
  app.value = null;
  chemicals.value = [];
  resetPrep();
  resetRiskState();

  try {
    await fetchApp();
  } catch (error: unknown) {
    if (isApiError(error)) {
      errorMessage.value = error.message;
    } else if (error instanceof Error) {
      errorMessage.value = error.message;
    } else {
      errorMessage.value = "Det gick inte att ladda appen.";
    }
    isLoading.value = false;
    return;
  }

  try {
    await fetchChemicals();
  } catch (error: unknown) {
    errorMessage.value = isApiError(error) ? error.message : "Det gick inte att ladda kemilistan.";
  }

  try {
    await fetchDefaults();
  } catch {
    // Defaults are optional; ignore load failures.
  } finally {
    isLoading.value = false;
  }
}

watch(appId, () => {
  void load();
});

watch(step, (next) => {
  saveDraft();
  if (next === "risk" && prep.value) {
    void loadRiskDraft();
  }
});

async function handleCalculate(): Promise<void> {
  const ok = await calculate();
  if (!ok) return;
  resetRiskState();
  step.value = "result";
}

function resetAll(): void {
  resetPrep();
  resetRiskState();
  resetSelection();
  resetForm();
  step.value = "reagent";
  actionErrorMessage.value = null;
  lastSavedPdfVaultRef.value = null;
  lastSavedRiskPdfVaultRef.value = null;
  lastSavedDefaultsVaultRef.value = null;
  clearDraft();
}

function goTo(nextStep: StepId): void {
  step.value = nextStep;
}

onMounted(() => {
  loadDraft();
  void load();
});
</script>

<template>
  <div class="max-w-[52rem] space-y-6">
    <div class="flex items-center gap-3 text-supporting text-navy/70">
      <RouterLink
        to="/browse"
        class="inline-flex items-center gap-2 underline hover:text-action"
      >
        <UiGlyph
          meaning="back"
          class="size-(--huleedu-navigation-icon-size)"
        />
        Tillbaka till katalog
      </RouterLink>
      <span class="px-2 py-1 rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel uppercase text-workbench-control">
        Kurerad app
      </span>

      <ReagentPrepChefSettingsPopover
        :can-calculate="canCalculate"
        :is-defaults-saving="isDefaultsSaving"
        :is-defaults-loading="isDefaultsLoading"
        :defaults="defaults"
        :is-saving-defaults-to-vault="isSavingDefaultsToVault"
        :is-loading-defaults-from-vault="isLoadingDefaultsFromVault"
        :last-saved-defaults-vault-ref="lastSavedDefaultsVaultRef"
        @save-defaults="saveDefaults"
        @load-defaults="loadDefaultsIntoForm"
        @clear-defaults="clearDefaults"
        @save-defaults-to-vault="saveDefaultsToVault"
        @open-defaults-vault-picker="openDefaultsVaultPicker"
      />
    </div>

    <header class="space-y-2">
      <h1 class="page-title">{{ app?.title ?? (isLoading ? "Laddar..." : "Reagensberedning") }}</h1>
      <p
        v-if="app?.summary"
        class="page-description"
      >
        {{ app.summary }}
      </p>
    </header>

    <UiLoadingLine
      v-if="isLoading"
      label="Laddar appen"
    />

    <UiLoadFailed
      v-else-if="errorMessage"
      :message="errorMessage"
      @retry="load"
    />

    <template v-else>
      <SystemMessage
        v-if="safetyNoticeKey"
        class="space-y-2"
        dismissible
        @dismiss="dismissSafetyNotice"
      >
        <p class="text-nested-title">Säkerhet</p>
        <p>
          Den här appen ger endast råd för ämnen i listan. Om ämnet saknas: konsultera alltid SDS och lokala rutiner.
        </p>
      </SystemMessage>

      <nav class="flex flex-wrap gap-2 text-supporting">
        <UiDenseActionButton
          label="1. Ämne"
          :active="step === 'reagent'"
          :aria-current="step === 'reagent' ? 'step' : undefined"
          @click="goTo('reagent')"
        />
        <UiDenseActionButton
          label="2. Klass"
          :active="step === 'class'"
          :aria-current="step === 'class' ? 'step' : undefined"
          @click="goTo('class')"
        />
        <UiDenseActionButton
          label="3. Källa"
          :active="step === 'source'"
          :aria-current="step === 'source' ? 'step' : undefined"
          @click="goTo('source')"
        />
        <UiDenseActionButton
          label="4. Resultat"
          :active="step === 'result'"
          :aria-current="step === 'result' ? 'step' : undefined"
          :disabled="prep === null"
          @click="goTo('result')"
        />
        <UiDenseActionButton
          label="5. Riskbedömning"
          :active="step === 'risk'"
          :aria-current="step === 'risk' ? 'step' : undefined"
          :disabled="prep === null"
          @click="goTo('risk')"
        />
      </nav>

      <ReagentPrepChefStepReagent
        v-if="step === 'reagent'"
        v-model:form="form"
        v-model:selected-chemical-key="selectedChemicalKey"
        v-model:chemical-query="chemicalQuery"
        :chemicals="chemicals"
        :chemical-search-is-active="chemicalSearchIsActive"
        :chemical-search-results="chemicalSearchResults"
        @select-chemical="selectChemicalFromSearch"
        @next="goTo('class')"
      />

      <ReagentPrepChefStepClass
        v-else-if="step === 'class'"
        v-model:form="form"
        :derived-groups="derivedGroups"
        :derived-total-volume-ml="derivedTotalVolumeMl"
        :field-errors="fieldErrors"
        @back="goTo('reagent')"
        @next="goTo('source')"
      />

      <ReagentPrepChefStepSource
        v-else-if="step === 'source'"
        v-model:form="form"
        :is-calculating="isCalculating"
        :is-exporting="isExporting"
        :can-calculate="canCalculate"
        :field-errors="fieldErrors"
        :prerequisite-errors="prerequisiteErrors"
        :action-error-message="actionErrorMessage"
        @back="goTo('class')"
        @calculate="handleCalculate"
        @reset="resetAll"
      />

      <ReagentPrepChefStepResult
        v-else-if="step === 'result' && prep"
        :prep="prep"
        :instructions="instructions"
        :warnings="warnings"
        :safety="safety"
        :safety-ppe="safetyPpe"
        :is-exporting="isExporting"
        :is-saving-pdf-to-vault="isSavingPdfToVault"
        :can-export="canExport"
        :last-saved-pdf-vault-ref="lastSavedPdfVaultRef"
        :action-error-message="actionErrorMessage"
        @back="goTo('source')"
        @export="exportPdf"
        @save="savePdfToVault"
        @reset="resetAll"
      />

      <ReagentPrepChefStepRisk
        v-else-if="step === 'risk'"
        v-model:risk-context="riskContext"
        v-model:risk-overrides="riskOverrides"
        v-model:risk-measures-draft="riskMeasuresDraft"
        v-model:risk-action-error-message="riskActionErrorMessage"
        :risk-draft="riskDraft"
        :risk-warnings="riskWarnings"
        :is-risk-loading="isRiskLoading"
        :is-risk-saving="isRiskSaving"
        :is-risk-exporting="isRiskExporting"
        :is-saving-risk-pdf-to-vault="isSavingRiskPdfToVault"
        :last-saved-risk-pdf-vault-ref="lastSavedRiskPdfVaultRef"
        :risk-error-message="riskErrorMessage"
        :risk-save-error-message="riskSaveErrorMessage"
        :risk-conflict-message="riskConflictMessage"
        :missing-risk-context-message="missingRiskContextMessage"
        :can-export-risk="canExportRisk"
        @refresh="loadRiskDraft"
        @retry-save="saveRiskDraft"
        @open-sds="openSds"
        @update-measures="updateRiskMeasures"
        @back="goTo('result')"
        @export="exportRiskPdf"
        @save="saveRiskPdfToVault"
      />
    </template>

    <VaultPickerModal
      :is-open="isDefaultsVaultPickerOpen"
      title="Välj inställningsfil från Mina filer"
      :selected-refs="defaultsVaultPickerDraft"
      :max-selected="1"
      confirm-label="Ladda"
      :is-read-only="isLoadingDefaultsFromVault"
      @close="closeDefaultsVaultPicker"
      @confirm="onDefaultsVaultPickerConfirm"
    />

    <ReagentPrepChefSdsModal
      :is-open="isSdsModalOpen"
      :is-loading="isSdsLoading"
      :title="sdsModalTitle"
      :provider="sdsDocument?.provider ?? null"
      :revision="sdsDocument?.revision ?? null"
      :markdown="sdsDocument?.markdown ?? null"
      :pdf-url="sdsPdfUrl"
      @close="closeSds"
    />
  </div>
</template>
