<script setup lang="ts">
import { computed } from "vue";
import InlineEditableText from "./InlineEditableText.vue";

type ScriptEditorHeaderPanelProps = {
  section?: "title" | "summary" | "full";
  metadataTitle: string;
  metadataSummary: string;
  toolSlug: string;
  isTitleSaving: boolean;
  isSummarySaving: boolean;
};

const props = withDefaults(defineProps<ScriptEditorHeaderPanelProps>(), {
  section: "full",
});

const showTitle = computed(() => props.section !== "summary");
const showSummary = computed(() => props.section !== "title");

const emit = defineEmits<{
  (event: "update:metadataTitle", value: string): void;
  (event: "update:metadataSummary", value: string): void;
  (event: "commitTitle"): void;
  (event: "commitSummary"): void;
}>();
</script>

<template>
  <div :class="showTitle && showSummary ? 'space-y-2' : ''">
    <div
      v-if="showTitle"
      class="flex flex-wrap items-start gap-2"
    >
      <div class="flex-1 min-w-[200px]">
        <InlineEditableText
          :model-value="props.metadataTitle"
          tag="h1"
          display-class="text-navy text-nested-title"
          input-class="text-nested-title"
          placeholder="Verktygets titel"
          :saving="props.isTitleSaving"
          @update:model-value="emit('update:metadataTitle', $event)"
          @commit="emit('commitTitle')"
        />
      </div>
    </div>

    <div
      v-if="showSummary"
      class="flex flex-wrap items-center gap-3"
    >
      <div class="flex-1 min-w-[220px] space-y-1">
        <InlineEditableText
          :model-value="props.metadataSummary"
          tag="p"
          display-class="text-navy/70 text-supporting"
          input-class="text-supporting"
          placeholder="Kort sammanfattning..."
          :saving="props.isSummarySaving"
          @update:model-value="emit('update:metadataSummary', $event)"
          @commit="emit('commitSummary')"
        />
        <div class="flex flex-wrap items-center gap-2 text-navy/70 text-supporting">
          <span class="uppercase text-navy/60 text-caps-label-dense">
            URL-namn
          </span>
          <span class="font-mono text-navy text-helper">
            {{ props.toolSlug }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
