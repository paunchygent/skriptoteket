<script setup lang="ts">
import { computed, ref, reactive, watch } from "vue";

import { isApiError } from "../../api/client";
import type { components } from "../../api/openapi";
import { UiDenseActionButton, UiGlyph } from "../ui";
import { useProfile } from "../../composables/useProfile";
import { useToast } from "../../composables/useToast";
import ProfileExamCoursesSection from "./ProfileExamCourses.vue";

type UserProfile = components["schemas"]["UserProfile"];

const props = defineProps<{
  profile: UserProfile | null;
  email: string;
  createdAt?: string;
}>();

const emit = defineEmits<{
  profileUpdated: [];
}>();

const { updateProfile } = useProfile();
const toast = useToast();

// Section-level edit states (toggle behavior)
const isEditingPersonal = ref(false);
const isSaving = ref(false);

// Edit form data for personal info section
const personalForm = reactive({
  first_name: "",
  last_name: "",
  display_name: "",
  locale: "sv-SE",
});

const initials = computed(() => {
  const first = props.profile?.first_name?.[0] ?? "";
  const last = props.profile?.last_name?.[0] ?? "";
  if (first || last) return (first + last).toUpperCase();
  return props.email[0]?.toUpperCase() ?? "?";
});

const displayName = computed(() => {
  if (props.profile?.display_name) return props.profile.display_name;
  if (props.profile?.first_name || props.profile?.last_name) {
    return `${props.profile.first_name ?? ""} ${props.profile.last_name ?? ""}`.trim();
  }
  return props.email.split("@")[0];
});

const memberSince = computed(() => {
  if (!props.createdAt) return null;
  try {
    const date = new Date(props.createdAt);
    return date.toLocaleDateString("sv-SE", { year: "numeric", month: "long" });
  } catch {
    return null;
  }
});

const localeOptions = [
  { value: "sv-SE", label: "Svenska (sv-SE)" },
  { value: "en-US", label: "English (en-US)" },
];

// Toggle editing personal info
function toggleEditingPersonal(): void {
  if (!isEditingPersonal.value) {
    personalForm.first_name = props.profile?.first_name ?? "";
    personalForm.last_name = props.profile?.last_name ?? "";
    personalForm.display_name = props.profile?.display_name ?? "";
    personalForm.locale = props.profile?.locale ?? "sv-SE";
  }
  isEditingPersonal.value = !isEditingPersonal.value;
}

// cancelEditingPersonal removed - toggle button handles close

async function savePersonalInfo(): Promise<void> {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    await updateProfile({
      first_name: personalForm.first_name.trim() || null,
      last_name: personalForm.last_name.trim() || null,
      display_name: personalForm.display_name.trim() || null,
      locale: personalForm.locale,
    });
    toast.success("Profilen uppdaterades.");
    emit("profileUpdated");
    isEditingPersonal.value = false;
  } catch (err: unknown) {
    const message = isApiError(err) ? err.message : "Kunde inte spara.";
    toast.failure(message);
  } finally {
    isSaving.value = false;
  }
}

// Sync form when profile changes
watch(() => props.profile, () => {
  if (!isEditingPersonal.value) {
    personalForm.first_name = props.profile?.first_name ?? "";
    personalForm.last_name = props.profile?.last_name ?? "";
    personalForm.display_name = props.profile?.display_name ?? "";
    personalForm.locale = props.profile?.locale ?? "sv-SE";
  }
}, { immediate: true });

</script>

<template>
  <div class="profile-panel rounded-[var(--huleedu-panel-radius)] border border-[var(--huleedu-panel-border)] bg-panel">
    <!-- Header with avatar -->
    <div class="flex items-center gap-4 border-b border-navy/20 p-4">
      <div
        class="flex h-14 w-14 shrink-0 items-center justify-center border border-[var(--huleedu-panel-border)] bg-navy text-xl font-bold text-canvas"
      >
        {{ initials }}
      </div>
      <div class="min-w-0 space-y-0.5">
        <h2 class="truncate text-navy text-nested-title">{{ displayName }}</h2>
        <p class="truncate text-navy/70 text-supporting">{{ email }}</p>
        <p
          v-if="memberSince"
          class="text-navy/50 text-helper"
        >
          Medlem sedan {{ memberSince }}
        </p>
      </div>
    </div>

    <!-- Personal Information section -->
    <section class="border-b border-navy/20">
      <div class="section-header">
        <h3 class="section-title">Personlig information</h3>
        <button
          type="button"
          class="btn-inline-edit btn-inline-edit--glyph"
          aria-label="Ändra personlig information"
          title="Ändra personlig information"
          :aria-expanded="isEditingPersonal"
          @click="toggleEditingPersonal"
        >
          <UiGlyph
            meaning="edit"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </button>
      </div>

      <!-- Read-only view -->
      <dl
        v-if="!isEditingPersonal"
        class="section-fields"
      >
        <div class="field-row">
          <dt class="field-label">Förnamn</dt>
          <dd class="field-value">{{ profile?.first_name || '–' }}</dd>
        </div>
        <div class="field-row">
          <dt class="field-label">Efternamn</dt>
          <dd class="field-value">{{ profile?.last_name || '–' }}</dd>
        </div>
        <div class="field-row">
          <dt class="field-label">Visningsnamn</dt>
          <dd class="field-value">{{ profile?.display_name || '–' }}</dd>
        </div>
        <div class="field-row">
          <dt class="field-label">Språk</dt>
          <dd class="field-value">{{ localeOptions.find(o => o.value === (profile?.locale ?? 'sv-SE'))?.label ?? profile?.locale }}</dd>
        </div>
      </dl>

      <!-- Edit form -->
      <div
        v-else
        class="section-edit-form"
      >
        <div class="edit-field">
          <label
            for="edit-first-name"
            class="edit-field-label"
          >Förnamn</label>
          <input
            id="edit-first-name"
            v-model="personalForm.first_name"
            type="text"
            class="w-full max-w-xs border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy transition-colors placeholder:text-navy/40 focus:border-navy focus:outline-none disabled:opacity-60 text-control-value"
            :disabled="isSaving"
          >
        </div>
        <div class="edit-field">
          <label
            for="edit-last-name"
            class="edit-field-label"
          >Efternamn</label>
          <input
            id="edit-last-name"
            v-model="personalForm.last_name"
            type="text"
            class="w-full max-w-xs border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy transition-colors placeholder:text-navy/40 focus:border-navy focus:outline-none disabled:opacity-60 text-control-value"
            :disabled="isSaving"
          >
        </div>
        <div class="edit-field">
          <label
            for="edit-display-name"
            class="edit-field-label"
          >Visningsnamn</label>
          <input
            id="edit-display-name"
            v-model="personalForm.display_name"
            type="text"
            class="w-full max-w-xs border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy transition-colors placeholder:text-navy/40 focus:border-navy focus:outline-none disabled:opacity-60 text-control-value"
            placeholder="Valfritt"
            :disabled="isSaving"
          >
        </div>
        <div class="edit-field">
          <label
            for="edit-locale"
            class="edit-field-label"
          >Språk</label>
          <select
            id="edit-locale"
            v-model="personalForm.locale"
            class="w-full max-w-xs border border-[var(--huleedu-panel-border)] bg-canvas px-3 py-2 text-navy transition-colors placeholder:text-navy/40 focus:border-navy focus:outline-none disabled:opacity-60 text-control-value"
            :disabled="isSaving"
          >
            <option
              v-for="opt in localeOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
        <div class="section-actions">
          <UiDenseActionButton
            tone="primary"
            label="Spara ändringar"
            busy-label="Sparar..."
            :busy="isSaving"
            :disabled="isSaving"
            @click="savePersonalInfo"
          />
        </div>
      </div>
    </section>

    <!-- Account section -->
    <section class="border-b border-navy/20">
      <div class="section-header">
        <h3 class="section-title">Konto</h3>
      </div>

      <dl class="section-fields">
        <div class="field-row">
          <dt class="field-label">E-post</dt>
          <dd class="field-value">{{ email }}</dd>
        </div>
        <div class="field-row">
          <dt class="field-label">Inloggning</dt>
          <dd class="field-value">
            Hanteras via inloggningen för Skriptoteket. Kontakta administratören
            för Skriptoteket vid ändringar.
          </dd>
        </div>
      </dl>
    </section>

    <!-- Own exam courses section -->
    <section>
      <div class="section-header">
        <h3 class="section-title">Mina kurser</h3>
      </div>

      <div class="px-4 py-4">
        <ProfileExamCoursesSection
          :exam-courses="profile?.exam_courses ?? null"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.profile-panel {
  width: 100%;
  max-width: 44rem;
}

/* Section header with title and optional edit button */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--huleedu-space-2-5) var(--huleedu-space-4);
  background: var(--huleedu-canvas-50);
}

.section-title {
  font-size: var(--huleedu-type-caps-label-size);
  font-weight: var(--huleedu-type-caps-label-weight);
  line-height: var(--huleedu-type-caps-label-leading);
  letter-spacing: var(--huleedu-type-caps-label-tracking);
  text-transform: var(--huleedu-type-caps-label-transform);
  color: var(--huleedu-navy-70);
}

/* Read-only fields list */
.section-fields {
  padding: 0 var(--huleedu-space-4);
}

.field-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--huleedu-space-1);
  padding: var(--huleedu-space-2) 0;
  border-bottom: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}

.field-row:last-child {
  border-bottom: none;
}

@media (min-width: 640px) {
  .field-row {
    grid-template-columns: 11rem 1fr auto;
    gap: var(--huleedu-space-4);
    align-items: center;
  }
}

.field-label {
  font-size: var(--huleedu-type-field-label-size);
  font-weight: var(--huleedu-type-field-label-weight);
  text-transform: uppercase;
  letter-spacing: var(--huleedu-tracking-label);
  color: var(--huleedu-navy-70);
}

.field-value {
  font-size: var(--huleedu-type-supporting-size);
  font-weight: var(--huleedu-type-supporting-weight);
  color: var(--huleedu-navy);
}

.field-action {
  justify-self: end;
}

@media (max-width: 639px) {
  .field-action {
    justify-self: start;
    margin-top: var(--huleedu-space-1);
  }
}

/* Edit form within section */
.section-edit-form {
  padding: var(--huleedu-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--huleedu-space-3);
}

.edit-field {
  display: flex;
  flex-direction: column;
  gap: var(--huleedu-space-1);
}

@media (min-width: 640px) {
  .edit-field {
    flex-direction: row;
    align-items: center;
    gap: var(--huleedu-space-4);
  }

  .edit-field-label {
    width: 10rem;
    flex-shrink: 0;
  }
}

.edit-field-label {
  font-size: var(--huleedu-type-field-label-size);
  font-weight: var(--huleedu-type-field-label-weight);
  text-transform: uppercase;
  letter-spacing: var(--huleedu-tracking-label);
  color: var(--huleedu-navy-60);
}

.section-actions {
  display: flex;
  align-items: center;
  gap: var(--huleedu-space-3);
  margin-top: var(--huleedu-space-2);
  padding-top: var(--huleedu-space-3);
  border-top: var(--huleedu-border-width) solid var(--huleedu-surface-divider);
}

@media (min-width: 640px) {
  .section-actions {
    padding-left: 11rem;
  }
}
</style>
