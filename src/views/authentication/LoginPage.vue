<script setup>
import {
  IonInput,
  IonButton,
  IonPage,
  IonContent,
  IonSpinner,
  useIonRouter,
  onIonViewDidLeave,
  onIonViewDidEnter,
  toastController
} from "@ionic/vue";
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";

import auth from "@/api/authentication";
import { useUserStore } from "@/store/user";
import { useAuthStore } from "@/store/auth";
import { storeToRefs } from "pinia";
import Header from "@/components/Header.vue";
import AutofillUsername from "@/components/auth/AutofillUsername.vue";
import Visibility from "@/components/icon/Visibility.vue";
import { usePushRegistration } from "@/composable/usePushRegistration";
import { takePendingRedirect } from "@/middleware/loggedIn";
import { toRouterPath } from "@/utils/notificationUrl";
import { offerBiometrics } from "@/utils/biometricSession";

const userStore = useUserStore();
const authStore = useAuthStore();
const { employeeId, userName } = storeToRefs(authStore);
const router = useIonRouter();
const vueRouter = useRouter();
const { t } = useI18n();

const isLoading = ref(false);
const isIncorrectPassword = ref(false);
const passwordInput = ref(null); // Reference for auto-focus
const password = ref("");
const showPassword = ref(false);

const { register } = usePushRegistration();

// Simple navigation back
const prevStep = () => {
  router.back();
};

const handleBackgroundTasks = async (userData) => {
  try {
    await register(userData.data);
  } catch (err) {
    console.warn("Background setup failed silently:", err);
  }
};

const login = async () => {
  // Prevent double submissions
  if (isLoading.value || !password.value) return;

  try {
    isLoading.value = true;
    
    // 1. Critical Path: Only wait for the Auth Token
    const { data } = await auth.userLogin({
      employee_id: employeeId.value,
      password: password.value,
    });
    
    // 2. State Updates
    userStore.setUser(data.data);
    userStore.setToken(data.data.token);
    userStore.setRefreshToken(data.data.refresh_token);
    userStore.setEndpointStatus(data.data.endpoint_state);
    userStore.setShiftWorking(data.data.shift_working);
    
    authStore.setEmployeeIdentificator(data.data.name);
    authStore.setLastEmployeeId(employeeId.value);
    
    userStore.prefetchCheckins(data.data.employee_id);
    userStore.prefetchLeaves(data.data.employee_id);
    userStore.prefetchShifts(data.data.employee_id);
    userStore.prefetchGeolocation(data.data.employee_id);

    // 3. Navigation (Immediate)
    // We determine where to go and leave immediately.
    if (data.data.enrolled) {
      router.push(toRouterPath(vueRouter, takePendingRedirect(), "/app"));
    } else {
      router.push("/app/enrollment");
    }

    // 4. Background Tasks (Non-blocking)
    // We do NOT await this. We let it run while the router animates the next page.
    handleBackgroundTasks(data);
    offerBiometrics().catch((err) => console.error("Biometric sign-in setup failed:", err));

    // Reset UI state
    password.value = "";
    isLoading.value = false;

  } catch (error) {
    isLoading.value = false;
    console.error(error);

    // Check if it's strictly a credential error (401/403) or a System/Network error
    // Check if it's strictly a credential error (401/403) or a System/Network error.
    // CapacitorHttp throws the response object directly (or stripped), so we check status directly.
    const status = error.status || error.data?.status || error.response?.status;
    const errorCode = error.data?.error_code;

    // A disabled account also answers 401, but the password was actually correct -
    // showing "invalid password" there sends the employee into a reset loop that can
    // never succeed. Say what is really wrong instead.
    if (errorCode === "ACCOUNT_DISABLED") {
      const toast = await toastController.create({
        message: error.data?.error || t("utils.toast.account_disabled"),
        duration: 5000,
        color: 'danger',
        position: 'top'
      });
      await toast.present();
    } else if (status === 401 || status === 403) {
      isIncorrectPassword.value = true;
    } else {
      // Show a toast for network/server errors
      const toast = await toastController.create({
        message: t("utils.toast.connection_error"),
        duration: 3000,
        color: 'danger',
        position: 'top'
      });
      await toast.present();
    }
  }
};

// Lifecycle: Reset state when leaving
onIonViewDidLeave(() => {
  isLoading.value = false;
  password.value = "";
  showPassword.value = false;
  isIncorrectPassword.value = false;
});

// Lifecycle: Auto-focus the input when entering
onIonViewDidEnter(() => {
  // Small timeout ensures the animation is finished before focusing
  setTimeout(() => {
    passwordInput.value?.$el?.setFocus();
  }, 150);
});

const forgotPassword = () => {
  authStore.setRegistered(true);
  router.push("/app/register/method");
};

watch(
  () => password.value,
  () => {
    if (isIncorrectPassword.value) isIncorrectPassword.value = false;
  }
);
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="ion-justify-content-between ion-padding login-wrapper">
        <div>
          <Header with-back-button @goBack="prevStep">
            <slot name="title">
              {{ $t("login.login") }}
            </slot>
          </Header>

          <div class="login-wrapper-hello">
            {{ $t("login.hello") }}
            <h5 v-if="userName">{{ userName }}</h5>
          </div>
        </div>

        <form class="login-password-wrapper" @submit.prevent="login">
          <p class="login-wrapper-subtitle ion-no-margin">
            {{ $t("login.enterYour") }}
          </p>
          <h1 class="login-wrapper-title ion-no-margin">
            {{ $t("login.password") }}
          </h1>
          
          <AutofillUsername :username="employeeId" />
          <ion-input
            ref="passwordInput"
            v-model="password"
            fill="outline"
            :type="showPassword ? 'text' : 'password'"
            name="password"
            autocomplete="current-password"
            :label="$t('login.password')"
            label-placement="floating"
            enterkeyhint="go" 
            @keyup.enter="login"
            :class="{
              'ion-touched ion-invalid': isIncorrectPassword,
            }"
            :error-text="$t('auth.invalid.password')"
          >
            <ion-button
              slot="end"
              fill="clear"
              type="button"
              class="password-toggle"
              :key="String(showPassword)"
              :aria-label="
                showPassword
                  ? $t('auth.action.hide_password')
                  : $t('auth.action.show_password')
              "
              @click="showPassword = !showPassword"
            >
              <Visibility aria-hidden="true" />
            </ion-button>
          </ion-input>
          
          <ion-button
            type="submit"
            class="login-button"
            expand="block"
            :disabled="!password || isLoading"
            shape="round"
          >
            <ion-spinner v-if="isLoading" name="crescent"></ion-spinner>
            <span v-else>{{ $t("login.login") }}</span>
          </ion-button>
        </form>
        
        <p class="login-description ion-text-center">
          {{ $t("login.forgotPassword") }}
          <a @click="forgotPassword" class="login-description-link">
            {{ $t("login.clickHere") }} 
          </a>.
        </p>
      </div>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" scoped>
// Cleaned up unused CSS and organized slightly
.login-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0 15px 24px;

  &-hello {
    margin-top: 13px;
    font-size: 1rem;
    line-height: 1.5rem;
    font-weight: 500;
    color: var(--ion-color-medium-shade);

    h5 {
      font-size: 1.75rem;
      line-height: 2rem;
      font-weight: 400;
      margin-top: 5px;
      color: var(--ion-color-primary);
    }
  }

  &-subtitle {
    font-size: 1rem;
    margin-bottom: 6px;
    font-weight: 400;
    color: var(--ion-color-medium-shade);
  }

  &-title {
    font-size: 1.5rem;
    line-height: 2rem;
    font-weight: 400;
    margin-bottom: 17px;
    color: var(--ion-color-dark-contrast);
  }

  &-password-wrapper {
    margin-top: 12px;
  }

  &-description {
    font-size: 0.875rem;
    line-height: 1rem;
    font-weight: 300;
    text-align: center;
    gap: 4px;
    padding-bottom: 22px;
    letter-spacing: 0.25px;

    &-link {
      margin-bottom: 2px;
      font-size: 0.875rem;
      line-height: 1rem;
      text-decoration: none;
      font-weight: 500;
    }
  }
}

.login-description-link {
  display: inline-block;
  padding: 12px 0;
  margin: -12px 0;
}

.password-toggle {
  margin: 0;
  --padding-start: 8px;
  --padding-end: 8px;

  svg {
    width: 24px;
    height: auto;
  }
}

.login-button {
  margin-top: 24px;
  height: 46px;
}
</style>