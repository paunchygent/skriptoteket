<script setup lang="ts">
/**
 * Transcript formatter export panel.
 *
 * Domain purpose:
 *   Render a single selected-format export control for saved transcript
 *   formatter artifacts without letting the browser own producer work.
 *
 * Relationships:
 *   - Used by `TranscriptCompletedWorkspace` after a transcript is autosaved.
 *   - Emits selected format intent to `ConversionHubTranscriptHost`.
 */

import { computed, ref } from "vue";

import { UiGlyph } from "../../../components/ui/shared";
import { SystemMessage, UiLoadingLine } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";

import type {
  ConversionHubTranscriptFormatterArtifactRef,
  ConversionHubTranscriptFormatterExportStatus,
} from "../../../api/conversionHubTranscriptFormatterExports";
import {
  formatterArtifactActionState,
  type FormatterArtifactActionStates,
} from "./transcriptFormatterArtifactActions";
import { UiSegmentedToggle } from "../../../components/ui";

type TranscriptFormatterRequestedArtifact =
  ConversionHubTranscriptFormatterArtifactRef["requested_artifact"];

const FORMAT_OPTIONS: readonly TranscriptFormatterRequestedArtifact[] = [
  "txt",
  "md",
  "vtt",
  "srt",
];

const props = defineProps<{
  actionStates: FormatterArtifactActionStates;
  artifacts: readonly ConversionHubTranscriptFormatterArtifactRef[];
  canRequest: boolean;
  errorMessage: string | null;
  status: ConversionHubTranscriptFormatterExportStatus;
}>();

const emit = defineEmits<{
  downloadFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
  saveFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
}>();

const selectedFormat = ref<TranscriptFormatterRequestedArtifact>("txt");

const selectedArtifact = computed(() =>
  props.artifacts.find((artifact) => artifact.requested_artifact === selectedFormat.value) ?? null,
);
const selectedActionState = computed(() =>
  selectedArtifact.value
    ? formatterArtifactActionState(props.actionStates, selectedArtifact.value.artifact_key)
    : null,
);
const selectedActionRunning = computed(
  () =>
    selectedActionState.value?.download === "running" ||
    selectedActionState.value?.save === "running",
);
const selectedActionEnabled = computed(
  () => !selectedActionRunning.value && (props.canRequest || selectedArtifact.value !== null),
);

function formatLabel(format: TranscriptFormatterRequestedArtifact): string {
  switch (format) {
    case "txt":
      return "TXT";
    case "md":
      return "MD";
    case "vtt":
      return "VTT";
    case "srt":
      return "SRT";
  }
}

function waitingLabel(): string | null {
  if (selectedActionState.value?.download === "running") return "Hämtar filen";
  if (selectedActionState.value?.save === "running") return "Sparar i Mina filer";
  if (props.status === "running") return "Skapar filer";
  if (props.status === "pending") return "Filerna är köade";
  return null;
}

function failureMessage(): string | null {
  if (selectedActionState.value?.download === "failed") return "Det gick inte att hämta filen.";
  if (selectedActionState.value?.save === "failed") return "Det gick inte att spara filen.";
  if (props.status === "failed") {
    return props.errorMessage ?? "Filerna kunde inte skapas. Försök igen.";
  }
  return null;
}

/** The failed command's message until the teacher closes it; a new failure shows again. */
const { message: failureNotice, dismiss: dismissFailure } = useDismissibleMessage(() => failureMessage());

function stateMessage(): string {
  if (selectedActionState.value?.save === "succeeded") {
    return selectedActionState.value.savedFilename
      ? `Sparad i Mina filer: ${selectedActionState.value.savedFilename}.`
      : "Sparad i Mina filer.";
  }
  if (selectedActionState.value?.download === "succeeded") return "Fil hämtad.";
  if (props.status === "succeeded") return "Filer är klara.";
  if (props.canRequest) return "Välj format och använd en av åtgärderna.";
  return "Fyll i namn för alla talare innan filer kan skapas.";
}
</script>

<template>
  <section
    class="grid min-w-0 gap-3 border-t border-navy/15 pt-4"
    aria-label="Exportera transkript"
  >
    <UiSegmentedToggle
      :model-value="selectedFormat"
      :options="FORMAT_OPTIONS.map((format) => ({
        value: format,
        label: formatLabel(format),
        dataTest: `transcript-format-option-${format}`,
      }))"
      aria-label="Välj format"
      variant="subrail"
      width="full"
      :columns="4"
      data-test="transcript-format-selector"
      @update:model-value="selectedFormat = $event as TranscriptFormatterRequestedArtifact"
    />

    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-workbench-control-gap">
      <button
        type="button"
        class="btn-ghost"
        :disabled="!selectedActionEnabled"
        data-test="transcript-download-selected-format"
        @click="emit('downloadFormatterArtifact', selectedFormat)"
      >
        <UiGlyph
          meaning="download"
          class="size-(--huleedu-workbench-icon-size)"
          aria-hidden="true"
        />
        <span class="truncate">Ladda ner</span>
      </button>
      <button
        type="button"
        class="btn-ghost"
        :disabled="!selectedActionEnabled"
        data-test="transcript-save-selected-format"
        @click="emit('saveFormatterArtifact', selectedFormat)"
      >
        <UiGlyph
          meaning="save-to-files"
          class="size-(--huleedu-workbench-icon-size)"
          aria-hidden="true"
        />
        <span class="truncate">Mina filer</span>
      </button>
    </div>

    <div
      class="min-h-[2rem]"
      data-test="transcript-formatter-export-state"
      aria-live="polite"
    >
      <UiLoadingLine
        v-if="waitingLabel()"
        :label="waitingLabel() ?? ''"
      />
      <SystemMessage
        v-else-if="failureNotice"
        :model-value="failureNotice"
        tone="failure"
        data-test="transcript-formatter-export-failure"
        @dismiss="dismissFailure"
      >
        {{ failureNotice }}
      </SystemMessage>
      <p
        v-else
        class="text-helper text-navy/65"
      >
        {{ stateMessage() }}
      </p>
    </div>
  </section>
</template>
