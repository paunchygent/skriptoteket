<script setup lang="ts">
/**
 * Primary authenticated home app shelf.
 *
 * Relationships:
 * - renders the approved app-first lane model from `homeWorkApps.ts`
 * - keeps truthful runtime links and non-linkable lanes visually aligned on
 *   the signed-in home surface
 */

import type { HomeWorkApp } from "./homeWorkApps";
import { useAppAvailability } from "../../composables/useAppAvailability";

const { availabilityLabel, isUnavailable, notifyUnavailable } = useAppAvailability();

function handleAppClick(app: HomeWorkApp): void {
  if (isUnavailable(app.availability)) {
    notifyUnavailable(app.title);
  }
}

defineProps<{
  apps: readonly HomeWorkApp[];
}>();
</script>

<template>
  <section
    data-testid="home-work-apps"
    class="space-y-4"
  >
    <div class="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      <component
        :is="isUnavailable(app.availability) ? 'button' : app.to ? 'RouterLink' : 'article'"
        v-for="app in apps"
        :key="app.id"
        v-bind="
          isUnavailable(app.availability)
            ? { type: 'button' }
            : app.to
              ? { to: app.to }
              : { 'aria-disabled': 'true' }
        "
        :data-testid="`home-work-app-${app.id}`"
        :data-app-linkable="app.to && !isUnavailable(app.availability) ? 'true' : 'false'"
        class="home-work-app"
        :class="[
          app.to && !isUnavailable(app.availability)
            ? 'group no-underline'
            : 'home-work-app--static',
          isUnavailable(app.availability) ? 'home-work-app--unavailable' : '',
        ]"
        @click="handleAppClick(app)"
      >
        <div
          class="home-work-app__graphic"
          aria-hidden="true"
        >
          <img
            :src="app.imageSrc"
            alt=""
            class="home-work-app__image"
            loading="lazy"
            decoding="async"
          >
        </div>

        <div class="home-work-app__body">
          <div class="space-y-2">
            <h3 class="text-xl font-semibold text-navy">
              {{ app.title }}
            </h3>
            <p class="text-sm leading-6 text-navy/70">
              {{ app.description }}
            </p>
          </div>

          <p
            v-if="availabilityLabel(app.availability)"
            class="text-xs font-semibold"
            :class="isUnavailable(app.availability) ? 'text-navy/55' : 'text-action'"
          >
            {{ availabilityLabel(app.availability) }}
          </p>
        </div>
      </component>
    </div>
  </section>
</template>

<style scoped>
.home-work-app {
  display: grid;
  grid-template-rows: 9rem minmax(0, 1fr);
  min-height: 18rem;
  border: var(--huleedu-border-width) solid var(--huleedu-navy-20);
  background: var(--color-panel);
  color: inherit;
  font: inherit;
  padding: 0;
  text-align: left;
}

.home-work-app__body {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: var(--huleedu-space-4);
  padding: var(--huleedu-space-4);
}

.home-work-app__graphic {
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-bottom: var(--huleedu-border-width) solid color-mix(in srgb, var(--color-navy) 18%, transparent);
  background: color-mix(in srgb, var(--color-canvas) 88%, var(--color-panel));
}

.home-work-app__image {
  width: min(7.25rem, 56%);
  aspect-ratio: 1;
  object-fit: contain;
}

.group:hover .home-work-app__graphic,
.group:focus-visible .home-work-app__graphic {
  background-color: var(--color-paper);
}

.group:hover .home-work-app__body h3,
.group:focus-visible .home-work-app__body h3 {
  color: var(--color-action);
}

.home-work-app--static {
  background: color-mix(in srgb, var(--color-panel) 88%, var(--color-canvas));
}

.home-work-app--unavailable {
  background: color-mix(in srgb, var(--color-panel) 88%, var(--color-canvas));
  filter: grayscale(1);
  opacity: 0.58;
  cursor: pointer;
}
</style>
