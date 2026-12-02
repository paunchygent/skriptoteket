<script setup lang="ts">
/**
 * Exam workspace gap-answer popover.
 *
 * Domain purpose:
 *   Let the teacher edit one gap's accepted answers as one row per answer
 *   right next to the gap chip through `ExamWorkspaceGapAnswerList`: a text
 *   input and a remove glyph per row with a glyph-only add button ("Lägg
 *   till svar" accessible name and tooltip) under the rows. Typing commits
 *   the answers while it happens, so the history stores them after its
 *   typing pause; leaving the popover commits any remainder, and Escape
 *   closes and keeps the text typed so far. Each commit
 *   is emitted once, even when the browser also fires `change` while focus
 *   returns to the chip. Enter inside an answer
 *   row adds a row below it and never closes the popover. Enter and Escape
 *   pressed while an IME composition is active belong to the composition and
 *   are ignored. Answers the conversion wrote for the
 *   gap (automatic misspellings) show as removable chips with no AI glyph
 *   and no per-chip status tag. "Visa som text" replaces the gap with
 *   its first accepted answer as plain text; it is disabled with a visible
 *   explanation while the answers field (including unsaved typing) holds no
 *   accepted answer.
 *
 *   A dropdown gap shows the option editor instead of the accepted answers,
 *   automatic answers, and "Visa som text". The popover forwards option
 *   updates and handles closing; Escape keeps the typed option text.
 *
 *   The panel is teleported to the body and anchored to the gap chip through
 *   `useExamWorkspaceAnchoredPosition` (below the chip, or above it when the
 *   space below is too small), so the editor's clipping never hides it.
 *
 * Relationships:
 *   - Opened by `ExamWorkspaceBodyEditor`, which keys it by item and gap so
 *     the ids below never change while it is open.
 *   - Reads the text-gap answers through `ExamWorkspaceGapAnswerList`,
 *     which commits on close and reports unsaved typing as `draft`.
 *   - Reads the dropdown-gap options through
 *     `ExamWorkspaceGapDropdownOptions`, which commits on close and emits
 *     the whole option state for each edit.
 */

import { computed, nextTick, onMounted, ref, useId, watch } from "vue";

import type { NativeExamChoice, NativeExamGap } from "../../../api/examWorkspace";
import { useExamWorkspaceAnchoredPosition } from "./useExamWorkspaceAnchoredPosition";
import ExamWorkspaceGapAnswerList from "./ExamWorkspaceGapAnswerList.vue";
import ExamWorkspaceGapAutomaticValues from "./ExamWorkspaceGapAutomaticValues.vue";
import ExamWorkspaceGapDropdownOptions from "./ExamWorkspaceGapDropdownOptions.vue";

const MISSING_ANSWER_COPY = "Fyll i ett godkänt svar först.";

const props = defineProps<{
  itemId: string;
  gapId: string;
  gapNumber: number;
  gap: NativeExamGap | null;
  dropdown?: boolean;
  anchor: HTMLElement;
}>();

const emit = defineEmits<{
  commit: [itemId: string, gapId: string, acceptedValues: string[]];
  removeAutomaticValue: [itemId: string, gapId: string, value: string];
  showGapAsText: [itemId: string, gapId: string];
  updateOptions: [itemId: string, gapId: string, options: NativeExamChoice[], correctOptionId: string | null, structural: boolean];
  close: [returnFocus: boolean];
}>();

// Captured at open: the popover is keyed by item and gap, so these stay fixed.
const itemId = props.itemId;
const gapId = props.gapId;

const root = ref<HTMLElement | null>(null);
const answerList = ref<InstanceType<typeof ExamWorkspaceGapAnswerList> | null>(null);
const dropdownOptions = ref<InstanceType<typeof ExamWorkspaceGapDropdownOptions> | null>(null);
// The chip the popover is keyed to; the anchored position follows its viewport rect.
const anchorRef = ref<HTMLElement | null>(props.anchor);
const { position, place } = useExamWorkspaceAnchoredPosition(anchorRef, root);
const showAsTextExplanationId = useId();
const automaticValues = computed(() => props.gap?.automatic_values ?? []);
// Pending answers as last reported by the row list; the saved gap only changes on commit.
const draftAcceptedValues = ref<string[]>([...(props.gap?.accepted_values ?? [])]);
const showAsTextDisabledReason = computed(() => {
  if (!draftAcceptedValues.value[0]) {
    return MISSING_ANSWER_COPY;
  }
  return null;
});
let lastCommitted = props.gap?.accepted_values ?? [];
let discarded = false;

function sameValues(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function handleAnswersCommit(values: string[]): void {
  if (discarded) {
    return;
  }
  lastCommitted = values;
  emit("commit", itemId, gapId, values);
}

function handleAnswersDraft(values: string[]): void {
  draftAcceptedValues.value = values;
  // Rows changing the panel height re-anchor after render.
  void nextTick(() => place());
}

// Follow an externally changed gap, but never clobber answers being typed.
watch(
  () => props.gap?.accepted_values ?? [],
  (values) => {
    if (sameValues(draftAcceptedValues.value, lastCommitted)) {
      draftAcceptedValues.value = [...values];
      lastCommitted = [...values];
    }
  },
);

// The answer and option rows change the panel height; re-anchor after render.
watch(
  () => props.gap,
  () => {
    void nextTick(() => place());
  },
);

function handleFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  const popover = event.currentTarget;
  if (!(popover instanceof HTMLElement)) {
    return;
  }
  if (next instanceof Node && popover.contains(next)) {
    return;
  }
  answerList.value?.commit();
  dropdownOptions.value?.commit();
  emit("close", false);
}

function handleRemoveAutomaticValue(value: string): void {
  // The chip and its button disappear with the re-render; move focus first,
  // synchronously, or the browser fires focusout with no relatedTarget and
  // the popover closes.
  answerList.value?.focusFirst();
  emit("removeAutomaticValue", itemId, gapId, value);
}

function handleShowAsText(): void {
  if (showAsTextDisabledReason.value !== null) {
    return;
  }
  // Persist pending edits first, so the first current accepted value is shown.
  answerList.value?.commit();
  // The gap disappears with this conversion; later focusout/change events
  // must not write the removed gap's answers back.
  discarded = true;
  emit("showGapAsText", itemId, gapId);
}

function handleDropdownOptionsUpdate(next: NativeExamChoice[], correct: string | null, structural: boolean): void {
  emit("updateOptions", itemId, gapId, next, correct, structural);
}

function handleDropdownRequestClose(): void {
  emit("close", true);
}

function handleRootKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229 || event.key !== "Escape") {
    return;
  }
  if (event.repeat) {
    // A held Escape is one press: repeats close nothing.
    return;
  }
  event.preventDefault();
  // Escape keeps the typed text: typing already committed it, so both
  // commits only carry a remainder, and a focusout that follows emits
  // nothing twice.
  answerList.value?.commit();
  dropdownOptions.value?.commit();
  emit("close", true);
}

onMounted(() => {
  if (props.dropdown) {
    dropdownOptions.value?.focusFirst();
    return;
  }
  answerList.value?.focusFirst();
  const focused = document.activeElement;
  if (focused instanceof HTMLInputElement) {
    focused.select();
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      class="fixed z-30 grid w-[min(28rem,calc(100vw-16px))] gap-2 overflow-y-auto border border-navy bg-modal p-3 shadow-[var(--huleedu-shadow-md)]"
      :style="{ top: `${position.top}px`, left: `${position.left}px`, maxHeight: `${position.maxHeight}px` }"
      role="dialog"
      :aria-label="dropdown ? `Alternativ för lucka ${gapNumber}` : `Godkända svar för lucka ${gapNumber}`"
      data-test="exam-workspace-gap-popover"
      @focusout="handleFocusOut"
      @keydown="handleRootKeydown"
    >
      <ExamWorkspaceGapDropdownOptions
        v-if="dropdown"
        ref="dropdownOptions"
        :gap-id="gapId"
        :gap-number="gapNumber"
        :gap="gap"
        @update-options="handleDropdownOptionsUpdate"
        @request-close="handleDropdownRequestClose"
      />

      <div
        v-if="!dropdown"
        class="grid min-w-0 gap-1.5"
      >
        <p class="text-caps-label uppercase text-navy/80">
          Lucka {{ gapNumber }} – godkända svar
        </p>
        <ExamWorkspaceGapAnswerList
          ref="answerList"
          :values="gap?.accepted_values ?? []"
          :label="`Godkända svar för lucka ${gapNumber}`"
          :test-id="`exam-workspace-gap-values-${gapId}`"
          @commit="handleAnswersCommit"
          @draft="handleAnswersDraft"
        />
      </div>

      <ExamWorkspaceGapAutomaticValues
        v-if="!dropdown && automaticValues.length > 0"
        :values="automaticValues"
        @remove="handleRemoveAutomaticValue"
      />

      <button
        v-if="!dropdown"
        type="button"
        class="btn-ghost justify-center shadow-none"
        :disabled="showAsTextDisabledReason !== null"
        :aria-describedby="showAsTextDisabledReason !== null ? showAsTextExplanationId : undefined"
        data-test="exam-workspace-gap-as-text"
        @click="handleShowAsText"
      >
        Visa som text
      </button>
      <p
        v-if="!dropdown && showAsTextDisabledReason"
        :id="showAsTextExplanationId"
        class="text-helper text-navy/65"
        data-test="exam-workspace-gap-as-text-disabled"
      >
        {{ showAsTextDisabledReason }}
      </p>
    </div>
  </Teleport>
</template>
