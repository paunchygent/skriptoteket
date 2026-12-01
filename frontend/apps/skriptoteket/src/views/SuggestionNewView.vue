<script setup lang="ts">
/**
 * Suggestion submission view.
 *
 * Relationships:
 * - loads catalog taxonomy for profession/category targeting
 * - submits new tool suggestions through the protected suggestions API
 * - uses shared micro-help for field-level approved guidance
 */
import { onMounted, ref } from "vue";

import { apiGet, apiPost, isApiError } from "../api/client";
import type { components } from "../api/openapi";
import { useToast } from "../composables/useToast";
import MicroHelp from "../components/help/MicroHelp.vue";
import { SystemMessage } from "../components/ui";

type ProfessionItem = components["schemas"]["ProfessionItem"];
type CategoryItem = components["schemas"]["CategoryItem"];
type SubmitSuggestionResponse = components["schemas"]["SubmitSuggestionResponse"];

const professions = ref<ProfessionItem[]>([]);
const categories = ref<CategoryItem[]>([]);

const title = ref("");
const description = ref("");
const selectedProfessions = ref<string[]>([]);
const selectedCategories = ref<string[]>([]);

const isLoading = ref(true);
const isSubmitting = ref(false);
const loadErrorMessage = ref<string | null>(null);
const formErrorMessage = ref<string | null>(null);

const toast = useToast();

async function loadTaxonomy(): Promise<void> {
  isLoading.value = true;
  loadErrorMessage.value = null;
  formErrorMessage.value = null;

  try {
    const [profResp, catResp] = await Promise.all([
      apiGet<{ professions: ProfessionItem[] }>("/api/v1/catalog/professions"),
      apiGet<{ categories: CategoryItem[] }>("/api/v1/catalog/categories"),
    ]);

    professions.value = profResp.professions;
    categories.value = catResp.categories;
  } catch (error: unknown) {
    if (isApiError(error)) {
      loadErrorMessage.value = error.message;
    } else if (error instanceof Error) {
      loadErrorMessage.value = error.message;
    } else {
      loadErrorMessage.value = "Det gick inte att ladda listor.";
    }
  } finally {
    isLoading.value = false;
  }
}

function resetForm(): void {
  title.value = "";
  description.value = "";
  selectedProfessions.value = [];
  selectedCategories.value = [];
}

async function submit(): Promise<void> {
  if (isSubmitting.value) return;

  formErrorMessage.value = null;

  if (!title.value.trim() || !description.value.trim()) {
    formErrorMessage.value = "Titel och beskrivning krävs.";
    return;
  }
  if (selectedProfessions.value.length === 0) {
    formErrorMessage.value = "Välj minst ett yrke.";
    return;
  }
  if (selectedCategories.value.length === 0) {
    formErrorMessage.value = "Välj minst en kategori.";
    return;
  }

  isSubmitting.value = true;

  try {
    await apiPost<SubmitSuggestionResponse>("/api/v1/suggestions", {
      title: title.value,
      description: description.value,
      profession_slugs: selectedProfessions.value,
      category_slugs: selectedCategories.value,
    });

    resetForm();
    toast.success("Förslaget skickades och väntar på granskning.");
  } catch (error: unknown) {
    if (isApiError(error)) {
      toast.failure(error.message);
    } else if (error instanceof Error) {
      toast.failure(error.message);
    } else {
      toast.failure("Kunde inte skicka förslaget.");
    }
  } finally {
    isSubmitting.value = false;
  }
}

function toggleSelection(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

onMounted(() => {
  void loadTaxonomy();
});
</script>

<template>
  <div class="space-y-section-gap">
    <header class="expand-left-40 space-y-1">
      <h1 class="page-title">Föreslå ett nytt verktyg</h1>
      <p class="page-description">Kom med ett förslag på ett nytt verktyg som du skulle vilja skapa själv eller tillsammans med Skriptotekets admins.</p>
    </header>

    <div
      v-if="isLoading"
      class="expand-left-40 p-4 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel text-supporting text-navy/70"
    >
      Laddar formulär...
    </div>

    <div
      v-else
      class="space-y-4"
    >
      <SystemMessage
        v-model="loadErrorMessage"
        tone="failure"
        dismissible
      />

      <form
        class="expand-left-40 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-field-gap"
        @submit.prevent="submit"
      >
        <SystemMessage
          v-model="formErrorMessage"
          tone="failure"
          dismissible
        />

        <div class="expand-left-40 space-y-2">
          <label
            for="title"
            class="text-field-label text-navy"
          >Titel</label>
          <input
            id="title"
            v-model="title"
            type="text"
            required
            placeholder="T.ex. 'Skapa slumpade elevgrupper'"
            class="w-full border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy"
          >
        </div>

        <div class="expand-left-40 space-y-2">
          <div class="relative flex items-center gap-1">
            <label
              for="description"
              class="text-field-label text-navy"
            >Beskrivning</label>

            <MicroHelp
              id="suggestion-description-help"
              label="Visa hjälp för beskrivning"
              title="Beskrivning"
            >
              Vad ska verktyget göra, för vem, och när i arbetet används det?
              Exempel på indata och förväntat resultat hjälper mycket.
            </MicroHelp>
          </div>

          <textarea
            id="description"
            v-model="description"
            required
            rows="5"
            placeholder="Beskriv problemet och hur du vill att verktyget ska hjälpa dig..."
            class="w-full border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy"
          />
        </div>

        <div class="expand-left-40 space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-field-label text-navy">Yrken</label>
            <span class="text-helper text-navy/60">Välj minst ett</span>
          </div>
          <div class="p-4 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel-muted">
            <div class="grid gap-3 sm:grid-cols-2">
              <label
                v-for="profession in professions"
                :key="profession.slug"
                class="flex items-center gap-2 text-field-label text-navy cursor-pointer"
              >
                <input
                  :value="profession.slug"
                  type="checkbox"
                  class="h-4 w-4 accent-action"
                  :checked="selectedProfessions.includes(profession.slug)"
                  @change="selectedProfessions = toggleSelection(selectedProfessions, profession.slug)"
                >
                <span>{{ profession.label }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="expand-left-40 space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-field-label text-navy">Kategorier</label>
            <span class="text-helper text-navy/60">Välj minst en</span>
          </div>
          <div class="p-4 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel-muted">
            <div class="grid gap-3 sm:grid-cols-2">
              <label
                v-for="category in categories"
                :key="category.slug"
                class="flex items-center gap-2 text-field-label text-navy cursor-pointer"
              >
                <input
                  :value="category.slug"
                  type="checkbox"
                  class="h-4 w-4 accent-action"
                  :checked="selectedCategories.includes(category.slug)"
                  @change="selectedCategories = toggleSelection(selectedCategories, category.slug)"
                >
                <span>{{ category.label }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-workbench-control-gap">
          <button
            type="submit"
            class="btn-cta"
            :disabled="isSubmitting"
          >
            {{ isSubmitting ? "Skickar..." : "Skicka förslag" }}
          </button>

          <button
            type="button"
            class="btn-ghost"
            :disabled="isSubmitting"
            @click="resetForm"
          >
            Rensa
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
