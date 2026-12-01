<script setup lang="ts">
import { computed } from "vue";
import type { components } from "../../api/openapi";

type UiIntegerField = components["schemas"]["UiIntegerField"];

const props = defineProps<{ field: UiIntegerField; id: string; modelValue: string; density?: "default" | "compact" }>();

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const isCompact = computed(() => props.density === "compact");

function onInput(event: Event): void {
  const target = event.target as HTMLInputElement | null;
  emit("update:modelValue", target?.value ?? "");
}
</script>

<template>
  <div class="space-y-1">
    <label
      :class="[
        'block',
        isCompact
          ? 'text-caps-label-dense uppercase text-navy/60'
          : 'text-field-label text-navy',
      ]"
      :for="id"
    >
      {{ field.label }}
    </label>
    <input
      :id="id"
      type="number"
      step="1"
      inputmode="numeric"
      :value="modelValue"
      :class="[
        'w-full bg-panel text-navy placeholder:text-navy/40',
        isCompact
          ? 'h-[28px] border border-navy/30 px-2.5 text-control-value shadow-none'
          : 'border border-navy px-3 py-2',
      ]"
      @input="onInput"
    >
  </div>
</template>
