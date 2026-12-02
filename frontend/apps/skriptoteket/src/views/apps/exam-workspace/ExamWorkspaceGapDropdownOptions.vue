<script setup lang="ts">
/**
 * Exam workspace gap dropdown options editor.
 *
 * Domain purpose:
 *   Edit one dropdown gap's options as one row per option with a radio for
 *   the correct one, an editable text, move up/down and remove, plus a
 *   glyph-only add button ("Lägg till alternativ" accessible name and
 *   tooltip). Radio, add, remove and move emit the whole option state at
 *   once (one patch each); typed option text commits while typing and is
 *   stored after the typing pause, and rides along with the next such emit.
 *   Enter commits and requests close; the correct option cannot be removed;
 *   a gap with no correct option shows no radio checked, keeps that state
 *   through add, move, remove and text edits, and lets every option be
 *   removed. Removing a row keeps the editor open; focus moves first,
 *   synchronously, to the previous row's text input, else the next row's,
 *   else the add control. Enter pressed while an IME composition is active
 *   belongs to the composition and is ignored.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceGapPopover` for the dropdown-gap section,
 *     which attaches the item and gap ids, converts `requestClose` to its
 *     public close event, and calls `commit()` on close.
 */

import { computed, nextTick, reactive, ref, useId } from "vue";

import type { NativeExamChoice, NativeExamGap } from "../../../api/examWorkspace";
import { UiGlyph } from "../../../components/ui";
import { bodyText, plainBody } from "./examWorkspaceRichText";

const REMOVE_CORRECT_COPY = "Markera ett annat alternativ som rätt först";

const props = defineProps<{
  gapId: string;
  gapNumber: number;
  gap: NativeExamGap | null;
}>();

const emit = defineEmits<{
  updateOptions: [options: NativeExamChoice[], correctOptionId: string | null, structural: boolean];
  requestClose: [];
}>();

const root = ref<HTMLElement | null>(null);
const removeHintId = useId();
const optionsLabelId = useId();

// Typed option text by option id, until a commit or a structural edit carries it.
const optionDrafts = reactive<Record<string, string>>({});
const options = computed(() => props.gap?.options ?? []);
// A gap with no correct option stays that way until the teacher picks a radio.
const correctOptionId = computed<string | null>(() => props.gap?.correct_option_id ?? null);

function optionText(option: NativeExamChoice): string {
  return optionDrafts[option.choice_id] ?? bodyText(option.body);
}

function optionLabel(option: NativeExamChoice, index: number): string {
  return optionText(option) || `Alternativ ${index + 1}`;
}

/** The stored options with typed text applied; untouched options keep their identity. */
function optionsWithDrafts(): NativeExamChoice[] {
  return options.value.map((option) => {
    const typed = optionDrafts[option.choice_id];
    return typed === undefined || typed === bodyText(option.body)
      ? option
      : { ...option, body: plainBody(typed.length > 0 ? typed : " ") };
  });
}

/** The option state already sent upward; typing that changes nothing sends nothing. */
let lastSent: { correct: string | null; options: NativeExamChoice[] } | null = null;

function sameSent(next: NativeExamChoice[], correct: string | null): boolean {
  const sent = lastSent;
  return (
    sent !== null &&
    sent.correct === correct &&
    sent.options.length === next.length &&
    next.every(
      (option, index) =>
        option.choice_id === sent.options[index]?.choice_id &&
        bodyText(option.body) === bodyText(sent.options[index]?.body ?? []),
    )
  );
}

function emitOptions(next: NativeExamChoice[], correct: string | null, structural: boolean): void {
  for (const key of Object.keys(optionDrafts)) {
    delete optionDrafts[key];
  }
  lastSent = { correct, options: next };
  emit("updateOptions", next, correct, structural);
}

/** Commit the option text typed so far without clearing it, once per content. */
function emitTypingOptions(): void {
  const next = optionsWithDrafts();
  if (
    sameSent(next, correctOptionId.value) ||
    next.every((option, index) => option === options.value[index])
  ) {
    return;
  }
  lastSent = { correct: correctOptionId.value, options: next };
  emit("updateOptions", next, correctOptionId.value, false);
}

function commit(): void {
  if (Object.keys(optionDrafts).length === 0) {
    return;
  }
  emitTypingOptions();
}

function handleOptionInput(choiceId: string, event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    optionDrafts[choiceId] = target.value;
    // Typing commits while it happens; the owner stores it after its pause.
    emitTypingOptions();
  }
}

function handleOptionEnter(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229 || event.key !== "Enter") {
    return;
  }
  event.preventDefault();
  commit();
  emit("requestClose");
}

function optionInput(choiceId: string): HTMLInputElement | null {
  return root.value?.querySelector<HTMLInputElement>(
    `[data-test="exam-workspace-gap-option-text-${choiceId}"]`,
  ) ?? null;
}

function handleSelectCorrect(choiceId: string): void {
  emitOptions(optionsWithDrafts(), choiceId, true);
}

function nextOptionId(): string {
  const used = new Set(options.value.map((option) => option.choice_id));
  for (let number = 1; ; number += 1) {
    const candidate = `choice_${String(number).padStart(3, "0")}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }
}

function handleAddOption(): void {
  const choiceId = nextOptionId();
  emitOptions(
    [...optionsWithDrafts(), { body: plainBody(" "), choice_id: choiceId }],
    correctOptionId.value,
    true,
  );
  void nextTick(() => optionInput(choiceId)?.focus());
}

function handleRemoveOption(choiceId: string): void {
  if (choiceId === correctOptionId.value) {
    return;
  }
  // The row and its button disappear with the re-render; move focus first,
  // synchronously, or the browser fires focusout with no relatedTarget and
  // the popover closes.
  const index = options.value.findIndex((option) => option.choice_id === choiceId);
  const neighbour = options.value[index - 1] ?? options.value[index + 1];
  if (neighbour) {
    optionInput(neighbour.choice_id)?.focus();
  } else {
    root.value?.querySelector<HTMLElement>('[data-test="exam-workspace-gap-option-add"]')?.focus();
  }
  emitOptions(
    optionsWithDrafts().filter((option) => option.choice_id !== choiceId),
    correctOptionId.value,
    true,
  );
}

function handleMoveOption(index: number, step: -1 | 1): void {
  const next = optionsWithDrafts();
  const target = index + step;
  if (target < 0 || target >= next.length) {
    return;
  }
  const moved = next[index];
  next[index] = next[target];
  next[target] = moved;
  emitOptions(next, correctOptionId.value, true);
  // The clicked button moves with the row or becomes disabled; the text stays put.
  void nextTick(() => optionInput(moved.choice_id)?.focus());
}

function focusFirst(): void {
  const target = options.value.find((option) => bodyText(option.body) === "") ?? options.value[0];
  if (target) {
    optionInput(target.choice_id)?.focus();
    return;
  }
  // An empty dropdown gap has no option row to focus; put focus on the
  // add control, so Tom lucka always lands inside the popover and Enter
  // or Space adds the first option.
  root.value?.querySelector<HTMLElement>('[data-test="exam-workspace-gap-option-add"]')?.focus();
}

defineExpose({ commit, focusFirst });
</script>

<template>
  <div
    ref="root"
    class="grid min-w-0 gap-1.5"
    role="group"
    :aria-labelledby="optionsLabelId"
    data-test="exam-workspace-gap-options"
  >
    <p
      :id="optionsLabelId"
      class="text-caps-label uppercase text-navy/80"
    >
      Lucka {{ gapNumber }} – alternativ i rullistan
    </p>
    <div
      v-for="(option, index) in options"
      :key="option.choice_id"
      class="flex min-w-0 items-center gap-1"
      :data-test="`exam-workspace-gap-option-${option.choice_id}`"
    >
      <input
        type="radio"
        class="h-4 w-4 shrink-0"
        :name="`gap-correct-${gapId}`"
        :checked="option.choice_id === correctOptionId"
        :aria-label="`Rätt svar: ${optionLabel(option, index)}`"
        :data-test="`exam-workspace-gap-option-correct-${option.choice_id}`"
        @change="handleSelectCorrect(option.choice_id)"
      >
      <input
        class="min-h-10 min-w-0 flex-1 border border-navy/35 bg-canvas px-3 text-control-value text-navy"
        type="text"
        :value="optionText(option)"
        :aria-label="`Alternativ ${index + 1}`"
        :data-test="`exam-workspace-gap-option-text-${option.choice_id}`"
        @input="handleOptionInput(option.choice_id, $event)"
        @change="commit"
        @keydown="handleOptionEnter"
      >
      <button
        type="button"
        class="xw-rm"
        :disabled="index === 0"
        aria-label="Flytta upp"
        title="Flytta upp"
        :data-test="`exam-workspace-gap-option-up-${option.choice_id}`"
        @click="handleMoveOption(index, -1)"
      >
        <UiGlyph
          meaning="move-up"
          class="size-(--huleedu-workbench-icon-size)"
        />
      </button>
      <button
        type="button"
        class="xw-rm"
        :disabled="index === options.length - 1"
        aria-label="Flytta ned"
        title="Flytta ned"
        :data-test="`exam-workspace-gap-option-down-${option.choice_id}`"
        @click="handleMoveOption(index, 1)"
      >
        <UiGlyph
          meaning="move-down"
          class="size-(--huleedu-workbench-icon-size)"
        />
      </button>
      <button
        type="button"
        class="xw-rm"
        :disabled="option.choice_id === correctOptionId"
        :aria-describedby="option.choice_id === correctOptionId ? removeHintId : undefined"
        aria-label="Ta bort alternativet"
        title="Ta bort alternativet"
        :data-test="`exam-workspace-gap-option-remove-${option.choice_id}`"
        @click="handleRemoveOption(option.choice_id)"
      >
        <UiGlyph
          meaning="delete"
          class="size-(--huleedu-workbench-icon-size)"
        />
      </button>
    </div>
    <p
      v-if="options.some((option) => option.choice_id === correctOptionId)"
      :id="removeHintId"
      class="text-helper text-navy/65"
      data-test="exam-workspace-gap-option-remove-hint"
    >
      {{ REMOVE_CORRECT_COPY }}
    </p>
    <button
      type="button"
      class="btn-ghost justify-center shadow-none"
      aria-label="Lägg till alternativ"
      title="Lägg till alternativ"
      data-test="exam-workspace-gap-option-add"
      @click="handleAddOption"
    >
      <UiGlyph
        meaning="add"
        class="size-(--huleedu-workbench-icon-size)"
      />
    </button>
  </div>
</template>
