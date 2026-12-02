<script setup lang="ts">
/**
 * Exam workspace drawer frame.
 *
 * Domain purpose:
 *   The one frame for Öppna, Exportera and Provets uppgifter. On a desktop
 *   it docks as a third column and leaves focus where it was; on a tablet
 *   it floats over the editor's right edge, takes focus and closes with
 *   Escape from inside; on a phone it covers the screen as a modal dialog
 *   with Tillbaka in its head, keeps Tab inside and closes with Escape.
 *   Focus returns to the button that opened it.
 *
 * Relationships:
 *   - Rendered by `ExamWorkspaceView`; the drawer bodies fill its slot.
 *   - Keyboard and focus handling comes from `useDialogFocus`.
 */

import { computed, ref, useId } from "vue";

import { UiGlyph } from "../../../components/ui";
import { useDialogFocus } from "../../../composables/useDialogFocus";
import ExamWorkspaceColumnHandle from "./ExamWorkspaceColumnHandle.vue";
import type { ExamWorkspaceLayout } from "./useExamWorkspaceLayout";

const props = withDefaults(
  defineProps<{
    title: string;
    layout: ExamWorkspaceLayout;
    /** The header button that opened the drawer, for focus on close. */
    openerSelector: string;
    testId: string;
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
  /** Enter on the resize handle; the view closes the drawer like its ×. */
  "toggle-collapse": [];
}>();

const frame = ref<HTMLElement | null>(null);
const titleId = useId();
const isPhone = computed(() => props.layout === "phone");

useDialogFocus(frame, {
  modal: () => isPhone.value,
  takesFocus: () => props.layout !== "desktop",
  fallbackFocus: () => document.querySelector<HTMLElement>(props.openerSelector),
  onClose: () => emit("close"),
});
</script>

<template>
  <aside
    ref="frame"
    class="drawer"
    :class="`drawer--${layout}`"
    :role="isPhone ? 'dialog' : 'complementary'"
    :aria-modal="isPhone || undefined"
    :aria-labelledby="titleId"
    :tabindex="layout === 'desktop' ? undefined : -1"
    :data-test="testId"
  >
    <div class="drawer__frame">
      <div class="drawer__head">
        <button
          v-if="isPhone"
          type="button"
          class="xw-btn"
          data-test="exam-workspace-drawer-back"
          @click="emit('close')"
        >
          <UiGlyph
            meaning="back"
            class="size-(--huleedu-navigation-icon-size)"
          />Tillbaka
        </button>
        <h2
          :id="titleId"
          class="drawer__title"
        >
          {{ title }}
        </h2>
        <button
          v-if="!isPhone"
          type="button"
          class="xw-btn xw-btn--icon xw-btn--ghost"
          :aria-label="`Stäng ${title.toLowerCase()}`"
          title="Stäng"
          data-test="exam-workspace-drawer-close"
          @click="emit('close')"
        >
          <UiGlyph
            meaning="close"
            class="size-(--huleedu-navigation-icon-size)"
          />
        </button>
      </div>
      <div class="drawer__body">
        <slot />
      </div>
    </div>
    <ExamWorkspaceColumnHandle
      v-if="handle"
      edge="side"
      column="drawer"
      controls="exam-workspace-side-panel"
      label="Ändra bredd på panelen"
      @set="emit('set', $event)"
      @reset="emit('reset')"
      @toggle-collapse="emit('toggle-collapse')"
    />
  </aside>
</template>

<style scoped>
.drawer {
  display: flex; flex-direction: column; min-height: 0; outline: none; position: relative;
  border-left: var(--huleedu-border-width) solid var(--huleedu-surface-divider); background: var(--huleedu-canvas);
}
.drawer__head {
  display: flex; align-items: center; gap: var(--huleedu-space-3); flex: none; height: 52px;
  padding: 0 var(--huleedu-space-3) 0 var(--huleedu-space-5); border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}
.drawer__title { flex: 1; margin: 0; font-size: var(--huleedu-type-section-title-size); font-weight: var(--huleedu-type-section-title-weight); line-height: var(--huleedu-type-title-leading); }
.drawer__frame { display: flex; flex-direction: column; flex: 1; min-height: 0; min-width: 0; }
.drawer__body {
  display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--huleedu-section-gap); flex: 1; min-height: 0; overflow-y: auto;
  padding: var(--huleedu-panel-inset-desktop);
}
.drawer--tablet {
  position: absolute; top: 12px; right: 12px; bottom: 12px; z-index: 12; overflow: hidden;
  width: min(var(--xw-float), calc(100% - 24px));
  border: var(--huleedu-border-width) solid var(--huleedu-panel-border); border-radius: var(--huleedu-panel-radius);
  background: var(--huleedu-modal); box-shadow: var(--huleedu-shadow-md);
}
@media (min-width: 1280px) {
  /* Below its minimum the drawer keeps its minimum layout and scrolls inside itself. */
  .drawer__frame { overflow-x: auto; }
  .drawer__frame > * { min-width: var(--xw-drawer-min); }
}
.drawer--phone { position: fixed; inset: 0; z-index: 26; border: 0; background: var(--huleedu-canvas); }
.drawer--phone .drawer__head { height: 56px; padding: 0 var(--huleedu-space-4); }
.drawer--phone .drawer__body { padding: var(--huleedu-panel-inset-phone); }
</style>
