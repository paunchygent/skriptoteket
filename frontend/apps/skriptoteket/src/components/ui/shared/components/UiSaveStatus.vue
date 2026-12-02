<script lang="ts">
export type UiSaveStatusKind = "none" | "saving" | "saved" | "failed" | "conflict";
export type UiSaveStatusLabels = {
  saving: string;
  saved: string;
  failed: string;
  conflictTitle: string;
  conflictAction: string;
  failedMessage: string;
  failedAction: string;
};

export const UI_SAVE_STATUS_LABELS_SV: UiSaveStatusLabels = {
  saving: "Sparar…",
  saved: "Sparat",
  failed: "Inte sparat",
  conflictTitle: "Utkastet ändrades i en annan webbläsare",
  conflictAction: "Läs om sparat utkast",
  failedMessage: "Ändringen kunde inte sparas.",
  failedAction: "Försök spara igen",
};
</script>

<script setup lang="ts">
/**
 * Purpose:
 *     Shared save status replacing HuleEdu CJSaveStatus and the desktop
 *     HumanCJDraftStatus.
 *
 * Relationships:
 *     - Sparar…/Sparat stays visible at every width including desktop
 *       (Olof, 1 Dec 2026); the status line is never visually hidden.
 *     - Conflict offers reload. A failed save offers retry unless retrying
 *       cannot fix the refusal. Both notices remain until the state resolves.
 *     - App state and language stay with the consumer: draft kind and
 *       conflict detail come in as props, translations through the labels
 *       prop merged over the Swedish defaults.
 */

import { computed } from "vue";

import SystemMessage from "./SystemMessage.vue";

const props = withDefaults(
  defineProps<{
    kind: UiSaveStatusKind;
    conflictMessage?: string;
    labels?: Partial<UiSaveStatusLabels>;
    actionDisabled?: boolean;
    retryable?: boolean;
  }>(),
  {
    conflictMessage: undefined,
    labels: () => ({}),
    actionDisabled: false,
    retryable: true,
  },
);

const emit = defineEmits<{
  reload: [];
  retry: [];
}>();

const l = computed<UiSaveStatusLabels>(() => ({ ...UI_SAVE_STATUS_LABELS_SV, ...props.labels }));

function retrySave(): void {
  if (props.retryable) {
    emit("retry");
  }
}
</script>

<template>
  <div class="huleedu-save-status" data-ui="save-status">
    <p
      v-if="kind === 'saving' || kind === 'saved' || kind === 'failed' || $slots.prefix"
      class="huleedu-save-status-line"
      role="status"
      data-ui="save-status-line"
    >
      <slot name="prefix"></slot>
      <template v-if="kind === 'saving'">{{ l.saving }}</template>
      <template v-else-if="kind === 'saved'">{{ l.saved }}</template>
      <template v-else-if="kind === 'failed'">
        <span class="huleedu-save-status-failed">{{ l.failed }}</span>
      </template>
    </p>
    <SystemMessage
      v-if="kind === 'conflict'"
      :key="'conflict'"
      tone="failure"
      :action-label="l.conflictAction"
      :action-disabled="actionDisabled"
      :dismissible="false"
      data-save-status="conflict"
      @action="emit('reload')"
    >
      <strong>{{ l.conflictTitle }}</strong>
      <span v-if="conflictMessage" class="huleedu-save-status-detail">{{ conflictMessage }}</span>
    </SystemMessage>
    <SystemMessage
      v-if="kind === 'failed'"
      :key="'failed'"
      tone="warning"
      :action-label="retryable ? l.failedAction : undefined"
      :action-disabled="actionDisabled"
      :dismissible="false"
      data-save-status="failed"
      @action="retrySave"
    >
      {{ l.failedMessage }}
    </SystemMessage>
  </div>
</template>

<style scoped>
.huleedu-save-status {
  display: flex;
  flex-direction: column;
  gap: var(--huleedu-space-2);
}

.huleedu-save-status-line {
  margin: 0;
  font: var(--huleedu-type-supporting-weight) var(--huleedu-type-supporting-size) / var(--huleedu-type-body-leading) var(--huleedu-font-interface);
  color: var(--huleedu-navy-70);
}

.huleedu-save-status-failed {
  color: var(--huleedu-critical);
}

.huleedu-save-status strong {
  font-weight: var(--huleedu-type-nested-title-weight);
  font-size: var(--huleedu-type-nested-title-size);
}

.huleedu-save-status-detail {
  display: block;
}
</style>
