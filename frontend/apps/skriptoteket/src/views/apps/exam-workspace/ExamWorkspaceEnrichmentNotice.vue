<script setup lang="ts">
/**
 * Exam workspace enrichment notice.
 *
 * Domain purpose:
 *   The one notice row under the workspace header for AI answer-key
 *   suggestions: the current enrichment message, or the failed lost-job
 *   lookup with its `Försök igen` retry. A failed lookup is a failed
 *   command, not a content load, so it renders as a failure SystemMessage;
 *   the waits render as loading lines. It renders nothing while neither
 *   a message nor a lookup error is set.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView` where it already shows notices; the
 *     styling follows the view's notice pattern.
 *   - The enrichment session (`useExamWorkspaceEnrichment`) owns the message,
 *     the lookup error and the retry; this is presentation only.
 */

import { computed } from "vue";

import { SystemMessage, UiLoadingLine } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import type { useExamWorkspaceEnrichment } from "./useExamWorkspaceEnrichment";

const props = defineProps<{
  /** The enrichment session whose message, lookup error and retry this shows. */
  enrichment: ReturnType<typeof useExamWorkspaceEnrichment>;
}>();

const { message: lookupKey, dismiss: dismissLookup } = useDismissibleMessage(
  () => props.enrichment.enrichmentLookupError.value,
);

/** The waits render as loading lines without their ellipsis. */
const waitLabel = computed(() => {
  if (props.enrichment.enrichmentLookupError.value) {
    return null;
  }
  const state = props.enrichment.enrichmentStatus.value?.state;
  if (state === "queued") {
    return "Facitförslagen väntar på tur";
  }
  if (state === "running") {
    return "Facitförslagen tas fram";
  }
  return null;
});

const doneSource = computed(() => {
  if (props.enrichment.enrichmentLookupError.value || waitLabel.value) {
    return null;
  }
  return props.enrichment.enrichmentMessage.value;
});
const { message: doneKey, dismiss: dismissDone } = useDismissibleMessage(() => doneSource.value);

/** A failed or refused suggestion run keeps the failure tone; outcomes stay informational. */
const doneTone = computed(() => {
  const state = props.enrichment.enrichmentStatus.value?.state;
  return state === "failed" || state === "not_eligible" ? "failure" : "info";
});
</script>

<template>
  <div
    v-if="lookupKey || waitLabel || doneKey"
    class="ws__bar"
    data-test="exam-workspace-enrichment"
  >
    <SystemMessage
      v-if="lookupKey"
      :model-value="lookupKey"
      tone="failure"
      action-label="Försök igen"
      dismissible
      @action="props.enrichment.retryEnrichmentLookup"
      @dismiss="dismissLookup"
    >
      <span data-test="exam-workspace-enrichment-lookup-error">{{ lookupKey }}</span>
    </SystemMessage>
    <UiLoadingLine
      v-else-if="waitLabel"
      :label="waitLabel"
      data-test="exam-workspace-enrichment-message"
    />
    <SystemMessage
      v-else-if="doneKey"
      :model-value="doneKey"
      :tone="doneTone"
      dismissible
      @dismiss="dismissDone"
    >
      <span data-test="exam-workspace-enrichment-message">{{ doneKey }}</span>
    </SystemMessage>
  </div>
</template>
