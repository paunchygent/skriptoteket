<script setup lang="ts">
/**
 * Purpose:
 *     Render a quiet loading line for longer loads: three moving dots with a
 *     short text naming what loads (for example "Laddar uppsatser").
 *
 * Relationships:
 *     - The root live region is always rendered, so assistive technology sees
 *       the status before the 300 ms delay elapses and the dots appear.
 *     - The delay keeps quick loads from flashing; quick actions instead use
 *       UiDenseActionButton's busy state.
 *     - Under `prefers-reduced-motion` the dots sit still at reduced opacity.
 *     - Uses the same slot geometry as UiLoadFailed, so a load swaps between
 *       loading and failure without moving the page.
 */

import { onBeforeUnmount, onMounted, ref } from "vue";

const props = withDefaults(
  defineProps<{
    label: string;
    delayMs?: number;
  }>(),
  {
    delayMs: 300,
  },
);

const shown = ref(props.delayMs <= 0);
let timer: ReturnType<typeof setTimeout> | undefined;

onMounted(() => {
  if (props.delayMs <= 0) {
    shown.value = true;
    return;
  }
  timer = setTimeout(() => {
    shown.value = true;
  }, props.delayMs);
});

onBeforeUnmount(() => {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }
});
</script>

<template>
  <div class="huleedu-loading-line" role="status" data-ui="loading-line">
    <span v-if="shown" class="huleedu-loading-row">
      <span class="huleedu-loading-dots" aria-hidden="true"
        ><i></i><i></i><i></i></span
      ><span>{{ label }}</span>
    </span>
  </div>
</template>

<style scoped>
.huleedu-loading-line {
  display: grid;
  justify-items: center;
  align-content: center;
  padding: var(--huleedu-space-12) var(--huleedu-space-6);
  color: var(--huleedu-navy-70);
  font: var(--huleedu-type-supporting-weight) var(--huleedu-type-supporting-size)/var(--huleedu-type-body-leading) var(--huleedu-font-interface);
  text-align: center;
}

.huleedu-loading-row {
  display: inline-flex;
  align-items: center;
  gap: var(--huleedu-space-2);
}

.huleedu-loading-dots {
  display: inline-flex;
  gap: var(--huleedu-loading-dot-gap);
}

.huleedu-loading-dots i {
  display: block;
  width: var(--huleedu-loading-dot-size);
  height: var(--huleedu-loading-dot-size);
  border-radius: var(--huleedu-radius-full);
  background: currentColor;
  animation: huleedu-loading-dot var(--huleedu-loading-dot-cycle) infinite ease-in-out;
}

.huleedu-loading-dots i:nth-child(2) {
  animation-delay: calc(var(--huleedu-loading-dot-cycle) * 0.125);
}

.huleedu-loading-dots i:nth-child(3) {
  animation-delay: calc(var(--huleedu-loading-dot-cycle) * 0.25);
}

@keyframes huleedu-loading-dot {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .huleedu-loading-dots i {
    animation: none;
    opacity: 0.6;
  }
}
</style>
