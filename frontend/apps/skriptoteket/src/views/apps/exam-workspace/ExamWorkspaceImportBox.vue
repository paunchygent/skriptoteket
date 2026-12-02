<script setup lang="ts">
/**
 * Exam workspace Import box.
 *
 * Domain purpose:
 *   The question as the exam file had it, opened with the question's Import
 *   button: its wording, the answer key the file printed, why the conversion
 *   wants it reviewed, and numbered lines naming what the conversion decided.
 *   While the question needs review and the server kept its source,
 *   "Konvertera igen" converts it again as the type the teacher picks.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceQuestionEditor` under the question header.
 */

import { computed, ref, useId, watch } from "vue";

import type { NativeExamDocument, NativeExamItem, NativeExamItemKind } from "../../../api/examWorkspace";
import { UiGlyph } from "../../../components/ui";
import { examWorkspaceImportSteps } from "./examWorkspaceImportSteps";
import { GUEST_AI_SIGN_IN } from "./examWorkspaceGuestCopy";
import { useExamWorkspaceSignIn } from "./examWorkspaceSignIn";
import { EXAM_WORKSPACE_TYPE_LABELS, examWorkspaceReviewReasonLabel } from "./examWorkspaceRows";
import { useExamWorkspaceAiMode } from "./useExamWorkspaceAiMode";
import AiDailyLimitNote from "./AiDailyLimitNote.vue";
import { aiDailyLimitFor } from "../../../composables/aiDailyLimit";

/** The five types the converter produces, in the order the retry selector offers them. */
const RETRY_KINDS: readonly NativeExamItemKind[] = [
  "free_text",
  "single_choice",
  "multiple_response",
  "gap_fill",
  "matching",
];

const props = defineProps<{
  item: NativeExamItem;
  origin: NativeExamDocument["origin"]["kind"];
  open: boolean;
  disabled: boolean;
}>();

const emit = defineEmits<{ retry: [kind: NativeExamItemKind] }>();

const requestSignIn = useExamWorkspaceSignIn();
const limitNoteId = useId();
/** Guest controls stay enabled and ask for sign-in; every signed-in user's control runs. */
const aiMode = useExamWorkspaceAiMode();
const isGuest = computed(() => aiMode.value === "guest");
/** The door's daily limit disables the retry for the page session. */
const { note: aiDailyLimitNote, reached: limitReached } = aiDailyLimitFor("small");

function handleRetry(): void {
  if (limitReached.value) {
    return;
  }
  if (isGuest.value) {
    requestSignIn(GUEST_AI_SIGN_IN);
    return;
  }
  emit("retry", selectedKind.value);
}

/** Null until the teacher picks, so the type the file was read as shows first. */
const retryKind = ref<NativeExamItemKind | null>(null);
watch(
  () => props.item.item_id,
  () => {
    retryKind.value = null;
  },
);

const record = computed(() => props.item.import_record);
/** The import source each origin kind names in the box heading. */
const ORIGIN_SOURCE_NAMES: Record<NativeExamDocument["origin"]["kind"], string> = {
  created: "Word",
  docx_import: "Word",
  pdf_import: "PDF",
  digiexam_import: "DigiExam",
  qti_import: "QTI",
};
const sourceName = computed(() => ORIGIN_SOURCE_NAMES[props.origin]);
const steps = computed(() => (record.value ? examWorkspaceImportSteps(record.value) : []));
const issues = computed(() =>
  props.item.review.state === "review_required"
    ? [...new Set(props.item.review.reasons.map(examWorkspaceReviewReasonLabel))]
    : [],
);
const selectedKind = computed<NativeExamItemKind>(() => {
  const preferred = retryKind.value ?? props.item.retry_source?.label_kind ?? props.item.kind;
  return RETRY_KINDS.includes(preferred) ? preferred : "free_text";
});

function chooseKind(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) {
    return;
  }
  const found = RETRY_KINDS.find((kind) => kind === target.value);
  if (found === undefined) {
    return;
  }
  retryKind.value = found;
}
</script>

<template>
  <div
    v-if="record"
    class="imp-wrap"
    :class="{ 'imp-wrap--open': open }"
    :inert="!open"
    data-test="exam-workspace-import-box"
  >
    <div>
      <div class="imp">
        <h3>I provfilen <span class="imp__src">· {{ sourceName }}</span></h3>
        <div class="imp__orig">
          {{ record.original_wording.question_text }}
        </div>
        <template v-if="record.original_wording.answer_key_text">
          <h3 class="imp__gap">
            Facit i provfilen
          </h3>
          <div class="imp__orig">
            {{ record.original_wording.answer_key_text }}
          </div>
        </template>
        <p
          v-for="issue in issues"
          :key="issue"
          class="imp__issue"
        >
          <UiGlyph
            meaning="status-warning"
            class="size-(--huleedu-workbench-icon-size)"
          />{{ issue }}
        </p>
        <ol
          v-if="steps.length > 0"
          class="imp__steps"
        >
          <li
            v-for="(step, index) in steps"
            :key="index"
          >
            {{ step }}
          </li>
        </ol>
        <div
          v-if="item.retry_source && item.review.state === 'review_required'"
          class="imp__retry"
        >
          <label
            class="xw-muted imp__retry-label"
            :for="`retry-${item.item_id}`"
          >Konvertera frågan igen som</label>
          <select
            :id="`retry-${item.item_id}`"
            :value="selectedKind"
            :disabled="disabled || limitReached"
            data-test="exam-workspace-retry-kind"
            @change="chooseKind"
          >
            <option
              v-for="kind in RETRY_KINDS"
              :key="kind"
              :value="kind"
            >
              {{ EXAM_WORKSPACE_TYPE_LABELS[kind] }}
            </option>
          </select>
          <button
            type="button"
            class="xw-btn xw-btn--compact"
            :disabled="disabled || limitReached"
            :title="limitReached ? (aiDailyLimitNote ?? undefined) : undefined"
            :aria-describedby="limitReached ? limitNoteId : undefined"
            data-test="exam-workspace-retry"
            @click="handleRetry"
          >
            <UiGlyph
              meaning="retry"
              class="size-(--huleedu-workbench-icon-size)"
            />Konvertera igen
          </button>
          <AiDailyLimitNote
            v-if="limitReached"
            :id="limitNoteId"
            class="imp__retry-note"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.imp-wrap { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 220ms ease-out, opacity 220ms ease-out; }
.imp-wrap--open { grid-template-rows: 1fr; opacity: 1; }
.imp-wrap > div { min-height: 0; overflow: hidden; }
@media (prefers-reduced-motion: reduce) { .imp-wrap { transition: none; } }
.imp {
  background: var(--huleedu-navy-02); border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius);
  padding: var(--huleedu-space-3) var(--huleedu-space-4); margin-bottom: var(--huleedu-space-3);
}
.imp h3 {
  margin: 0 0 var(--huleedu-space-1-5); display: flex; align-items: center; gap: var(--huleedu-space-2);
  font-size: var(--huleedu-type-caps-label-size); font-weight: var(--huleedu-type-caps-label-weight); line-height: var(--huleedu-type-caps-label-leading); letter-spacing: var(--huleedu-type-caps-label-tracking); text-transform: var(--huleedu-type-caps-label-transform); color: var(--huleedu-navy-70);
}
.imp .imp__gap { margin-top: var(--huleedu-space-2-5); }
.imp__src { font-size: var(--huleedu-type-supporting-size); font-weight: var(--huleedu-type-supporting-weight); color: var(--huleedu-navy-60); }
.imp__orig { font-size: var(--huleedu-type-reading-size); font-weight: var(--huleedu-type-reading-weight); line-height: var(--huleedu-type-reading-leading); font-family: var(--huleedu-font-serif); white-space: pre-line; }
.imp__issue {
  display: flex; gap: var(--huleedu-space-1-5); align-items: center; margin: var(--huleedu-space-2) 0 0;
  color: var(--huleedu-warning); font-size: var(--huleedu-type-supporting-size); font-weight: var(--huleedu-type-supporting-weight);
}
.imp__steps { margin: var(--huleedu-space-3) 0 0; padding: 0; list-style: none; display: grid; gap: var(--huleedu-space-0-5); counter-reset: step; }
.imp__steps li { display: flex; gap: var(--huleedu-space-2); font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-70); }
.imp__steps li::before {
  counter-increment: step; content: counter(step); flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 16px; height: 16px; border-radius: var(--huleedu-radius-full); background: var(--huleedu-navy-10);
  font-size: var(--huleedu-workbench-control-text); font-weight: var(--huleedu-workbench-control-weight);
}
.imp__retry {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--huleedu-space-2);
  margin-top: var(--huleedu-space-3); padding-top: var(--huleedu-space-3); border-top: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}
.imp__retry-label { font-size: var(--huleedu-type-field-label-size); font-weight: var(--huleedu-type-field-label-weight); }
.imp__retry-note { flex-basis: 100%; margin: 0; }
.imp__retry select {
  height: 28px; padding: 0 var(--huleedu-space-2);
  border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-workbench-control-radius);
  background: var(--huleedu-surface-content);
}
/* This rule outranks main.css's 16 px touch field rule, so it applies to non-touch pointers only. */
@media (hover: hover) and (pointer: fine) {
  .imp__retry select { font-size: var(--huleedu-type-control-value-size); font-weight: var(--huleedu-type-control-value-weight); }
}
</style>
