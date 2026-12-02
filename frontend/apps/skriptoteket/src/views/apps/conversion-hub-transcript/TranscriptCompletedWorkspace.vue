<script setup lang="ts">
/**
 * Transcript completed workspace.
 *
 * Domain purpose:
 *   Render the autosaved transcript reading surface plus speaker/export
 *   inspector after canonical transcript JSON exists.
 *
 * Relationships:
 *   - Used by `TranscriptWorkspaceShell` for the successful transcript state.
 *   - Delegates selected-format export actions to `TranscriptFormatterExportPanel`.
 */

import { computed } from "vue";

import { UiLoadingLine, UiSaveStatus, type UiSaveStatusKind } from "../../../components/ui";

import type {
  ConversionHubTranscriptFormatterArtifactRef,
  ConversionHubTranscriptFormatterExportStatus,
} from "../../../api/conversionHubTranscriptFormatterExports";
import type { ConversionHubTranscriptSpeakerOverlayEntry } from "../../../api/conversionHubTranscriptSaves";
import type { TranscriptJson } from "../../../api/sirConvertGateway";
import TranscriptFormatterExportPanel from "./TranscriptFormatterExportPanel.vue";
import type { FormatterArtifactActionStates } from "./transcriptFormatterArtifactActions";
import { speakerOverlayEntriesCoverTranscript } from "./transcriptSpeakerOverlayCoverage";

type TranscriptFormatterRequestedArtifact =
  ConversionHubTranscriptFormatterArtifactRef["requested_artifact"];

const props = defineProps<{
  canEditSpeakerOverlays: boolean;
  canRequestFormatterExport: boolean;
  canRetryTranscriptSave: boolean;
  formatterArtifactActionStates: FormatterArtifactActionStates;
  formatterExportArtifacts: readonly ConversionHubTranscriptFormatterArtifactRef[];
  formatterExportErrorMessage: string | null;
  formatterExportStatus: ConversionHubTranscriptFormatterExportStatus;
  saveErrorMessage: string | null;
  saveStatus: "idle" | "saving" | "saved" | "failed";
  speakerOverlayEntries: readonly ConversionHubTranscriptSpeakerOverlayEntry[];
  speakerOverlayErrorMessage: string | null;
  speakerOverlayStatus: "idle" | "loading" | "saving" | "saved" | "failed";
  transcript: TranscriptJson;
}>();

const emit = defineEmits<{
  downloadFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
  retryTranscriptSave: [];
  saveFormatterArtifact: [requestedArtifact: TranscriptFormatterRequestedArtifact];
  speakerOverlayChanged: [label: string, displayName: string];
  speakerOverlayRetry: [];
}>();

const transcriptSaveKind = computed<UiSaveStatusKind>(() =>
  props.saveStatus === "idle" ? "none" : props.saveStatus,
);
const transcriptSaveLabels = computed(() => ({
  saved: "Sparat automatiskt",
  failedMessage:
    props.saveErrorMessage ?? "Transkriptet kunde inte sparas. Försök igen.",
}));
const speakerOverlaySaveKind = computed<UiSaveStatusKind>(() => {
  if (props.speakerOverlayStatus === "saving") return "saving";
  if (props.speakerOverlayStatus === "saved") return "saved";
  if (props.speakerOverlayStatus === "failed") return "failed";
  return "none";
});
const speakerOverlaySaveLabels = computed(() => ({
  saving: "Sparar namn",
  saved: "Namnen är sparade",
  failedMessage:
    props.speakerOverlayErrorMessage ?? "Namnen kunde inte sparas. Försök igen.",
}));
const speakerOverlayHint = computed(() =>
  speakerOverlayEntriesCoverTranscript(props.transcript.segments, props.speakerOverlayEntries)
    ? "Namnen sparas automatiskt."
    : "Fyll i namn för alla talare. Namn sparas automatiskt.",
);

function speakerLabels(transcript: TranscriptJson): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const segment of transcript.segments) {
    if (!seen.has(segment.speakerLabel)) {
      seen.add(segment.speakerLabel);
      labels.push(segment.speakerLabel);
    }
  }
  return labels;
}

function speakerOverlayValue(
  entries: readonly ConversionHubTranscriptSpeakerOverlayEntry[],
  label: string,
): string {
  return (
    entries.find((entry) => entry.canonical_speaker_label === label)?.display_name ?? ""
  );
}

function speakerDisplayName(
  entries: readonly ConversionHubTranscriptSpeakerOverlayEntry[],
  label: string,
): string {
  return speakerOverlayValue(entries, label).trim() || label;
}

function speakerInitial(
  entries: readonly ConversionHubTranscriptSpeakerOverlayEntry[],
  label: string,
): string {
  const displayName = speakerDisplayName(entries, label).trim();
  return (displayName[0] ?? label[0] ?? "?").toLocaleUpperCase("sv-SE");
}

function formatTimestamp(seconds: number): string {
  const rounded = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(rounded / 60);
  const remainingSeconds = String(rounded % 60).padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function handleSpeakerOverlayInput(label: string, event: Event): void {
  const input = event.target as HTMLInputElement;
  emit("speakerOverlayChanged", label, input.value);
}
</script>

<template>
  <div
    class="@container flex min-h-0 w-full flex-1 overflow-hidden bg-canvas"
    data-test="transcript-result-surface"
  >
    <div
      class="grid min-h-0 w-full flex-1 gap-0 @min-[56rem]:grid-cols-[minmax(0,1fr)_minmax(18rem,21rem)]"
      data-test="transcript-result-grid"
    >
      <section
        class="flex min-h-0 min-w-0 flex-col border border-navy/20 bg-panel"
        data-test="transcript-complete-workspace"
        aria-labelledby="transcript-complete-title"
      >
        <header class="shrink-0 border-b border-navy/15 px-4 py-4">
          <UiSaveStatus
            :kind="transcriptSaveKind"
            :labels="transcriptSaveLabels"
            :action-disabled="!canRetryTranscriptSave"
            data-test="transcript-save-state"
            @retry="emit('retryTranscriptSave')"
          />
          <h3
            id="transcript-complete-title"
            class="mt-3 text-nested-title text-navy"
          >
            Transkript
          </h3>
        </header>

        <ol class="grid min-h-0 flex-1 gap-0 overflow-auto divide-y divide-navy/15">
          <li
            v-for="segment in transcript.segments"
            :key="segment.id"
            class="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 px-4 py-4"
          >
            <span
              class="grid h-7 w-7 place-items-center bg-action text-workbench-control text-canvas"
              aria-hidden="true"
            >
              {{ speakerInitial(speakerOverlayEntries, segment.speakerLabel) }}
            </span>
            <span class="min-w-0">
              <span class="mb-2 flex flex-wrap items-baseline gap-2">
                <span class="text-list-item-title text-navy">
                  {{ speakerDisplayName(speakerOverlayEntries, segment.speakerLabel) }}
                </span>
                <span class="text-helper text-navy/55">
                  {{ formatTimestamp(segment.startSeconds) }}
                </span>
              </span>
              <span class="block text-reading-phone text-navy md:text-reading">
                {{ segment.text }}
              </span>
            </span>
          </li>
        </ol>
      </section>

      <aside
        class="grid min-h-0 min-w-0 content-start gap-5 border-x border-b border-navy/20 bg-panel-muted p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop @min-[56rem]:border-l-0 @min-[56rem]:border-t"
        data-test="transcript-inspector"
        aria-label="Talare och export"
      >
        <h3 class="text-nested-title text-navy">
          Talare och export
        </h3>

        <section
          v-if="canEditSpeakerOverlays && speakerLabels(transcript).length > 0"
          class="grid gap-3 border-t border-navy/15 pt-4"
          data-test="transcript-speaker-overlays"
        >
          <div class="grid gap-2">
            <label
              v-for="label in speakerLabels(transcript)"
              :key="label"
              class="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-2"
            >
              <span
                class="grid h-7 w-7 place-items-center bg-action text-workbench-control text-canvas"
                aria-hidden="true"
              >
                {{ speakerInitial(speakerOverlayEntries, label) }}
              </span>
              <input
                class="h-9 min-w-0 border border-navy/25 bg-panel px-3 text-control-value text-navy outline-none transition focus:border-action"
                type="text"
                maxlength="120"
                :aria-label="`Namn för ${label}`"
                :value="speakerOverlayValue(speakerOverlayEntries, label)"
                :placeholder="label"
                :data-test="`transcript-speaker-name-${label}`"
                @input="handleSpeakerOverlayInput(label, $event)"
              >
            </label>
          </div>
          <div
            class="min-w-0"
            data-test="transcript-speaker-overlay-state"
          >
            <UiLoadingLine
              v-if="speakerOverlayStatus === 'loading'"
              label="Hämtar namn"
            />
            <UiSaveStatus
              v-else-if="speakerOverlayStatus !== 'idle'"
              :kind="speakerOverlaySaveKind"
              :labels="speakerOverlaySaveLabels"
              :action-disabled="speakerOverlayStatus === 'saving'"
              @retry="emit('speakerOverlayRetry')"
            />
            <p
              v-else
              class="min-w-0 text-helper text-navy/65"
            >
              {{ speakerOverlayHint }}
            </p>
          </div>
        </section>

        <TranscriptFormatterExportPanel
          v-if="saveStatus === 'saved'"
          :action-states="formatterArtifactActionStates"
          :artifacts="formatterExportArtifacts"
          :can-request="canRequestFormatterExport"
          :error-message="formatterExportErrorMessage"
          :status="formatterExportStatus"
          @download-formatter-artifact="emit('downloadFormatterArtifact', $event)"
          @save-formatter-artifact="emit('saveFormatterArtifact', $event)"
        />
      </aside>
    </div>
  </div>
</template>
