import { mount } from "@vue/test-utils";
import { describe, expect, test, vi } from "vitest";
import Header from "@/components/Header.vue";
import PageHeader from "@/components/common/PageHeader.vue";
import enUtils from "@/locale/en/utils.js";
import arUtils from "@/locale/ar/utils.js";

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonRow: stub("IonRow"),
    IonCol: stub("IonCol"),
    IonText: stub("IonText"),
    IonIcon: stub("IonIcon"),
    IonButton: {
      name: "IonButton",
      emits: ["click"],
      template: "<button @click=\"$emit('click')\"><slot /></button>",
    },
  };
});

const translate = (messages) => (key) =>
  key.split(".").reduce((node, part) => node?.[part], { utils: messages });

const mountWith = (component, messages, props) =>
  mount(component, {
    props,
    global: {
      mocks: { $t: translate(messages) },
      stubs: { IconFilters: true },
    },
  });

describe("shared header icon buttons have screen reader labels", () => {
  test.each([
    ["English", enUtils, "Back", "Filters"],
    ["Arabic", arUtils, arUtils.a11y.back, arUtils.a11y.filters],
  ])("Header.vue back button in %s", (_lang, messages, back) => {
    const wrapper = mountWith(Header, messages, { withBackButton: true });

    expect(wrapper.find("button").attributes("aria-label")).toBe(back);
  });

  test.each([
    ["English", enUtils, "Back", "Filters"],
    ["Arabic", arUtils, arUtils.a11y.back, arUtils.a11y.filters],
  ])("PageHeader.vue back and filters buttons in %s", (_lang, messages, back, filters) => {
    const wrapper = mountWith(PageHeader, messages, { title: "Leaves", showFilterButton: true });
    const buttons = wrapper.findAll("button");

    expect(buttons).toHaveLength(2);
    expect(buttons[0].attributes("aria-label")).toBe(back);
    expect(buttons[1].attributes("aria-label")).toBe(filters);
  });

  test("PageHeader.vue has no filters label when the filter button is hidden", () => {
    const wrapper = mountWith(PageHeader, enUtils, { title: "Leaves" });

    expect(wrapper.findAll("button")).toHaveLength(1);
  });
});

describe("a11y locale keys", () => {
  test("English labels", () => {
    expect(enUtils.a11y).toEqual({ back: "Back", filters: "Filters" });
  });

  test("Arabic labels are Arabic text and differ from English", () => {
    for (const key of ["back", "filters"]) {
      expect(arUtils.a11y[key]).toMatch(/^[\u0600-\u06FF\s]+$/);
      expect(arUtils.a11y[key]).not.toBe(enUtils.a11y[key]);
    }
  });
});
