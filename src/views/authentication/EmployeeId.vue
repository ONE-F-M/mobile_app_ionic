<script setup>
import {
  IonInput,
  IonRow,
  IonButton,
  IonPage,
  IonContent,
  IonText,
  useIonRouter,
  onIonViewDidLeave,
  onIonViewWillEnter,
  createAnimation,
} from "@ionic/vue";
import { ref, computed } from "vue";

import auth from "@/api/authentication";
import Header from "@/components/Header.vue";
import InputBox from "@/components/InputBox.vue";
import { useAuthStore } from "@/store/auth.js";
import { useUserStore } from "@/store/user";
import { useCustomToast } from "@/composable/toast.js";
import { useI18n } from "vue-i18n";


const authStore = useAuthStore();
const userStore = useUserStore();
const router = useIonRouter();
const { showErrorToast } = useCustomToast();
const { locale } = useI18n(); // Get the current locale


const isLoading = ref(false);

const employeeId = ref("");

const validId = computed(() => {
  return employeeId.value.length >= 4;
});

const nextStep = async () => {
  // The Next button is disabled until the ID is valid, but the keyboard path
  // bypasses the button entirely, so it has to re-check both conditions here.
  if (isLoading.value || !validId.value) return;

  try {
    isLoading.value = true;
    const { data } = await auth.getUserEnrollment({
      employee_id: employeeId.value,
    });
    const employeeName = locale.value === "ar" ? data.data.employee_name_ar : data.data.employee_name;

    // After a cancelled biometric check the previous user is still cached; clear it for a different employee.
    if (userStore.user && !userStore.token && employeeId.value !== authStore.lastEmployeeId) {
      userStore.logout();
    }

    authStore.setEmployeeId(employeeId.value);
    authStore.setUserName(employeeName);

    if (data.data.registered) {
      authStore.setRegistered(true);
      return router.push("/app/login");
    } else {
      authStore.setRegistered(false);
      return router.push("/app/register");
    }
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
    console.error(error);
  } finally {
    isLoading.value = false;
  }
};

const hasLastId = computed(() => !!authStore.lastEmployeeId);

const useDifferentId = () => {
  employeeId.value = "";
  authStore.clearLastEmployeeId();
};

const prevStep = () => {
  router.push("/app/select-language");
};

// Also covers the session-expired redirect: it lands here like a logout does.
onIonViewWillEnter(() => {
  if (authStore.lastEmployeeId) employeeId.value = authStore.lastEmployeeId;
});

onIonViewDidLeave(() => {
  isLoading.value = false;
  if (!authStore.lastEmployeeId) employeeId.value = "";
});
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="ion-justify-content-between login-wrapper">
        <Header with-back-button @goBack="prevStep">{{
          $t("login.employeeId")
        }}</Header>

        <div class="employee-id-field">
        <InputBox
          :subtitle="$t('auth.label.enterYour')"
          :title="$t('auth.field.employeeId')"
        >
          <ion-input
            v-model="employeeId"
            name="username"
            autocomplete="username"
            fill="outline"
            :label="$t('auth.placeholder.id')"
            label-placement="floating"
            enterkeyhint="go"
            @keyup.enter="nextStep"
            :class="{
              'ion-touched': employeeId,
              'ion-invalid': !validId,
            }"
            :error-text="$t('auth.invalid.id')"
          />
        </InputBox>

        <ion-button
          v-if="hasLastId"
          class="use-different-id ion-text-wrap"
          fill="clear"
          @click="useDifferentId"
        >
          {{ $t("auth.action.use_different_id") }}
        </ion-button>
        </div>

        <ion-row class="ion-justify-content-end">
          <ion-button
            class="login-wrapper-next"
            fill="clear"
            strong
            :disabled="!validId || isLoading"
            @click="nextStep"
            router-direction="back"
          >
            <ion-text>
              <h4 class="ion-no-margin login-wrapper-next-button">
                {{ $t("login.next") }}
              </h4>
            </ion-text>
          </ion-button>
        </ion-row>
      </div>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" scoped>
.employee-id-field {
  min-width: 0;
  max-width: 100%;
}

.use-different-id {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 8px 0 0;
  --padding-start: 0;
  --padding-end: 0;
  white-space: normal;
  text-align: start;
}

.login-header-wrapper {
  ion-button {
    --padding-start: 0;
  }
}

.login {
  &-wrapper {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    padding: 0 15px 24px;

    &-header {
      margin: 0;
    }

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

    &-next {
      min-height: 44px;
    }

    &-next-button {
      font-weight: 400;
      font-size: 1.125rem;
    }

    &-back-button {
      position: absolute;

      z-index: 1;
      top: 50%;
      left: -3px;
      transform: translateY(-50%);
    }
  }

  &-header-wrapper {
    position: relative;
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

  &-button {
    margin-top: 24px;
    height: 46px;
  }
}

.v-enter-active,
.v-leave-active {
  transition: opacity 0.3s ease;
}

.v-enter-from,
.v-leave-to {
  opacity: 0;
}

.login-header-wrapper {
  ion-button {
    --padding-start: 0;
  }
}
</style>
