<script setup lang="ts">
import { computed } from "vue";

import type { components } from "../../api/openapi";

type UiVegaLiteOutput = components["schemas"]["UiVegaLiteOutput"];

const props = withDefaults(defineProps<{ output: UiVegaLiteOutput; density?: "default" | "compact" }>(), {
  density: "default",
});

const isCompact = computed(() => props.density === "compact");
</script>

<template>
  <div
    :class="[
      isCompact ? 'p-3 border bg-panel' : 'p-4 border bg-panel',
      'border-warning text-warning',
    ]"
  >
    <p :class="[isCompact ? 'text-helper-dense' : 'text-supporting']">
      Vega-Lite stöds inte ännu i klienten.
    </p>
  </div>
</template>
