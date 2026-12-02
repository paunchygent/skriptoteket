<script setup lang="ts">
import { UiGlyph } from "../ui/shared";

const emit = defineEmits<{ (event: "back"): void }>();

defineProps<{ title: string }>();
</script>

<template>
  <section class="space-y-3">
    <a
      href="#help-index"
      class="inline-flex items-center gap-2 font-[var(--huleedu-link-weight)] text-action underline underline-offset-2 hover:text-action/80"
      @click.prevent="emit('back')"
    >
      <UiGlyph
        meaning="back"
        class="size-(--huleedu-navigation-icon-size)"
      />
      Till hjälpindex
    </a>
    <h3 class="text-section-title text-navy">{{ title }}</h3>
    <slot />
    <slot name="footer" />
  </section>
</template>
