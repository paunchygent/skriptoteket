<script setup lang="ts">
import { ref } from "vue";

import { useDialogFocus } from "../../composables/useDialogFocus";
import { SystemMessage, UiDenseActionButton, UiDenseIconButton } from "../ui";

type CreateDraftToolModalProps = {
  isOpen: boolean;
  title: string;
  summary: string;
  error: string | null;
  isSubmitting: boolean;
};

defineProps<CreateDraftToolModalProps>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "submit"): void;
  (event: "update:title", value: string): void;
  (event: "update:summary", value: string): void;
  (event: "update:error", value: string | null): void;
}>();

const titleInputRef = ref<HTMLInputElement | null>(null);
const dialog = ref<HTMLElement | null>(null);

useDialogFocus(dialog, {
  modal: () => true,
  takesFocus: () => true,
  initialFocus: () => titleInputRef.value?.disabled ? null : titleInputRef.value,
  onClose: () => emit("close"),
});
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="isOpen"
        ref="dialog"
        tabindex="-1"
        class="fixed inset-0 z-50 flex items-center justify-center bg-navy/40"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-tool-dialog-title"
        :aria-describedby="error ? 'create-tool-dialog-error' : undefined"
        @click.self="emit('close')"
      >
        <div class="relative w-full max-w-lg mx-4 p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop bg-modal rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] shadow-md">
          <UiDenseIconButton
            label="Stäng"
            class="absolute top-3 right-3"
            :disabled="isSubmitting"
            @click="emit('close')"
          >
            &times;
          </UiDenseIconButton>

          <h2
            id="create-tool-dialog-title"
            class="text-section-title text-navy"
          >
            Skapa nytt verktyg
          </h2>
          <p class="mt-2 text-supporting text-navy/70">
            Skapa ett utkast. Du kan lägga till kod och publicera senare.
          </p>

          <div class="mt-5 space-y-field-gap">
            <div class="space-y-1">
              <label class="block text-field-label uppercase text-navy/70">
                Titel
              </label>
              <input
                ref="titleInputRef"
                :value="title"
                type="text"
                class="w-full border border-navy/20 bg-panel px-3 py-2 text-control-value text-navy"
                placeholder="T.ex. Matteprovsgenerator"
                :disabled="isSubmitting"
                @input="emit('update:title', ($event.target as HTMLInputElement).value)"
              >
            </div>

            <div class="space-y-1">
              <label class="block text-field-label uppercase text-navy/70">
                Sammanfattning (valfritt)
              </label>
              <textarea
                :value="summary"
                rows="3"
                class="w-full border border-navy/20 bg-panel px-3 py-2 text-control-value text-navy"
                placeholder="Kort beskrivning..."
                :disabled="isSubmitting"
                @input="emit('update:summary', ($event.target as HTMLTextAreaElement).value)"
              />
            </div>

            <SystemMessage
              id="create-tool-dialog-error"
              :model-value="error"
              tone="failure"
              dismissible
              @update:model-value="emit('update:error', $event)"
            />
          </div>

          <div class="mt-6 flex flex-wrap justify-end gap-workbench-control-gap">
            <button
              type="button"
              class="btn-ghost"
              :disabled="isSubmitting"
              @click="emit('close')"
            >
              Avbryt
            </button>
            <UiDenseActionButton
              label="Skapa"
              busy-label="Skapar..."
              tone="primary"
              :busy="isSubmitting"
              :disabled="isSubmitting"
              @click="emit('submit')"
            />
          </div>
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
