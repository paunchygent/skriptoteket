<script setup lang="ts">
/**
 * Phone relationship-rule selection panel.
 *
 * Purpose:
 *   Renders the compact selected-student target used by phone relationship
 *   rules without owning planner state or persistence.
 *
 * Relationships:
 *   - rendered by `PlannerRulesWorkspacePane.vue` for non-fixed-seat tools
 *   - emits selection mutation intents back to the planner state owner
 */

import { UiDenseIconButton } from "../../../components/ui";
import { UiGlyph } from "../../../components/ui/shared";

defineProps<{
  students: Array<{ id: string; name: string }>;
}>();

const emit = defineEmits<{
  (e: "clear-selection"): void;
  (e: "remove-student", studentId: string): void;
  (e: "selection-dragover", event: DragEvent): void;
  (e: "selection-drop", event: DragEvent): void;
}>();
</script>

<template>
  <div
    class="planner-phone-rules-selection"
    data-test="phone-rules-selection"
    @dragover="emit('selection-dragover', $event)"
    @drop="emit('selection-drop', $event)"
  >
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-nested-title text-navy">
        Valda elever ({{ students.length }})
      </h3>
      <button
        type="button"
        class="btn-inline-cancel"
        data-test="phone-rules-clear-selection"
        :disabled="students.length === 0"
        @click.stop="emit('clear-selection')"
      >
        Rensa
      </button>
    </div>
    <div
      v-if="students.length > 0"
      class="mt-2 grid gap-1.5"
    >
      <div
        v-for="student in students"
        :key="student.id"
        class="planner-phone-selected-student-row"
        data-test="phone-rules-selected-student"
      >
        <span class="truncate">{{ student.name }}</span>
        <UiDenseIconButton
          :label="`Ta bort ${student.name} från regeln`"
          @click.stop="emit('remove-student', student.id)"
        >
          <UiGlyph
            meaning="remove-item"
            class="size-(--huleedu-workbench-icon-size)"
            :stroke-width="2.5"
          />
        </UiDenseIconButton>
      </div>
    </div>
  </div>
</template>
