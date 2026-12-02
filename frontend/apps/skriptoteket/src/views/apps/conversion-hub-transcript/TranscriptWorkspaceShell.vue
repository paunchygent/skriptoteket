<script setup lang="ts">
/**
 * Transcript workspace shell.
 *
 * Domain purpose:
 *   Render the transcript lane's dominant work surface: idle drop zone,
 *   progress, recoverable failure, cancel state, and parsed JSON preview.
 *
 * Relationships:
 *   - Rendered by `ConversionHubTranscriptHost`.
 *   - Receives runtime state from `useTranscriptGatewayRuntime`.
 */

import { computed } from "vue";

import { SystemMessage, UiLoadFailed, UiProgressPanel } from "../../../components/ui";
import { UiGlyph } from "../../../components/ui/shared";

import type {
  ConversionHubTranscriptFormatterArtifactRef,
  ConversionHubTranscriptFormatterExportStatus,
} from "../../../api/conversionHubTranscriptFormatterExports";
import type { ConversionHubTranscriptSpeakerOverlayEntry } from "../../../api/conversionHubTranscriptSaves";
import type { SirConvertTranscriptJob, TranscriptJson } from "../../../api/sirConvertGateway";
import type {
  TranscriptAbortState,
  TranscriptRuntimeStatus,
  TranscriptUploadState,
} from "./useTranscriptGatewayRuntime";
import type { TranscriptSourceFileSelection } from "./useTranscriptSourceFile";
import TranscriptCompletedWorkspace from "./TranscriptCompletedWorkspace.vue";
import type { FormatterArtifactActionStates } from "./transcriptFormatterArtifactActions";
import {
  TRANSCRIPT_PROGRESS_STEPS,
  transcriptProgressStepIndex,
  transcriptProgressUpload,
} from "./transcriptProgressDisplay";

type TranscriptFormatterRequestedArtifact =
  ConversionHubTranscriptFormatterArtifactRef["requested_artifact"];

const props = withDefaults(defineProps<{
  abortState: TranscriptAbortState;
  canSaveTranscript: boolean;
  currentJob: SirConvertTranscriptJob | null;
  errorMessage: string | null;
  runtimeStatus: TranscriptRuntimeStatus;
  saveErrorMessage: string | null;
  saveStatus: "idle" | "saving" | "saved" | "failed";
  selectedTranscriptFile: TranscriptSourceFileSelection | null;
  canEditSpeakerOverlays: boolean;
  canRequestFormatterExport?: boolean;
  formatterArtifactActionStates?: FormatterArtifactActionStates;
  formatterExportArtifacts?: readonly ConversionHubTranscriptFormatterArtifactRef[];
  formatterExportErrorMessage?: string | null;
  formatterExportStatus?: ConversionHubTranscriptFormatterExportStatus;
  speakerOverlayEntries: readonly ConversionHubTranscriptSpeakerOverlayEntry[];
  speakerOverlayErrorMessage: string | null;
  speakerOverlayStatus: "idle" | "loading" | "saving" | "saved" | "failed";
  transcript: TranscriptJson | null;
  transcriptFileError: string | null;
  uploadState?: TranscriptUploadState;
}>(), {
  canRequestFormatterExport: false,
  formatterArtifactActionStates: () => ({}),
  formatterExportArtifacts: () => [],
  formatterExportErrorMessage: null,
  formatterExportStatus: "not_requested",
  uploadState: () => ({
    loadedBytes: 0,
    percentComplete: null,
    status: "idle",
    totalBytes: null,
  }),
});

const emit = defineEmits<{
  downloadFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
  filesDropped: [files: File[]];
  retry: [];
  saveTranscript: [];
  saveFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
  speakerOverlayChanged: [label: string, displayName: string];
  speakerOverlayRetry: [];
  transcriptFileSelected: [file: File];
}>();

const progressCurrentStep = computed(() => transcriptProgressStepIndex(props.currentJob));
const progressUpload = computed(() =>
  transcriptProgressUpload(props.currentJob, props.uploadState),
);

function firstFile(fileList: FileList | null): File | null {
  const [file] = Array.from(fileList ?? []);
  return file ?? null;
}

function handleFileInput(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = firstFile(input.files);
  if (file) emit("transcriptFileSelected", file);
  input.value = "";
}

function handleDrop(event: DragEvent): void {
  event.preventDefault();
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length > 0) emit("filesDropped", files);
}
</script>

<template>
  <section
    class="flex h-full min-h-[26rem] min-w-0 flex-col bg-panel"
    aria-labelledby="transcript-workspace-title"
    data-test="transcript-workspace-shell"
  >
    <header class="px-4 py-4">
      <h2
        id="transcript-workspace-title"
        class="text-section-title text-navy"
      >
        <template v-if="runtimeStatus === 'succeeded'">Transkriptet är klart</template>
        <template v-else-if="runtimeStatus === 'running'">Transkribering pågår</template>
        <template v-else-if="runtimeStatus === 'canceled'">Transkriberingen avbröts</template>
        <template v-else-if="selectedTranscriptFile">Inspelningen är vald</template>
        <template v-else>Välj inspelning för att börja</template>
      </h2>
      <p class="mt-1 text-supporting text-navy/70">
        <template v-if="runtimeStatus === 'succeeded'">
          Transkriptet sparas automatiskt och kan användas direkt.
        </template>
        <template v-else-if="runtimeStatus === 'running'">
          Sidan uppdateras när nästa steg är klart.
        </template>
        <template v-else-if="runtimeStatus === 'canceled'">
          {{ abortState.message ?? "Transkriberingen är avbruten." }}
        </template>
        <template v-else>
          Ladda upp en ljudfil eller en video som du vill ha transkriberad.
        </template>
      </p>
    </header>

    <div class="flex min-h-0 flex-1 px-4 pb-4">
      <div
        v-if="runtimeStatus === 'running'"
        class="grid min-h-0 w-full flex-1 place-items-center bg-canvas px-4 py-6"
        data-test="transcript-running-surface"
      >
        <UiProgressPanel
          title="Vi skapar ditt transkript"
          subtitle="Transkriptet visas här när arbetet är klart."
          :steps="[...TRANSCRIPT_PROGRESS_STEPS]"
          :current-step="progressCurrentStep"
          :upload="progressUpload"
        >
          <SystemMessage
            v-if="abortState.message"
            tone="warning"
            role="status"
            aria-live="polite"
            :dismissible="false"
            data-test="transcript-abort-state"
          >
            {{ abortState.message }}
          </SystemMessage>
        </UiProgressPanel>
      </div>

      <UiLoadFailed
        v-else-if="runtimeStatus === 'failed'"
        :message="errorMessage ?? 'Det gick inte att skapa transkriptet. Försök igen.'"
        data-test="transcript-failed-surface"
        @retry="emit('retry')"
      />

      <div
        v-else-if="runtimeStatus === 'canceled'"
        class="grid min-h-0 w-full flex-1 place-items-center border border-dashed border-navy/35 bg-canvas px-6 py-6 text-center"
        data-test="transcript-canceled-surface"
      >
        <p class="text-supporting text-navy">
          {{ abortState.message ?? "Transkriberingen är avbruten." }}
        </p>
      </div>

      <TranscriptCompletedWorkspace
        v-else-if="runtimeStatus === 'succeeded' && transcript"
        :can-edit-speaker-overlays="canEditSpeakerOverlays"
        :can-request-formatter-export="canRequestFormatterExport"
        :can-retry-transcript-save="canSaveTranscript"
        :formatter-artifact-action-states="formatterArtifactActionStates"
        :formatter-export-artifacts="formatterExportArtifacts"
        :formatter-export-error-message="formatterExportErrorMessage"
        :formatter-export-status="formatterExportStatus"
        :save-error-message="saveErrorMessage"
        :save-status="saveStatus"
        :speaker-overlay-entries="speakerOverlayEntries"
        :speaker-overlay-error-message="speakerOverlayErrorMessage"
        :speaker-overlay-status="speakerOverlayStatus"
        :transcript="transcript"
        @download-formatter-artifact="emit('downloadFormatterArtifact', $event)"
        @retry-transcript-save="emit('saveTranscript')"
        @save-formatter-artifact="emit('saveFormatterArtifact', $event)"
        @speaker-overlay-changed="
          (label, displayName) => emit('speakerOverlayChanged', label, displayName)
        "
        @speaker-overlay-retry="emit('speakerOverlayRetry')"
      />

      <label
        v-else
        class="grid min-h-0 w-full flex-1 border border-dashed border-navy/45 bg-canvas px-6 py-6"
        :class="transcriptFileError ? 'border-error bg-error/5' : undefined"
        data-test="transcript-source-drop-zone"
        @dragover.prevent
        @drop="handleDrop"
      >
        <input
          class="sr-only"
          type="file"
          accept=".wav,.mp3,.m4a,.aac,.flac,.ogg,.opus,.webm,.aiff,.mp4,.mov,.mkv"
          data-test="transcript-workspace-file-input"
          @change="handleFileInput"
        >
        <div class="flex h-full min-w-0 items-center justify-center gap-4">
          <span
            class="grid h-12 w-12 shrink-0 place-items-center border border-navy/25 bg-panel"
            aria-hidden="true"
          >
            <UiGlyph
              v-if="selectedTranscriptFile"
              meaning="audio-file"
              class="h-6 w-6 text-navy"
            />
            <UiGlyph
              v-else
              meaning="upload"
              class="h-6 w-6 text-action"
            />
          </span>
          <div class="min-w-0">
            <p class="text-nested-title text-navy">
              {{ selectedTranscriptFile?.name ?? "Välj inspelning" }}
            </p>
            <p
              v-if="selectedTranscriptFile"
              class="mt-2 text-helper text-navy/70"
            >
              {{ selectedTranscriptFile.sizeLabel }}
            </p>
            <p
              v-else-if="transcriptFileError"
              class="mt-2 text-helper text-error"
            >
              {{ transcriptFileError }}
            </p>
            <p
              v-else
              class="mt-2 text-helper text-navy/70"
            >
              Ljud eller video med ljud kan dras hit.
            </p>
          </div>
        </div>
      </label>
    </div>
  </section>
</template>
