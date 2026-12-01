<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from "vue";
import { SystemMessage, UiDenseActionButton } from "../ui";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";

import type { EditOpsPanelState } from "../../composables/editor/editOps/editOpsState";
import { writeTextToClipboard } from "../../utils/clipboard";

const AiVirtualFileDiffViewer = defineAsyncComponent(() => import("./diff/AiVirtualFileDiffViewer.vue"));

const props = defineProps<{
  state: EditOpsPanelState;
}>();

const emit = defineEmits<{
  (event: "apply"): void;
  (event: "discard"): void;
  (event: "regenerate"): void;
  (event: "setConfirmationAccepted", value: boolean): void;
}>();

const { message: previewErrorMessage, dismiss: dismissPreviewError } = useDismissibleMessage(
  () => props.state.previewError,
);
const { message: applyErrorMessage, dismiss: dismissApplyError } = useDismissibleMessage(
  () => props.state.applyError,
);

const hasProposal = computed(() => Boolean(props.state.proposal));
const summaryText = computed(
  () => props.state.proposal?.assistantMessage?.trim() || "AI-förslaget är redo att granskas.",
);
const showRegenerate = computed(() => Boolean(props.state.previewError) || Boolean(props.state.applyError));
const applyDisabledReason = computed(() => props.state.applyDisabledReason ?? "");
const requiresConfirmation = computed(() => props.state.requiresConfirmation);
const fuzzLevel = computed(() => props.state.previewMeta?.fuzz_level_used ?? 0);
const maxOffset = computed(() => props.state.previewMeta?.max_offset ?? 0);
const normalizations = computed(() => props.state.previewMeta?.normalizations_applied ?? []);

function updateConfirmationAccepted(event: Event): void {
  emit("setConfirmationAccepted", (event.target as HTMLInputElement).checked);
}

const showDebug = ref(false);

async function copyText(text: string): Promise<void> {
  await writeTextToClipboard(text);
}
</script>

<template>
  <section
    v-if="hasProposal"
    class="border border-navy/20 bg-panel px-3 py-3 space-y-3"
  >
    <div class="space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 space-y-1">
          <p class="text-caps-label-dense uppercase text-navy/60">
            AI-f&ouml;rslag
          </p>
          <p class="text-supporting text-navy/80">
            {{ summaryText }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span
            v-if="props.state.proposal?.correlationId"
            class="relative inline-flex group"
          >
            <UiDenseActionButton
              label="..."
              aria-label="Visa correlation-id"
              :expanded="showDebug"
              @click="showDebug = !showDebug"
            />
            <span
              class="pointer-events-none absolute right-0 top-full z-10 mt-1 whitespace-nowrap border border-navy/30 bg-modal px-2 py-1 text-helper-dense text-navy/70 opacity-0 shadow-md transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            >
              Visa correlation-id
            </span>
          </span>
          <UiDenseActionButton
            label="Använd"
            tone="primary"
            :disabled="!props.state.canApply"
            @click="emit('apply')"
          />
          <UiDenseActionButton
            label="Kasta"
            @click="emit('discard')"
          />
          <UiDenseActionButton
            v-if="showRegenerate"
            label="Regenerera"
            @click="emit('regenerate')"
          />
        </div>
      </div>

      <div
        v-if="showDebug && props.state.proposal?.correlationId"
        class="border border-navy/20 bg-canvas px-3 py-2 text-helper-dense text-navy/70"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono break-all">correlation-id: {{ props.state.proposal.correlationId }}</span>
          <UiDenseActionButton
            label="Kopiera"
            @click="copyText(props.state.proposal.correlationId)"
          />
        </div>
      </div>

      <SystemMessage
        :model-value="previewErrorMessage"
        tone="failure"
        dismissible
        @dismiss="dismissPreviewError"
      >
        <p>{{ props.state.previewError }}</p>
        <details
          v-if="props.state.previewErrorDetails"
          class="mt-2"
        >
          <summary class="cursor-pointer text-workbench-control text-error/90">
            Visa detaljer
          </summary>
          <div class="mt-2 space-y-2">
            <p
              v-if="props.state.previewErrorDetails.hunk_header"
              class="text-helper-dense font-mono text-error/90 break-words"
            >
              {{ props.state.previewErrorDetails.hunk_header }}
            </p>
            <pre
              v-if="props.state.previewErrorDetails.expected_snippet"
              class="text-helper-dense font-mono whitespace-pre-wrap border border-error/30 bg-panel/60 p-2"
            ><code>{{ props.state.previewErrorDetails.expected_snippet }}</code></pre>
            <pre
              v-if="props.state.previewErrorDetails.base_snippet"
              class="text-helper-dense font-mono whitespace-pre-wrap border border-error/30 bg-panel/60 p-2"
            ><code>{{ props.state.previewErrorDetails.base_snippet }}</code></pre>
          </div>
        </details>
      </SystemMessage>

      <SystemMessage
        :model-value="applyErrorMessage"
        tone="failure"
        dismissible
        @dismiss="dismissApplyError"
      >
        {{ props.state.applyError }}
      </SystemMessage>

      <div
        v-if="requiresConfirmation && props.state.previewMeta"
        class="p-3 border border-warning bg-warning/10 text-supporting text-navy space-y-2"
      >
        <p class="text-supporting">
          Granska extra noga
        </p>
        <p class="text-supporting text-navy/80">
          Förhandsvisningen använde <span class="text-supporting">fuzz={{ fuzzLevel }}</span> och
          <span class="text-supporting">förskjutning={{ maxOffset }} rader</span>.
        </p>
        <p
          v-if="normalizations.length > 0"
          class="text-supporting text-navy/70"
        >
          Normaliseringar: {{ normalizations.join(", ") }}.
        </p>
        <label class="flex items-start gap-2 text-field-label text-navy/80">
          <input
            type="checkbox"
            class="mt-0.5"
            :checked="props.state.confirmationAccepted"
            :disabled="props.state.isApplying"
            @change="updateConfirmationAccepted"
          >
          <span>Jag har granskat ändringen och vill använda den.</span>
        </label>
      </div>

      <div
        v-if="applyDisabledReason && !props.state.canApply && !props.state.previewError"
        class="text-helper text-navy/60"
      >
        {{ applyDisabledReason }}
      </div>

      <div
        v-if="props.state.diffItems.length > 0"
        class="min-h-[240px] h-[clamp(240px,40vh,360px)]"
      >
        <AiVirtualFileDiffViewer
          :items="props.state.diffItems"
          before-label="Nuvarande"
          after-label="F&ouml;rslag"
        />
      </div>
      <div
        v-else
        class="p-3 panel-inset-canvas text-nested-title text-navy/70"
      >
        Ingen diff att visa.
      </div>
    </div>
  </section>
</template>
