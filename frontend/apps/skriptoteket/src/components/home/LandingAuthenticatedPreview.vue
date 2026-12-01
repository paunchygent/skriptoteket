<script setup lang="ts">
/**
 * Signed-out landing preview of authenticated Skriptoteket app lanes.
 *
 * This section replaces the retired generic value ledger and repeated
 * Klassrumskartan showcase with the approved three-panel workflow preview
 * while reusing the authenticated-home app symbols and keeping shared HuleEdu
 * auth continuation links for login and registration.
 */

import { computed } from "vue";
import { useRoute } from "vue-router";

import { sharedAuthCeremonyUrl } from "../../api/sharedAuth";
import { resolveLandingAuthContinuation } from "../../composables/auth/authEntryNavigation";
import { useAppAvailability } from "../../composables/useAppAvailability";
import { HOME_PRIMARY_WORK_APPS } from "./homeWorkApps";
import type { HomeWorkApp } from "./homeWorkApps";

const route = useRoute();
const { availabilityLabel, isUnavailable } = useAppAvailability();

const loginUrl = computed(() => {
  const continuation = resolveLandingAuthContinuation(route);
  return sharedAuthCeremonyUrl({
    nextPath: continuation.nextPath,
    origin: window.location.origin,
  });
});
const registerUrl = computed(() => {
  const continuation = resolveLandingAuthContinuation(route);
  return sharedAuthCeremonyUrl({
    kind: "register",
    nextPath: continuation.nextPath,
    origin: window.location.origin,
  });
});
function getWorkApp(appId: string): HomeWorkApp {
  const app = HOME_PRIMARY_WORK_APPS.find((candidate) => candidate.id === appId);

  if (!app) {
    throw new Error(`Missing work app for landing preview: ${appId}`);
  }

  return app;
}

const audioTranscriptionApp = getWorkApp("audio-transcription");
const documentConverterApp = getWorkApp("document-converter");
const examWorkspaceApp = getWorkApp("exam-workspace");

const panels = [
  {
    title: "Transkribera tal till text",
    imageSrc: audioTranscriptionApp.imageSrc,
    availability: audioTranscriptionApp.availability ?? "available",
  },
  {
    title: "Skapa PDF:er med hjälp av HTML och CSS",
    imageSrc: documentConverterApp.imageSrc,
    availability: documentConverterApp.availability ?? "available",
  },
  {
    title: "Skapa, redigera och konvertera prov",
    imageSrc: examWorkspaceApp.imageSrc,
    availability: examWorkspaceApp.availability ?? "available",
  },
] as const;
</script>

<template>
  <section
    aria-labelledby="landing-authenticated-preview-heading"
    class="py-16 md:py-20"
  >
    <div class="max-w-[42ch]">
      <h2
        id="landing-authenticated-preview-heading"
        class="font-serif text-navy text-section-title"
      >
        När du loggar in
      </h2>
      <div
        class="mt-6 h-[2px] w-16 bg-navy"
        aria-hidden="true"
      />
    </div>

    <div class="mt-10 grid divide-y divide-navy/20 border border-navy/20 bg-panel lg:grid-cols-3 lg:divide-x lg:divide-y-0">
      <article
        v-for="panel in panels"
        :key="panel.title"
        class="min-h-[15rem] p-6"
        :class="isUnavailable(panel.availability) ? 'opacity-60 grayscale' : ''"
      >
        <div
          aria-hidden="true"
          class="flex min-h-[8.25rem] items-center justify-center border border-navy/40 bg-canvas p-4"
        >
          <img
            :src="panel.imageSrc"
            alt=""
            class="h-auto w-full max-w-[7.25rem] object-contain"
            loading="eager"
            decoding="sync"
            fetchpriority="high"
          >
        </div>
        <h3 class="mt-5 text-navy text-nested-title">
          {{ panel.title }}
        </h3>
        <p
          v-if="availabilityLabel(panel.availability)"
          class="mt-2 text-navy/55 text-helper"
        >
          {{ availabilityLabel(panel.availability) }}
        </p>
      </article>
    </div>

    <p class="mt-8 text-navy/70 text-supporting">
      <a
        :href="loginUrl"
        class="text-navy underline decoration-1 underline-offset-3 transition-colors hover:text-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)] font-[var(--huleedu-link-weight)]"
      >
        Logga in
      </a>
      ·
      <a
        :href="registerUrl"
        class="text-navy underline decoration-1 underline-offset-3 transition-colors hover:text-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-action/40 focus-visible:outline-offset-[var(--huleedu-space-1)] font-[var(--huleedu-link-weight)]"
      >
        Skapa konto
      </a>
    </p>
  </section>
</template>
