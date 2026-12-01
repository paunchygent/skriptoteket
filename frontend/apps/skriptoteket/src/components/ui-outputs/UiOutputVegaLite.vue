<script setup lang="ts">
import type { components } from "../../api/openapi";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { SystemMessage } from "../ui";

type UiVegaLiteOutput = components["schemas"]["UiVegaLiteOutput"];

const props = withDefaults(defineProps<{ output: UiVegaLiteOutput; density?: "default" | "compact" }>(), {
  density: "default",
});

const { message: vegaLiteKey, dismiss: dismissVegaLite } = useDismissibleMessage(
  () => JSON.stringify(props.output),
);
</script>

<template>
  <SystemMessage
    v-if="vegaLiteKey"
    tone="warning"
    dismissible
    @dismiss="dismissVegaLite"
  >
    <p class="text-supporting">
      Vega-Lite stöds inte ännu i klienten.
    </p>
  </SystemMessage>
</template>
