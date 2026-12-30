<script setup>
import {
  IonContent,
  IonPage,
  IonIcon,
  IonSelect,
  IonSelectOption,
  IonButton,
  IonToggle,
  createAnimation,
  IonModal,
  useIonRouter,
  onIonViewWillEnter,
} from "@ionic/vue";

import { useI18n } from "vue-i18n";

import { chevronForwardOutline } from "ionicons/icons";

import Header from "@/components/Header.vue";

import PenIcon from "@/components/icon/PenIcon.vue";
import DigitalEmployeeIdCard from "@/components/DigitalEmployeeIdCard.vue";

import { useUserStore } from "@/store/user";
import { computed, reactive, ref } from "vue";
import { App } from "@capacitor/app";
import { useLangStore } from "@/store/lang.js";
import profile from "@/api/profile";
import { useCustomToast } from "@/composable/toast";
import useDisplayImage from "@/composable/useDisplayImage";
import { usePushRegistration } from "@/composable/usePushRegistration";
import { Capacitor } from '@capacitor/core';
import { useFileAttachment } from "@/composable/useFileAttachment";
import { useDebugMenu } from "@/composable/useDebugMenu";
import { useConfirmAlert } from "@/composable/useConfirmAlert";
import { resizeDataUrl } from "@/utils/resizeImage.js";
import authApi from "@/api/authentication";
import { getBiometricChoice, setBiometricChoice, strongBiometryAvailable } from "@/utils/biometricSession";

const { pickPhoto } = useFileAttachment();
const { showConfirm } = useConfirmAlert();

const { t } = useI18n();

const router = useIonRouter();
const langStore = useLangStore();
const userStore = useUserStore();

const { showErrorToast, showSuccessToast } = useCustomToast();
const { formatImageUrl } = useDisplayImage();


const user = reactive({
  name: "",
  id: userStore.user?.employee_id || "",
  picture: "",
  email: "",
  phone: "",
  job_title: "",
  energy_points: 0,
  rank: 0,
  review_points: 0,
  monthly_rank: 0,
});

const selectedLanguage = ref(langStore.lang);
const { unregister } = usePushRegistration();

const platform = computed(() => Capacitor.getPlatform());
const isIOS = computed(() => platform.value === "ios");
const { locale } = useI18n(); // Get the current locale

const langSelectEnterAnimation = (el) =>
  createAnimation()
    .addElement(el)
    .duration(400)
    .fromTo("opacity", "0", "1")
    .beforeAddClass("visible");

const langSelectLeaveAnimation = (el) =>
  createAnimation()
    .addElement(el)
    .duration(400)
    .fromTo("opacity", "1", "0")
    .afterRemoveClass("visible");

const langSelectAlertOptions = {
  cssClass: "profile-select-language-alert-wrapper",
  header: t("user.profile.language.alert_header"),
  ...(!isIOS.value && { enterAnimation: langSelectEnterAnimation }),
  ...(!isIOS.value && { leaveAnimation: langSelectLeaveAnimation }),
};

const uploadImage = async (dataUrl) => {
  const payload = {
    employee_id: userStore.user?.employee_id,
    // Base64 without the "data:...;base64," prefix.
    image: dataUrl.split(",")[1],
  };

  await profile.updateProfileImage(payload);

  await getUserDetails();
  showSuccessToast(t("user.profile.image_updated"));
};

const updateImage = async (event) => {
  try {
    const file = event.target?.files[0];

    if (!file) {
      return;
    }

    const readerPromise = new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });

    const imageBase64 = await readerPromise;

    await uploadImage(await resizeDataUrl(imageBase64));
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

// On native the label opens the camera/gallery prompt instead of the web file input.
const onSetImageClick = async (event) => {
  if (!Capacitor.isNativePlatform()) return;

  event.preventDefault();

  const photo = await pickPhoto("profile");
  if (!photo) return;

  try {
    await uploadImage(photo.dataUrl);
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

const openChangePassword = () => {
  router.push("/app/profile/change-password");
};

const changeLanguage = (lang) => {
  langStore.setLang(lang);
  window.location.reload();
};

const logout = async () => {
  const confirmed = await showConfirm(
    t("user.profile.logout_confirm.header"),
    t("user.profile.logout_confirm.message"),
    t("user.profile.logout"),
    t("user.profile.logout_confirm.cancel")
  );
  if (!confirmed) return;

  // Before logout: the backend call needs the session logout() clears.
  try {
    await unregister();
  } catch (error) {
    console.warn("Push unregistration failed:", error);
  }

  try {
    await authApi.logout();
  } catch (error) {
    console.error("Server sign-out failed:", error?.status);
  }

  userStore.logout();

  router.navigate("/app/employee-id", "root");
};

const biometricAvailable = ref(false);
const biometricOn = ref(false);

const loadBiometricState = async () => {
  biometricAvailable.value = await strongBiometryAvailable();
  biometricOn.value = (await getBiometricChoice()) === "on";
};

const toggleBiometrics = async (event) => {
  await setBiometricChoice(event.detail.checked ? "on" : "off");
  biometricOn.value = event.detail.checked;
};

const getUserDetails = async () => {
  try {
    const { data } = await profile.getUserProfile({
      employee_id: userStore.user?.employee_id,
    });
    user.name = locale.value === "ar" ? data.message.Name_ar : data.message.Name;


    user.picture = data.message.User_Image;
    user.email = data.message.Email;
    user.phone = data.message.Mobile_no;
    user.job_title = data.message.Designation;
    user.energy_points = data.message.Energy_Points;
    user.rank = data.message.Rank;
    user.review_points = data.message.Review_Points;
    user.monthly_rank = data.message.Monthly_Rank;
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

onIonViewWillEnter(async () => {
  loadBiometricState();
  await getUserDetails();
});

// The native shell's version and build; App.getInfo is not available on the web.
const appVersion = ref(null);
const { onVersionTap } = useDebugMenu();

onIonViewWillEnter(async () => {
  if (appVersion.value || !Capacitor.isNativePlatform()) return;

  try {
    const info = await App.getInfo();
    appVersion.value = { version: info.version, build: info.build };
  } catch (error) {
    console.warn("Could not read the app version:", error);
  }
});
</script>

<template>
  <ion-page>
    <ion-content class="profile-page">
      <div class="profile-wrapper">
        <div>
          <Header>{{ $t("user.profile.title") }}</Header>

          <div class="account-component">
            <h3 class="headline-small text-dark-tint">
              {{ $t("user.profile.account") }}
            </h3>

            <div id="profile-details" class="profile-details">
              <div class="profile-picture">
                <img
                  :src="formatImageUrl(user.picture) || '/profile_picture.svg'"
                  alt="avatar"
                />
              </div>

              <div class="profile-small-info text-dark-tint">
                <div class="profile-name title-medium">{{ user.name }}</div>
                <div class="profile-id body-small">{{ user.id }}</div>
              </div>

              <div class="action-button icon icon-arrow-back">
                <ion-icon
                  class="text-dark-tint"
                  color="light"
                  :icon="chevronForwardOutline"
                />
              </div>
            </div>
            <ion-modal
              class="full-profile-modal"
              trigger="profile-details"
              :initial-breakpoint="0.6"
              :breakpoints="[0, 0.6, 0.75, 1]"
            >
              <ion-content class="full-profile-content ion-padding">
                <div class="profile-picture-change">
                  <div class="profile-picture">
                    <img
                      class="profile-picture-avatar"
                      :src="
                        formatImageUrl(user.picture) || '/profile_picture.png'
                      "
                      alt="avatar"
                    />
                  </div>
                  <label class="label-large" for="file_input" @click="onSetImageClick">
                    <input
                      id="file_input"
                      class="hidden"
                      type="file"
                      @change="updateImage"
                    />

                    <PenIcon />
                    <span>{{ $t("user.profile.set_profile_image") }}</span>
                  </label>
                </div>
                <div class="modal-profile-details">
                  <div class="line modal-profile-details-name">
                    {{ user.name }}
                  </div>
                  <div class="line">{{ user.email }}</div>
                  <div class="line">{{ user.phone }}</div>
                  <div class="line">{{ user.job_title }}</div>
                  <div class="line">{{ user.id }}</div>
                </div>
              </ion-content>
            </ion-modal>
            <!-- The Digital Employee ID QR. Name and employee id are already
                 shown above it, so the card carries only the QR and its caption. -->
            <DigitalEmployeeIdCard />

            <div class="profile-stats body-medium">
              <div class="profile-stats-block">
                <span class="profile-stats-title">
                  {{ $t("user.profile.stats.energy_points") }}
                </span>
                <span class="profile-stats-counter title-large">0</span>
              </div>
              <div class="profile-stats-block">
                <span class="profile-stats-title">
                  {{ $t("user.profile.stats.review_points") }}
                </span>
                <span class="profile-stats-counter title-large">0</span>
              </div>
              <div class="profile-stats-block">
                <span class="profile-stats-title">
                  {{ $t("user.profile.stats.rank") }}
                </span>
                <span class="profile-stats-counter title-large">0</span>
              </div>
              <div class="profile-stats-block">
                <span class="profile-stats-title">
                  {{ $t("user.profile.stats.monthly_rank") }}
                </span>
                <span class="profile-stats-counter title-large">0</span>
              </div>
            </div>
          </div>

          <div class="settings-component">
            <h3 class="headline-small text-dark-tint mb-0">
              {{ $t("user.profile.settings") }}
            </h3>

            <div class="lang-switcher">
              <ion-select
                v-model="selectedLanguage"
                class="language-select body-large text-dark-tint"
                :label="$t('user.profile.language.label')"
                :toggle-icon="chevronForwardOutline"
                :expanded-icon="chevronForwardOutline"
                :interface-options="langSelectAlertOptions"
                :cancelText="$t('user.profile.language.cancel_text')"
                :okText="$t('user.profile.language.ok_text')"
                @update:model-value="changeLanguage"
              >
                <ion-select-option value="en">
                  {{ $t("user.profile.language.en") }}
                </ion-select-option>
                <ion-select-option value="ar">
                  {{ $t("user.profile.language.ar") }}
                </ion-select-option>
              </ion-select>
            </div>

            <button
              type="button"
              class="change-password-row body-large text-dark-tint"
              @click="openChangePassword"
            >
              <span>{{ $t("user.profile.change_password.row") }}</span>
              <ion-icon class="row-chevron" :icon="chevronForwardOutline" />
            </button>

            <ion-toggle
              v-if="biometricAvailable"
              class="biometric-row body-large text-dark-tint"
              justify="space-between"
              :checked="biometricOn"
              @ion-change="toggleBiometrics"
            >
              {{ $t("user.profile.biometric") }}
            </ion-toggle>
          </div>
        </div>

        <div>
          <ion-button
            class="logout-button title-medium"
            expand="block"
            shape="round"
            @click="logout"
          >
            {{ $t("user.profile.logout") }}
          </ion-button>

          <p
            v-if="appVersion"
            class="app-version"
            @click="onVersionTap"
          >
            {{ $t("user.profile.version") }} {{ appVersion.version }} ({{ appVersion.build }})
          </p>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<style lang="scss">
.profile-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

/* lang select */
.profile-select-language-alert-wrapper {
  --backdrop-opacity: 25%;
  transition-timing-function: ease-in-out;

  .alert-head {
    padding-inline-start: 0;
    padding-bottom: 20px;
  }

  .alert-wrapper {
    /* blend of --ion-color-dark and --ion-color-primary with 11% opacity */
    background-color: #233036;
    border-radius: 28px;
    width: 308px;
    max-width: none;
    padding: 7px 22px;

    .alert-title {
      font-size: 24px;
      line-height: 32px;
      font-weight: 400;
      font-family: "Readex Pro", sans-serif;
      letter-spacing: 0.2px;
    }

    .alert-radio-group {
      border: none;
      display: flex;
      flex-flow: column;
      gap: 8px;
      margin: 11px 0 17px;

      .alert-radio-button {
        border-bottom: 1px solid var(--ion-color-medium-shade);

        .alert-button-inner {
          padding-bottom: 8px;
          display: flex;
          flex-direction: row-reverse;
        }

        .alert-radio-label {
          font-family: "Roboto", sans-serif;
          font-size: 16px;
          line-height: 24px;
          letter-spacing: 0.5px;
          padding: 0;
        }

        .alert-radio-icon {
          inset-inline-start: 0;
        }
      }
    }

    .alert-button-group {
      gap: 14px;
      padding-inline-end: 2px;
      flex-wrap: nowrap;
      justify-content: flex-end;

      .alert-button {
        text-transform: none;
        margin-inline-end: 0;
        border: none;
        min-width: initial;
        flex-grow: 0;
      }
    }
  }

  &.visible {
    .alert-wrapper.sc-ion-alert-md {
      opacity: 1;
    }
  }
}

.profile-picture-avatar {
  width: 110px;
  height: 110px;
  object-fit: cover;
  overflow: hidden;
  border-radius: 50%;
}
</style>

<style lang="scss" scoped>
.profile-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 15px;
  --padding-end: 15px;
}

.profile-details {
  display: flex;
  height: 54px;
  justify-content: flex-start;
  gap: 17px;
  margin: 0 10px;

  .profile-picture {
    width: 54px;
    overflow: hidden;
    border-radius: 50%;

    img {
      object-fit: cover;
      width: 100%;
      height: 100%;
    }
  }

  .profile-small-info {
    display: flex;
    flex-flow: column;
    gap: 3px;
    margin: 9px 0px;

    .profile-name {
      letter-spacing: 0.3px;
    }
    .profile-id {
      letter-spacing: -0.3px;
    }
  }

  .action-button {
    margin: 5px 2px 0 auto;
    align-self: center;
  }
}

.profile-stats {
  display: grid;
  gap: 8px;
  grid-template-columns: 1fr 1fr;
  margin-top: 19px;

  .profile-stats-block {
    background-color: #202b2f;
    color: var(--ion-color-dark-contrast);
    padding: 12px;
    border-radius: 8px;

    display: flex;
    flex-flow: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
}

.lang-switcher {
  --ion-item-background: none;

  .ion-item {
    --min-height: 0;
    --ion-padding: 2px;
    --padding-start: 0;
  }

  .ion-list {
    --ion-padding: 0;
    padding: 0;
  }

  .language-select {
    padding: 12px 0;
    font-family: "Roboto", sans-serif;
    background: none;
    --min-height: 0;
    --highlight-color-focused: transparent;
    min-height: 0;
    border: 0;

    &::part(icon) {
      margin: 2px -4px 0 auto;
      align-self: center;
      color: inherit;
      width: 17px;
      height: 17px;
    }

    [dir="rtl"] &::part(icon) {
      transform: rotate(180deg);
    }

    &::part(text) {
      display: none;
    }
  }
}

.biometric-row {
  width: 100%;
  padding: 12px 0;
}

.change-password-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 0;
  background: none;
  border: 0;
  font-family: "Roboto", sans-serif;
  color: inherit;
  text-align: start;

  .row-chevron {
    width: 17px;
    height: 17px;
  }

  [dir="rtl"] & .row-chevron {
    transform: rotate(180deg);
  }
}

.logout-button {
  height: 40px;
  margin-top: 24px;
  margin-bottom: 12px;
  font-family: "Readex Pro", sans-serif;
}

.app-version {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: var(--ion-color-medium);
}

.full-profile-modal {
  --border-radius: 16px 16px 0 0;

  .full-profile-content {
    background-color: #233036;
    --background: var(--ion-color-secondary-contrast);

    .modal-profile-details {
      display: flex;
      flex-flow: column;
      gap: 24px;
      margin-top: 24px;
      padding: 0 8px;
      font-size: 1rem;
      line-height: 1.5rem;
      font-weight: 300;
      font-family: "Roboto", sans-serif;

      &-name {
        font-weight: 500;
      }
    }

    .profile-picture-change {
      display: flex;
      flex-flow: column;
      justify-content: center;
      align-items: center;

      label {
        color: var(--ion-color-primary);
        display: flex;
        gap: 8px;
        margin-top: 30px;
      }
    }
  }
}

.hidden {
  display: none;
}
</style>
