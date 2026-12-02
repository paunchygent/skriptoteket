<script setup lang="ts">
/**
 * Exam workspace phone question strip.
 *
 * Domain purpose:
 *   On a phone the question list is a layer, so this strip under the header
 *   moves between questions: previous, "Fråga 3" with its state, which opens
 *   the list, and next. The selected question's Import and review check sit
 *   beside it, because the question header has no room for them.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView` below 768 px; the tools come in
 *     through the default slot (`ExamWorkspaceQuestionTools`).
 */

import { UiGlyph } from "../../../components/ui";

defineProps<{
  label: string | null;
  /** Names the selected entry when it has no question number, e.g. the exam instruction. */
  heading?: string | null;
  /** The selected entry's state glyph: an instruction, converting, ok or warn. */
  state: "instruction" | "converting" | "ok" | "warn" | null;
  canPrevious: boolean;
  canNext: boolean;
  listOpen: boolean;
}>();

const emit = defineEmits<{ previous: []; next: []; openList: [] }>();
</script>

<template>
  <div
    class="strip"
    data-test="exam-workspace-phone-strip"
  >
    <div class="strip__nav">
      <button
        type="button"
        :disabled="!canPrevious"
        aria-label="Föregående fråga"
        data-test="exam-workspace-phone-previous"
        @click="emit('previous')"
      >
        <UiGlyph
          meaning="previous"
          class="size-(--huleedu-navigation-icon-size)"
        />
      </button>
      <button
        type="button"
        class="strip__pos"
        aria-haspopup="grid"
        :aria-expanded="listOpen"
        data-test="exam-workspace-phone-list"
        @click="emit('openList')"
      >
        <UiGlyph
          v-if="state === 'instruction'"
          meaning="instruction"
          class="size-(--huleedu-workbench-icon-size)"
        />
        <UiGlyph
          v-else-if="state === 'converting'"
          meaning="busy"
          class="xw-spin size-(--huleedu-workbench-icon-size)"
        />
        <span
          v-else-if="state === 'ok'"
          class="xw-ok"
          role="img"
          aria-label="Granskad"
        ><UiGlyph
          meaning="status-success"
          class="size-(--huleedu-workbench-icon-size)"
        /></span>
        <span
          v-else-if="state === 'warn'"
          class="xw-warn"
          role="img"
          aria-label="Behöver granskas"
        ><UiGlyph
          meaning="status-warning"
          class="size-(--huleedu-workbench-icon-size)"
        /></span>
        <span class="strip__label">{{ heading ?? (label ? `Fråga ${label}` : "Inget prov") }}</span>
        <UiGlyph
          meaning="open-list"
          class="strip__chevron size-(--huleedu-workbench-icon-size)"
        />
      </button>
      <button
        type="button"
        :disabled="!canNext"
        aria-label="Nästa fråga"
        data-test="exam-workspace-phone-next"
        @click="emit('next')"
      >
        <UiGlyph
          meaning="next"
          class="size-(--huleedu-navigation-icon-size)"
        />
      </button>
    </div>
    <div class="strip__tools">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.strip {
  display: flex; align-items: center; gap: var(--huleedu-space-2); flex: none;
  padding: var(--huleedu-space-2) var(--huleedu-space-4); border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}
.strip__nav {
  flex: 1; min-width: 0; display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; height: 44px;
  border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-radius-md); background: var(--huleedu-surface-content);
}
.strip__nav > button {
  all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: var(--huleedu-space-2);
  min-width: 0; overflow: hidden; white-space: nowrap; cursor: pointer; font-size: var(--huleedu-type-action-label-size); font-weight: var(--huleedu-type-action-label-weight); line-height: var(--huleedu-type-action-label-leading);
}
.strip__nav > button:disabled { cursor: default; color: var(--huleedu-navy-30); }
.strip__nav > button:focus-visible { outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40); outline-offset: calc(var(--huleedu-space-0-5) * -1); }
.strip__nav > * + * { border-left: var(--huleedu-border-width) solid var(--huleedu-panel-border); }
.strip__label { overflow: hidden; text-overflow: ellipsis; }
.strip__chevron { flex: none; color: var(--huleedu-navy-60); }
.strip__tools { display: flex; gap: var(--huleedu-space-2); flex: none; }
</style>
