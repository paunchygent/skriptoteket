<script setup lang="ts">
/**
 * Catalog item card.
 *
 * This component renders both tools and curated apps inside dashboard and
 * catalog lists. For Klassrumskartan, it now attaches a minimal entry-origin
 * state when the teacher launches the app so `Avsluta` can return to the
 * correct surface after the landing cutover.
 */

import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";

import classroomPlannerSymbolUrl from "../../assets/home/klassrumskartan/catalog/classroom-map-symbol.png";
import type { CatalogItem } from "../../types/catalog";
import { UiGlyph } from "../ui/shared";
import {
  buildClassroomPlannerEntryTarget,
  CLASSROOM_PLANNER_APP_ID,
  resolveClassroomPlannerEntryOriginFromRouteName,
} from "../../views/apps/classroomPlannerNavigation";

type Variant = "default" | "compact" | "list";

type Props = {
  item: CatalogItem;
  isToggling?: boolean;
  variant?: Variant;
};

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: "favorite-toggled", payload: { id: string; isFavorite: boolean }): void;
}>();

const isCuratedApp = computed(() => props.item.kind === "curated_app");
const isCompact = computed(() => props.variant === "compact");
const isList = computed(() => props.variant === "list");
const actionLabel = computed(() => (isCuratedApp.value ? "Öppna" : "Välj"));
const isInteractive = computed(() => isCompact.value || isList.value);
const compactCardSymbolUrl = computed(() => {
  if (!isCompact.value) {
    return null;
  }
  if (props.item.kind === "curated_app" && props.item.app_id === CLASSROOM_PLANNER_APP_ID) {
    return classroomPlannerSymbolUrl;
  }
  return null;
});
const router = useRouter();
const route = useRoute();

const actionTarget = computed(() => {
  if (props.item.kind === "curated_app") {
    if (props.item.app_id === CLASSROOM_PLANNER_APP_ID) {
      return buildClassroomPlannerEntryTarget(
        resolveClassroomPlannerEntryOriginFromRouteName(route.name),
      );
    }
    return { name: "app-detail", params: { appId: props.item.app_id } };
  }
  return { name: "tool-run", params: { slug: props.item.slug } };
});

function handleToggle(): void {
  emit("favorite-toggled", { id: props.item.id, isFavorite: props.item.is_favorite });
}

function handleCardActivate(): void {
  if (!isInteractive.value) return;
  router.push(actionTarget.value);
}

function handleCardKeydown(event: KeyboardEvent): void {
  if (!isInteractive.value) return;
  if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
    event.preventDefault();
    handleCardActivate();
  }
}
</script>

<template>
  <article
    data-catalog-card
    :role="isInteractive ? 'link' : undefined"
    :tabindex="isInteractive ? 0 : undefined"
    :aria-label="isInteractive ? `${actionLabel} ${item.title}` : undefined"
    :class="[
      'relative border transition-colors duration-150',
      isList ? 'px-4 py-3 bg-panel border-navy/15' : 'border-navy/20 bg-panel',
      isCompact ? 'flex flex-col h-full p-3 compact-card' : (!isList && 'p-4'),
      isInteractive ? 'catalog-card-interactive' : '',
    ]"
    @click="handleCardActivate"
    @keydown="handleCardKeydown"
  >
    <div
      v-if="isCompact"
      class="grid h-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_1fr_auto] gap-x-3 gap-y-2"
    >
      <h3 class="min-w-0 text-navy catalog-title clamp-2 compact-title col-start-1 row-start-1 text-list-item-title">
        {{ item.title }}
      </h3>
      <div
        v-if="compactCardSymbolUrl"
        class="col-start-2 row-span-2 row-start-2 flex h-16 w-16 items-center justify-center overflow-hidden border border-navy/20 bg-canvas"
        aria-hidden="true"
      >
        <img
          :src="compactCardSymbolUrl"
          alt=""
          class="h-full w-full object-cover"
        >
      </div>
      <div class="col-start-1 row-start-2 min-h-5">
        <span
          v-if="isCuratedApp"
          class="inline-flex items-center self-start h-5 px-2 py-0 uppercase border border-navy/60 bg-canvas text-navy text-workbench-control"
        >
          Kurerad app
        </span>
      </div>
      <button
        type="button"
        :disabled="isToggling"
        :aria-label="item.is_favorite ? 'Ta bort favorit' : 'Lägg till favorit'"
        :aria-pressed="item.is_favorite"
        :class="[
          'inline-flex items-center justify-center justify-self-end self-start -mt-1 col-start-2 row-start-1',
          'focus-visible:outline focus-visible:outline-2',
          'focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)]',
          'transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
          item.is_favorite ? 'text-terracotta' : 'text-terracotta/70 hover:text-terracotta',
          'h-6 w-6',
        ]"
        @click.stop="handleToggle"
      >
        <UiGlyph
          meaning="bookmark"
          :stroke-width="2.5"
          class="size-(--huleedu-workbench-icon-size)"
          :fill="item.is_favorite ? 'currentColor' : 'none'"
        />
      </button>
      <p
        v-if="item.summary"
        :class="[
          'min-w-0 text-navy/60 break-words clamp-4 compact-summary row-start-3 text-supporting',
          compactCardSymbolUrl ? 'col-start-1 pr-2' : 'col-span-2',
        ]"
      >
        {{ item.summary }}
      </p>
      <p
        v-else
        :class="['compact-summary row-start-3', compactCardSymbolUrl ? 'col-start-1' : 'col-span-2']"
        aria-hidden="true"
      />
    </div>

    <div
      v-else
      :class="[
        'flex flex-col sm:flex-row sm:items-center sm:justify-between',
        isList ? 'gap-2 sm:gap-4' : 'gap-3 sm:gap-6 sm:items-stretch',
      ]"
    >
      <button
        v-if="!isList"
        type="button"
        :disabled="isToggling"
        :aria-label="item.is_favorite ? 'Ta bort favorit' : 'Lägg till favorit'"
        :aria-pressed="item.is_favorite"
        :class="[
          'absolute top-0 inline-flex items-center justify-center',
          'focus-visible:outline focus-visible:outline-2',
          'focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)]',
          'transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
          item.is_favorite ? 'text-terracotta' : 'text-terracotta/70 hover:text-terracotta',
          'right-3 h-6 w-6 sm:right-4 sm:h-7 sm:w-7',
        ]"
        @click.stop="handleToggle"
      >
        <UiGlyph
          meaning="bookmark"
          :stroke-width="2.5"
          class="size-(--huleedu-workbench-icon-size)"
          :fill="item.is_favorite ? 'currentColor' : 'none'"
        />
      </button>
      <div :class="['min-w-0', isList ? 'space-y-0.5 lg:max-w-[40rem]' : 'space-y-1 pr-12 sm:pr-16']">
        <div class="flex flex-wrap items-center gap-2">
          <h3 :class="['text-navy catalog-title text-list-item-title']">
            {{ item.title }}
          </h3>
          <span
            v-if="isCuratedApp"
            :class="[
              'inline-flex items-center self-center px-2 py-0 uppercase border border-navy/60 bg-canvas text-navy text-workbench-control',
              isList ? 'h-4 text-workbench-control' : 'h-5 text-workbench-control',
            ]"
          >
            Kurerad app
          </span>
        </div>
        <p
          v-if="item.summary"
          :class="['text-navy/60 break-words text-supporting', isList ? 'line-clamp-1' : '']"
        >
          {{ item.summary }}
        </p>
      </div>

      <div
        :class="[
          'flex shrink-0 items-center gap-3',
          isList ? '' : 'flex-col gap-2 items-end sm:self-stretch sm:justify-end pt-6 sm:pt-8',
        ]"
      >
        <button
          v-if="isList"
          type="button"
          :disabled="isToggling"
          :aria-label="item.is_favorite ? 'Ta bort favorit' : 'Lägg till favorit'"
          :aria-pressed="item.is_favorite"
          :class="[
            'inline-flex items-center justify-center h-5 w-5',
            'focus-visible:outline focus-visible:outline-2',
            'focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)]',
            'transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
            item.is_favorite ? 'text-terracotta' : 'text-terracotta/70 hover:text-terracotta',
          ]"
          @click.stop="handleToggle"
        >
          <UiGlyph
            meaning="bookmark"
            :stroke-width="2.5"
            class="size-(--huleedu-workbench-icon-size)"
            :fill="item.is_favorite ? 'currentColor' : 'none'"
          />
        </button>
        <RouterLink
          v-else
          :to="actionTarget"
          :class="[
            'text-center no-underline',
            'btn-ghost w-full sm:w-auto sm:min-w-24',
          ]"
        >
          {{ actionLabel }}
        </RouterLink>
      </div>
    </div>
  </article>
</template>

<style scoped>
.clamp-2,
.clamp-4 {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.compact-title {
  min-height: 2.4em;
}

.compact-summary {
  min-height: 5.6em;
}

.compact-card {
  min-height: var(--catalog-card-height, 12.75rem);
}

.catalog-card-interactive {
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.catalog-card-interactive:focus-visible {
  outline: var(--huleedu-border-width-2) solid var(--huleedu-action-40);
  outline-offset: var(--huleedu-space-1);
}

@media (hover: hover) and (pointer: fine) {
  .catalog-card-interactive:hover {
    border-color: var(--huleedu-navy);
    z-index: 1;
  }

  .catalog-card-interactive:hover .catalog-title {
    color: var(--huleedu-action);
  }
}

.clamp-2 {
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.clamp-4 {
  -webkit-line-clamp: 4;
  line-clamp: 4;
}
</style>
