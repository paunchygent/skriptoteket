<script setup lang="ts">
import { computed } from "vue";

import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { SystemMessage } from "../ui";

const props = withDefaults(defineProps<{ output: unknown; density?: "default" | "compact" }>(), {
  density: "default",
});

const details = computed(() => {
  try {
    return JSON.stringify(props.output, null, 2);
  } catch {
    return String(props.output);
  }
});

const { message: unknownKey, dismiss: dismissUnknown } = useDismissibleMessage(() => details.value);
</script>

<template>
  <SystemMessage
    v-if="unknownKey"
    tone="warning"
    dismissible
    @dismiss="dismissUnknown"
  >
    <p class="text-nested-title text-warning">
      Okänt output-format
    </p>
    <pre class="mt-2 whitespace-pre-wrap font-mono text-helper text-navy/80">{{ details }}</pre>
  </SystemMessage>
</template>
