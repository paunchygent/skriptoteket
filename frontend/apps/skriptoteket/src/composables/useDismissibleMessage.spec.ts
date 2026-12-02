import { nextTick, ref } from "vue";
import { describe, expect, it } from "vitest";

import { useDismissibleMessage } from "./useDismissibleMessage";

describe("useDismissibleMessage", () => {
  it("shows the source text until dismissed", () => {
    const source = ref<string | null>("Det gick inte att spara.");
    const { message, dismiss } = useDismissibleMessage(() => source.value);

    expect(message.value).toBe("Det gick inte att spara.");
    dismiss();
    expect(message.value).toBeNull();
  });

  it("treats empty text as no message", () => {
    const { message } = useDismissibleMessage(() => "");

    expect(message.value).toBeNull();
  });

  it("shows a new text after a dismissal", async () => {
    const source = ref<string | null>("Första felet.");
    const { message, dismiss } = useDismissibleMessage(() => source.value);

    dismiss();
    source.value = "Andra felet.";
    await nextTick();

    expect(message.value).toBe("Andra felet.");
  });

  it("shows the same text again after the source clears and fails again", async () => {
    const source = ref<string | null>("Det gick inte att spara.");
    const { message, dismiss } = useDismissibleMessage(() => source.value);

    dismiss();
    source.value = null;
    await nextTick();
    source.value = "Det gick inte att spara.";
    await nextTick();

    expect(message.value).toBe("Det gick inte att spara.");
  });
});
