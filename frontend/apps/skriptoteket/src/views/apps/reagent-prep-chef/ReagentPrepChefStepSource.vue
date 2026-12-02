<script setup lang="ts">
import { SystemMessage, UiDenseActionButton, UiGlyph } from "../../../components/ui";
import { useDismissibleMessage } from "../../../composables/useDismissibleMessage";
import type { ReagentPrepChefFieldErrors, ReagentPrepChefFormState } from "./types";

type Props = {
  isCalculating: boolean;
  isExporting: boolean;
  canCalculate: boolean;
  actionErrorMessage: string | null;
  fieldErrors: ReagentPrepChefFieldErrors;
  prerequisiteErrors: string[];
};

const props = defineProps<Props>();
const form = defineModel<ReagentPrepChefFormState>("form", { required: true });

const { message: prerequisiteErrorsKey, dismiss: dismissPrerequisiteErrors } =
  useDismissibleMessage(() => props.prerequisiteErrors.join("\n"));
const { message: actionError, dismiss: dismissActionError } = useDismissibleMessage(
  () => props.actionErrorMessage,
);

const emit = defineEmits<{
  (event: "back"): void;
  (event: "calculate"): void;
  (event: "reset"): void;
}>();
</script>

<template>
  <section class="rounded-[var(--huleedu-panel-radius)] border border-navy/20 bg-panel">
    <div class="p-panel-inset-phone md:p-panel-inset-tablet lg:p-panel-inset-desktop space-y-field-gap">
      <div class="space-y-1">
        <h2 class="text-section-title text-navy">Källa</h2>
        <p class="text-supporting text-navy/60">
          Välj om du väger fast ämne eller späder från en stocklösning.
        </p>
      </div>

      <div class="grid gap-field-gap sm:grid-cols-2">
        <div class="space-y-2">
          <label
            for="rpc-target"
            class="text-field-label text-navy"
          >Målmolaritet (M)</label>
          <input
            id="rpc-target"
            v-model="form.targetMolarity"
            :aria-invalid="Boolean(props.fieldErrors.targetMolarity)"
            :aria-describedby="props.fieldErrors.targetMolarity ? 'rpc-target-error' : undefined"
            inputmode="decimal"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p
            v-if="props.fieldErrors.targetMolarity"
            id="rpc-target-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.targetMolarity }}
          </p>
        </div>

        <div class="space-y-2">
          <label
            for="rpc-source"
            class="text-field-label text-navy"
          >Källa</label>
          <select
            id="rpc-source"
            v-model="form.sourceType"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
            <option value="solid">Fast ämne</option>
            <option value="liquid_stock">Späd från stocklösning</option>
          </select>
        </div>

        <div
          v-if="form.sourceType === 'liquid_stock'"
          class="space-y-2"
        >
          <label
            for="rpc-stock"
            class="text-field-label text-navy"
          >Stockmolaritet (M)</label>
          <input
            id="rpc-stock"
            v-model="form.stockMolarity"
            :aria-invalid="Boolean(props.fieldErrors.stockMolarity)"
            :aria-describedby="props.fieldErrors.stockMolarity ? 'rpc-stock-error' : undefined"
            inputmode="decimal"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p
            v-if="props.fieldErrors.stockMolarity"
            id="rpc-stock-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.stockMolarity }}
          </p>
        </div>

        <div class="space-y-2">
          <label
            for="rpc-purity"
            class="text-field-label text-navy"
          >Renhet (0–1)</label>
          <input
            id="rpc-purity"
            v-model="form.solutePurity"
            :aria-invalid="Boolean(props.fieldErrors.solutePurity)"
            :aria-describedby="props.fieldErrors.solutePurity ? 'rpc-purity-error' : undefined"
            inputmode="decimal"
            class="w-full rounded-[var(--huleedu-radius-sm)] border border-navy/20 bg-panel px-3 py-2 text-navy"
          >
          <p class="text-helper text-navy/60">Ex: 0,95 om du har teknisk kvalitet.</p>
          <p
            v-if="props.fieldErrors.solutePurity"
            id="rpc-purity-error"
            class="text-helper text-error"
            role="alert"
          >
            {{ props.fieldErrors.solutePurity }}
          </p>
        </div>
      </div>

      <SystemMessage
        v-if="prerequisiteErrorsKey"
        tone="failure"
        dismissible
        @dismiss="dismissPrerequisiteErrors"
      >
        <ul>
          <li
            v-for="message in props.prerequisiteErrors"
            :key="message"
          >
            {{ message }}
          </li>
        </ul>
      </SystemMessage>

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

        <UiDenseActionButton
          label="Beräkna"
          busy-label="Beräknar…"
          tone="primary"
          class="min-w-[140px]"
          :busy="props.isCalculating"
          :disabled="props.isCalculating || !props.canCalculate"
          reserve-busy-slot
          @click="emit('calculate')"
        />

        <button
          type="button"
          class="btn-ghost"
          :disabled="props.isCalculating || props.isExporting"
          @click="emit('reset')"
        >
          Nollställ
        </button>
      </div>

      <SystemMessage
        :model-value="actionError"
        tone="failure"
        class="whitespace-pre-wrap"
        dismissible
        @dismiss="dismissActionError"
      />
    </div>
  </section>
</template>
