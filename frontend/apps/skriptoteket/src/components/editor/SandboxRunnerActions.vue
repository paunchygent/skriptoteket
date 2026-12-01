<script setup lang="ts">
import { computed, ref, watch } from "vue";

import type { components } from "../../api/openapi";
import type { FileRefInfo } from "../../composables/tools/fileRefHelpers";
import {
  buildSandboxDebugBundle,
  buildSandboxDebugJson,
  buildSandboxDebugText,
  getSandboxDebugState,
} from "../../composables/editor/sandboxDebugHelpers";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { writeTextToClipboard } from "../../utils/clipboard";
import { UiOutputRenderer } from "../ui-outputs";
import ToolRunActions from "../tool-run/ToolRunActions.vue";
import ToolRunArtifacts from "../tool-run/ToolRunArtifacts.vue";
import { SystemMessage, UiDenseActionButton, UiDenseSpinner, UiDenseStatusPill } from "../ui";

type EditorRunDetails = components["schemas"]["EditorRunDetails"];
type RunStatus = components["schemas"]["RunStatus"];
type UiOutput = NonNullable<components["schemas"]["UiPayloadV2"]["outputs"]>[number];
type UiFormAction = NonNullable<components["schemas"]["UiPayloadV2"]["next_actions"]>[number];
type JsonValue = components["schemas"]["JsonValue"];

const props = defineProps<{
  runResult: EditorRunDetails | null;
  completedSteps: EditorRunDetails[];
  selectedStepIndex: number | null;
  isRunning: boolean;
  versionId: string;
  canSubmitActions: boolean;
  actionErrorMessage: string | null;
  availableFileRefs?: FileRefInfo[];
}>();

const emit = defineEmits<{
  (event: "select-step", index: number | null): void;
  (event: "submit-action", payload: { actionId: string; input: Record<string, JsonValue>; fileRefsByField?: Record<string, string[]> }): void;
  (event: "update:actionErrorMessage", value: string | null): void;
}>();

const displayedRun = computed<EditorRunDetails | null>(() => {
  if (props.selectedStepIndex !== null) {
    return props.completedSteps[props.selectedStepIndex] ?? null;
  }
  return props.runResult;
});

const { message: runErrorMessage, dismiss: dismissRunError } = useDismissibleMessage(
  () => displayedRun.value?.error_summary ?? null,
);

const outputs = computed<UiOutput[]>(() => {
  const payload = displayedRun.value?.ui_payload;
  return payload?.outputs ?? [];
});

const artifacts = computed(() => displayedRun.value?.artifacts ?? []);

const nextActions = computed<UiFormAction[]>(() => {
  const payload = props.runResult?.ui_payload;
  return payload?.next_actions ?? [];
});

const actionIdBase = computed(
  () => `sandbox-${props.versionId}-${props.runResult?.run_id ?? "pending"}`
);

const actionError = computed({
  get: () => props.actionErrorMessage,
  set: (value) => emit("update:actionErrorMessage", value),
});

const isDebugOpen = ref(false);

const debugBundle = computed(() => {
  if (!displayedRun.value) return null;
  return buildSandboxDebugBundle(displayedRun.value);
});

const debugState = computed(() => {
  if (!displayedRun.value) {
    return { hasMissingDetails: true, hasNoOutput: false };
  }
  return getSandboxDebugState(displayedRun.value);
});

const debugJson = computed(() => (displayedRun.value ? buildSandboxDebugJson(displayedRun.value) : ""));
const debugText = computed(() => (displayedRun.value ? buildSandboxDebugText(displayedRun.value) : ""));

const stdoutValue = computed(() => debugBundle.value?.stdout ?? "null");
const stderrValue = computed(() => debugBundle.value?.stderr ?? "null");

const stdoutMeta = computed(() =>
  formatByteMeta(debugBundle.value?.stdout_bytes ?? null, debugBundle.value?.stdout_max_bytes ?? null),
);
const stderrMeta = computed(() =>
  formatByteMeta(debugBundle.value?.stderr_bytes ?? null, debugBundle.value?.stderr_max_bytes ?? null),
);
const stdoutTruncated = computed(() => debugBundle.value?.stdout_truncated === true);
const stderrTruncated = computed(() => debugBundle.value?.stderr_truncated === true);

watch(displayedRun, () => {
  isDebugOpen.value = false;
});

function statusLabel(status: RunStatus): string {
  const labels: Record<RunStatus, string> = {
    queued: "Köad",
    running: "Kör...",
    succeeded: "Lyckades",
    failed: "Misslyckades",
    timed_out: "Tidsgräns",
    cancelled: "Avbruten",
  };
  return labels[status];
}

function formatByteMeta(bytes: number | null, maxBytes: number | null): string | null {
  if (bytes === null && maxBytes === null) return null;
  if (bytes === null && maxBytes !== null) return `Max ${maxBytes} bytes`;
  if (bytes !== null && maxBytes === null) return `${bytes} bytes`;
  return `${bytes} / ${maxBytes} bytes`;
}

async function copyToClipboard(text: string): Promise<void> {
  const copied = await writeTextToClipboard(text);
  if (copied) {
    return;
  }
  throw new Error("Clipboard API är inte tillgängligt i den här webbläsaren.");
}

async function copyDebugJson(): Promise<void> {
  if (!displayedRun.value) return;
  await copyToClipboard(debugJson.value);
}

async function copyDebugText(): Promise<void> {
  if (!displayedRun.value) return;
  await copyToClipboard(debugText.value);
}
</script>

<template>
  <div class="space-y-4">
    <!-- Running state -->
    <div
      v-if="isRunning && (runResult?.status === 'running' || runResult?.status === 'queued')"
      class="flex items-center gap-2 text-navy/70 text-helper"
    >
      <UiDenseSpinner :size="16" />
      <span>{{ runResult?.status === "queued" ? "Köar skriptet..." : "Kör skriptet..." }}</span>
    </div>

    <!-- Results -->
    <template v-if="runResult && runResult.status !== 'running' && runResult.status !== 'queued'">
      <!-- Step history indicator -->
      <div
        v-if="completedSteps.length > 0"
        class="flex flex-wrap gap-2"
      >
        <UiDenseActionButton
          v-for="(step, index) in completedSteps"
          :key="step.run_id"
          :label="`Steg ${index + 1}`"
          :active="selectedStepIndex === index"
          @click="emit('select-step', index)"
        />
        <UiDenseActionButton
          label="Aktuellt"
          :active="selectedStepIndex === null"
          @click="emit('select-step', null)"
        />
      </div>

      <!-- Status row (uses displayedRun for viewing past steps) -->
      <div
        v-if="displayedRun"
        class="flex items-center gap-2 text-workbench-control"
      >
        <UiDenseStatusPill
          :label="statusLabel(displayedRun.status)"
          :tone="displayedRun.status === 'succeeded' ? 'success' : displayedRun.status === 'failed' ? 'error' : displayedRun.status === 'timed_out' ? 'warning' : 'neutral'"
        />
        <span class="font-mono text-navy/50 text-helper">
          {{ displayedRun.run_id.slice(0, 8) }}
        </span>
      </div>

      <!-- Error summary -->
      <SystemMessage
        :model-value="runErrorMessage"
        tone="failure"
        dismissible
        @dismiss="dismissRunError"
      >
        <p class="text-nested-title">Ett fel uppstod</p>
        <pre class="mt-1 whitespace-pre-wrap font-mono text-helper-dense">{{ displayedRun?.error_summary }}</pre>
      </SystemMessage>

      <!-- Debug panel -->
      <div
        v-if="displayedRun"
        class="panel-inset"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 px-3 py-2 border-b border-navy/20">
          <span class="uppercase text-navy/60 text-caps-label-dense">
            Debug
          </span>

          <div class="flex flex-wrap items-center gap-2">
            <UiDenseActionButton
              label="Kopiera JSON"
              @click="copyDebugJson"
            />
            <UiDenseActionButton
              label="Kopiera text"
              @click="copyDebugText"
            />
            <UiDenseActionButton
              :label="isDebugOpen ? 'Dölj' : 'Visa'"
              :expanded="isDebugOpen"
              @click="isDebugOpen = !isDebugOpen"
            />
          </div>
        </div>

        <div
          v-if="isDebugOpen"
          class="bg-canvas/30 px-3 py-2 space-y-2"
        >
          <p
            v-if="debugState.hasMissingDetails"
            class="text-navy/70 text-helper-dense"
          >
            Debug-detaljer saknas för den här körningen.
          </p>
          <p
            v-else-if="debugState.hasNoOutput"
            class="text-navy/70 italic text-helper-dense"
          >
            Ingen stdout/stderr för den här körningen.
          </p>
          <div
            v-else
            class="space-y-2"
          >
            <section class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="uppercase text-navy/60 text-caps-label-dense">
                  Stdout
                </h3>
                <span
                  v-if="stdoutMeta"
                  class="font-mono text-navy/60 text-helper"
                >
                  {{ stdoutMeta }}
                </span>
                <UiDenseStatusPill
                  v-if="stdoutTruncated"
                  label="Trunkerad"
                  tone="warning"
                />
              </div>
              <pre
                class="border border-navy/30 bg-panel p-2 font-mono whitespace-pre-wrap break-words text-helper-dense"
                v-text="stdoutValue"
              />
            </section>

            <section class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="uppercase text-navy/60 text-caps-label-dense">
                  Stderr
                </h3>
                <span
                  v-if="stderrMeta"
                  class="font-mono text-navy/60 text-helper"
                >
                  {{ stderrMeta }}
                </span>
                <UiDenseStatusPill
                  v-if="stderrTruncated"
                  label="Trunkerad"
                  tone="warning"
                />
              </div>
              <pre
                class="border border-navy/30 bg-panel p-2 font-mono whitespace-pre-wrap break-words text-helper-dense"
                v-text="stderrValue"
              />
            </section>
          </div>
        </div>
      </div>

      <!-- Outputs -->
      <div
        v-if="outputs.length > 0"
        class="space-y-3"
      >
        <UiOutputRenderer
          v-for="(output, index) in outputs"
          :key="index"
          :output="output"
          density="compact"
        />
      </div>

      <!-- Artifacts -->
      <ToolRunArtifacts
        :artifacts="artifacts"
        :run-id="displayedRun?.run_id ?? null"
        density="compact"
      />

      <!-- Action error message -->
      <SystemMessage
        v-model="actionError"
        tone="failure"
        dismissible
      />

      <!-- Next Actions (multi-step tools) - only show for current run -->
      <ToolRunActions
        v-if="nextActions.length > 0 && selectedStepIndex === null"
        :actions="nextActions"
        :id-base="actionIdBase"
        :available-file-refs="availableFileRefs"
        :disabled="!canSubmitActions"
        density="compact"
        @submit="emit('submit-action', $event)"
      />
    </template>
  </div>
</template>
