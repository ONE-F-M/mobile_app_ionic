<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  IonButton,
  IonContent,
  IonInput,
  IonPage,
  IonSpinner,
  onIonViewDidLeave,
  useIonRouter,
} from "@ionic/vue";

import Header from "@/components/Header.vue";
import Visibility from "@/components/icon/Visibility.vue";
import { useCustomToast } from "@/composable/toast.js";
import auth from "@/api/authentication";
import { useUserStore } from "@/store/user.js";

const { t } = useI18n();
const router = useIonRouter();
const userStore = useUserStore();
const { showErrorToast, showSuccessToast } = useCustomToast();

const currentPassword = ref("");
const newPassword = ref("");
const confirmPassword = ref("");

const showCurrent = ref(false);
const showNew = ref(false);
const showConfirm = ref(false);

const currentError = ref("");
const newError = ref("");
const confirmError = ref("");

const isLoading = ref(false);

const clearErrors = () => {
  currentError.value = "";
  newError.value = "";
  confirmError.value = "";
};

// The server names the failure in the error body; look for the code anywhere in it.
const hasCode = (error, code) => {
  try {
    return JSON.stringify(error?.data ?? "").includes(code);
  } catch {
    return false;
  }
};

const goBack = () => {
  router.back();
};

const save = async () => {
  if (isLoading.value) return;
  if (!currentPassword.value || !newPassword.value || !confirmPassword.value) return;

  clearErrors();

  if (newPassword.value !== confirmPassword.value) {
    confirmError.value = t("user.profile.change_password.mismatch");
    return;
  }

  isLoading.value = true;

  try {
    await auth.updateOwnPassword({
      current_password: currentPassword.value,
      new_password: newPassword.value,
    });
  } catch (error) {
    if (hasCode(error, "WRONG_CURRENT_PASSWORD")) {
      currentError.value = t("user.profile.change_password.wrong_current");
    } else if (hasCode(error, "WEAK_PASSWORD")) {
      newError.value = t("user.profile.change_password.weak");
    } else {
      // Network or other failure: the fields keep their values so the user can retry.
      showErrorToast(
        error?.data?.message || t("user.profile.change_password.network_error"),
        error?.data?.error,
        error?.data?.status_code,
      );
    }
    isLoading.value = false;
    return;
  }

  // The server revoked every token for this user, including this phone's, so sign in
  // again with the new password to get fresh ones.
  try {
    const { data } = await auth.userLogin({
      employee_id: userStore.user?.employee_id,
      password: newPassword.value,
    });

    userStore.setUser(data.data);
    userStore.setToken(data.data.token);
    userStore.setRefreshToken(data.data.refresh_token);
    userStore.setEndpointStatus(data.data.endpoint_state);
    userStore.setShiftWorking(data.data.shift_working);
  } catch (error) {
    showErrorToast(t("user.profile.change_password.relogin_failed"));
    userStore.logout();
    router.navigate("/app/employee-id", "root");
    isLoading.value = false;
    return;
  }

  showSuccessToast(t("user.profile.change_password.success"));
  isLoading.value = false;
  router.navigate("/app/profile", "back");
};

onIonViewDidLeave(() => {
  currentPassword.value = "";
  newPassword.value = "";
  confirmPassword.value = "";
  showCurrent.value = false;
  showNew.value = false;
  showConfirm.value = false;
  clearErrors();
});
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="change-password-wrapper">
        <Header with-back-button @goBack="goBack">
          {{ $t("user.profile.change_password.title") }}
        </Header>

        <form class="change-password-form" @submit.prevent="save">
          <div class="field">
            <ion-input
              v-model="currentPassword"
              :type="showCurrent ? 'text' : 'password'"
              autocomplete="current-password"
              fill="outline"
              :label="$t('user.profile.change_password.current')"
              label-placement="floating"
              enterkeyhint="next"
              :class="{ 'ion-touched ion-invalid': currentError }"
              @update:model-value="currentError = ''"
            >
              <ion-button
                slot="end"
                fill="clear"
                type="button"
                class="password-toggle"
                :aria-label="
                  showCurrent
                    ? $t('auth.action.hide_password')
                    : $t('auth.action.show_password')
                "
                @click="showCurrent = !showCurrent"
              >
                <Visibility aria-hidden="true" />
              </ion-button>
            </ion-input>
            <p v-if="currentError" class="field-error" role="alert">
              {{ currentError }}
            </p>
          </div>

          <div class="field">
            <ion-input
              v-model="newPassword"
              :type="showNew ? 'text' : 'password'"
              autocomplete="new-password"
              fill="outline"
              :label="$t('user.profile.change_password.new')"
              label-placement="floating"
              enterkeyhint="next"
              :class="{ 'ion-touched ion-invalid': newError }"
              @update:model-value="newError = ''"
            >
              <ion-button
                slot="end"
                fill="clear"
                type="button"
                class="password-toggle"
                :aria-label="
                  showNew
                    ? $t('auth.action.hide_password')
                    : $t('auth.action.show_password')
                "
                @click="showNew = !showNew"
              >
                <Visibility aria-hidden="true" />
              </ion-button>
            </ion-input>
            <p v-if="newError" class="field-error" role="alert">
              {{ newError }}
            </p>
          </div>

          <div class="field">
            <ion-input
              v-model="confirmPassword"
              :type="showConfirm ? 'text' : 'password'"
              autocomplete="new-password"
              fill="outline"
              :label="$t('user.profile.change_password.confirm')"
              label-placement="floating"
              enterkeyhint="go"
              :class="{ 'ion-touched ion-invalid': confirmError }"
              @update:model-value="confirmError = ''"
              @keyup.enter="save"
            >
              <ion-button
                slot="end"
                fill="clear"
                type="button"
                class="password-toggle"
                :aria-label="
                  showConfirm
                    ? $t('auth.action.hide_password')
                    : $t('auth.action.show_password')
                "
                @click="showConfirm = !showConfirm"
              >
                <Visibility aria-hidden="true" />
              </ion-button>
            </ion-input>
            <p v-if="confirmError" class="field-error" role="alert">
              {{ confirmError }}
            </p>
          </div>

          <ion-button
            class="save-button"
            expand="block"
            shape="round"
            type="submit"
            :disabled="
              isLoading ||
              !currentPassword.length ||
              !newPassword.length ||
              !confirmPassword.length
            "
          >
            <ion-spinner v-if="isLoading" name="crescent"></ion-spinner>
            <span v-else>{{ $t("user.profile.change_password.save") }}</span>
          </ion-button>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.change-password-wrapper {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  padding: 0 15px 24px;
  overflow-x: hidden;
}

.change-password-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 24px;
  min-width: 0;
}

.field {
  min-width: 0;
}

.field-error {
  margin: 4px 0 0;
  padding-inline: 4px;
  font-size: 12px;
  color: var(--ion-color-danger);
  overflow-wrap: anywhere;
}

.save-button {
  margin-top: 8px;
}

.password-toggle {
  margin: 0;
  --padding-start: 8px;
  --padding-end: 8px;
}

.password-toggle svg {
  width: 24px;
  height: auto;
}
</style>
