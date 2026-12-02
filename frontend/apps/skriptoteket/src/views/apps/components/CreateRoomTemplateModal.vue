<script setup lang="ts">
/**
 * Room template create/edit modal.
 *
 * This modal now acts as the composition shell for the room-template editor.
 * Interactive builder state lives in the extracted editor composable, while the
 * modal keeps ownership of submit/delete transport and open/close lifecycle.
 */

import { computed, nextTick, ref, toRef } from "vue";

import { apiDelete, apiPost, apiPut } from "../../../api/client";
import { SystemMessage, UiDenseActionButton, UiDenseIconButton } from "../../../components/ui";
import { UiGlyph } from "../../../components/ui/shared";
import type { RoomTemplate } from "../classroomPlannerTypes";
import { useRoomTemplateEditorState } from "../useRoomTemplateEditorState";
import PlannerConfirmationDialog from "./PlannerConfirmationDialog.vue";
import RoomTemplateBuilderSurface from "./RoomTemplateBuilderSurface.vue";
import RoomTemplateEditorSidebar from "./RoomTemplateEditorSidebar.vue";
import RoomTemplatePreviewScene from "./RoomTemplatePreviewScene.vue";

const props = defineProps<{
  template?: RoomTemplate | null;
  deleteConfirmation?: {
    eyebrow: string;
    title: string;
    message: string;
    confirmLabel: string;
  } | null;
  saveTemplate?: (payload: {
    existingTemplate: RoomTemplate | null;
    name: string;
    grid_cols: number;
    grid_rows: number;
    seats: RoomTemplate["seats"];
    fixtures: RoomTemplate["fixtures"];
  }) => Promise<RoomTemplate>;
  deleteTemplate?: (templateId: string) => Promise<void>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "saved", template: RoomTemplate): void;
  (e: "deleted", templateId: string): void;
}>();

const isEditing = computed(() => Boolean(props.template));
const isSubmitting = ref(false);
const isDeleting = ref(false);
const isDeleteConfirmationOpen = ref(false);
const deleteError = ref<string | null>(null);
const nameRequiredMessage = "Ge klassrummet ett namn innan du sparar.";
const editorSidebar = ref<InstanceType<typeof RoomTemplateEditorSidebar> | null>(null);
const builderViewport = ref<HTMLElement | null>(null);

const {
  name,
  selectedTool,
  error,
  roomGrid,
  canShrinkCols,
  canShrinkRows,
  roomFixturePalette,
  parsedSeats,
  parsedFixtures,
  ghostPlacement,
  ghostRenderableFixture,
  builderScale,
  builderScaledSurfaceStyle,
  builderScalePercent,
  isValid,
  updateHoverState,
  focusCell,
  clearHoverState,
  toggleGridCell,
  resizeRoom,
  setBuilderViewportSize,
  zoomOut,
  zoomIn,
  zoomBuilderByFactor,
  beginBuilderGestureCamera,
  endBuilderGestureCamera,
  resetBuilderZoom,
  clearRoomContents,
} = useRoomTemplateEditorState(toRef(props, "template"), builderViewport);

const nameValidationError = computed(() => {
  return error.value === nameRequiredMessage ? nameRequiredMessage : null;
});
const modalSystemError = computed(() => {
  return error.value && error.value !== nameRequiredMessage ? error.value : null;
});
const saveButtonLabel = computed(() => {
  return isEditing.value ? "Spara" : "Skapa";
});

function updateName(value: string): void {
  name.value = value;
  if (error.value === nameRequiredMessage && value.trim().length > 0) {
    error.value = null;
  }
}

async function showNameRequiredError(): Promise<void> {
  error.value = nameRequiredMessage;
  await nextTick();
  editorSidebar.value?.focusNameInput();
}

async function submit(): Promise<void> {
  if (!isValid.value) {
    await showNameRequiredError();
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    const payload = {
      name: name.value.trim(),
      grid_cols: roomGrid.value.cols,
      grid_rows: roomGrid.value.rows,
      seats: parsedSeats.value,
      fixtures: parsedFixtures.value,
    };
    const response = props.saveTemplate
      ? await props.saveTemplate({
          existingTemplate: props.template ?? null,
          ...payload,
        })
      : isEditing.value && props.template
        ? await apiPut<RoomTemplate>(
            `/api/v1/apps/classroom.group-seating-studio/templates/${props.template.id}`,
            payload,
          )
        : await apiPost<RoomTemplate>(
            "/api/v1/apps/classroom.group-seating-studio/templates",
            payload,
          );
    emit("saved", response);
  } catch (submitError: unknown) {
    error.value = submitError instanceof Error ? submitError.message : "Kunde inte spara klassrummet.";
  } finally {
    isSubmitting.value = false;
  }
}

async function removeTemplate(): Promise<boolean> {
  if (!props.template) {
    return false;
  }

  isDeleting.value = true;
  deleteError.value = null;

  try {
    if (props.deleteTemplate) {
      await props.deleteTemplate(props.template.id);
    } else {
      await apiDelete<void>(`/api/v1/apps/classroom.group-seating-studio/templates/${props.template.id}`);
    }
    emit("deleted", props.template.id);
    return true;
  } catch {
    deleteError.value = "Det gick inte att ta bort klassrummet. Försök igen eller avbryt.";
    return false;
  } finally {
    isDeleting.value = false;
  }
}

function openDeleteConfirmation(): void {
  if (!props.template || !props.deleteConfirmation) {
    return;
  }
  deleteError.value = null;
  isDeleteConfirmationOpen.value = true;
}

function closeDeleteConfirmation(): void {
  if (isDeleting.value) {
    return;
  }
  isDeleteConfirmationOpen.value = false;
  deleteError.value = null;
}

async function confirmDeleteTemplate(): Promise<void> {
  const deleted = await removeTemplate();
  if (deleted) {
    isDeleteConfirmationOpen.value = false;
  }
}
</script>

<template>
  <div class="room-template-modal-root fixed inset-0 z-50 overflow-y-auto p-4">
    <button
      type="button"
      aria-label="Stäng modal"
      class="planner-overlay-backdrop"
      @click="emit('close')"
    />
    <div class="room-template-modal-positioner relative flex min-h-full items-start justify-center py-4">
      <div
        class="room-template-modal-panel flex max-h-[calc(100vh-1rem)] w-full max-w-[96vw] flex-col border border-navy bg-modal shadow-md 2xl:max-w-[1680px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-template-modal-title"
        data-test="room-template-modal-panel"
      >
        <div class="room-template-modal-header flex items-start justify-between gap-4 border-b border-navy/20 pb-4">
          <div class="space-y-1 px-6 pt-6 md:px-8 md:pt-8">
            <h2
              id="room-template-modal-title"
              class="font-sans text-section-title text-navy"
            >
              {{ isEditing ? "Redigera klassrum" : "Nytt klassrum" }}
            </h2>
            <p class="max-w-[40rem] text-supporting text-navy/70">
              Placera ut sittplatser och möbler i klassrummet.
            </p>
          </div>
          <UiDenseIconButton
            label="Stäng"
            class="mr-6 mt-6 shrink-0 md:mr-8 md:mt-8"
            @click="emit('close')"
          >
            <UiGlyph
              meaning="close"
              class="size-(--huleedu-workbench-icon-size)"
            />
          </UiDenseIconButton>
        </div>

        <div class="room-template-modal-body min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4 md:px-8 md:pb-8">
          <SystemMessage
            v-if="modalSystemError"
            v-model="error"
            tone="failure"
            dismissible
          />

          <div class="room-template-modal-editor-grid mt-6 grid gap-6 xl:grid-cols-[240px_minmax(0,1fr)] xl:items-start">
            <RoomTemplateEditorSidebar
              ref="editorSidebar"
              :name="name"
              :name-error="nameValidationError"
              :selected-tool="selectedTool"
              :seat-count="parsedSeats.length"
              :room-grid="roomGrid"
              :can-shrink-cols="canShrinkCols"
              :can-shrink-rows="canShrinkRows"
              :room-fixture-palette="roomFixturePalette"
              @update:name="updateName"
              @update:selected-tool="selectedTool = $event"
              @resize-room="resizeRoom($event.axis, $event.delta)"
              @clear-room="clearRoomContents"
            />

            <section class="room-template-modal-builder-column flex min-h-0 min-w-0 flex-col gap-4">
              <RoomTemplateBuilderSurface
                :room-grid="roomGrid"
                :seats="parsedSeats"
                :fixtures="parsedFixtures"
                :ghost-placement="ghostPlacement"
                :ghost-renderable-fixture="ghostRenderableFixture"
                :builder-scale="builderScale"
                :builder-scaled-surface-style="builderScaledSurfaceStyle"
                :builder-scale-percent="builderScalePercent"
                @zoom-out="zoomOut"
                @zoom-in="zoomIn"
                @zoom-by-factor="zoomBuilderByFactor"
                @gesture-start="beginBuilderGestureCamera"
                @gesture-end="endBuilderGestureCamera"
                @zoom-fit="resetBuilderZoom"
                @clear-hover="clearHoverState"
                @cell-hover="updateHoverState"
                @cell-focus="focusCell"
                @cell-click="toggleGridCell"
                @viewport-element="builderViewport = $event"
                @viewport-size="setBuilderViewportSize"
              />

              <RoomTemplatePreviewScene
                :room-grid="roomGrid"
                :seats="parsedSeats"
                :fixtures="parsedFixtures"
              />
            </section>
          </div>
        </div>

        <div class="room-template-modal-footer sticky bottom-0 flex flex-nowrap items-center justify-between gap-3 border-t border-navy/20 bg-modal px-6 py-4 md:px-8">
          <div class="room-template-modal-footer-danger shrink-0">
            <UiDenseIconButton
              v-if="isEditing"
              label="Radera klassrum"
              size="touch"
              tone="danger"
              data-test="room-template-delete-button"
              :disabled="isDeleting"
              @click="openDeleteConfirmation"
            >
              <UiGlyph
                meaning="delete"
                class="size-(--huleedu-navigation-icon-size)"
                :stroke-width="2.5"
                aria-hidden="true"
              />
            </UiDenseIconButton>
          </div>
          <div class="room-template-modal-footer-actions flex min-w-0 flex-nowrap items-center justify-end gap-3">
            <button
              type="button"
              class="btn-ghost whitespace-nowrap"
              data-test="room-template-cancel-button"
              @click="emit('close')"
            >
              <UiGlyph
                meaning="close"
                class="size-(--huleedu-workbench-icon-size)"
                :stroke-width="2.5"
              />
              <span>Avbryt</span>
            </button>
            <UiDenseActionButton
              :label="saveButtonLabel"
              busy-label="Sparar..."
              :busy="isSubmitting"
              :disabled="isSubmitting"
              tone="primary"
              class="whitespace-nowrap"
              data-test="room-template-save-button"
              @click="submit"
            >
              <template #leading>
                <UiGlyph
                  meaning="save"
                  class="size-(--huleedu-workbench-icon-size)"
                  :stroke-width="2.5"
                />
              </template>
            </UiDenseActionButton>
          </div>
        </div>
      </div>
    </div>

    <PlannerConfirmationDialog
      v-if="isDeleteConfirmationOpen && deleteConfirmation"
      v-bind="deleteConfirmation"
      :error-message="deleteError"
      :is-submitting="isDeleting"
      @cancel="closeDeleteConfirmation"
      @confirm="void confirmDeleteTemplate()"
      @dismiss-error="deleteError = null"
    />
  </div>
</template>
