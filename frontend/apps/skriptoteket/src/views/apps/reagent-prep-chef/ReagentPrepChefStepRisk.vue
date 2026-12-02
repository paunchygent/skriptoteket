<script setup lang="ts">
import { computed } from "vue";

import {
  SystemMessage,
  UiDenseActionButton,
  UiGlyph,
  UiLoadFailed,
  UiLoadingLine,
  UiSaveStatus,
  type UiSaveStatusKind,
} from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import type {
  ReagentPrepChefRiskAssessmentResult,
  ReagentPrepChefRiskContext,
  RiskOverrideDraft,
} from "./types";

type Props = {
  riskDraft: ReagentPrepChefRiskAssessmentResult["draft"] | null;
  riskWarnings: string[];
  isRiskLoading: boolean;
  isRiskSaving: boolean;
  riskSaveErrorMessage: string | null;
  riskConflictMessage?: string | null;
  isRiskExporting: boolean;
  isSavingRiskPdfToVault: boolean;
  lastSavedRiskPdfVaultRef: string | null;
  riskErrorMessage: string | null;
  missingRiskContextMessage: string | null;
  canExportRisk: boolean;
};

const props = defineProps<Props>();
const riskContext = defineModel<ReagentPrepChefRiskContext>("riskContext", { required: true });
const riskOverrides = defineModel<Record<string, RiskOverrideDraft>>("riskOverrides", {
  required: true,
});

const { message: riskWarningsKey, dismiss: dismissRiskWarnings } = useDismissibleMessage(
  () => props.riskWarnings.join("\n"),
);
const { message: missingRiskContext, dismiss: dismissMissingRiskContext } =
  useDismissibleMessage(() => props.missingRiskContextMessage);
const riskMeasuresDraft = defineModel<Record<string, string>>("riskMeasuresDraft", {
  required: true,
});
const riskActionErrorMessage = defineModel<string | null>("riskActionErrorMessage", {
  default: null,
});

const riskSaveKind = computed<UiSaveStatusKind>(() => {
  if (props.isRiskSaving) return "saving";
  if (props.riskConflictMessage) return "conflict";
  if (props.riskSaveErrorMessage) return "failed";
  if (props.riskDraft) return "saved";
  return "none";
});

const emit = defineEmits<{
  (event: "refresh"): void;
  (event: "retrySave"): void;
  (event: "openSds"): void;
  (event: "updateMeasures", riskId: string): void;
  (event: "back"): void;
  (event: "export"): void;
  (event: "save"): void;
}>();
</script>

<template>
  <section class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel">
    <div class="p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-field-gap">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1">
          <h2 class="text-section-title text-navy">Riskbedömning</h2>
          <p class="text-supporting text-navy/60">
            Utkastet bygger på beräkningen och appens säkerhetsdata. Bekräfta checklistan innan export.
          </p>
        </div>
        <UiDenseActionButton
          label="Uppdatera"
          busy-label="Uppdaterar…"
          :busy="props.isRiskLoading"
          :disabled="props.isRiskLoading"
          reserve-busy-slot
          @click="emit('refresh')"
        />
      </div>

      <UiSaveStatus
        :kind="riskSaveKind"
        :conflict-message="props.riskConflictMessage ?? undefined"
        @reload="emit('refresh')"
        @retry="emit('retrySave')"
      />

      <UiLoadingLine
        v-if="props.isRiskLoading"
        label="Laddar riskutkast"
      />

      <UiLoadFailed
        v-else-if="props.riskErrorMessage"
        :message="props.riskErrorMessage ?? ''"
        @retry="emit('refresh')"
      />

      <template v-else-if="props.riskDraft">
        <SystemMessage
          v-model="riskActionErrorMessage"
          tone="failure"
        />

        <SystemMessage
          v-if="riskWarningsKey"
          tone="warning"
          class="space-y-1"
          dismissible
          @dismiss="dismissRiskWarnings"
        >
          <p class="text-nested-title">Varningar</p>
          <ul class="list-disc pl-5 space-y-1">
            <li
              v-for="warning in props.riskWarnings"
              :key="warning"
            >
              {{ warning }}
            </li>
          </ul>
        </SystemMessage>

        <div class="flex flex-wrap items-center gap-2 text-supporting text-navy/70">
          <button
            v-if="props.riskDraft.sds.markdown_available"
            type="button"
            class="btn-ghost"
            @click="emit('openSds')"
          >
            Öppna SDS
          </button>
          <span v-else>SDS saknas offline.</span>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <div class="space-y-3">
            <h3 class="text-nested-title text-navy">Lokal kontext</h3>
            <div class="grid gap-3">
              <div class="space-y-1">
                <label class="text-field-label text-navy">Omfattning</label>
                <textarea
                  v-model="riskContext.scope"
                  rows="3"
                  class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                />
              </div>
              <div class="space-y-1">
                <label class="text-field-label text-navy">Plats</label>
                <input
                  v-model="riskContext.location"
                  type="text"
                  class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                >
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="space-y-1">
                  <label class="text-field-label text-navy">Deltagare</label>
                  <input
                    v-model="riskContext.participants"
                    type="text"
                    class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                  >
                </div>
                <div class="space-y-1">
                  <label class="text-field-label text-navy">Ansvarig/Approver</label>
                  <input
                    v-model="riskContext.approver"
                    type="text"
                    class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                  >
                </div>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="space-y-1">
                  <label class="text-field-label text-navy">Datum</label>
                  <input
                    v-model="riskContext.assessment_date"
                    type="date"
                    class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                  >
                </div>
                <div class="space-y-1">
                  <label class="text-field-label text-navy">Nästa översyn</label>
                  <input
                    v-model="riskContext.next_review_date"
                    type="date"
                    class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                  >
                </div>
              </div>
              <div class="space-y-1">
                <label class="text-field-label text-navy">Lokala rutiner</label>
                <textarea
                  v-model="riskContext.local_routines"
                  rows="2"
                  class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
                />
              </div>
            </div>
          </div>

          <div class="space-y-3">
            <h3 class="text-nested-title text-navy">Säkerhetsdata</h3>
            <div class="p-3 rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-canvas space-y-1 text-supporting text-navy/80">
              <p v-if="props.riskDraft.sheet.safety.level === 'unknown'">
                {{ props.riskDraft.sheet.safety.message || "Konsultera SDS innan användning." }}
              </p>
              <template v-else>
                <p>H-koder: {{ props.riskDraft.sheet.safety.hazard_codes?.join(", ") || "—" }}</p>
                <p>PPE: {{ props.riskDraft.sheet.safety.ppe?.join(", ") || "—" }}</p>
                <p>Avfall: {{ props.riskDraft.sheet.safety.disposal || "—" }}</p>
              </template>
            </div>
          </div>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-nested-title text-navy">Risker</h3>
            <span
              v-if="props.riskDraft.requires_confirmation"
              class="text-helper text-warning"
            >
              Bekräfta alla risker innan export.
            </span>
          </div>

          <div
            v-for="risk in props.riskDraft.risks"
            :key="risk.id"
            class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel p-3 space-y-3"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1">
                <p class="text-nested-title text-navy">{{ risk.title }}</p>
                <p
                  v-if="risk.description"
                  class="text-helper text-navy/60"
                >
                  {{ risk.description }}
                </p>
              </div>
            </div>

            <p
              v-if="risk.hazard_codes?.length"
              class="text-helper text-navy/60"
            >
              H-koder: {{ risk.hazard_codes.join(", ") }}
            </p>

            <label class="flex items-center gap-2 text-field-label text-navy/70">
              <input
                v-model="riskOverrides[risk.id].confirmed"
                type="checkbox"
                class="h-4 w-4 border border-navy/20 accent-action"
              >
              Bekräfta
            </label>

            <div class="space-y-1">
              <label class="text-field-label text-navy">Åtgärder (en per rad)</label>
              <textarea
                v-model="riskMeasuresDraft[risk.id]"
                rows="3"
                class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-2 py-2 text-navy"
                @input="emit('updateMeasures', risk.id)"
              />
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-workbench-control-gap pt-2">
          <button
            type="button"
            class="btn-ghost"
            @click="emit('back')"
          >
            <UiGlyph
              meaning="back"
              class="size-(--huleedu-workbench-icon-size)"
            />
            Tillbaka
          </button>
          <UiDenseActionButton
            label="Exportera underlag (PDF)"
            busy-label="Exporterar…"
            tone="primary"
            :busy="props.isRiskExporting"
            :disabled="props.isRiskExporting || !props.canExportRisk"
            reserve-busy-slot
            @click="emit('export')"
          />
          <UiDenseActionButton
            label="Spara i Mina filer"
            busy-label="Sparar…"
            :busy="props.isSavingRiskPdfToVault"
            :disabled="props.isSavingRiskPdfToVault || !props.canExportRisk"
            reserve-busy-slot
            @click="emit('save')"
          />
        </div>

        <SystemMessage
          :model-value="missingRiskContext"
          tone="warning"
          dismissible
          @dismiss="dismissMissingRiskContext"
        />

        <p
          v-if="props.lastSavedRiskPdfVaultRef"
          class="text-helper text-navy/60"
        >
          Sparad i Mina filer.
          <RouterLink
            to="/vault"
            class="underline hover:text-action"
          >
            Öppna Mina filer
          </RouterLink>
        </p>
      </template>
    </div>
  </section>
</template>
