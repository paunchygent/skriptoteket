<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { denseMenuItemClass, UiDenseActionButton, UiGlyph } from "../ui";

type WorkflowAction = "submit_review" | "publish" | "request_changes" | "rollback";

type ActionItem = {
  id: WorkflowAction;
  label: string;
  tone?: "primary" | "danger";
};

type WorkflowActionsDropdownProps = {
  items: ActionItem[];
  label?: string;
};

const props = withDefaults(defineProps<WorkflowActionsDropdownProps>(), {
  label: "Åtgärder",
});

const emit = defineEmits<{ (event: "select", value: WorkflowAction): void }>();

const isOpen = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);

const hasItems = computed(() => props.items.length > 0);

function toggleMenu(): void {
  if (!hasItems.value) return;
  isOpen.value = !isOpen.value;
}

function closeMenu(): void {
  isOpen.value = false;
}

function handleSelect(item: ActionItem): void {
  emit("select", item.id);
  closeMenu();
}

function handleDocumentClick(event: MouseEvent): void {
  const target = event.target as Node | null;
  if (!target || !dropdownRef.value) return;
  if (!dropdownRef.value.contains(target)) {
    closeMenu();
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape") {
    return;
  }
  if (isOpen.value) {
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleDocumentClick);
  document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <div
    ref="dropdownRef"
    class="relative"
  >
    <UiDenseActionButton
      :label="label"
      :disabled="!hasItems"
      :expanded="isOpen"
      has-popup="menu"
      @click="toggleMenu"
    >
      <template #trailing>
        <UiGlyph
          meaning="open-list"
          class="size-(--huleedu-workbench-icon-size)"
        />
      </template>
    </UiDenseActionButton>

    <div
      v-if="isOpen"
      class="absolute right-0 mt-2 w-56 border border-navy/20 bg-modal shadow-md z-[var(--huleedu-z-tooltip)]"
      role="menu"
    >
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        role="menuitem"
        :class="denseMenuItemClass(item.tone)"
        @click="handleSelect(item)"
      >
        {{ item.label }}
      </button>
    </div>
  </div>
</template>
