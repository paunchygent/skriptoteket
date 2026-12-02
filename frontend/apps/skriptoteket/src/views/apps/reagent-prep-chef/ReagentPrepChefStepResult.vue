<script setup lang="ts">
import { SystemMessage, UiDenseActionButton, UiGlyph } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import type { ReagentPrepChefPrepSheet } from "./types";

type Props = {
  prep: ReagentPrepChefPrepSheet;
  instructions: string[];
  warnings: string[];
  safety: ReagentPrepChefPrepSheet["safety"] | null;
  safetyPpe: string[];
  isExporting: boolean;
  isSavingPdfToVault: boolean;
  canExport: boolean;
  lastSavedPdfVaultRef: string | null;
  actionErrorMessage: string | null;
};

const props = defineProps<Props>();

const { message: warningsKey, dismiss: dismissWarnings } = useDismissibleMessage(
  () => props.warnings.join("\n"),
);
const { message: actionError, dismiss: dismissActionError } = useDismissibleMessage(
  () => props.actionErrorMessage,
);

const emit = defineEmits<{
  (event: "back"): void;
  (event: "export"): void;
  (event: "save"): void;
  (event: "reset"): void;
}>();
</script>

<template>
  <section class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel">
    <div class="p-4 space-y-4">
      <h2 class="text-section-title text-navy">Resultat</h2>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="space-y-1 text-supporting">
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-navy/60">Formel</span>
            <span class="font-mono text-navy">{{ props.prep.chemistry.formula_clean }}</span>
          </div>
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-navy/60">Molmassa</span>
            <span class="text-navy">{{ props.prep.chemistry.molar_mass_g_mol }} g/mol</span>
          </div>
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-navy/60">Totalvolym</span>
            <span class="text-navy">{{ props.prep.logistics.total_volume_ml }} ml</span>
          </div>
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-navy/60">Grupper</span>
            <span class="text-navy">{{ props.prep.logistics.total_groups }}</span>
          </div>
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-navy/60">Mängd substans</span>
            <span class="text-navy">{{ props.prep.chemistry.moles_required }} mol</span>
          </div>
          <div
            v-if="props.prep.chemistry.mass_g"
            class="flex items-baseline justify-between gap-3"
          >
            <span class="text-navy/60">Massa</span>
            <span class="text-navy">{{ props.prep.chemistry.mass_g }} g</span>
          </div>
          <template v-if="props.prep.chemistry.stock_volume_ml">
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-navy/60">Stockvolym</span>
              <span class="text-navy">{{ props.prep.chemistry.stock_volume_ml }} ml</span>
            </div>
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-navy/60">Spädningsvatten</span>
              <span class="text-navy">{{ props.prep.chemistry.diluent_volume_ml }} ml</span>
            </div>
          </template>
        </div>

        <div class="space-y-3 text-supporting">
          <div
            v-if="props.instructions.length > 0"
            class="space-y-2"
          >
            <p class="text-nested-title text-navy">Steg</p>
            <ol class="list-decimal pl-5 space-y-1">
              <li
                v-for="(item, index) in props.instructions"
                :key="index"
                class="text-navy"
              >
                {{ item }}
              </li>
            </ol>
          </div>

          <SystemMessage
            v-if="warningsKey"
            tone="warning"
            class="space-y-1"
            dismissible
            @dismiss="dismissWarnings"
          >
            <p class="text-nested-title">Varningar</p>
            <ul class="list-disc pl-5 space-y-1">
              <li
                v-for="(warning, index) in props.warnings"
                :key="index"
              >
                {{ warning }}
              </li>
            </ul>
          </SystemMessage>
        </div>
      </div>

      <div
        v-if="props.safety"
        class="p-3 rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-canvas space-y-2 text-supporting"
      >
        <p class="text-nested-title text-navy">Säkerhet</p>
        <p
          v-if="props.safety.level === 'unknown'"
          class="text-warning"
        >
          {{ props.safety.message ?? "Okänt ämne: konsultera SDS innan användning." }}
        </p>
        <div
          v-else
          class="space-y-1"
        >
          <p
            v-if="props.safety.display_name"
            class="text-navy"
          >
            {{ props.safety.display_name }}
          </p>
          <p
            v-if="props.safetyPpe.length > 0"
            class="text-navy/80"
          >
            PPE: {{ props.safetyPpe.join(", ") }}
          </p>
          <p
            v-if="props.safety.disposal"
            class="text-navy/80"
          >
            Avfall: {{ props.safety.disposal }}
          </p>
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
          Ändra indata
        </button>

        <UiDenseActionButton
          label="Exportera PDF"
          busy-label="Exporterar…"
          tone="primary"
          :busy="props.isExporting"
          :disabled="props.isExporting || !props.canExport"
          reserve-busy-slot
          @click="emit('export')"
        />

        <UiDenseActionButton
          label="Spara i Mina filer"
          busy-label="Sparar…"
          :busy="props.isSavingPdfToVault"
          :disabled="props.isSavingPdfToVault || !props.canExport"
          reserve-busy-slot
          @click="emit('save')"
        />

        <button
          type="button"
          class="btn-ghost"
          :disabled="props.isExporting || props.isSavingPdfToVault"
          @click="emit('reset')"
        >
          Nollställ
        </button>
      </div>

      <p
        v-if="props.lastSavedPdfVaultRef"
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

      <SystemMessage
        :model-value="actionError"
        tone="failure"
        class="whitespace-pre-wrap"
        dismissible
        @dismiss="dismissActionError"
      />
    </div>
  </section>
</template>
