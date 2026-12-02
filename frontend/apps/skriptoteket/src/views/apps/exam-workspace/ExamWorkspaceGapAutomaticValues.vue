<script setup lang="ts">
/**
 * Exam workspace gap automatic answers.
 *
 * Domain purpose:
 *   Show the answers the conversion wrote for a gap as removable chips
 *   with no AI glyph and no per-chip status tag (the "Automatiska svar"
 *   heading names the status). Removing one emits the value; the owner
 *   removes the record.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceGapPopover` for a text gap and by the Kort
 *     svar "Svar" field, both of which keep the v-if on non-empty values.
 */

import { UiGlyph } from "../../../components/ui";

const props = defineProps<{
  values: string[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  remove: [value: string];
}>();

function handleRemove(value: string): void {
  if (props.disabled) {
    return;
  }
  emit("remove", value);
}
</script>

<template>
  <div
    class="grid min-w-0 gap-1.5"
    data-test="exam-workspace-gap-automatic-values"
  >
    <p class="text-caps-label uppercase text-navy/80">
      Automatiska svar
    </p>
    <ul class="flex flex-wrap gap-1.5">
      <li
        v-for="value in values"
        :key="value"
        class="inline-flex min-h-7 items-center gap-1.5 border border-navy/35 bg-panel-muted px-2 text-workbench-control text-navy"
        :data-test="`exam-workspace-gap-automatic-${value}`"
        :data-value="value"
      >
        <span class="text-workbench-control">{{ value }}</span>
        <button
          type="button"
          class="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-navy/35 bg-panel text-navy hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[var(--huleedu-space-1)] focus-visible:outline-action/40 sm:h-7 sm:w-7"
          :disabled="disabled"
          :aria-label="`Ta bort automatisk stavning: ${value}`"
          :title="`Ta bort automatisk stavning: ${value}`"
          :data-test="`exam-workspace-gap-automatic-remove-${value}`"
          @click="handleRemove(value)"
        >
          <UiGlyph
            meaning="remove-item"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </button>
      </li>
    </ul>
  </div>
</template>
