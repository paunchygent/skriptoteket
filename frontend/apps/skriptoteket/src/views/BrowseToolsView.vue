<script setup lang="ts">
/**
 * Category tool list view.
 *
 * This view renders published tools and curated apps within one catalog slice.
 * Klassrumskartan links now carry a small router-state origin marker so the
 * app can leave back to the catalog after the landing-page cutover.
 */

import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { UiGlyph, UiLoadFailed, UiLoadingLine } from "../components/ui";

import { apiGet, isApiError } from "../api/client";
import type { components } from "../api/openapi";
import {
  buildClassroomPlannerEntryTarget,
  CLASSROOM_PLANNER_APP_ID,
} from "./apps/classroomPlannerNavigation";

type ListToolsResponse = components["schemas"]["ListToolsResponse"];
type ProfessionItem = components["schemas"]["ProfessionItem"];
type CategoryItem = components["schemas"]["CategoryItem"];
type ToolItem = components["schemas"]["ToolItem"];
type CuratedAppItem = components["schemas"]["CuratedAppItem"];

const route = useRoute();

const profession = ref<ProfessionItem | null>(null);
const category = ref<CategoryItem | null>(null);
const tools = ref<ToolItem[]>([]);
const curatedApps = ref<CuratedAppItem[]>([]);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);

const professionSlug = computed(() => {
  const param = route.params.profession;
  return typeof param === "string" ? param : "";
});

const categorySlug = computed(() => {
  const param = route.params.category;
  return typeof param === "string" ? param : "";
});
const curatedAppTarget = computed(() => {
  return (appId: string) => {
    if (appId === CLASSROOM_PLANNER_APP_ID) {
      return buildClassroomPlannerEntryTarget("catalog");
    }

    return { name: "app-detail", params: { appId } };
  };
});

async function fetchTools(): Promise<void> {
  if (!professionSlug.value || !categorySlug.value) {
    return;
  }

  isLoading.value = true;
  errorMessage.value = null;

  try {
    const response = await apiGet<ListToolsResponse>(
      `/api/v1/catalog/professions/${encodeURIComponent(professionSlug.value)}/categories/${encodeURIComponent(categorySlug.value)}/tools`,
    );
    profession.value = response.profession;
    category.value = response.category;
    tools.value = response.tools;
    curatedApps.value = response.curated_apps;
  } catch (error: unknown) {
    if (isApiError(error)) {
      errorMessage.value = error.message;
    } else if (error instanceof Error) {
      errorMessage.value = error.message;
    } else {
      errorMessage.value = "Det gick inte att ladda verktygen.";
    }
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  void fetchTools();
});

watch([professionSlug, categorySlug], () => {
  void fetchTools();
});

const hasContent = computed(() => tools.value.length > 0 || curatedApps.value.length > 0);
</script>

<template>
  <div class="max-w-2xl">
    <nav class="flex items-center flex-wrap gap-2 mb-4 text-caps-label uppercase text-navy/60">
      <RouterLink
        to="/browse/professions"
        class="text-navy/70 border-b border-navy/40 pb-0.5 hover:text-action hover:border-action transition-colors"
      >
        Yrkesgrupper
      </RouterLink>
      <span class="text-navy/30">/</span>
      <RouterLink
        v-if="profession"
        :to="`/browse/professions/${professionSlug}`"
        class="text-navy/70 border-b border-navy/40 pb-0.5 hover:text-action hover:border-action transition-colors"
      >
        {{ profession.label }}
      </RouterLink>
      <span v-else>...</span>
      <span class="text-navy/30">/</span>
      <span v-if="category">{{ category.label }}</span>
      <span v-else>...</span>
    </nav>

    <h2 class="text-page-title text-navy mb-2">
      {{ category?.label ?? "Laddar..." }}
    </h2>
    <p
      v-if="profession"
      class="text-supporting text-navy/60 mb-6"
    >
      Verktyg för {{ profession.label.toLowerCase() }}
    </p>

    <UiLoadingLine
      v-if="isLoading"
      label="Laddar verktyg"
    />

    <UiLoadFailed
      v-else-if="errorMessage"
      :message="errorMessage"
      @retry="fetchTools"
    />

    <div
      v-else-if="!hasContent"
      class="p-4 text-navy/60 italic"
    >
      Inga verktyg finns i denna kategori.
    </div>

    <template v-else>
      <!-- Dynamic Tools -->
      <section
        v-if="tools.length > 0"
        class="mb-8 last:mb-0"
      >
        <ul class="list-none m-0 p-0 border border-navy/20 bg-panel">
          <li
            v-for="tool in tools"
            :key="tool.id"
            class="border-b border-navy/20 last:border-b-0"
          >
            <RouterLink
              :to="{ name: 'tool-run', params: { slug: tool.slug } }"
              class="group flex items-start justify-between gap-4 p-4 no-underline text-inherit hover:bg-canvas transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)]"
            >
              <div class="flex flex-col gap-1 min-w-0">
                <span class="text-list-item-title text-navy group-hover:text-action transition-colors">
                  {{ tool.title }}
                </span>
                <span
                  v-if="tool.summary"
                  class="text-supporting text-navy/60 break-words"
                >{{ tool.summary }}</span>
              </div>
              <UiGlyph
                meaning="continue"
                class="shrink-0 size-(--huleedu-navigation-icon-size) text-navy/40 group-hover:text-action transition-colors"
              />
            </RouterLink>
          </li>
        </ul>
      </section>

      <!-- Curated Apps -->
      <section
        v-if="curatedApps.length > 0"
        class="mb-8 last:mb-0"
      >
        <ul class="list-none m-0 p-0 border border-navy/20 bg-panel">
          <li
            v-for="app in curatedApps"
            :key="app.app_id"
            class="border-b border-navy/20 last:border-b-0"
          >
            <RouterLink
              :to="curatedAppTarget(app.app_id)"
              class="group flex items-start justify-between gap-4 p-4 no-underline text-inherit hover:bg-canvas transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)]"
            >
              <div class="flex flex-col gap-1 min-w-0">
                <span class="text-list-item-title text-navy group-hover:text-action transition-colors">
                  {{ app.title }}
                </span>
                <span
                  v-if="app.summary"
                  class="text-supporting text-navy/60 break-words"
                >{{ app.summary }}</span>
              </div>
              <UiGlyph
                meaning="continue"
                class="shrink-0 size-(--huleedu-navigation-icon-size) text-navy/40 group-hover:text-action transition-colors"
              />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
