<script setup lang="ts">
/**
 * Exam workspace footer note line.
 *
 * Domain purpose:
 *   One neutral footer line: the line's text on one row, cut with an
 *   ellipsis at narrow widths (the full sentence is the line group's
 *   aria-label and the text's tooltip), then one glyph-only icon
 *   button per action. Each action names itself only in tooltip and
 *   aria-label; a button carries no visible text. The line knows nothing
 *   about totals: the parent maps its line kinds to actions.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceQuestionList`; the per-kind `data-test`
 *     arrives as a fallthrough attribute on the line.
 */

import { UiGlyph } from "../../../components/ui";
import type { UiGlyphMeaning } from "../../../components/ui";

/** One glyph-only button: `label` is both the tooltip and the aria-label. */
export type ExamWorkspaceNoteLineAction = {
  key: string;
  meaning: UiGlyphMeaning;
  label: string;
  dataTest: string;
};

defineProps<{
  text: string;
  actions: ExamWorkspaceNoteLineAction[];
  /** The workspace is busy: every button waits like the list's other actions. */
  disabled: boolean;
}>();

defineEmits<{
  action: [key: string];
}>();
</script>

<template>
  <div
    class="note-line"
    role="group"
    :aria-label="text"
  >
    <span
      class="note-line__text"
      :title="text"
    >{{ text }}</span>
    <button
      v-for="item in actions"
      :key="item.key"
      type="button"
      class="note-line__button"
      :disabled="disabled"
      :title="item.label"
      :aria-label="item.label"
      :data-test="item.dataTest"
      @click="$emit('action', item.key)"
    >
      <UiGlyph
        :meaning="item.meaning"
        class="size-(--huleedu-workbench-icon-size)"
      />
    </button>
  </div>
</template>

<style scoped>
.note-line { display: flex; align-items: center; gap: var(--huleedu-space-1-5); height: var(--xw-note-line); }
/* One row always: the text is cut with an ellipsis at narrow widths while the glyph buttons never shrink. */
.note-line__text { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.note-line__button {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--huleedu-radius-full);
  background: transparent; color: var(--huleedu-navy); cursor: pointer;
}
.note-line__button:disabled { cursor: not-allowed; opacity: 0.5; }
.note-line__button:focus-visible {
  outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40); outline-offset: var(--huleedu-space-1);
}
@media (hover: hover) {
  .note-line__button:not(:disabled):hover {
    background: var(--huleedu-action-05);
  }
}
</style>
