<script setup lang="ts">
import { computed } from "vue";

import HelpTopicLayout from "../HelpTopicLayout.vue";
import TutorialClipThumbnails from "../tutorial/TutorialClipThumbnails.vue";
import { plannerHelpSections, plannerHelpTitles } from "../plannerHelpSections.generated";
import { useHelp } from "../useHelp";

const props = defineProps<{ section: string }>();
const { showIndex } = useHelp();

const title = computed(() => plannerHelpTitles[props.section] ?? "Klassrumskartan");
const html = computed(() => plannerHelpSections[props.section] ?? "");
</script>

<template>
  <HelpTopicLayout
    :title="title"
    @back="showIndex"
  >
    <TutorialClipThumbnails :section="props.section" />
    <!-- eslint-disable vue/no-v-html -->
    <div
      class="help-planner-content space-y-3 text-supporting text-navy"
      v-html="html"
    />
    <!-- eslint-enable vue/no-v-html -->
    <template #footer>
      <p class="text-helper text-navy/50">
        Innehållet genereras från kom igång-guiden.
      </p>
    </template>
  </HelpTopicLayout>
</template>

<style scoped>
.help-planner-content :deep(h3) {
  font-size: var(--huleedu-type-nested-title-size);
  font-weight: var(--huleedu-type-nested-title-weight);
  line-height: var(--huleedu-type-title-leading);
  margin-top: var(--huleedu-space-4);
}

.help-planner-content :deep(h4) {
  font-size: var(--huleedu-type-nested-title-size);
  font-weight: var(--huleedu-type-nested-title-weight);
  line-height: var(--huleedu-type-title-leading);
  margin-top: var(--huleedu-space-3);
}

.help-planner-content :deep(ul),
.help-planner-content :deep(ol) {
  padding-left: var(--huleedu-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--huleedu-space-1-5);
}

.help-planner-content :deep(ul) {
  list-style-type: disc;
}

.help-planner-content :deep(ol) {
  list-style-type: decimal;
}

.help-planner-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--huleedu-type-supporting-size);
  font-weight: var(--huleedu-type-supporting-weight);
}

.help-planner-content :deep(th),
.help-planner-content :deep(td) {
  border: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
  padding: var(--huleedu-space-1-5) var(--huleedu-space-2);
  text-align: left;
}

.help-planner-content :deep(th) {
  font-size: var(--huleedu-type-caps-label-size);
  font-weight: var(--huleedu-type-caps-label-weight);
  line-height: var(--huleedu-type-caps-label-leading);
  letter-spacing: var(--huleedu-type-caps-label-tracking);
  text-transform: var(--huleedu-type-caps-label-transform);
  background: var(--huleedu-canvas);
}

.help-planner-content :deep(p) {
  font-size: var(--huleedu-type-supporting-size);
  font-weight: var(--huleedu-type-supporting-weight);
  line-height: var(--huleedu-type-body-leading);
}
</style>
