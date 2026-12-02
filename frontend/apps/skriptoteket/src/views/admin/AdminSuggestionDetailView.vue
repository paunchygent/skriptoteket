<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import { apiGet, apiPost, isApiError } from "../../api/client";
import type { components } from "../../api/openapi";
import { useToast } from "../../composables/useToast";
import { SystemMessage, UiDenseActionButton, UiDenseStatusPill, UiGlyph, UiLoadFailed, UiLoadingLine } from "../../components/ui";

type SuggestionDetailResponse = components["schemas"]["SuggestionDetailResponse"];
type SuggestionDetail = components["schemas"]["SuggestionDetail"];
type SuggestionDecisionItem = components["schemas"]["SuggestionDecisionItem"];
type DecideSuggestionResponse = components["schemas"]["DecideSuggestionResponse"];
type SuggestionDecisionType = components["schemas"]["SuggestionDecisionType"];
type ProfessionItem = components["schemas"]["ProfessionItem"];
type CategoryItem = components["schemas"]["CategoryItem"];

const route = useRoute();
const router = useRouter();

const suggestionId = computed(() => {
  const raw = route.params.id;
  return typeof raw === "string" ? raw : "";
});

const suggestion = ref<SuggestionDetail | null>(null);
const decisions = ref<SuggestionDecisionItem[]>([]);
const professions = ref<ProfessionItem[]>([]);
const categories = ref<CategoryItem[]>([]);

const rationale = ref("");
const decision = ref<SuggestionDecisionType>("accept");
const title = ref<string | null>(null);
const description = ref<string | null>(null);
const selectedProfessions = ref<string[]>([]);
const selectedCategories = ref<string[]>([]);

const isLoading = ref(true);
const isSubmitting = ref(false);
const loadErrorMessage = ref<string | null>(null);
const decisionErrorMessage = ref<string | null>(null);

const toast = useToast();

const canDecide = computed(() => suggestion.value?.status === "pending_review");

function statusLabel(status: SuggestionDetail["status"]): string {
  const labels: Record<SuggestionDetail["status"], string> = {
    pending_review: "Väntar på granskning",
    accepted: "Godkänd",
    denied: "Avslagen",
  };
  return labels[status];
}

function decisionLabel(decision: SuggestionDecisionType): string {
  return decision === "accept" ? "Godkänd" : "Avslagen";
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("sv-SE", { dateStyle: "medium", timeStyle: "short" });
}

async function loadTaxonomy(): Promise<void> {
  const [profResp, catResp] = await Promise.all([
    apiGet<{ professions: ProfessionItem[] }>("/api/v1/catalog/professions"),
    apiGet<{ categories: CategoryItem[] }>("/api/v1/catalog/categories"),
  ]);
  professions.value = profResp.professions;
  categories.value = catResp.categories;
}

async function load(): Promise<void> {
  if (!suggestionId.value) {
    loadErrorMessage.value = "Saknar ID i länken.";
    return;
  }

  isLoading.value = true;
  loadErrorMessage.value = null;

  try {
    await loadTaxonomy();
    const response = await apiGet<SuggestionDetailResponse>(
      `/api/v1/admin/suggestions/${encodeURIComponent(suggestionId.value)}`,
    );
    suggestion.value = response.suggestion;
    decisions.value = response.decisions;

    title.value = response.suggestion.title;
    description.value = response.suggestion.description;
    selectedProfessions.value = [...response.suggestion.profession_slugs];
    selectedCategories.value = [...response.suggestion.category_slugs];
  } catch (error: unknown) {
    suggestion.value = null;
    decisions.value = [];
    if (isApiError(error)) {
      loadErrorMessage.value = error.message;
    } else if (error instanceof Error) {
      loadErrorMessage.value = error.message;
    } else {
      loadErrorMessage.value = "Det gick inte att ladda förslaget.";
    }
  } finally {
    isLoading.value = false;
  }
}

async function submitDecision(): Promise<void> {
  if (!suggestion.value || !canDecide.value) return;
  if (isSubmitting.value) return;

  decisionErrorMessage.value = null;

  if (!rationale.value.trim()) {
    decisionErrorMessage.value = "Motivering krävs.";
    return;
  }

  const payload: Record<string, unknown> = {
    decision: decision.value,
    rationale: rationale.value,
  };

  if (decision.value === "accept") {
    payload.title = title.value;
    payload.description = description.value;
    payload.profession_slugs = selectedProfessions.value;
    payload.category_slugs = selectedCategories.value;
  }

  isSubmitting.value = true;

  try {
    await apiPost<DecideSuggestionResponse>(
      `/api/v1/admin/suggestions/${encodeURIComponent(suggestion.value.id)}/decide`,
      payload,
    );

    toast.success(decision.value === "accept" ? "Förslag godkänt." : "Förslag avslaget.");
    await load();
  } catch (error: unknown) {
    if (isApiError(error)) {
      toast.failure(error.message);
    } else if (error instanceof Error) {
      toast.failure(error.message);
    } else {
      toast.failure("Det gick inte att spara beslutet. Försök igen.");
    }
  } finally {
    isSubmitting.value = false;
  }
}

function toggleSelection(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

watch(
  () => decision.value,
  (value) => {
    if (value === "deny") {
      // Clear optional fields when denying.
      title.value = suggestion.value?.title ?? null;
      description.value = suggestion.value?.description ?? null;
      selectedProfessions.value = [...(suggestion.value?.profession_slugs ?? [])];
      selectedCategories.value = [...(suggestion.value?.category_slugs ?? [])];
    }
  },
);

onMounted(() => {
  void load();
});

watch(suggestionId, () => {
  void load();
});

const showDecisionFields = computed(() => decision.value === "accept");
</script>

<template>
  <div class="space-y-section-gap">
    <div class="flex items-center justify-between">
      <div class="space-y-1">
        <h1 class="page-title">Granska förslag</h1>
        <p class="page-description">Läs, besluta och se historik.</p>
      </div>
      <button
        type="button"
        class="btn-inline-cancel gap-2"
        @click="router.back()"
      >
        <UiGlyph
          meaning="back"
          class="size-(--huleedu-workbench-icon-size)"
        />
        Tillbaka
      </button>
    </div>

    <UiLoadingLine
      v-if="isLoading"
      label="Laddar förslaget"
    />

    <UiLoadFailed
      v-else-if="loadErrorMessage"
      :message="loadErrorMessage"
      @retry="load"
    />

    <div
      v-else-if="!suggestion"
      class="p-4 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel text-supporting text-navy"
    >
      Förslaget hittades inte.
    </div>

    <div
      v-else
      class="space-y-section-gap"
    >
      <div class="rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-2">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-section-title text-navy">{{ suggestion.title }}</h2>
          <UiDenseStatusPill
            :label="statusLabel(suggestion.status)"
            :tone="suggestion.status === 'pending_review' ? 'warning' : suggestion.status === 'accepted' ? 'success' : 'neutral'"
          />
        </div>

        <p class="text-supporting text-navy/80 whitespace-pre-line">{{ suggestion.description }}</p>

        <div class="grid gap-2 sm:grid-cols-2 text-supporting text-navy/70">
          <div>
            <span class="text-field-label text-navy">Inskickat:</span>
            {{ formatDateTime(suggestion.created_at) }}
          </div>
          <div>
            <span class="text-field-label text-navy">Av:</span>
            <span class="font-mono">{{ suggestion.submitted_by_user_id }}</span>
          </div>
          <div>
            <span class="text-field-label text-navy">Yrken:</span>
            {{ suggestion.profession_slugs.join(", ") }}
          </div>
          <div>
            <span class="text-field-label text-navy">Kategorier:</span>
            {{ suggestion.category_slugs.join(", ") }}
          </div>
          <div>
            <span class="text-field-label text-navy">Granskad:</span>
            {{ formatDateTime(suggestion.reviewed_at) }}
          </div>
          <div>
            <span class="text-field-label text-navy">Granskare:</span>
            <span class="font-mono">{{ suggestion.reviewed_by_user_id ?? "—" }}</span>
          </div>
        </div>

        <div
          v-if="suggestion.review_rationale"
          class="text-supporting text-navy/80"
        >
          <span class="text-field-label text-navy">Motivering:</span>
          {{ suggestion.review_rationale }}
        </div>

        <div
          v-if="suggestion.draft_tool_id"
          class="text-helper text-navy/80"
        >
          <span class="text-field-label text-navy">Utkast-tool:</span>
          <span class="font-mono">{{ suggestion.draft_tool_id }}</span>
        </div>
      </div>

      <div class="rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-section-title text-navy">Historik</h3>
          <span class="text-helper text-navy/60">Senaste först</span>
        </div>

        <div
          v-if="decisions.length === 0"
          class="text-supporting text-navy/70"
        >
          Inga beslut ännu.
        </div>

        <ul
          v-else
          class="space-y-3"
        >
          <li
            v-for="decisionItem in decisions"
            :key="decisionItem.id"
            class="rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 space-y-1"
          >
            <div class="flex flex-wrap items-center gap-2 text-supporting text-navy/80">
              <span class="text-list-item-title text-navy">{{ decisionLabel(decisionItem.decision) }}</span>
              <span class="text-helper text-navy/60">{{ formatDateTime(decisionItem.decided_at) }}</span>
              <span class="text-helper font-mono">{{ decisionItem.decided_by_user_id }}</span>
            </div>
            <div class="text-supporting text-navy/80">Motivering: {{ decisionItem.rationale }}</div>
            <div class="text-helper text-navy/70">Titel: {{ decisionItem.title }}</div>
            <div class="text-helper text-navy/70">Yrken: {{ decisionItem.profession_slugs.join(", ") }}</div>
            <div class="text-helper text-navy/70">Kategorier: {{ decisionItem.category_slugs.join(", ") }}</div>
            <div
              v-if="decisionItem.created_tool_id"
              class="text-helper text-navy/70"
            >
              Utkast-tool: <span class="font-mono">{{ decisionItem.created_tool_id }}</span>
            </div>
          </li>
        </ul>
      </div>

      <div
        v-if="canDecide"
        class="rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-4"
      >
        <div class="flex items-center justify-between">
          <h3 class="text-section-title text-navy">Beslut</h3>
          <span class="text-helper text-navy/60">Obligatoriskt: motivering</span>
        </div>

        <div class="flex flex-wrap gap-4">
          <label class="inline-flex items-center gap-2 text-field-label text-navy cursor-pointer">
            <input
              v-model="decision"
              type="radio"
              value="accept"
              class="h-4 w-4 accent-action"
            >
            <span>Acceptera</span>
          </label>
          <label class="inline-flex items-center gap-2 text-field-label text-navy cursor-pointer">
            <input
              v-model="decision"
              type="radio"
              value="deny"
              class="h-4 w-4 accent-action"
            >
            <span>Avslå</span>
          </label>
        </div>

        <div class="space-y-2">
          <label
            class="text-field-label text-navy"
            for="rationale"
          >Motivering</label>
          <textarea
            id="rationale"
            v-model="rationale"
            rows="3"
            required
            class="w-full border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy"
          />
        </div>

        <div
          v-if="showDecisionFields"
          class="space-y-field-gap"
        >
          <div class="space-y-2">
            <label
              class="text-field-label text-navy"
              for="title"
            >Titel</label>
            <input
              id="title"
              v-model="title"
              type="text"
              class="w-full border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy"
            >
          </div>

          <div class="space-y-2">
            <label
              class="text-field-label text-navy"
              for="description"
            >Beskrivning</label>
            <textarea
              id="description"
              v-model="description"
              rows="4"
              class="w-full border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy"
            />
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-field-label text-navy">Yrken</label>
              <span class="text-helper text-navy/60">Justera vid behov</span>
            </div>
            <div class="grid gap-2 sm:grid-cols-2">
              <label
                v-for="profession in professions"
                :key="profession.slug"
                class="flex items-center gap-2 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel px-3 py-2 text-field-label text-navy"
              >
                <input
                  :value="profession.slug"
                  type="checkbox"
                  class="border-navy"
                  :checked="selectedProfessions.includes(profession.slug)"
                  @change="selectedProfessions = toggleSelection(selectedProfessions, profession.slug)"
                >
                <span>{{ profession.label }}</span>
              </label>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-field-label text-navy">Kategorier</label>
              <span class="text-helper text-navy/60">Justera vid behov</span>
            </div>
            <div class="grid gap-2 sm:grid-cols-2">
              <label
                v-for="category in categories"
                :key="category.slug"
                class="flex items-center gap-2 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel px-3 py-2 text-field-label text-navy"
              >
                <input
                  :value="category.slug"
                  type="checkbox"
                  class="border-navy"
                  :checked="selectedCategories.includes(category.slug)"
                  @change="selectedCategories = toggleSelection(selectedCategories, category.slug)"
                >
                <span>{{ category.label }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-workbench-control-gap">
          <UiDenseActionButton
            label="Spara beslut"
            :busy="isSubmitting"
            busy-label="Sparar"
            :disabled="isSubmitting"
            @click="submitDecision"
          />

          <button
            type="button"
            class="btn-ghost"
            :disabled="isSubmitting"
            @click="router.push({ name: 'admin-suggestions' })"
          >
            Avbryt
          </button>
        </div>

        <SystemMessage
          v-model="decisionErrorMessage"
          tone="failure"
          dismissible
        />
      </div>

      <div
        v-else
        class="p-3 rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel text-supporting text-navy/70"
      >
        Förslaget är redan granskat.
      </div>
    </div>
  </div>
</template>
