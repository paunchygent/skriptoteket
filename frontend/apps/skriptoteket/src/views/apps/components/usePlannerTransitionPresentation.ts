import { ref, watch } from "vue";

/** Keeps the last settled workspace header visible while its replacement loads. */
export function usePlannerTransitionPresentation(options: {
  title: () => string;
  contextLabel: () => string;
  supportingText: () => string;
  transitionLabel: () => string | null;
}) {
  const displayedPlannerTitle = ref(options.title());
  const displayedContextLabel = ref(options.contextLabel());
  const displayedSupportingText = ref(options.supportingText());

  watch(
    [
      options.title,
      options.contextLabel,
      options.supportingText,
      options.transitionLabel,
    ],
    ([title, contextLabel, supportingText, transitionLabel]) => {
      if (transitionLabel) {
        return;
      }
      displayedPlannerTitle.value = title;
      displayedContextLabel.value = contextLabel;
      displayedSupportingText.value = supportingText;
    },
    { immediate: true },
  );

  return {
    displayedPlannerTitle,
    displayedContextLabel,
    displayedSupportingText,
  };
}
