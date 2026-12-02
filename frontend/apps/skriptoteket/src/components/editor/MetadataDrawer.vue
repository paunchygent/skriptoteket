<script setup lang="ts">
import { computed } from "vue";
import type { components } from "../../api/openapi";
import { useDismissibleMessage } from "../../composables/useDismissibleMessage";
import { SystemMessage, UiDenseActionButton, UiGlyph, UiLoadingLine } from "../ui";

type ProfessionItem = components["schemas"]["ProfessionItem"];
type CategoryItem = components["schemas"]["CategoryItem"];

type MetadataDrawerProps = {
  isOpen: boolean;
  variant?: "drawer" | "panel";
  metadataTitle: string;
  metadataSlug: string;
  metadataSummary: string;
  canEditSlug: boolean;
  slugError: string | null;
  professions: ProfessionItem[];
  categories: CategoryItem[];
  selectedProfessionIds: string[];
  selectedCategoryIds: string[];
  taxonomyError: string | null;
  isLoading: boolean;
  isSaving: boolean;
};

const props = withDefaults(defineProps<MetadataDrawerProps>(), {
  variant: "drawer",
});

const { message: slugErrorMessage, dismiss: dismissSlugError } = useDismissibleMessage(() => props.slugError);
const { message: taxonomyErrorMessage, dismiss: dismissTaxonomyError } = useDismissibleMessage(
  () => props.taxonomyError,
);

function handleSlugErrorDismiss(): void {
  dismissSlugError();
  emit("update:slugError", null);
}

function handleTaxonomyErrorDismiss(): void {
  dismissTaxonomyError();
  emit("update:taxonomyError", null);
}

const isPanel = computed(() => props.variant === "panel");

const emit = defineEmits<{
  (event: "close"): void;
  (event: "save"): void;
  (event: "update:metadataTitle", value: string): void;
  (event: "update:metadataSlug", value: string): void;
  (event: "update:metadataSummary", value: string): void;
  (event: "update:slugError", value: string | null): void;
  (event: "update:taxonomyError", value: string | null): void;
  (event: "suggestSlugFromTitle"): void;
  (event: "update:selectedProfessionIds", value: string[]): void;
  (event: "update:selectedCategoryIds", value: string[]): void;
}>();

function toggleSelection(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function toggleProfession(value: string): void {
  emit("update:selectedProfessionIds", toggleSelection(props.selectedProfessionIds, value));
}

function toggleCategory(value: string): void {
  emit("update:selectedCategoryIds", toggleSelection(props.selectedCategoryIds, value));
}
</script>

<template>
  <!-- Mobile backdrop -->
  <Teleport
    v-if="!isPanel"
    to="body"
  >
    <Transition name="drawer-backdrop">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-40 bg-navy/40 md:hidden"
        @click="emit('close')"
      />
    </Transition>
  </Teleport>

  <!-- Drawer - direct grid participant on desktop -->
  <aside
    :class="[
      isPanel
        ? 'relative w-full panel-inset flex flex-col min-h-0'
        : 'fixed inset-y-0 right-0 z-50 w-full bg-modal border-l border-navy/20 shadow-md flex flex-col md:relative md:inset-auto md:z-auto md:w-full md:h-full md:overflow-hidden',
    ]"
    :role="isPanel ? 'region' : 'dialog'"
    :aria-modal="!isPanel"
    aria-labelledby="metadata-drawer-title"
  >
    <div
      v-if="isPanel"
      class="border-b border-navy/20 px-3 py-2 flex items-center justify-between gap-3"
    >
      <span
        id="metadata-drawer-title"
        class="text-caps-label-dense uppercase text-navy/60"
      >
        Verktygsinfo
      </span>
      <UiDenseActionButton
        label="Spara"
        :busy="isSaving"
        busy-label="Sparar..."
        :disabled="isSaving"
        @click="emit('save')"
      />
    </div>

    <div
      v-else
      class="border-b border-navy/20 flex items-start justify-between gap-4 p-4"
    >
      <div>
        <h2
          id="metadata-drawer-title"
          class="text-section-title text-navy"
        >
          Redigera metadata
        </h2>
        <p class="text-supporting text-navy/70">
          Uppdatera titel, sammanfattning och kategorisering.
        </p>
      </div>
      <UiDenseActionButton
        label="Stäng"
        icon-only
        @click="emit('close')"
      >
        <template #leading>
          <UiGlyph
            meaning="close"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </template>
      </UiDenseActionButton>
    </div>

    <div
      :class="[
        isPanel ? 'p-3 space-y-3' : 'flex-1 overflow-y-auto p-4 space-y-6',
      ]"
    >
      <!-- Title and Summary -->
      <div class="space-y-3">
        <div class="space-y-1">
          <label class="block text-caps-label-dense uppercase text-navy/60">
            Titel
          </label>
          <input
            :value="metadataTitle"
            type="text"
            class="w-full h-[28px] border border-navy/30 bg-panel px-2.5 text-control-value-dense text-navy shadow-none"
            placeholder="Verktygets titel"
            :disabled="isSaving"
            @input="emit('update:metadataTitle', ($event.target as HTMLInputElement).value)"
          >
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between gap-3">
            <label class="block text-caps-label-dense uppercase text-navy/60">
              URL-namn
            </label>
            <UiDenseActionButton
              label="Från titel"
              :disabled="isSaving || !canEditSlug"
              @click="emit('suggestSlugFromTitle')"
            />
          </div>

          <input
            :value="metadataSlug"
            type="text"
            class="w-full h-[28px] border border-navy/30 bg-panel px-2.5 text-control-value-dense font-mono text-navy shadow-none"
            placeholder="t.ex. mattest"
            :disabled="isSaving || !canEditSlug"
            @input="emit('update:metadataSlug', ($event.target as HTMLInputElement).value)"
          >

          <p class="text-helper-dense text-navy/60">
            Anv&auml;nds i l&auml;nken <span class="font-mono">/tools/&lt;url-namn&gt;/run</span>.
            <span v-if="!canEditSlug">URL-namn &auml;r l&aring;st efter publicering.</span>
          </p>

          <SystemMessage
            :model-value="slugErrorMessage"
            tone="failure"
            dismissible
            @dismiss="handleSlugErrorDismiss"
          />
        </div>

        <div class="space-y-1">
          <label class="block text-caps-label-dense uppercase text-navy/60">
            Sammanfattning
          </label>
          <textarea
            :value="metadataSummary"
            rows="3"
            class="w-full border border-navy/30 bg-panel px-2.5 py-1.5 text-control-value-dense text-navy shadow-none"
            placeholder="Kort beskrivning av verktyget"
            :disabled="isSaving"
            @input="emit('update:metadataSummary', ($event.target as HTMLTextAreaElement).value)"
          />
        </div>
      </div>

      <!-- Taxonomy section -->
      <div class="border-t border-navy/20 pt-3 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-caps-label-dense uppercase text-navy/60">S&ouml;kord</span>
          <UiLoadingLine
            v-if="isLoading"
            label="Laddar sökord"
          />
        </div>

        <SystemMessage
          :model-value="taxonomyErrorMessage"
          tone="failure"
          dismissible
          @dismiss="handleTaxonomyErrorDismiss"
        />

        <div
          v-if="!isLoading"
          class="space-y-3"
        >
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-caps-label-dense uppercase text-navy/60">Yrken</span>
              <span class="text-helper-dense text-navy/60">Välj minst ett</span>
            </div>
            <div class="grid gap-1.5">
              <label
                v-for="profession in professions"
                :key="profession.id"
                class="flex items-center gap-2 border border-navy/30 bg-panel px-2.5 py-1.5 shadow-none text-helper-dense text-navy hover:bg-canvas/40"
              >
                <input
                  :value="profession.id"
                  type="checkbox"
                  class="border-navy"
                  :checked="selectedProfessionIds.includes(profession.id)"
                  :disabled="isSaving"
                  @change="toggleProfession(profession.id)"
                >
                <span>{{ profession.label }}</span>
              </label>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-caps-label-dense uppercase text-navy/60">Kategorier</span>
              <span class="text-helper-dense text-navy/60">Välj minst en</span>
            </div>
            <div class="grid gap-1.5">
              <label
                v-for="category in categories"
                :key="category.id"
                class="flex items-center gap-2 border border-navy/30 bg-panel px-2.5 py-1.5 shadow-none text-helper-dense text-navy hover:bg-canvas/40"
              >
                <input
                  :value="category.id"
                  type="checkbox"
                  class="border-navy"
                  :checked="selectedCategoryIds.includes(category.id)"
                  :disabled="isSaving"
                  @change="toggleCategory(category.id)"
                >
                <span>{{ category.label }}</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      <!-- Save button -->
      <div
        v-if="!isPanel"
        class="pt-4 border-t border-navy/20"
      >
        <UiDenseActionButton
          label="Spara metadata"
          :busy="isSaving"
          busy-label="Sparar..."
          :disabled="isSaving"
          @click="emit('save')"
        />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.drawer-backdrop-enter-active,
.drawer-backdrop-leave-active {
  transition: opacity var(--huleedu-duration-slow) var(--huleedu-ease-default);
}
.drawer-backdrop-enter-from,
.drawer-backdrop-leave-to {
  opacity: 0;
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform var(--huleedu-duration-slow) var(--huleedu-ease-default),
    opacity var(--huleedu-duration-slow) var(--huleedu-ease-default);
}
.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translateX(8%);
  opacity: 0;
}
</style>
