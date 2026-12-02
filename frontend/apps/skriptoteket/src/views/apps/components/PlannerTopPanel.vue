<script setup lang="ts">
/**
 * Shared top panel for the classroom planner workspace.
 *
 * This component keeps the class/workspace header stable across overview,
 * grouping, and seating so the segmented toggle, exit action, and compact
 * supporting information do not shift size or position when teachers move
 * between modes.
 */

import { computed, ref, type Component } from "vue";

import {
  IconGroupsWorkspace,
  IconRules,
  IconSeatingPlan,
} from "../../../components/icons";
import {
  UiDenseIconButton,
  UiSaveStatus,
  UiSegmentedToggle,
  type UiSaveStatusKind,
  type UiSaveStatusLabels,
  type UiSegmentedToggleOption,
} from "../../../components/ui";
import { UiGlyph, type UiGlyphMeaning } from "../../../components/ui/shared";

type WorkspaceMode = "overview" | "grouping" | "seating" | "rules";
type StatusTone = "neutral" | "success" | "warning" | "danger";

const props = withDefaults(
  defineProps<{
    title: string;
    contextLabel?: string | null;
    modeValue: WorkspaceMode;
    showGroupingOption?: boolean;
    showSeatingOption?: boolean;
    showRulesOption?: boolean;
    groupingDisabledReason?: string | null;
    seatingDisabledReason?: string | null;
    rulesDisabledReason?: string | null;
    supportingText?: string | null;
    compactStatusMessage?: string | null;
    statusLabel?: string | null;
    statusMessage?: string | null;
    statusTone?: StatusTone;
    saveKind?: UiSaveStatusKind;
    conflictMessage?: string | null;
    saveLabels?: Partial<UiSaveStatusLabels> | null;
    saveActionDisabled?: boolean;
    exitLabel?: string;
  }>(),
  {
    contextLabel: null,
    showGroupingOption: true,
    showSeatingOption: true,
    showRulesOption: true,
    groupingDisabledReason: null,
    seatingDisabledReason: null,
    rulesDisabledReason: null,
    supportingText: null,
    compactStatusMessage: null,
    statusLabel: null,
    statusMessage: null,
    statusTone: "neutral",
    saveKind: "none",
    conflictMessage: null,
    saveLabels: null,
    saveActionDisabled: false,
    exitLabel: "Avsluta",
  },
);

const emit = defineEmits<{
  (e: "update:modeValue", value: WorkspaceMode): void;
  (e: "exit"): void;
  (e: "reload"): void;
  (e: "retry"): void;
}>();

const modeSheetOpen = ref(false);

const workspaceOptions = computed<UiSegmentedToggleOption[]>(() => {
  const options: UiSegmentedToggleOption[] = [
    { value: "overview", label: "Översikt", dataTest: "planner-mode-overview" },
  ];

  if (props.showGroupingOption) {
    options.push({
      value: "grouping",
      label: "Grupper",
      disabled: Boolean(props.groupingDisabledReason),
      title: props.groupingDisabledReason ?? undefined,
      dataTest: "planner-mode-grouping",
    });
  }

  if (props.showSeatingOption) {
    options.push({
      value: "seating",
      label: "Sittplatser",
      disabled: Boolean(props.seatingDisabledReason),
      title: props.seatingDisabledReason ?? undefined,
      dataTest: "planner-mode-seating",
    });
  }

  if (props.showRulesOption) {
    options.push({
      value: "rules",
      label: "Regler",
      disabled: Boolean(props.rulesDisabledReason),
      title: props.rulesDisabledReason ?? undefined,
      dataTest: "planner-mode-rules",
    });
  }

  return options;
});

type ModeMetadata = {
  label: string;
  subtitle: string;
} & ({ glyph: UiGlyphMeaning; icon?: never } | { glyph?: never; icon: Component });

const modeMetadata: Record<WorkspaceMode, ModeMetadata> = {
  overview: {
    label: "Översikt",
    subtitle: "Snabböversikt",
    glyph: "overview",
  },
  grouping: {
    label: "Grupper",
    subtitle: "Gruppindelning",
    icon: IconGroupsWorkspace,
  },
  seating: {
    label: "Sittplatser",
    subtitle: "Klassrumskarta",
    icon: IconSeatingPlan,
  },
  rules: {
    label: "Regler",
    subtitle: "Regler och relationer",
    icon: IconRules,
  },
};
const activeModeOption = computed(() => {
  return workspaceOptions.value.find((option) => option.value === props.modeValue)
    ?? workspaceOptions.value[0];
});
const activeModeLabel = computed(() => {
  const value = activeModeOption.value?.value;
  if (value === "overview" || value === "grouping" || value === "seating" || value === "rules") {
    return modeMetadata[value].label;
  }
  return activeModeOption.value?.label ?? "Översikt";
});

function selectWorkspaceMode(value: string): void {
  if (value === "overview" || value === "grouping" || value === "seating" || value === "rules") {
    modeSheetOpen.value = false;
    emit("update:modeValue", value);
  }
}

function openModeSheet(): void {
  modeSheetOpen.value = true;
}

function closeModeSheet(): void {
  modeSheetOpen.value = false;
}

function modeOptionMetadata(option: UiSegmentedToggleOption): ModeMetadata {
  const value = option.value;
  if (value === "overview" || value === "grouping" || value === "seating" || value === "rules") {
    return modeMetadata[value];
  }
  return {
    label: option.label,
    subtitle: option.title ?? "",
    glyph: "overview",
  };
}
</script>

<template>
  <article class="planner-top-panel space-y-3 border border-navy bg-panel p-4">
    <div class="planner-top-panel-heading flex items-start justify-between gap-3 border-b border-navy/20 pb-3">
      <div class="min-w-0 space-y-1">
        <h2 class="planner-shell-title">
          {{ title }}
        </h2>
        <p
          v-if="contextLabel"
          class="planner-top-panel-context text-supporting text-navy/70"
        >
          {{ contextLabel }}
        </p>
      </div>

      <UiDenseIconButton
        :label="exitLabel"
        class="planner-top-panel-exit shrink-0"
        :title="exitLabel"
        data-test="planner-exit"
        @click="emit('exit')"
      >
        <UiGlyph
          meaning="close"
          class="size-(--huleedu-workbench-icon-size)"
          :stroke-width="2.5"
        />
      </UiDenseIconButton>
    </div>

    <div class="planner-desktop-mode-switch">
      <UiSegmentedToggle
        :model-value="modeValue"
        :options="workspaceOptions"
        aria-label="Välj arbetsyta i planeringen"
        data-test="planner-workspace-switch"
        density="default"
        variant="workspace"
        :columns="workspaceOptions.length"
        width="full"
        @update:model-value="selectWorkspaceMode"
      />
    </div>

    <div
      class="planner-phone-mode-switch"
      data-test="planner-phone-mode-switch"
    >
      <button
        type="button"
        class="btn-primary"
        data-test="planner-phone-active-mode"
        @click="openModeSheet"
      >
        {{ activeModeLabel }}
      </button>
      <button
        type="button"
        class="btn-ghost min-w-20"
        data-test="planner-phone-mode-sheet-trigger"
        :aria-expanded="modeSheetOpen"
        aria-haspopup="dialog"
        @click="openModeSheet"
      >
        Lägen
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="modeSheetOpen"
        class="planner-phone-sheet-backdrop"
        data-test="planner-phone-mode-sheet-backdrop"
        @click="closeModeSheet"
      />
      <section
        v-if="modeSheetOpen"
        class="planner-phone-mode-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="planner-phone-mode-sheet-title"
        data-test="planner-phone-mode-sheet"
        tabindex="-1"
        @keydown.esc="closeModeSheet"
      >
        <div class="planner-phone-sheet-handle" />
        <div class="flex items-center justify-between gap-3 border-b border-navy/20 pb-3">
          <h2
            id="planner-phone-mode-sheet-title"
            class="font-sans text-section-title text-navy"
          >
            Byt läge
          </h2>
          <UiDenseIconButton
            label="Stäng lägesväljaren"
            data-test="planner-phone-mode-sheet-close"
            @click="closeModeSheet"
          >
            <UiGlyph
              meaning="close"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
            />
          </UiDenseIconButton>
        </div>

        <div class="mt-3 grid gap-2">
          <button
            v-for="option in workspaceOptions"
            :key="option.value"
            type="button"
            class="planner-phone-mode-sheet-row"
            :class="modeValue === option.value ? 'planner-phone-mode-sheet-row-active' : ''"
            :aria-pressed="modeValue === option.value"
            :disabled="option.disabled"
            :title="option.disabled ? option.title : undefined"
            :data-test="`planner-phone-mode-sheet-${option.value}`"
            @click="selectWorkspaceMode(option.value)"
          >
            <UiGlyph
              v-if="modeOptionMetadata(option).glyph"
              :meaning="modeOptionMetadata(option).glyph!"
              :stroke-width="2.25"
              class="size-(--huleedu-navigation-icon-size) shrink-0"
            />
            <component
              :is="modeOptionMetadata(option).icon"
              v-else
              class="size-(--huleedu-navigation-icon-size) shrink-0"
            />
            <span class="min-w-0 flex-1">
              <span class="block text-action-label">
                {{ modeOptionMetadata(option).label }}
              </span>
              <span class="block text-supporting text-navy/60">
                {{ option.disabled ? option.title : modeOptionMetadata(option).subtitle }}
              </span>
            </span>
            <UiGlyph
              v-if="modeValue === option.value"
              meaning="selected"
              class="size-(--huleedu-workbench-icon-size)"
              :stroke-width="2.5"
              aria-hidden="true"
            />
            <UiGlyph
              v-else
              meaning="more-actions"
              class="size-(--huleedu-workbench-icon-size) text-navy/35"
              :stroke-width="2.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
    </Teleport>

    <div class="planner-top-panel-status flex min-h-[2rem] flex-wrap items-center gap-2 text-supporting text-navy/65">
      <UiSaveStatus
        :kind="saveKind"
        :conflict-message="conflictMessage ?? undefined"
        :labels="saveLabels ?? undefined"
        :action-disabled="saveActionDisabled"
        data-test="planner-top-panel-save-status"
        @reload="emit('reload')"
        @retry="emit('retry')"
      />
      <span
        v-if="statusMessage"
        data-test="planner-top-panel-status-message"
        class="planner-top-panel-status-copy text-helper-dense text-navy/55"
      >
        {{ statusMessage }}
      </span>
      <span
        v-if="supportingText"
        data-test="planner-top-panel-supporting-text"
        class="planner-top-panel-status-copy text-helper-dense text-navy/55"
      >
        {{ supportingText }}
      </span>
      <span
        v-if="compactStatusMessage"
        data-test="planner-top-panel-compact-status-message"
        class="planner-top-panel-compact-status-message text-helper-dense text-navy/55"
      >
        {{ compactStatusMessage }}
      </span>
    </div>
  </article>
</template>
