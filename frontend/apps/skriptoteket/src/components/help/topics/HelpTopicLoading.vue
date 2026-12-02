<script setup lang="ts">
import HelpTopicLayout from "../HelpTopicLayout.vue";
import { UiLoadingLine } from "../../ui";
import { useHelp } from "../useHelp";

const { showIndex } = useHelp();
</script>

<template>
  <HelpTopicLayout
    title="Laddar hjälp"
    @back="showIndex"
  >
    <UiLoadingLine label="Laddar hjälp" />
  </HelpTopicLayout>
</template>
