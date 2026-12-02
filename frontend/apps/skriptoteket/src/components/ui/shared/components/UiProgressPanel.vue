<script setup lang="ts">
/**
 * Purpose:
 *     Shared processing-progress panel. Replaces Skriptoteket's
 *     TranscriptProgressPanel; HuleEdu adopts it in its processing story.
 *     Named steps render as round CJ-style step markers with connectors, and
 *     upload/processing share reuses UiProgressBar in --huleedu-action.
 *
 * Relationships:
 *     - Reuses UiProgressBar ("./UiProgressBar.vue") for the bar itself; this
 *       panel only places it in the panel grid and never restyles it.
 *     - All Swedish copy arrives through props; the panel owns no product
 *       text. The consumer formats the one upload.meta helper line itself.
 *     - The default slot after the content holds the consumer's own message
 *       (for example an abort SystemMessage).
 */

import { computed } from "vue";

import UiProgressBar from "./UiProgressBar.vue";

export type UiProgressPanelUpload = {
  label: string;
  value: number;
  max?: number;
  caption: string;
  meta?: string;
};

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    steps?: string[];
    currentStep?: number | null;
    upload?: UiProgressPanelUpload | null;
    stepsLabel?: string;
  }>(),
  {
    subtitle: undefined,
    steps: () => [],
    currentStep: null,
    upload: null,
    stepsLabel: "Steg",
  },
);

const stepCount = computed(() => props.steps.length);

function stepState(index: number): "done" | "active" | "pending" {
  if (props.currentStep === null || props.currentStep === undefined) return "pending";
  if (index < props.currentStep) return "done";
  if (index === props.currentStep) return "active";
  return "pending";
}
</script>

<template>
  <section class="huleedu-progress-panel" data-ui="progress-panel">
    <div>
      <h3 class="huleedu-progress-panel-title">{{ title }}</h3>
      <p v-if="subtitle" class="huleedu-progress-panel-subtitle">{{ subtitle }}</p>
    </div>
    <ol
      v-if="steps.length > 0"
      class="huleedu-progress-steps"
      :aria-label="stepsLabel"
      :style="{ '--huleedu-progress-step-count': stepCount }"
    >
      <li
        v-for="(name, index) in steps"
        :key="index"
        :class="stepState(index)"
        :aria-current="stepState(index) === 'active' ? 'step' : undefined"
      >
        <span class="huleedu-progress-step-marker" aria-hidden="true">{{ index + 1 }}</span>
        <span class="huleedu-progress-step-label">{{ name }}</span>
      </li>
    </ol>
    <template v-if="upload">
      <p class="huleedu-progress-panel-caption">{{ upload.caption }}</p>
      <UiProgressBar
        class="huleedu-progress-panel-bar"
        :value="upload.value"
        :max="upload.max ?? 100"
        :label="upload.label"
      />
      <p v-if="upload.meta" class="huleedu-progress-panel-meta">{{ upload.meta }}</p>
    </template>
    <slot></slot>
  </section>
</template>

<style scoped>
.huleedu-progress-panel {
  display: grid;
  gap: var(--huleedu-space-4);
  padding: var(--huleedu-space-6);
  border: var(--huleedu-border-width) solid var(--huleedu-panel-border);
  border-radius: var(--huleedu-panel-radius);
  background: var(--huleedu-surface-content);
  text-align: center;
  color: var(--huleedu-navy);
  font: var(--huleedu-type-supporting-weight) var(--huleedu-type-supporting-size) / var(--huleedu-type-body-leading) var(--huleedu-font-interface);
  max-width: 39rem;
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
}

.huleedu-progress-panel-title {
  margin: 0;
  font-size: var(--huleedu-type-nested-title-size);
  font-weight: var(--huleedu-type-nested-title-weight);
}

.huleedu-progress-panel-subtitle {
  margin: var(--huleedu-space-1) 0 0;
  color: var(--huleedu-navy-70);
}

.huleedu-progress-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  justify-content: center;
  gap: var(--huleedu-space-4);
}

.huleedu-progress-steps li {
  display: flex;
  align-items: center;
  gap: var(--huleedu-space-2);
  min-width: 0;
  font: var(--huleedu-type-action-label-weight) var(--huleedu-type-action-label-size) / var(--huleedu-type-action-label-leading) var(--huleedu-font-interface);
  color: var(--huleedu-navy-70);
}

.huleedu-progress-steps li:not(:last-child)::after {
  content: "";
  flex: none;
  width: var(--huleedu-space-10);
  height: var(--huleedu-border-width);
  background: var(--huleedu-navy-20);
  margin-inline-start: var(--huleedu-space-2);
}

.huleedu-progress-steps li.done::after {
  background: var(--huleedu-action);
}

.huleedu-progress-steps li.active {
  color: var(--huleedu-action);
}

.huleedu-progress-step-marker {
  flex: none;
  width: var(--huleedu-workbench-control-height);
  height: var(--huleedu-workbench-control-height);
  display: grid;
  place-items: center;
  border: var(--huleedu-border-width) solid var(--huleedu-workbench-control-border);
  border-radius: var(--huleedu-radius-full);
  font-size: var(--huleedu-workbench-control-text);
  font-weight: var(--huleedu-workbench-control-weight);
}

.huleedu-progress-steps li.active .huleedu-progress-step-marker {
  color: var(--button-primary-text);
  background: var(--huleedu-action);
  border-color: var(--huleedu-action);
}

.huleedu-progress-steps li.done .huleedu-progress-step-marker {
  color: var(--huleedu-action);
  background: var(--huleedu-surface-content);
  border-color: var(--huleedu-action-20);
}

.huleedu-progress-panel-caption {
  margin: 0;
}

.huleedu-progress-panel-meta {
  margin: 0;
  color: var(--huleedu-navy-70);
  font-size: var(--huleedu-type-helper-size);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 767px) {
  .huleedu-progress-panel {
    padding: var(--huleedu-space-4);
  }

  .huleedu-progress-steps {
    display: grid;
    grid-template-columns: repeat(var(--huleedu-progress-step-count), minmax(0, 1fr));
    gap: var(--huleedu-space-2);
  }

  .huleedu-progress-steps li {
    flex-direction: column;
    gap: var(--huleedu-space-1-5);
    text-align: center;
  }

  .huleedu-progress-steps li:not(:last-child)::after {
    display: none;
  }
}
</style>
