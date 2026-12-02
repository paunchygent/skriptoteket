<script setup lang="ts">
/**
 * Reusable planner confirmation dialog.
 *
 * This component keeps destructive confirmations visually consistent across
 * Klassrumskartan without relying on browser-native confirm dialogs.
 */

import { SystemMessage, UiDenseActionButton } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";

const props = defineProps<{
  eyebrow: string;
  title: string;
  message: string;
  confirmLabel: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
}>();

const { message: dismissibleErrorMessage, dismiss: dismissLocalError } =
  useDismissibleMessage(() => props.errorMessage ?? null);

const emit = defineEmits<{
  (e: "cancel"): void;
  (e: "confirm"): void;
  (e: "dismiss-error"): void;
}>();

function onDismissError(): void {
  dismissLocalError();
  emit("dismiss-error");
}
</script>

<template>
  <div class="fixed inset-0 z-50 overflow-y-auto p-4">
    <button
      type="button"
      aria-label="Stäng bekräftelse"
      class="planner-overlay-backdrop"
      @click="emit('cancel')"
    />
    <div class="relative flex min-h-full items-center justify-center py-4">
      <div
        class="w-full max-w-[32rem] border border-navy/20 bg-modal p-6 shadow-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="planner-confirmation-title"
      >
        <div class="space-y-2">
          <p class="text-caps-label-dense uppercase text-critical">
            {{ eyebrow }}
          </p>
          <h2
            id="planner-confirmation-title"
            class="font-sans text-section-title text-navy"
          >
            {{ title }}
          </h2>
          <p class="text-supporting text-navy/70">
            {{ message }}
          </p>
        </div>

        <SystemMessage
          class="mt-4"
          :model-value="dismissibleErrorMessage"
          tone="failure"
          dismissible
          @dismiss="onDismissError"
        />

        <div class="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-navy/15 pt-4">
          <button
            type="button"
            class="btn-ghost"
            :disabled="isSubmitting"
            @click="emit('cancel')"
          >
            Avbryt
          </button>
          <UiDenseActionButton
            :label="confirmLabel"
            busy-label="Arbetar..."
            :busy="isSubmitting === true"
            :disabled="isSubmitting === true"
            tone="primary"
            data-test="confirm-dialog-confirm"
            @click="emit('confirm')"
          />
        </div>
      </div>
    </div>
  </div>
</template>
