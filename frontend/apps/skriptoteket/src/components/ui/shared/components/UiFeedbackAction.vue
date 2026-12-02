<script setup lang="ts">
/**
 * Purpose:
 *     Render the one action a feedback component carries (retry, reload,
 *     undo) in the comparative-judgment (CJ) button face.
 *
 * Relationships:
 *     - Router-free port of HuleEdu's CJAction secondary and quiet tones, so
 *       the load-failure line, SystemMessage and ToastHost share one button.
 *     - The 44px hit target wraps a 28px workbench-control face, as in CJ.
 *     - The caller owns the label text and any leading glyph (default slot).
 */

withDefaults(
  defineProps<{
    tone?: "secondary" | "quiet";
    disabled?: boolean;
  }>(),
  {
    tone: "secondary",
    disabled: false,
  },
);
</script>

<template>
  <button
    type="button"
    class="huleedu-feedback-action"
    :class="`huleedu-feedback-action--${tone}`"
    :disabled="disabled"
    data-ui="feedback-action"
  >
    <span class="huleedu-feedback-action-face"><slot></slot></span>
  </button>
</template>

<style scoped>
.huleedu-feedback-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--huleedu-action-control-height);
  min-height: var(--huleedu-action-control-height);
  padding: 0;
  border: 0;
  border-radius: var(--huleedu-workbench-control-radius);
  background: transparent;
  color: inherit;
  font: var(--huleedu-workbench-control-weight) var(--huleedu-workbench-control-text) / var(--huleedu-leading-none) var(--huleedu-font-interface);
  text-align: center;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.huleedu-feedback-action-face {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--huleedu-workbench-control-gap);
  min-height: var(--huleedu-workbench-control-height);
  padding: var(--huleedu-space-1) var(--huleedu-workbench-control-padding-inline);
  border: var(--huleedu-border-width) solid var(--huleedu-workbench-control-border);
  border-radius: var(--huleedu-workbench-control-radius);
}

.huleedu-feedback-action-face :deep(svg) {
  flex: none;
  width: var(--huleedu-navigation-icon-size);
  height: var(--huleedu-navigation-icon-size);
}

.huleedu-feedback-action--quiet > .huleedu-feedback-action-face {
  border-color: transparent;
  color: var(--huleedu-action);
}

.huleedu-feedback-action:hover:not(:disabled) > .huleedu-feedback-action-face {
  background: var(--huleedu-action-05);
}

.huleedu-feedback-action:active:not(:disabled) > .huleedu-feedback-action-face {
  background: var(--huleedu-action-10);
}

.huleedu-feedback-action:focus-visible {
  outline: var(--huleedu-border-width-2) solid var(--huleedu-action);
  outline-offset: var(--huleedu-space-1);
}

.huleedu-feedback-action:disabled {
  cursor: not-allowed;
  opacity: 0.48;
}
</style>
