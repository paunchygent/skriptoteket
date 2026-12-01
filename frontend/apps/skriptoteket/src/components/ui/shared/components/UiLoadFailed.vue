<script setup lang="ts">
/**
 * Purpose:
 *     Render a quiet load-failure line: the failure message with a retry
 *     button under it, centred in the loading slot.
 *
 * Relationships:
 *     - The loading line (UiLoadingLine) uses the same slot geometry, so a
 *       load swaps between loading and failure without moving the page.
 *     - Replaces HuleEdu's TeacherLoadFailed and Skriptoteket's red
 *       load-failure boxes; no product keeps a local copy of this line.
 *     - The retry button is the shared UiFeedbackAction in the CJ face.
 */

import UiFeedbackAction from "./UiFeedbackAction.vue";
import UiGlyph from "./UiGlyph.vue";

withDefaults(
  defineProps<{
    message: string;
    retryLabel?: string;
    retryDisabled?: boolean;
  }>(),
  {
    retryLabel: "Försök igen",
    retryDisabled: false,
  },
);

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <div class="huleedu-load-failed" role="alert" data-ui="load-failed">
    <p>{{ message }}</p>
    <UiFeedbackAction
      :disabled="retryDisabled"
      data-ui="load-failed-retry"
      @click="emit('retry')"
      ><UiGlyph meaning="retry" />{{ retryLabel }}</UiFeedbackAction
    >
  </div>
</template>

<style scoped>
.huleedu-load-failed {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: var(--huleedu-space-4);
  padding: var(--huleedu-space-12) var(--huleedu-space-6);
  color: var(--huleedu-navy-70);
  font: var(--huleedu-type-supporting-weight) var(--huleedu-type-supporting-size)/var(--huleedu-type-body-leading) var(--huleedu-font-interface);
  text-align: center;
}

.huleedu-load-failed p {
  margin: 0;
}
</style>
