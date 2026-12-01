<script setup lang="ts">
import HelpTopicLayout from "../HelpTopicLayout.vue";
import { useHelp } from "../useHelp";

const { showIndex } = useHelp();
</script>

<template>
  <HelpTopicLayout
    title="Katalog: välj kategori"
    @back="showIndex"
  >
    <ul class="list-disc pl-5 space-y-2 text-supporting text-navy">
      <li>
        Kategorierna grupperar verktyg efter vad de gör -- till exempel
        planering, bedömning eller elevkommunikation.
      </li>
      <li>Välj en kategori för att se alla verktyg som hör dit.</li>
      <li>Samma verktyg kan dyka upp under flera kategorier om det passar på fler ställen.</li>
    </ul>
  </HelpTopicLayout>
</template>
