<script setup lang="ts">
/**
 * Tool run result panel.
 *
 * Purpose:
 *   Render run outputs, follow-up actions, and artifact download links while
 *   keeping protected artifact downloads on the configured HuleEdu API edge.
 *
 * Relationships:
 *   - `api/client.ts` resolves protected API URLs for production.
 *   - `UiActionForm` and `UiOutputRenderer` render server-provided UI payloads.
 */

import { computed } from "vue";

import { resolveProtectedApiUrl } from "../../api/client";
import type { components } from "../../api/openapi";
import type { FileRefInfo } from "../../composables/tools/fileRefHelpers";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { UiActionForm } from "../ui-actions";
import { UiOutputRenderer } from "../ui-outputs";
import { SystemMessage, UiDenseStatusPill } from "../ui";

type RunStatus = components["schemas"]["RunStatus"];
type UiOutput = NonNullable<components["schemas"]["UiPayloadV2"]["outputs"]>[number];
type UiFormAction = components["schemas"]["UiFormAction"];
type ArtifactEntry = components["schemas"]["ArtifactEntry"];
type RunArtifact = components["schemas"]["RunArtifact"];

/**
 * Minimal run details required by this component.
 * Accepts both RunDetails (from interactive tools) and EditorRunDetails (from editor).
 */
type RunDetailsBase = {
  run_id: string;
  status: RunStatus;
  error_summary?: string | null;
  ui_payload?: {
    outputs?: UiOutput[];
    next_actions?: UiFormAction[];
  } | null;
  artifacts?: (ArtifactEntry | RunArtifact)[];
};

type SubmitPayload = {
  actionId: string;
  input: Record<string, components["schemas"]["JsonValue"]>;
  fileRefsByField?: Record<string, string[]>;
};

const props = defineProps<{
  run: RunDetailsBase;
  idBase: string;
  isSubmittingAction: boolean;
  canSubmitActions: boolean;
  actionErrorMessage: string | null;
  availableFileRefs?: FileRefInfo[];
}>();

const emit = defineEmits<{
  (e: "submit-action", payload: SubmitPayload): void;
}>();

function statusLabel(status: RunStatus): string {
  const labels: Record<RunStatus, string> = {
    queued: "Köad",
    running: "Pågår",
    succeeded: "Lyckades",
    failed: "Misslyckades",
    timed_out: "Tidsgräns",
    cancelled: "Avbruten",
  };
  return labels[status];
}

const outputs = computed<UiOutput[]>(() => props.run.ui_payload?.outputs ?? []);
const nextActions = computed<UiFormAction[]>(() => props.run.ui_payload?.next_actions ?? []);
const artifacts = computed(() => props.run.artifacts ?? []);

const { message: errorSummaryKey, dismiss: dismissErrorSummary } = useDismissibleMessage(
  () => props.run.error_summary ?? null,
);
const { message: actionError, dismiss: dismissActionError } = useDismissibleMessage(
  () => props.actionErrorMessage,
);

function onSubmitAction(payload: SubmitPayload): void {
  emit("submit-action", payload);
}
</script>

<template>
  <div class="space-y-section-gap">
    <div class="flex items-center gap-3 text-supporting text-navy/70">
      <UiDenseStatusPill :label="statusLabel(run.status)" />
      <span class="font-mono text-helper text-navy/50">{{ run.run_id }}</span>
    </div>

    <SystemMessage
      v-if="errorSummaryKey"
      tone="failure"
      dismissible
      @dismiss="dismissErrorSummary"
    >
      <p class="text-nested-title">Ett fel uppstod</p>
      <pre class="mt-2 whitespace-pre-wrap font-mono text-helper">{{ run.error_summary }}</pre>
    </SystemMessage>

    <div
      v-if="outputs.length > 0"
      class="space-y-3"
    >
      <h2 class="text-section-title uppercase text-navy/70">
        Resultat
      </h2>
      <UiOutputRenderer
        v-for="(output, index) in outputs"
        :key="index"
        :output="output"
      />
    </div>

    <div
      v-if="nextActions.length > 0"
      class="space-y-3"
    >
      <h2 class="text-section-title uppercase text-navy/70">
        Fortsätt
      </h2>

      <SystemMessage
        :model-value="actionError"
        tone="failure"
        dismissible
        @dismiss="dismissActionError"
      />

      <UiActionForm
        v-for="action in nextActions"
        :key="action.action_id"
        :action="action"
        :id-base="idBase"
        :disabled="isSubmittingAction || !canSubmitActions"
        :available-file-refs="availableFileRefs"
        @submit="onSubmitAction"
      />

      <p
        v-if="!canSubmitActions && !actionErrorMessage"
        class="text-helper text-navy/60"
      >
        Sessionen är inte redo än. Uppdatera och försök igen.
      </p>
    </div>

    <div
      v-if="artifacts.length > 0"
      class="space-y-2"
    >
      <h2 class="text-section-title uppercase text-navy/70">
        Filer
      </h2>

      <ul class="space-y-2">
        <li
          v-for="a in artifacts"
          :key="a.artifact_id"
          class="p-4 border border-navy bg-panel flex items-center justify-between gap-4"
        >
          <div class="min-w-0">
            <a
              :href="resolveProtectedApiUrl(a.download_url)"
              class="underline text-action hover:text-navy break-all"
              download
            >{{ a.path }}</a>
            <div class="text-helper text-navy/60">
              {{ a.bytes }} byte
            </div>
          </div>
          <span class="font-mono text-helper text-navy/50">{{ a.artifact_id }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
