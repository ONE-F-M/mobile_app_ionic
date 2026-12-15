import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LoginPage from "@/views/authentication/LoginPage.vue";
import auth from "@/api/authentication";
import { authGuard, takePendingRedirect } from "@/middleware/loggedIn";
import { useLangStore } from "@/store/lang";

const push = vi.fn();
const KNOWN = ["/app", "/app/leave-application/HR-LAP-1"];

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonSpinner: stub("IonSpinner"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    IonInput: {
      name: "IonInput",
      props: ["modelValue"],
      emits: ["update:modelValue"],
      template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    onIonViewDidLeave: vi.fn(),
    onIonViewDidEnter: vi.fn(),
    useIonRouter: () => ({ back: vi.fn(), push }),
    toastController: { create: vi.fn(async () => ({ present: vi.fn() })) },
  };
});
vi.mock("vue-router", () => ({
  useRouter: () => ({
    resolve: (path) => ({ matched: KNOWN.includes(path) ? [{}] : [], fullPath: path }),
  }),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/api/authentication", () => ({ default: { userLogin: vi.fn() } }));
vi.mock("@/composable/usePushRegistration", () => ({ usePushRegistration: () => ({ register: vi.fn() }) }));
vi.mock("@/store/user", () => ({
  useUserStore: () => ({
    user: null,
    token: null,
    setUser: vi.fn(),
    setToken: vi.fn(),
    setRefreshToken: vi.fn(),
    setEndpointStatus: vi.fn(),
    setShiftWorking: vi.fn(),
    prefetchCheckins: vi.fn(),
    prefetchLeaves: vi.fn(),
    prefetchShifts: vi.fn(),
    prefetchGeolocation: vi.fn(),
  }),
}));

const read = (path) => readFileSync(resolve(__dirname, "../..", path), "utf8");

const signIn = async () => {
  auth.userLogin.mockResolvedValue({ data: { data: { name: "HR-EMP-00042", enrolled: true, token: "t" } } });
  const wrapper = mount(LoginPage, { global: { mocks: { $t: (key) => key }, stubs: { Header: true } } });
  await wrapper.find('input[type="password"]').setValue("secret");
  await wrapper.find("form").trigger("submit");
  await flushPromises();
};

describe("returning to a linked screen after sign-in", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    takePendingRedirect();
  });

  test("a signed-out visit to a protected screen is remembered once", () => {
    const next = vi.fn();
    authGuard({ meta: { requiresAuth: true }, fullPath: "/app/leave-application/HR-LAP-1" }, {}, next);
    expect(next).toHaveBeenCalledWith({
      path: "/app/select-language",
      query: { redirect: "/app/leave-application/HR-LAP-1" },
    });
    expect(takePendingRedirect()).toBe("/app/leave-application/HR-LAP-1");
    expect(takePendingRedirect()).toBeNull();
  });

  test("a signed-out visit goes to the Employee ID screen when a language is saved", () => {
    useLangStore().setLang("ar");
    const next = vi.fn();
    authGuard({ meta: { requiresAuth: true }, fullPath: "/app" }, {}, next);
    expect(next).toHaveBeenCalledWith({ path: "/app/employee-id", query: { redirect: "/app" } });
  });

  test("sign-in opens the remembered screen", async () => {
    authGuard({ meta: { requiresAuth: true }, fullPath: "/app/leave-application/HR-LAP-1" }, {}, vi.fn());
    await signIn();
    expect(push).toHaveBeenCalledWith("/app/leave-application/HR-LAP-1");
  });

  test("sign-in opens Home when nothing was asked for", async () => {
    await signIn();
    expect(push).toHaveBeenCalledWith("/app");
  });
});

describe("mobile.one-fm.com links open the app", () => {
  test("App.vue routes opened links and stops listening on unmount", () => {
    const app = read("src/App.vue");
    expect(app).toContain("CapacitorApp.addListener('appUrlOpen', openAppLink)");
    expect(app).toContain("CapacitorApp.getLaunchUrl()");
    expect(app).toContain("appUrlListener?.remove();");
  });

  test("Android verifies https links to the domain", () => {
    expect(read("android/app/src/main/AndroidManifest.xml")).toMatch(
      /<intent-filter android:autoVerify="true">[\s\S]*?android\.intent\.action\.VIEW[\s\S]*?android\.intent\.category\.BROWSABLE[\s\S]*?<data android:scheme="https" android:host="mobile\.one-fm\.com" \/>/
    );
    const [statement] = JSON.parse(read("public/.well-known/assetlinks.json"));
    expect(statement.relation).toContain("delegate_permission/common.handle_all_urls");
  });

  test("iOS claims applinks for the domain and the site lists the app", () => {
    expect(read("ios/App/App/App.entitlements")).toContain("<string>applinks:mobile.one-fm.com</string>");
    const association = JSON.parse(read("public/.well-known/apple-app-site-association"));
    expect(association.applinks.details).toEqual([
      { appIDs: ["8R3SW4662G.com.onefacilitiesmanagement.ios.apps"], components: [{ "/": "/*" }] },
    ]);
  });
});
