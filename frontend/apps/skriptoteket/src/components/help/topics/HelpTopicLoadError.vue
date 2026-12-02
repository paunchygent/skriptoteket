<script setup lang="ts">
import HelpTopicLayout from "../HelpTopicLayout.vue";
import { UiLoadFailed } from "../../ui";
import { useHelp } from "../useHelp";

const { showIndex } = useHelp();

const emit = defineEmits<{
  retry: [];
}>();
</script>

<template>
  <HelpTopicLayout
    title="Kunde inte ladda"
    @back="showIndex"
  >
    <UiLoadFailed
      message="Hjälpavsnittet kunde inte laddas. Försök igen eller välj ett annat ämne."
      @retry="emit('retry')"
    />
  </HelpTopicLayout>
</template>
