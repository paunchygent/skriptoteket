<script setup lang="ts">
import { onMounted, ref } from "vue";
import { UiGlyph, UiLoadFailed, UiLoadingLine } from "../components/ui";

import { apiGet, isApiError } from "../api/client";
import type { components } from "../api/openapi";

type ListProfessionsResponse = components["schemas"]["ListProfessionsResponse"];
type ProfessionItem = components["schemas"]["ProfessionItem"];

const professions = ref<ProfessionItem[]>([]);
const isLoading = ref(true);
const errorMessage = ref<string | null>(null);

async function fetchProfessions(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = null;

  try {
    const response = await apiGet<ListProfessionsResponse>(
      "/api/v1/catalog/professions",
    );
    professions.value = response.professions;
  } catch (error: unknown) {
    if (isApiError(error)) {
      errorMessage.value = error.message;
    } else if (error instanceof Error) {
      errorMessage.value = error.message;
    } else {
      errorMessage.value = "Det gick inte att ladda yrkesgrupper.";
    }
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  void fetchProfessions();
});
</script>

<template>
  <div class="max-w-2xl">
    <h2 class="text-page-title text-navy mb-2">Bläddra verktyg</h2>
    <p class="text-supporting text-navy/60 mb-6">Välj en yrkesgrupp för att se kategorier och verktyg.</p>

    <UiLoadingLine
      v-if="isLoading"
      label="Laddar yrkesgrupper"
    />

    <UiLoadFailed
      v-else-if="errorMessage"
      :message="errorMessage"
      @retry="fetchProfessions"
    />

    <ul
      v-else
      class="list-none m-0 p-0 border border-navy/20 bg-panel"
    >
      <li
        v-for="profession in professions"
        :key="profession.id"
        class="border-b border-navy/20 last:border-b-0"
      >
        <RouterLink
          :to="`/browse/professions/${profession.slug}`"
          class="group flex justify-between items-center p-4 no-underline text-inherit hover:bg-canvas transition-colors"
        >
          <span class="text-list-item-title">{{ profession.label }}</span>
          <UiGlyph
            meaning="continue"
            class="shrink-0 size-(--huleedu-navigation-icon-size) text-navy/40 group-hover:text-action transition-colors"
          />
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
