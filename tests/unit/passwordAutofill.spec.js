import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import EmployeeId from "@/views/authentication/EmployeeId.vue";
import LoginPage from "@/views/authentication/LoginPage.vue";
import SetPasswordPage from "@/views/authentication/SetPasswordPage.vue";
import auth from "@/api/authentication";
import { useAuthStore } from "@/store/auth";

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonRow: stub("IonRow"),
    IonText: stub("IonText"),
    IonSpinner: stub("IonSpinner"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    IonInput: {
      name: "IonInput",
      props: ["modelValue"],
      emits: ["update:modelValue"],
      template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    onIonViewDidLeave: vi.fn(),
    onIonViewWillEnter: vi.fn(),
    onIonViewDidEnter: vi.fn(),
    useIonRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    createAnimation: vi.fn(),
    toastController: { create: vi.fn(async () => ({ present: vi.fn() })) },
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key, locale: { value: "en" } }) }));
vi.mock("@/api/authentication", () => ({
  default: { userLogin: vi.fn(), getUserEnrollment: vi.fn(), setPassword: vi.fn() },
}));
vi.mock("@/composable/toast.js", () => ({
  useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}));
vi.mock("@/composable/usePushRegistration", () => ({ usePushRegistration: () => ({ register: vi.fn() }) }));

const read = (path) => readFileSync(resolve(__dirname, "../..", path), "utf8");

const mountPage = async (page) => {
  const wrapper = mount(page, {
    global: {
      mocks: { $t: (key) => key },
      stubs: { Header: true, HelloName: true, StepIndicator: true, InputBox: { template: "<div><slot /></div>" } },
    },
  });
  await flushPromises();
  return wrapper;
};

describe("password autofill on the sign-in screens", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    useAuthStore().setEmployeeId("HR-EMP-00042");
  });

  test("the employee ID field is the username", async () => {
    const input = (await mountPage(EmployeeId)).find("input");
    expect(input.attributes("autocomplete")).toBe("username");
    expect(input.attributes("name")).toBe("username");
  });

  test("the password screen pairs a hidden username with the current password", async () => {
    const wrapper = await mountPage(LoginPage);
    const username = wrapper.find('input[name="username"]');
    expect(username.element.value).toBe("HR-EMP-00042");
    expect(username.attributes("autocomplete")).toBe("username");
    expect(username.attributes("readonly")).toBeDefined();
    const password = wrapper.find('input[type="password"]');
    expect(password.attributes("autocomplete")).toBe("current-password");
    expect(wrapper.find("form").element.contains(password.element)).toBe(true);
  });

  test("submitting the form signs in, and a wrong autofilled password keeps the ID", async () => {
    auth.userLogin.mockRejectedValue({ status: 401 });
    const wrapper = await mountPage(LoginPage);
    await wrapper.find('input[type="password"]').setValue("old-password");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(auth.userLogin).toHaveBeenCalledWith({ employee_id: "HR-EMP-00042", password: "old-password" });
    expect(wrapper.find('input[type="password"]').classes()).toContain("ion-invalid");
    expect(wrapper.find('input[name="username"]').element.value).toBe("HR-EMP-00042");
  });

  test("the set password screen asks for a new password", async () => {
    const wrapper = await mountPage(SetPasswordPage);
    expect(wrapper.find('input[name="username"]').element.value).toBe("HR-EMP-00042");
    expect(wrapper.find('input[type="password"]').attributes("autocomplete")).toBe("new-password");
  });
});

describe("credential sharing with mobile.one-fm.com", () => {
  test("the iOS app claims webcredentials for the domain", () => {
    expect(read("ios/App/App/App.entitlements")).toMatch(
      /<key>com\.apple\.developer\.associated-domains<\/key>\s*<array>\s*<string>webcredentials:mobile\.one-fm\.com<\/string>/
    );
  });

  test("the site lists the iOS app for webcredentials", () => {
    const association = JSON.parse(read("public/.well-known/apple-app-site-association"));
    expect(association.webcredentials.apps).toEqual(["8R3SW4662G.com.onefacilitiesmanagement.ios.apps"]);
  });

  test("the Android app points to the site's asset links, which name the app", () => {
    expect(read("android/app/src/main/AndroidManifest.xml")).toMatch(
      /<meta-data\s+android:name="asset_statements"\s+android:resource="@string\/asset_statements" \/>/
    );
    expect(read("android/app/src/main/res/values/strings.xml")).toContain(
      "https://mobile.one-fm.com/.well-known/assetlinks.json"
    );
    const [statement] = JSON.parse(read("public/.well-known/assetlinks.json"));
    expect(statement.relation).toContain("delegate_permission/common.get_login_creds");
    expect(statement.target.package_name).toBe("com.onefacilitiesmanagement.android.app");
  });
});
