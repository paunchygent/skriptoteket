<script setup lang="ts">
/**
 * Purpose:
 *     Render shared inline system feedback without app-specific store coupling.
 *
 * Relationships:
 *     - Complements ToastHost for persistent inline feedback; mirrors the
 *       toast's status glyphs, close-button geometry and tone border tokens.
 *     - The parent owns visibility for a controlled message: an omitted
 *       modelValue renders the slot unconditionally, null or empty text hides
 *       the message, and dismissal only emits update:modelValue(null)
 *       followed by dismiss. When modelValue is undefined (uncontrolled) the
 *       close button hides the message through a local dismissed flag.
 *     - Dismissible by default; carries at most one optional action; the
 *       message never closes by itself (no timer).
 *     - Compact mode (`compact`) renders one truncated line for a
 *       fixed-height toolbar: the text truncates with an ellipsis while the
 *       full text stays the native tooltip and the accessible name. Callers
 *       rendering a structured slot must pass that same full text as
 *       `compactText`; otherwise the tooltip and name fall back to
 *       `modelValue`.
 *     - Failure messages default to an assertive, atomic alert in the
 *       CJ/toast burgundy (--huleedu-critical); other tones default to
 *       role="status". Consumer announcement attributes override these
 *       defaults; id and class also pass through to the root.
 */

import { computed, ref } from "vue";

import type { UiGlyphMeaning } from "../uiGlyphs";
import UiFeedbackAction from "./UiFeedbackAction.vue";
import UiGlyph from "./UiGlyph.vue";

export type SystemMessageTone = "info" | "success" | "warning" | "failure";

const props = withDefaults(
  defineProps<{
    tone?: SystemMessageTone;
    modelValue?: string | null;
    dismissible?: boolean;
    dismissLabel?: string;
    actionLabel?: string;
    actionDisabled?: boolean;
    compact?: boolean;
    compactText?: string;
  }>(),
  {
    tone: "info",
    modelValue: undefined,
    dismissible: true,
    dismissLabel: "Stäng",
    actionLabel: undefined,
    actionDisabled: false,
    compact: false,
    compactText: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  dismiss: [];
  action: [];
}>();

const STATUS_GLYPHS: Record<SystemMessageTone, UiGlyphMeaning> = {
  info: "info",
  success: "status-success",
  warning: "status-warning",
  failure: "status-failure",
};

const dismissed = ref(false);

const compactLabel = computed(() =>
  props.compact ? (props.compactText ?? props.modelValue ?? undefined) : undefined,
);

const visible = computed(() => {
  if (props.modelValue === undefined) {
    return !dismissed.value;
  }
  return props.modelValue !== null && props.modelValue !== "";
});

function dismissMessage(): void {
  if (props.modelValue === undefined) {
    dismissed.value = true;
  } else {
    emit("update:modelValue", null);
  }
  emit("dismiss");
}
</script>

<template>
  <div
    v-if="visible"
    class="huleedu-system-message"
    :class="[`huleedu-system-message--${tone}`, dismissible ? 'huleedu-system-message--dismissible' : 'huleedu-system-message--static', compact ? 'huleedu-system-message--compact' : undefined]"
    :role="tone === 'failure' ? 'alert' : 'status'"
    :aria-label="compactLabel"
    :aria-live="tone === 'failure' ? 'assertive' : undefined"
    :aria-atomic="tone === 'failure' ? 'true' : undefined"
    data-ui="system-message"
  >
    <span
      class="huleedu-system-message-glyph"
      aria-hidden="true"
    >
      <UiGlyph :meaning="STATUS_GLYPHS[tone]" />
    </span>
    <div class="huleedu-system-message-body">
      <div class="huleedu-system-message-text" :title="compactLabel">
        <slot>{{ modelValue }}</slot>
      </div>
      <UiFeedbackAction
        v-if="actionLabel"
        data-ui="system-message-action"
        :disabled="actionDisabled"
        @click="emit('action')"
      >
        {{ actionLabel }}
      </UiFeedbackAction>
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="huleedu-system-message-dismiss"
      data-ui="system-message-dismiss"
      :aria-label="dismissLabel"
      @click="dismissMessage"
    >
      <UiGlyph meaning="close" />
    </button>
  </div>
</template>

<style scoped>
.huleedu-system-message {
  --huleedu-system-message-tone-border: var(--huleedu-workbench-control-border);
  --huleedu-system-message-tone-text: var(--huleedu-navy);
  --huleedu-system-message-tone-glyph: var(--huleedu-action-strong);
  --huleedu-system-message-line: calc(var(--huleedu-type-supporting-size) * var(--huleedu-type-body-leading));

  display: grid;
  grid-template-columns: var(--huleedu-navigation-icon-size) minmax(0, 1fr);
  column-gap: var(--huleedu-space-2);
  align-items: start;
  min-width: 0;
  padding-inline-start: var(--huleedu-space-3);
  border: var(--huleedu-border-width) solid var(--huleedu-system-message-tone-border);
  border-radius: var(--huleedu-panel-radius);
  background: var(--huleedu-surface-content);
  color: var(--huleedu-system-message-tone-text);
  font: var(--huleedu-type-supporting-weight) var(--huleedu-type-supporting-size) / var(--huleedu-type-body-leading) var(--huleedu-font-interface);
}

/* Without the close button the text keeps the same inset on both sides. */
.huleedu-system-message--static {
  padding-inline-end: var(--huleedu-space-3);
}

.huleedu-system-message--dismissible {
  grid-template-columns: var(--huleedu-navigation-icon-size) minmax(0, 1fr) var(--huleedu-action-control-height);
}

.huleedu-system-message--success {
  --huleedu-system-message-tone-border: var(--huleedu-success-45);
  --huleedu-system-message-tone-glyph: var(--huleedu-success-strong);
}

.huleedu-system-message--warning {
  --huleedu-system-message-tone-border: var(--huleedu-warning-50);
  --huleedu-system-message-tone-glyph: var(--huleedu-warning-strong);
}

.huleedu-system-message--failure {
  --huleedu-system-message-tone-border: var(--huleedu-critical-30);
  --huleedu-system-message-tone-text: var(--huleedu-critical);
  --huleedu-system-message-tone-glyph: var(--huleedu-critical);
}

/* The glyph centres on the first text line: text inset + half the line/glyph difference. */
.huleedu-system-message-glyph {
  display: block;
  width: var(--huleedu-navigation-icon-size);
  height: var(--huleedu-navigation-icon-size);
  margin-block-start: calc(var(--huleedu-space-3) + (var(--huleedu-system-message-line) - var(--huleedu-navigation-icon-size)) / 2);
  color: var(--huleedu-system-message-tone-glyph);
}

.huleedu-system-message-glyph :deep(svg),
.huleedu-system-message-dismiss :deep(svg) {
  width: var(--huleedu-navigation-icon-size);
  height: var(--huleedu-navigation-icon-size);
}

.huleedu-system-message-body {
  min-width: 0;
}

/* The action's 44px target already leaves 8px under its face; this keeps the
   bottom inset equal to the text's top inset. */
.huleedu-system-message-body > .huleedu-feedback-action {
  margin-block-end: var(--huleedu-space-1);
}

.huleedu-system-message-text {
  padding-block: var(--huleedu-space-3);
  overflow-wrap: anywhere;
}

/* 44px touch target; the message's first line centres on it. */
.huleedu-system-message-dismiss {
  display: inline-grid;
  place-items: center;
  width: var(--huleedu-action-control-height);
  height: var(--huleedu-action-control-height);
  padding: 0;
  border: 0;
  border-radius: var(--huleedu-workbench-control-radius);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.huleedu-system-message-dismiss:hover {
  background: var(--huleedu-navy-05);
}

.huleedu-system-message-dismiss:focus-visible {
  outline: var(--huleedu-border-width-2) solid var(--huleedu-action);
  outline-offset: calc(var(--huleedu-border-width-2) * -1);
}

/* Compact single-line mode for a fixed-height toolbar: the text truncates
   with an ellipsis while the action and close glyph stay visible. */
.huleedu-system-message--compact {
  align-items: center;
}

.huleedu-system-message--compact .huleedu-system-message-glyph {
  margin-block-start: 0;
}

.huleedu-system-message--compact .huleedu-system-message-body {
  display: flex;
  align-items: center;
  gap: var(--huleedu-space-2);
  min-width: 0;
}

.huleedu-system-message--compact .huleedu-system-message-text {
  flex: 1;
  min-width: 0;
  padding-block: var(--huleedu-space-0-5);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.huleedu-system-message--compact .huleedu-system-message-body > .huleedu-feedback-action {
  flex: none;
  margin-block-end: 0;
  white-space: nowrap;
}
</style>
