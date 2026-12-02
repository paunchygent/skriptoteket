<script setup lang="ts">
import type { ReagentPrepChefFieldErrors, ReagentPrepChefFormState } from "./types";

import { UiGlyph } from "../../../components/ui";

type Props = {
  derivedGroups: number | null;
  derivedTotalVolumeMl: number | null;
  fieldErrors: ReagentPrepChefFieldErrors;
};

const props = defineProps<Props>();
const form = defineModel<ReagentPrepChefFormState>("form", { required: true });

const emit = defineEmits<{
  (event: "back"): void;
  (event: "next"): void;
}>();
</script>

<template>
  <section class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel">
    <div class="p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-field-gap">
      <div class="space-y-1">
        <h2 class="text-section-title text-navy">Klass</h2>
        <p class="text-helper text-navy/60">
          Använd kommatal (t.ex. <span class="font-mono">0,10</span>) om du vill.
        </p>
      </div>

      <div class="grid gap-field-gap sm:grid-cols-2">
        <div class="space-y-2">
          <label
            for="rpc-students"
            class="text-field-label text-navy"
          >Antal elever</label>
          <input
            id="rpc-students"
            v-model.number="form.studentCount"
            :aria-invalid="Boolean(props.fieldErrors.studentCount)"
            :aria-describedby="props.fieldErrors.studentCount ? 'rpc-students-error' : undefined"
            type="number"
            min="1"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p
            v-if="props.fieldErrors.studentCount"
            id="rpc-students-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.studentCount }}
          </p>
        </div>

        <div class="space-y-2">
          <label
            for="rpc-per-group"
            class="text-field-label text-navy"
          >Elever per grupp</label>
          <input
            id="rpc-per-group"
            v-model.number="form.studentsPerGroup"
            :aria-invalid="Boolean(props.fieldErrors.studentsPerGroup)"
            :aria-describedby="props.fieldErrors.studentsPerGroup ? 'rpc-per-group-error' : undefined"
            type="number"
            min="1"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p
            v-if="props.fieldErrors.studentsPerGroup"
            id="rpc-per-group-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.studentsPerGroup }}
          </p>
        </div>

        <div class="space-y-2">
          <label
            for="rpc-vol-group"
            class="text-field-label text-navy"
          >Volym per grupp (ml)</label>
          <input
            id="rpc-vol-group"
            v-model="form.volPerGroupMl"
            :aria-invalid="Boolean(props.fieldErrors.volPerGroupMl)"
            :aria-describedby="props.fieldErrors.volPerGroupMl ? 'rpc-vol-group-error' : undefined"
            inputmode="decimal"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p
            v-if="props.fieldErrors.volPerGroupMl"
            id="rpc-vol-group-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.volPerGroupMl }}
          </p>
        </div>

        <div class="space-y-2">
          <label
            for="rpc-safety-factor"
            class="text-field-label text-navy"
          >Marginal (0–0,5)</label>
          <input
            id="rpc-safety-factor"
            v-model="form.safetyFactor"
            :aria-invalid="Boolean(props.fieldErrors.safetyFactor)"
            :aria-describedby="props.fieldErrors.safetyFactor ? 'rpc-safety-factor-error' : undefined"
            inputmode="decimal"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p class="text-helper text-navy/60">Ex: 0,10 = 10% extra.</p>
          <p
            v-if="props.fieldErrors.safetyFactor"
            id="rpc-safety-factor-error"
            class="text-helper text-error"
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
          >
            {{ props.fieldErrors.safetyFactor }}
          </p>
        </div>
      </div>

      <div class="p-3 rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-canvas text-supporting text-navy/80 space-y-1">
        <p class="text-nested-title text-navy">Snabb översikt</p>
        <p v-if="props.derivedGroups !== null">
          Grupper: <span class="font-mono">{{ props.derivedGroups }}</span>
        </p>
        <p v-if="props.derivedTotalVolumeMl !== null">
          Totalvolym (ca):
          <span class="font-mono">{{ props.derivedTotalVolumeMl.toFixed(1) }}</span> ml
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-workbench-control-gap pt-2">
        <button
          type="button"
          class="btn-ghost"
          @click="emit('back')"
        >
          <UiGlyph
            meaning="back"
            class="size-(--huleedu-workbench-icon-size)"
          />
          Tillbaka
        </button>
        <button
          type="button"
          class="btn-primary"
          :disabled="Boolean(props.fieldErrors.studentCount || props.fieldErrors.studentsPerGroup || props.fieldErrors.volPerGroupMl || props.fieldErrors.safetyFactor)"
          @click="emit('next')"
        >
          Fortsätt
          <UiGlyph
            meaning="continue"
            class="size-(--huleedu-workbench-icon-size)"
          />
        </button>
      </div>
    </div>
  </section>
</template>
