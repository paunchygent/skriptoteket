<script setup lang="ts">
import { computed, toRef } from "vue";

import type { CatalogItem } from "../../types/catalog";
import { UiGlyph } from "../ui/shared";
import { useEqualHeightGrid } from "../../composables/useEqualHeightGrid";
import CatalogItemCard from "../catalog/CatalogItemCard.vue";
import SectionHeader from "./SectionHeader.vue";

type Props = {
  items: CatalogItem[];
  isToggling?: (id: string) => boolean;
};

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: "favorite-toggled", payload: { id: string; isFavorite: boolean }): void;
}>();

const hasItems = computed(() => props.items.length > 0);
const { gridRef } = useEqualHeightGrid(toRef(props, "items"));

function isItemToggling(id: string): boolean {
  return props.isToggling ? props.isToggling(id) : false;
}

function handleFavoriteToggled(payload: { id: string; isFavorite: boolean }): void {
  emit("favorite-toggled", payload);
}
</script>

<template>
  <section
    v-if="hasItems"
    class="space-y-3 expand-left-64"
  >
    <SectionHeader title="Dina favoriter">
      <template #action>
        <RouterLink
          to="/browse?favorites=true"
          class="inline-flex items-center gap-2 uppercase text-navy/70 hover:text-action font-[var(--huleedu-link-weight)]"
        >
          Visa alla
          <UiGlyph
            meaning="continue"
            class="size-(--huleedu-navigation-icon-size)"
          />
        </RouterLink>
      </template>
    </SectionHeader>
    <div
      ref="gridRef"
      class="grid items-stretch gap-5 [grid-template-columns:repeat(auto-fill,minmax(18rem,1fr))]"
    >
      <CatalogItemCard
        v-for="item in items"
        :key="`${item.kind}-${item.id}`"
        :item="item"
        variant="compact"
        :is-toggling="isItemToggling(item.id)"
        @favorite-toggled="handleFavoriteToggled"
      />
    </div>
  </section>
</template>
