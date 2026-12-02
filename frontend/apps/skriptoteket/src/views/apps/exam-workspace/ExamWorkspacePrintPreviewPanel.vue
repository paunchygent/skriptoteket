<script setup lang="ts">
/**
 * Exam workspace Förhandsgranska panel.
 *
 * Domain purpose:
 *   Show the saved student print copy beside the editor as one image per
 *   printed page (W5). The last ready pages stay visible while a new render
 *   runs or the exam cannot be rendered, and the panel scrolls to the
 *   selected question's first page. It holds no render state; the view owns
 *   that through `useExamWorkspacePrintPreview`.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView` inside `.ws__body`, after the editor
 *     pane; state and transport come from `useExamWorkspacePrintPreview`.
 */

import { computed, nextTick, ref, watch } from "vue";

import { UiGlyph, UiLoadingLine } from "../../../components/ui";
import ExamWorkspaceColumnHandle from "./ExamWorkspaceColumnHandle.vue";

const props = withDefaults(
  defineProps<{
    pages: string[];
    /** Question item id -> 0-based page its first printed page sits on. */
    questionPages: Record<string, number>;
    loading: boolean;
    blocked: boolean;
    message: string | null;
    selectedItemId: string | null;
    /** The desktop resize handle is wanted; only ever set on desktop. */
    handle?: boolean;
  }>(),
  { handle: false },
);

const emit = defineEmits<{
  close: [];
  /** The resize handle reports a dragged or stepped width in px. */
  set: [px: number];
  /** The resize handle resets to the default width on double-click. */
  reset: [];
  /** Enter on the resize handle; the view closes the panel like its ×. */
  "toggle-collapse": [];
}>();

const scrollArea = ref<HTMLElement | null>(null);

/** The loading line label while a render runs: what the panel waits for. */
const loadingLabel = computed(() =>
  props.pages.length > 0 ? "Uppdaterar förhandsgranskningen" : "Skapar förhandsgranskning",
);

/** The one status line under the panel's head, or null when the pages speak for themselves. */
const status = computed(() => {
  if (props.blocked) {
    return props.pages.length > 0
      ? "Förhandsgranskningen visar den senaste utskriften."
      : "Förhandsgranskningen visas när provet går att skriva ut.";
  }
  return null;
});

function scrollToSelectedPage(): void {
  if (props.selectedItemId === null) return;
  const page = props.questionPages[props.selectedItemId];
  if (page === undefined) return;
  const target = scrollArea.value?.querySelector<HTMLElement>(`[data-page-index="${page}"]`);
  target?.scrollIntoView({ block: "start" });
}

// The selected question's page, or a new render, moves the preview to it.
watch(
  () => [props.selectedItemId, props.pages] as const,
  async () => {
    await nextTick();
    scrollToSelectedPage();
  },
  { immediate: true },
);
</script>

<template>
  <aside
    class="pp"
    role="complementary"
    aria-label="Förhandsgranska"
    data-test="exam-workspace-print-preview"
  >
    <div class="pp__frame">
      <div class="pp__head">
        <h2 class="pp__title">
          Förhandsgranska
        </h2>
        <button
          type="button"
          class="xw-btn xw-btn--icon xw-btn--ghost"
          aria-label="Stäng förhandsgranskningen"
          title="Stäng"
          data-test="exam-workspace-print-preview-close"
          @click="emit('close')"
        >
          <UiGlyph
            meaning="close"
            class="size-(--huleedu-navigation-icon-size)"
          />
        </button>
      </div>
      <div
        ref="scrollArea"
        class="pp__body"
      >
        <UiLoadingLine
          v-if="loading"
          :label="loadingLabel"
          data-test="exam-workspace-print-preview-status"
        />
        <p
          v-if="!loading && status"
          class="pp__status"
          role="status"
          data-test="exam-workspace-print-preview-status"
        >
          {{ status }}
        </p>
        <p
          v-if="message"
          class="pp__detail"
          data-test="exam-workspace-print-preview-message"
        >
          {{ message }}
        </p>
        <img
          v-for="(page, index) in pages"
          :key="index"
          class="pp__page"
          :src="page"
          :alt="`Sida ${index + 1}`"
          :data-page-index="index"
        >
      </div>
    </div>
    <ExamWorkspaceColumnHandle
      v-if="handle"
      edge="side"
      column="preview"
      controls="exam-workspace-side-panel"
      label="Ändra bredd på panelen"
      @set="emit('set', $event)"
      @reset="emit('reset')"
      @toggle-collapse="emit('toggle-collapse')"
    />
  </aside>
</template>

<style scoped>
.pp {
  display: flex; flex-direction: column; min-height: 0; position: relative;
  border-left: var(--huleedu-border-width) solid var(--huleedu-surface-divider); background: var(--huleedu-canvas);
}
.pp__head {
  display: flex; align-items: center; gap: var(--huleedu-space-3); flex: none; height: 52px;
  padding: 0 var(--huleedu-space-3) 0 var(--huleedu-space-5); border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}
.pp__title { flex: 1; margin: 0; font-size: var(--huleedu-type-section-title-size); font-weight: var(--huleedu-type-section-title-weight); line-height: var(--huleedu-type-title-leading); }
.pp__frame { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; }
.pp__body {
  display: grid; align-content: start; gap: var(--huleedu-space-4); flex: 1; min-height: 0; overflow-y: auto;
  padding: var(--huleedu-panel-inset-phone);
}
@media (width >= 48rem) {
  .pp__body { padding: var(--huleedu-panel-inset-tablet); }
}
@media (width >= 64rem) {
  .pp__body { padding: var(--huleedu-panel-inset-desktop); }
}
.pp__status { margin: 0; font-size: var(--huleedu-type-supporting-size); font-weight: var(--huleedu-type-supporting-weight); color: var(--huleedu-navy-60); }
.pp__detail { margin: 0; font-size: var(--huleedu-type-helper-size); font-weight: var(--huleedu-type-helper-weight); color: var(--huleedu-navy-60); }
.pp__page {
  display: block; width: 100%; height: auto; border: var(--huleedu-border-width) solid var(--huleedu-panel-border);
  border-radius: var(--huleedu-radius-md); background: var(--huleedu-surface-content);
}
/* Tablets have no room for a third column, so the panel floats over the editor like the drawer. */
@media (max-width: 1279px) {
  .pp {
    position: absolute; top: 12px; right: 12px; bottom: 12px; z-index: 12; overflow: hidden;
    width: min(var(--xw-float), calc(100% - 24px));
    border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius);
    background: var(--huleedu-modal); box-shadow: var(--huleedu-shadow-md);
  }
}
@media (min-width: 1280px) {
  /* Below its minimum the panel keeps its minimum layout and scrolls inside itself. */
  .pp__frame { overflow-x: auto; }
  .pp__frame > * { min-width: var(--xw-preview-min); }
}
</style>
