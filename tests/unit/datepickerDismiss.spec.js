import { mount } from "@vue/test-utils";
import { describe, expect, test, vi } from "vitest";
import Datepicker from "@/components/base/Datepicker.vue";

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonModal: stub("IonModal"),
    IonRow: stub("IonRow"),
    IonButton: stub("IonButton"),
  };
});
vi.mock("v-calendar", () => ({ DatePicker: { name: "VDatePicker", template: "<div />" } }));
vi.mock("v-calendar/style.css", () => ({}));
vi.mock("@/composable/useDateHelper", () => ({ default: () => ({ formatDate: () => "" }) }));

describe("Datepicker.vue dismiss", () => {
  test("emits cancel when the modal is dismissed by tapping outside", async () => {
    const wrapper = mount(Datepicker, {
      props: { isOpen: true, lang: "en", modelValue: new Date() },
      global: { mocks: { $t: (key) => key } },
    });

    await wrapper.findComponent({ name: "IonModal" }).vm.$emit("didDismiss");

    expect(wrapper.emitted("cancel")).toHaveLength(1);
  });
});
