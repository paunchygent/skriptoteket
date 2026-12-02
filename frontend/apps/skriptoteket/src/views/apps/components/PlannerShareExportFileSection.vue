<script setup lang="ts">
/**
 * File export section for Klassrumskartan share/export surfaces.
 *
 * Relationships:
 * - rendered by `PlannerShareExportPanel` beside link management
 * - translates selected visual file options into export intents for the parent
 */

import { computed } from "vue";

import { SystemMessage, UiDenseSpinner } from "../../../components/ui";
import { UiGlyph } from "../../../components/ui/shared";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import type {
  PlannerExportFileOption,
  PlannerExportOptionValue,
} from "./plannerShareExportActions";

const props = defineProps<{
  fileOptions: PlannerExportFileOption[];
  exportBusy?: boolean;
  exportErrorMessage?: string | null;
  fileOptionTestIdPrefix: string;
  visualVariant?: "default" | "desktop-overview";
}>();

const { message: dismissibleExportErrorMessage, dismiss: dismissExportErrorMessage } =
  useDismissibleMessage(() => props.exportErrorMessage);

const emit = defineEmits<{
  (e: "export-default"): void;
  (e: "export-option", option: PlannerExportOptionValue): void;
}>();

const defaultFileOption = computed(() => {
  return props.fileOptions.find((option) => option.isDefault) ?? props.fileOptions[0] ?? null;
});

function selectFileOption(option: PlannerExportFileOption): void {
  if (props.exportBusy) {
    return;
  }
  if (option.id === defaultFileOption.value?.id) {
    emit("export-default");
    return;
  }
  emit("export-option", option.option);
}

function fileTypeLabel(option: PlannerExportFileOption): string {
  if (option.option === "xlsx") {
    return "XLSX";
  }
  if (option.option === "a3_landscape" || option.option === "a4_landscape") {
    return "PDF";
  }
  return option.option.includes("pdf") ? "PDF" : "FIL";
}
</script>

<template>
  <section
    v-if="fileOptions.length > 0"
    class="px-4 py-3 md:px-4"
    aria-labelledby="planner-share-export-files-heading"
  >
    <div class="mb-2">
      <h3
        id="planner-share-export-files-heading"
        class="text-caps-label-dense uppercase text-navy/65"
      >
        Filer
      </h3>
    </div>

    <SystemMessage
      :model-value="dismissibleExportErrorMessage"
      tone="failure"
      dismissible
      data-test="planner-export-error"
      @dismiss="dismissExportErrorMessage"
    />

    <div class="grid gap-1.5">
      <button
        v-for="option in fileOptions"
        :key="option.id"
        type="button"
        :class="[
          'planner-share-export-file-option grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-workbench-control border border-navy/20 bg-canvas/40 px-2.5 text-left text-navy transition-colors hover:border-action/45 hover:bg-action/5 disabled:cursor-not-allowed disabled:opacity-55',
          visualVariant === 'desktop-overview' ? '' : 'h-10',
        ]"
        :disabled="exportBusy"
        :data-test="`${fileOptionTestIdPrefix}-${option.id}`"
        :aria-busy="exportBusy && option.id === defaultFileOption?.id ? 'true' : undefined"
        @click="selectFileOption(option)"
      >
        <template v-if="visualVariant === 'desktop-overview'">
          <UiGlyph
            v-if="option.option === 'xlsx'"
            meaning="spreadsheet-file"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.25"
          />
          <UiGlyph
            v-else-if="option.option === 'a3_landscape' || option.option === 'a4_landscape'"
            meaning="document"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.25"
          />
          <UiGlyph
            v-else
            meaning="document"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.25"
          />
        </template>
        <template v-else>
          <UiDenseSpinner
            v-if="exportBusy && option.id === defaultFileOption?.id"
            :size="12"
          />
          <UiGlyph
            v-else
            meaning="download"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.5"
          />
        </template>
        <span class="truncate text-workbench-control">
          {{ option.label }}
        </span>
        <template v-if="visualVariant === 'desktop-overview'">
          <UiDenseSpinner
            v-if="exportBusy && option.id === defaultFileOption?.id"
            :size="12"
          />
          <UiGlyph
            v-else
            meaning="download"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.5"
          />
        </template>
        <span
          v-else-if="option.isDefault"
          class="text-caps-label-dense uppercase text-navy/50"
        >
          Standard
        </span>
        <span
          v-else
          class="text-caps-label-dense uppercase text-navy/45"
        >
          {{ fileTypeLabel(option) }}
        </span>
      </button>
    </div>
  </section>
</template>
