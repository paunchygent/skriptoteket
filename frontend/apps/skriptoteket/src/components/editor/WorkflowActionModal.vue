<script setup lang="ts">
import { computed } from "vue";

import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { SystemMessage, UiDenseActionButton, UiDenseIconButton } from "../ui";
import type { DenseActionTone } from "../ui";

type WorkflowActionMeta = {
  title: string;
  description?: string;
  confirmLabel: string;
  noteLabel: string;
  notePlaceholder: string;
};

type WorkflowActionModalProps = {
  isOpen: boolean;
  actionMeta: WorkflowActionMeta | null;
  note: string;
  showNoteField: boolean;
  error: string | null;
  blockedItems: string[];
  blockedIntro: string;
  blockedHelpLabel: string;
  isSubmitting: boolean;
  confirmButtonTone: DenseActionTone;
};

const props = defineProps<WorkflowActionModalProps>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "help"): void;
  (event: "submit"): void;
  (event: "update:note", value: string): void;
  (event: "update:error", value: string | null): void;
}>();

const { message: errorMessage, dismiss: dismissError } = useDismissibleMessage(() => props.error);

function handleErrorDismiss(): void {
  dismissError();
  emit("update:error", null);
}

const isBlocked = computed(() => props.blockedItems.length > 0);
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="isOpen && actionMeta"
        class="fixed inset-0 z-50 flex items-center justify-center bg-navy/40"
        role="dialog"
        aria-modal="true"
        aria-labelledby="workflow-modal-title"
        :aria-describedby="error ? 'workflow-modal-error' : undefined"
        @click.self="emit('close')"
      >
        <div class="relative w-full max-w-lg mx-4 p-6 bg-modal rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] shadow-md">
          <UiDenseIconButton
            label="Stäng"
            class="absolute top-3 right-3"
            @click="emit('close')"
          >
            &times;
          </UiDenseIconButton>

          <h2
            id="workflow-modal-title"
            class="text-section-title text-navy"
          >
            {{ actionMeta.title }}
          </h2>

          <p
            v-if="actionMeta.description && !isBlocked"
            class="mt-2 text-supporting text-navy/70"
          >
            {{ actionMeta.description }}
          </p>

          <SystemMessage
            v-if="!isBlocked"
            id="workflow-modal-error"
            class="mt-4"
            :model-value="errorMessage"
            tone="failure"
            dismissible
            @dismiss="handleErrorDismiss"
          />

          <div
            v-if="isBlocked"
            class="mt-4 space-y-4 text-supporting text-navy"
          >
            <p class="text-supporting text-navy/70">
              {{ blockedIntro }}
            </p>
            <ul class="space-y-1 text-navy/70">
              <li
                v-for="item in blockedItems"
                :key="item"
                class="text-supporting"
              >
                - {{ item }}
              </li>
            </ul>
            <div class="flex flex-wrap gap-3">
              <button
                type="button"
                class="btn-ghost"
                @click="emit('close')"
              >
                Stäng
              </button>
              <button
                type="button"
                class="btn-primary"
                @click="emit('help')"
              >
                {{ blockedHelpLabel }}
              </button>
            </div>
          </div>

          <form
            v-else
            class="mt-5 space-y-4"
            @submit.prevent="emit('submit')"
          >
            <div v-if="showNoteField">
              <label class="block text-field-label text-navy mb-1">
                {{ actionMeta.noteLabel }}
              </label>
              <textarea
                :value="note"
                rows="4"
                class="w-full px-3 py-2 border border-navy/20 bg-panel text-navy"
                :placeholder="actionMeta.notePlaceholder"
                :disabled="isSubmitting"
                @input="emit('update:note', ($event.target as HTMLTextAreaElement).value)"
              />
            </div>

            <div class="flex flex-wrap gap-3">
              <button
                type="button"
                class="btn-ghost"
                :disabled="isSubmitting"
                @click="emit('close')"
              >
                Avbryt
              </button>
              <UiDenseActionButton
                type="submit"
                :tone="confirmButtonTone"
                :label="actionMeta.confirmLabel"
                :busy="isSubmitting"
                busy-label="Arbetar..."
                :disabled="isSubmitting"
              />
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--huleedu-duration-default) var(--huleedu-ease-default);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
