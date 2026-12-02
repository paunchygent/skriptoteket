<script setup lang="ts">
/**
 * Exam workspace import status block.
 *
 * Domain purpose:
 *   Show the one import or conversion in flight in the Öppna drawer. This
 *   component holds only the mapping from the exam conversion state to the
 *   shared feedback components: the upload wait is a `UiLoadingLine`, a
 *   running conversion is a `UiProgressPanel` with the named phases and the
 *   received-questions bar, a conversion whose status poll failed is a
 *   `UiLoadFailed` with the existing retry, and a settled import failure is
 *   a dismissible `SystemMessage` with the guidance the teacher acts on.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceOpenDrawer`, which owns the import intents;
 *     the retry is reported back as an event.
 */

import { computed } from "vue";

import type { ExamWorkspaceConversionStatus as ConversionStatusState } from "../../../api/examWorkspace";
import { SystemMessage, UiLoadFailed, UiLoadingLine, UiProgressPanel } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import { CONVERSION_PHASE_COPY } from "./examWorkspaceConversionStatusPoll";

const props = defineProps<{
  message: string;
  /** Time in the current phase as m:ss; null when no phase is known (the slot stays). */
  elapsed: string | null;
  error: string | null;
  progress: { received: number; total: number } | null;
  isConverting: boolean;
  /** The import request is pending: the file is on its way and no status exists yet. */
  isImporting: boolean;
  /** The conversion's current phase; null while no status names one. */
  phase: ConversionStatusState["phase"];
}>();

const emit = defineEmits<{ retry: [] }>();

/** The conversion failed while its status poll kept running: the retry polls again now. */
const showRetry = computed(() => props.isConverting && props.error !== null);
/** The upload wait names no phase: it has no steps. */
const showUploadWait = computed(() => !props.isConverting && props.isImporting);

/** A settled import failure, until the teacher closes it; a new failure shows again. */
const { message: failureNotice, dismiss: dismissFailure } = useDismissibleMessage(() =>
  showRetry.value || showUploadWait.value || props.isConverting ? null : props.message,
);

const PHASE_ORDER = Object.keys(CONVERSION_PHASE_COPY) as (keyof typeof CONVERSION_PHASE_COPY)[];
const steps = computed(() => Object.values(CONVERSION_PHASE_COPY));
const currentStep = computed(() =>
  props.phase === null ? null : PHASE_ORDER.indexOf(props.phase),
);

/** The received-questions bar, only while converting with a known count. */
const upload = computed(() =>
  props.progress === null
    ? null
    : {
        label: "AI-svar mottagna",
        value: props.progress.received,
        max: props.progress.total,
        caption: `AI-svar mottagna för ${props.progress.received} av ${props.progress.total} frågor.`,
        ...(props.elapsed === null ? {} : { meta: props.elapsed }),
      },
);
</script>

<template>
  <UiLoadFailed
    v-if="showRetry"
    :message="error ?? message"
    data-test="exam-workspace-conversion-status"
    @retry="emit('retry')"
  />
  <UiLoadingLine
    v-else-if="showUploadWait"
    :label="message"
    data-test="exam-workspace-conversion-status"
  />
  <UiProgressPanel
    v-else-if="isConverting"
    title="Provet konverteras"
    :steps="steps"
    :current-step="currentStep"
    :upload="upload"
    data-test="exam-workspace-conversion-status"
  />
  <SystemMessage
    v-else-if="failureNotice"
    :model-value="failureNotice"
    tone="failure"
    data-test="exam-workspace-conversion-status"
    @dismiss="dismissFailure"
  >
    {{ failureNotice }}
  </SystemMessage>
</template>
