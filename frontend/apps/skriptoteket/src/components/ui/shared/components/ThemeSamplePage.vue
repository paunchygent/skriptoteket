<script setup lang="ts">
/**
 * Purpose:
 *     Render the full cross-site theme sample page.
 *
 * Relationships:
 *     - Composes the four sample sections: both top bars with the live theme
 *       selector, the component controls, the workspace surfaces and the share
 *       page.
 *     - Takes the same required ThemePreferenceStore prop as UiThemeSelector
 *       plus the raw Skriptoteket logo markup that the top bars inline, so a
 *       consumer builds both from its own theme module and `?raw` import.
 *     - Wraps the store it passes down around one page-level choice ref:
 *       read() returns that ref, store() refreshes it after the underlying
 *       store succeeds, and the status line shows the same ref. Both mounted
 *       selectors and the status line therefore display one choice.
 *     - Shows a four-button choice row directly under the stored-choice line;
 *       each button applies and stores its choice, and marks the current one
 *       with aria-pressed.
 *     - Copies the task 1 companion-link rule: the page links to the other
 *       site's /theme-sample, using the primary hostname from any other host.
 *     - Renders the Stilroller specimen that shows every type, spacing,
 *       border, radius and shadow role through the bridge utilities.
 *     - Sets the page shell from tokens in scoped styles. The unscoped
 *       document rule matches only while the page root is mounted, so
 *       importing the page through the shared barrel cannot restyle an
 *       ordinary consumer document.
 */

import { computed, ref } from "vue";

import type {
  ThemeChoice,
  ThemePreferenceStore,
} from "./UiThemeSelector.vue";
import ThemeSampleControls from "./ThemeSampleControls.vue";
import ThemeSampleShare from "./ThemeSampleShare.vue";
import ThemeSampleTopBars from "./ThemeSampleTopBars.vue";
import ThemeSampleWorkspaces from "./ThemeSampleWorkspaces.vue";

const PRIMARY_HOSTNAME = "hule.education";
const COMPANION_HOSTNAME = "skriptoteket.hule.education";
const THEME_SAMPLE_PATH = "/theme-sample";

const THEME_LABELS: readonly { choice: ThemeChoice; label: string }[] = [
  { choice: "light", label: "Ljust" },
  { choice: "midnight", label: "Midnatt" },
  { choice: "dark", label: "Bläck" },
  { choice: "system", label: "Följ enheten" },
];

interface TypeRoleSpecimen {
  role: string;
  utility: string;
  extra: string;
  sample: string;
  approved: string;
}

const TYPE_ROLES: readonly TypeRoleSpecimen[] = [
  { role: "display-title-phone", utility: "text-display-title-phone", extra: "font-serif", sample: "Utställningstitel", approved: "36px / 600 / 1.05" },
  { role: "display-title-tablet", utility: "text-display-title-tablet", extra: "font-serif", sample: "Utställningstitel", approved: "48px / 600 / 1.05" },
  { role: "display-title-desktop", utility: "text-display-title-desktop", extra: "font-serif", sample: "Utställningstitel", approved: "60px / 600 / 1.05" },
  { role: "page-title", utility: "text-page-title", extra: "", sample: "Sidtitel", approved: "20px / 600 / 1.25" },
  { role: "section-title", utility: "text-section-title", extra: "", sample: "Avsnittstitel", approved: "18px / 600 / 1.25" },
  { role: "nested-title", utility: "text-nested-title", extra: "", sample: "Undertitel", approved: "16px / 500 / 1.25" },
  { role: "list-item-title", utility: "text-list-item-title", extra: "", sample: "Listpost", approved: "14px / 500 / 1.25" },
  { role: "field-label", utility: "text-field-label", extra: "", sample: "Fältetikett", approved: "14px / 500 / 1.5" },
  { role: "action-label", utility: "text-action-label", extra: "", sample: "Åtgärd", approved: "14px / 500 / 1" },
  { role: "workbench-control", utility: "text-workbench-control", extra: "font-control", sample: "Verktygsknapp", approved: "12px / 500 / 1" },
  { role: "control-value", utility: "text-control-value", extra: "", sample: "Kontrollvärde", approved: "13px / 400 / 1.5" },
  { role: "reading", utility: "text-reading", extra: "", sample: "Brödtext för läsning i innehållsytor.", approved: "14px / 400 / 1.625" },
  { role: "reading-phone", utility: "text-reading-phone", extra: "", sample: "Brödtext för läsning i innehållsytor.", approved: "16px / 400 / 1.625" },
  { role: "supporting", utility: "text-supporting", extra: "", sample: "Stödtext", approved: "14px / 400 / 1.5" },
  { role: "metric-value", utility: "text-metric-value", extra: "tabular-nums", sample: "128", approved: "24px / 600 / 1" },
  { role: "caps-label", utility: "text-caps-label", extra: "uppercase", sample: "Etikett", approved: "12px / 500 / 1.25 / 0.08em" },
  { role: "helper", utility: "text-helper", extra: "", sample: "Hjälptext", approved: "12px / 400 / 1.5" },
  { role: "helper-dense", utility: "text-helper-dense", extra: "", sample: "Tät hjälptext", approved: "11px / 400 / 1.5" },
  { role: "list-item-title-dense", utility: "text-list-item-title-dense", extra: "", sample: "Tät listpost", approved: "11px / 500 / 1.25" },
  { role: "caps-label-dense", utility: "text-caps-label-dense", extra: "uppercase", sample: "Tät etikett", approved: "10px / 600 / 1.25 / 0.025em" },
  { role: "control-value-dense", utility: "text-control-value-dense", extra: "", sample: "Tätt värde", approved: "11px / 400 / 1.5" },
  { role: "product-identity", utility: "text-product-identity", extra: "", sample: "HuleEdu", approved: "14px / 500 / 1.25" },
  { role: "wordmark-suffix", utility: "text-wordmark-suffix", extra: "", sample: "Skriptoteket", approved: "12px / 700 / 1" },
];

interface BoxRoleSpecimen {
  role: string;
  utility: string;
  approved: string;
}

interface SpaceRoleSpecimen extends BoxRoleSpecimen {
  layout: "box" | "column" | "row";
}

const SPACE_ROLES: readonly SpaceRoleSpecimen[] = [
  { role: "panel-inset-phone", utility: "p-panel-inset-phone", approved: "16px", layout: "box" },
  { role: "panel-inset-tablet", utility: "p-panel-inset-tablet", approved: "20px", layout: "box" },
  { role: "panel-inset-desktop", utility: "p-panel-inset-desktop", approved: "24px", layout: "box" },
  { role: "section-gap", utility: "gap-section-gap", approved: "24px", layout: "column" },
  { role: "field-gap", utility: "gap-field-gap", approved: "16px", layout: "column" },
  { role: "workbench-control-gap", utility: "gap-workbench-control-gap", approved: "8px", layout: "row" },
];

const RADIUS_ROLES: readonly BoxRoleSpecimen[] = [
  { role: "panel", utility: "rounded-panel", approved: "8px" },
  { role: "workbench-control", utility: "rounded-workbench-control", approved: "5px" },
  { role: "sm", utility: "rounded-sm", approved: "2px" },
  { role: "md", utility: "rounded-md", approved: "4px" },
  { role: "full", utility: "rounded-full", approved: "9999px" },
];

const SHADOW_ROLES: readonly BoxRoleSpecimen[] = [
  { role: "sm", utility: "shadow-sm", approved: "0 1px 2px 0 rgba(0, 0, 0, 0.05)" },
  { role: "md", utility: "shadow-md", approved: "0 4px 6px -1px rgba(0, 0, 0, 0.1)" },
];

const props = defineProps<{
  themePreference: ThemePreferenceStore;
  /** Raw SVG markup of the package's `./skriptoteket-logo-horizontal.svg`. */
  skriptoteketLogoSvg: string;
}>();

const storedChoice = ref<ThemeChoice>(props.themePreference.read());

const wrappedThemePreference: ThemePreferenceStore = {
  read: () => storedChoice.value,
  apply: (choice) => {
    props.themePreference.apply(choice);
  },
  store: (choice) => {
    props.themePreference.store(choice);
    storedChoice.value = choice;
  },
};

function chooseStoredTheme(choice: ThemeChoice): void {
  wrappedThemePreference.apply(choice);
  wrappedThemePreference.store(choice);
}

const storedLabel = computed(
  () =>
    THEME_LABELS.find((option) => option.choice === storedChoice.value)?.label ?? "Följ enheten",
);

const hostname = window.location.hostname;

const companionSampleUrl = computed(() => {
  const host = hostname === PRIMARY_HOSTNAME ? COMPANION_HOSTNAME : PRIMARY_HOSTNAME;
  return `https://${host}${THEME_SAMPLE_PATH}`;
});
</script>

<template>
  <div
    class="theme-sample-page"
    data-ui="theme-sample-page"
  >
    <div class="theme-sample-page__inner">
      <header class="theme-sample-page__header">
        <h1 class="theme-sample-page__title">
          Tema
        </h1>
        <p class="theme-sample-page__status">
          Lagrat val: {{ storedLabel }}. Värd: {{ hostname }}
        </p>
        <div
          class="theme-sample-page__theme-switch"
          role="group"
          aria-label="Färgtema"
        >
          <button
            v-for="option in THEME_LABELS"
            :key="option.choice"
            type="button"
            class="btn-ghost theme-sample-page__theme-button"
            :aria-pressed="option.choice === storedChoice"
            @click="chooseStoredTheme(option.choice)"
          >
            {{ option.label }}
          </button>
        </div>
        <a
          class="theme-sample-page__link"
          :href="companionSampleUrl"
        >Öppna {{ companionSampleUrl }}</a>
      </header>

      <ThemeSampleTopBars
        :theme-preference="wrappedThemePreference"
        :skriptoteket-logo-svg="skriptoteketLogoSvg"
      />
      <ThemeSampleControls />
      <ThemeSampleWorkspaces />
      <ThemeSampleShare />

      <section
        class="theme-sample-page__roles"
        data-ui="theme-sample-roles"
        aria-labelledby="theme-sample-roles-title"
      >
        <h2
          id="theme-sample-roles-title"
          class="text-section-title theme-sample-page__roles-title"
        >
          Stilroller
        </h2>

        <div class="theme-sample-page__roles-group">
          <h3 class="text-nested-title theme-sample-page__roles-subtitle">Typroller</h3>
          <div class="theme-sample-page__roles-list">
            <div
              v-for="entry in TYPE_ROLES"
              :key="entry.role"
              class="theme-sample-page__role"
            >
              <p
                :class="[entry.utility, entry.extra]"
                :data-role="entry.utility"
                class="theme-sample-page__role-sample"
              >
                {{ entry.sample }}
              </p>
              <p class="text-helper theme-sample-page__role-caption">
                {{ entry.role }} · {{ entry.approved }}
              </p>
            </div>
          </div>
        </div>

        <div class="theme-sample-page__roles-group">
          <h3 class="text-nested-title theme-sample-page__roles-subtitle">Avstånd</h3>
          <div class="theme-sample-page__roles-list">
            <div
              v-for="entry in SPACE_ROLES"
              :key="entry.role"
              class="theme-sample-page__role"
            >
              <div
                v-if="entry.layout === 'box'"
                :class="entry.utility"
                :data-role="entry.utility"
                class="theme-sample-page__roles-box"
              >
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <div
                v-else-if="entry.layout === 'column'"
                :class="entry.utility"
                :data-role="entry.utility"
                class="theme-sample-page__roles-gap-column"
              >
                <span class="theme-sample-page__roles-swatch" />
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <div
                v-else
                :class="entry.utility"
                :data-role="entry.utility"
                class="theme-sample-page__roles-gap-row"
              >
                <span class="theme-sample-page__roles-swatch" />
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <p class="text-helper theme-sample-page__role-caption">
                {{ entry.role }} · {{ entry.approved }}
              </p>
            </div>
          </div>
        </div>

        <div class="theme-sample-page__roles-group">
          <h3 class="text-nested-title theme-sample-page__roles-subtitle">Markering</h3>
          <div class="theme-sample-page__roles-list">
            <div class="theme-sample-page__role">
              <div
                class="theme-sample-page__roles-marker border-selected-marker border-solid border-action"
                data-role="border-selected-marker"
              >
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <p class="text-helper theme-sample-page__role-caption">
                border-selected-marker · 4px
              </p>
            </div>
          </div>
        </div>

        <div class="theme-sample-page__roles-group">
          <h3 class="text-nested-title theme-sample-page__roles-subtitle">Radie</h3>
          <div class="theme-sample-page__roles-list">
            <div
              v-for="entry in RADIUS_ROLES"
              :key="entry.role"
              class="theme-sample-page__role"
            >
              <div
                :class="entry.utility"
                :data-role="entry.utility"
                class="theme-sample-page__roles-box"
              >
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <p class="text-helper theme-sample-page__role-caption">
                {{ entry.role }} · {{ entry.approved }}
              </p>
            </div>
          </div>
        </div>

        <div class="theme-sample-page__roles-group">
          <h3 class="text-nested-title theme-sample-page__roles-subtitle">Skugga</h3>
          <div class="theme-sample-page__roles-list">
            <div
              v-for="entry in SHADOW_ROLES"
              :key="entry.role"
              class="theme-sample-page__role"
            >
              <div
                :class="entry.utility"
                :data-role="entry.utility"
                class="theme-sample-page__roles-box"
              >
                <span class="theme-sample-page__roles-swatch" />
              </div>
              <p class="text-helper theme-sample-page__role-caption">
                {{ entry.role }} · {{ entry.approved }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.theme-sample-page {
  box-sizing: border-box;
  min-height: 100vh;
  padding: var(--huleedu-space-6);
  background: var(--huleedu-paper);
  color: var(--huleedu-navy);
  font-family: var(--huleedu-font-sans);
  line-height: var(--huleedu-type-body-leading);
}

.theme-sample-page__inner {
  display: grid;
  gap: var(--huleedu-space-8);
  max-width: var(--huleedu-max-width-6xl);
  margin-inline: auto;
  min-width: 0;
}

.theme-sample-page__header {
  display: grid;
  gap: var(--huleedu-space-2);
  min-width: 0;
}

.theme-sample-page__title {
  margin: 0;
  color: var(--huleedu-navy);
  font-family: var(--huleedu-font-page-title);
  font-size: var(--huleedu-type-page-title-size);
  font-weight: var(--huleedu-type-page-title-weight);
  line-height: var(--huleedu-type-title-leading);
}

.theme-sample-page__status {
  margin: 0;
  color: var(--huleedu-navy-70);
  font-family: var(--huleedu-font-sans);
  font-size: var(--huleedu-type-helper-size);
  font-weight: var(--huleedu-type-helper-weight);
  line-height: var(--huleedu-type-body-leading);
}

.theme-sample-page__link {
  justify-self: start;
  color: var(--huleedu-link-color);
  font-family: var(--huleedu-font-sans);
  font-weight: var(--huleedu-link-weight);
  text-underline-offset: var(--huleedu-link-underline-offset);
}

.theme-sample-page__theme-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--huleedu-space-2);
  min-width: 0;
}

.theme-sample-page__theme-button[aria-pressed="true"],
.theme-sample-page__theme-button[aria-pressed="true"]:hover:not(:disabled) {
  border-color: var(--huleedu-action);
  background-color: var(--huleedu-action);
  color: var(--button-primary-text);
}

.theme-sample-page__roles {
  display: grid;
  gap: var(--huleedu-section-gap);
}

.theme-sample-page__roles-title {
  margin: 0;
}

.theme-sample-page__roles-group {
  display: grid;
  gap: var(--huleedu-field-gap);
}

.theme-sample-page__roles-subtitle {
  margin: 0;
}

.theme-sample-page__roles-list {
  display: grid;
  gap: var(--huleedu-field-gap);
}

.theme-sample-page__role {
  display: grid;
  gap: var(--huleedu-space-2);
  min-width: 0;
}

.theme-sample-page__role-sample {
  margin: 0;
}

.theme-sample-page__role-caption {
  margin: 0;
}

.theme-sample-page__roles-box {
  background-color: var(--huleedu-panel);
  border: var(--huleedu-border-width) solid var(--huleedu-panel-border);
  min-width: 0;
}

.theme-sample-page__roles-marker {
  background-color: var(--huleedu-panel);
  min-width: 0;
}

.theme-sample-page__roles-gap-column {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.theme-sample-page__roles-gap-row {
  display: flex;
  flex-direction: row;
  min-width: 0;
}

.theme-sample-page__roles-swatch {
  background-color: var(--huleedu-panel-muted);
  display: block;
  min-height: var(--huleedu-space-4);
  min-width: var(--huleedu-space-4);
}
</style>

<!-- Unscoped on purpose, because the page fills the document box: both rules
     match only while the page root carries data-ui="theme-sample-page". Only
     the theme-sample entry imports this file; the shared barrel does not
     export it, so app bundles never load these rules. -->
<style>
html:has([data-ui="theme-sample-page"]),
body:has([data-ui="theme-sample-page"]) {
  margin: 0;
  background: var(--huleedu-paper);
  color: var(--huleedu-navy);
}
</style>
