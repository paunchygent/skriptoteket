<script setup lang="ts">
/**
 * Rules-workspace summary panel.
 *
 * This component lists the active rules in one compact top panel above the
 * map. It intentionally avoids owning the transient rule-creation flow so the
 * tool rail can stay authoritative for selection, confirmation, and feedback.
 */

import { computed } from "vue";

import { UiDenseIconButton } from "../../../components/ui";
import { UiGlyph } from "../../../components/ui/shared";
import type { FixedSeatRule, RelationshipRule, Student } from "../classroomPlannerTypes";
import {
  formatRelationshipRuleHeading,
  formatSeatDisplayLabel,
  resolveStudentNames,
  sortStudentsAlphabetically,
} from "../classroomPlannerSmartRulePresentation";

const props = withDefaults(defineProps<{
  nearTeacherStudents?: Student[];
  relationshipRules?: RelationshipRule[];
  fixedSeatRules?: FixedSeatRule[];
  studentsById?: Record<string, Student | undefined>;
  editingRelationshipRuleId?: string | null;
  editingFixedSeatRuleId?: string | null;
  editingNearTeacherRule?: boolean;
  canEdit?: boolean;
}>(), {
  nearTeacherStudents: () => [],
  relationshipRules: () => [],
  fixedSeatRules: () => [],
  studentsById: () => ({}),
  editingRelationshipRuleId: null,
  editingFixedSeatRuleId: null,
  editingNearTeacherRule: false,
  canEdit: false,
});

const emit = defineEmits<{
  (e: "edit-near-teacher"): void;
  (e: "delete-near-teacher"): void;
  (e: "edit-rule", ruleId: string): void;
  (e: "delete-rule", ruleId: string): void;
  (e: "edit-fixed-seat-rule", ruleId: string): void;
  (e: "delete-fixed-seat-rule", ruleId: string): void;
}>();

const nearTeacherStudentNames = computed(() => {
  return sortStudentsAlphabetically(props.nearTeacherStudents).map((student) => student.display_name);
});

function relationshipRuleHeading(rule: RelationshipRule, index: number): string {
  return formatRelationshipRuleHeading(rule, index);
}

function fixedSeatRuleHeading(rule: FixedSeatRule): string {
  const studentName = props.studentsById[rule.student_id]?.display_name ?? "Elev";
  return `${studentName} -> ${formatSeatDisplayLabel(rule.seat_id)}`;
}
</script>

<template>
  <section
    class="planner-rules-summary-panel"
    aria-label="Aktiva regler"
    data-test="rules-summary-panel"
  >
    <p class="border-b border-navy/20 pb-2.5 text-helper text-navy/70">
      Reglerna gäller hela klassen och sparas gemensamt.
    </p>

    <div
      class="planner-rules-summary-cards"
      data-test="rules-active-cards"
    >
      <div
        v-if="
          nearTeacherStudents.length === 0
            && relationshipRules.length === 0
            && fixedSeatRules.length === 0
        "
        class="flex min-h-full w-full items-center border border-dashed border-navy/20 bg-panel px-3 py-3 text-supporting text-navy/55"
        data-test="rules-summary-empty-state"
      >
        Inga smarta regler ännu.
      </div>

      <div
        v-for="rule in fixedSeatRules"
        :key="rule.id"
        class="planner-rules-summary-card"
        :class="
          editingFixedSeatRuleId === rule.id
            ? 'planner-rules-summary-card-editing'
            : ''
        "
        data-test="rules-fixed-seat-card"
      >
        <p class="text-nested-title text-navy">
          Fast plats
        </p>
        <p class="mt-1 text-supporting text-navy/70">
          {{ fixedSeatRuleHeading(rule) }}
        </p>

        <div class="mt-3 flex items-center gap-1.5">
          <UiDenseIconButton
            :label="`Redigera fast plats ${fixedSeatRuleHeading(rule)}`"
            :data-test="`rules-edit-fixed-seat-${rule.id}`"
            :disabled="!canEdit"
            @click="emit('edit-fixed-seat-rule', rule.id)"
          >
            <UiGlyph
              meaning="edit"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
          <UiDenseIconButton
            :label="`Ta bort fast plats ${fixedSeatRuleHeading(rule)}`"
            tone="danger"
            :data-test="`rules-delete-fixed-seat-${rule.id}`"
            :disabled="!canEdit"
            @click="emit('delete-fixed-seat-rule', rule.id)"
          >
            <UiGlyph
              meaning="delete"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
        </div>
      </div>

      <div
        v-if="nearTeacherStudentNames.length > 0"
        class="planner-rules-summary-card"
        :class="editingNearTeacherRule ? 'planner-rules-summary-card-editing' : ''"
        data-test="rules-active-card"
      >
        <p class="text-nested-title text-navy">
          Nära läraren
        </p>
        <p class="mt-1 text-supporting text-navy/70">
          {{ nearTeacherStudentNames.join(", ") }}
        </p>

        <div class="mt-3 flex items-center gap-1.5">
          <UiDenseIconButton
            label="Redigera regeln Nära läraren"
            data-test="rules-edit-near-teacher-0"
            :disabled="!canEdit"
            @click="emit('edit-near-teacher')"
          >
            <UiGlyph
              meaning="edit"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
          <UiDenseIconButton
            label="Ta bort regeln Nära läraren"
            tone="danger"
            data-test="rules-delete-near-teacher-0"
            :disabled="!canEdit"
            @click="emit('delete-near-teacher')"
          >
            <UiGlyph
              meaning="delete"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
        </div>
      </div>

      <div
        v-for="(rule, index) in relationshipRules"
        :key="rule.id"
        class="planner-rules-summary-card"
        :class="
          editingRelationshipRuleId === rule.id
            ? 'planner-rules-summary-card-editing'
            : ''
        "
        data-test="rules-active-card"
      >
        <p class="text-nested-title text-navy">
          {{ relationshipRuleHeading(rule, index) }}
        </p>
        <p class="mt-1 text-supporting text-navy/70">
          {{ resolveStudentNames(rule.student_ids, props.studentsById).join(", ") }}
        </p>

        <div class="mt-3 flex items-center gap-1.5">
          <UiDenseIconButton
            :label="`Redigera ${relationshipRuleHeading(rule, index)}`"
            :data-test="`rules-edit-rule-${index}`"
            :disabled="!canEdit"
            @click="emit('edit-rule', rule.id)"
          >
            <UiGlyph
              meaning="edit"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
          <UiDenseIconButton
            :label="`Ta bort ${relationshipRuleHeading(rule, index)}`"
            tone="danger"
            :data-test="`rules-delete-rule-${index}`"
            :disabled="!canEdit"
            @click="emit('delete-rule', rule.id)"
          >
            <UiGlyph
              meaning="delete"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
        </div>
      </div>
    </div>
  </section>
</template>
