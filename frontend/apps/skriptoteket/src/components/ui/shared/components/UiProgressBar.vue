<script setup lang="ts">
/**
 * Purpose:
 *     Render the shared determinate progress track for integrated repos.
 *
 * Relationships:
 *     - Visual-only track; the caller owns the adjacent status label
 *       (Skriptoteket keeps received/total, HuleEdu keeps percent).
 *     - Track uses the flat --huleedu-navy-10 role; fill uses --huleedu-action.
 *     - Single root carries role="progressbar" so placement and data
 *       attributes fall through with no wrapper.
 */

import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    value: number;
    max?: number;
    label: string;
  }>(),
  {
    max: 100,
  },
);

const normalizedMax = computed(() =>
  Number.isFinite(props.max) && props.max > 0 ? props.max : 100,
);

const normalizedValue = computed(() => {
  const raw = Number.isFinite(props.value) ? props.value : 0;
  return Math.min(Math.max(raw, 0), normalizedMax.value);
});

const fillPercent = computed(
  () => (100 * normalizedValue.value) / normalizedMax.value,
);
</script>

<template>
  <div
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="normalizedMax"
    :aria-valuenow="normalizedValue"
    class="h-[var(--huleedu-space-1-5)] w-full overflow-hidden bg-[var(--huleedu-navy-10)]"
    data-ui="progress-bar"
  >
    <span
      class="block h-full bg-[var(--huleedu-action)] transition-[width] duration-150 motion-reduce:transition-none"
      :style="{ width: `${fillPercent}%` }"
      aria-hidden="true"
    />
  </div>
</template>
