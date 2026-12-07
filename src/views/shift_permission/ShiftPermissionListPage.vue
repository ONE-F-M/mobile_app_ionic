<script setup>
// Mirrors views/leaves/LeavesListPage.vue: same switcher, rows, icons, fonts and colours.
import {
  IonButton,
  IonCol,
  IonContent,
  IonLabel,
  IonPage,
  IonRow,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, ref } from "vue";
import PageHeader from "@/components/common/PageHeader.vue";
import IconPlus from "@/components/icon/Plus.vue";
import ArrowRight from "@/components/icon/ArrowRight.vue";
import IconCheck from "@/components/icon/Check.vue";
import IconClose from "@/components/icon/Close.vue";
import IconAccountClock from "@/components/icon/AccountClock.vue";
import IconBlock from "@/components/icon/Block.vue";
import shiftPermission from "@/api/shift_permission";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import {
  SHIFT_PERMISSION_STATUS,
  logTypeKey,
  requestTime,
  statusClass,
  toHourMinute,
} from "@/utils/shiftPermission";

const router = useIonRouter();
const { showErrorToast } = useCustomToast();
const { dayjs } = useDateHelper();

const VIEW = {
  MINE: "mine",
  TO_APPROVE: "to_approve",
};

const view = ref(VIEW.MINE);
const isLoading = ref(false);
const requestsByView = ref({ [VIEW.MINE]: [], [VIEW.TO_APPROVE]: [] });
const requests = computed(() => requestsByView.value[view.value] || []);

const formatDateToDisplay = (date, format = "DD-MM-YYYY") =>
  date ? dayjs(date).format(format) : "";

const changeView = (e) => {
  view.value = e.detail.value;
};

const triggerBack = () => {
  router.push("/home");
};

const fetchView = async (name) => {
  const { data } = await shiftPermission.listShiftPermissions({ view: name });
  return data?.data || [];
};

const fetchRequests = async () => {
  isLoading.value = true;
  try {
    const [mine, toApprove] = await Promise.all([fetchView(VIEW.MINE), fetchView(VIEW.TO_APPROVE)]);
    requestsByView.value = { [VIEW.MINE]: mine, [VIEW.TO_APPROVE]: toApprove };
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

onIonViewWillEnter(fetchRequests);
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        class="leaves-page-header"
        :title="$t('user.shift_permission.title')"
        @click-back="triggerBack"
      />

      <div class="leaves-page-switcher-wrapper">
        <ion-segment class="leaves-page-switcher" :value="view" @ionChange="changeView">
          <ion-segment-button class="leaves-page-switcher-button" :value="VIEW.MINE">
            <ion-label class="leaves-page-switcher-button-label">
              <IconCheck v-if="view === VIEW.MINE" class="leaves-page-my-leaves-icon" />
              {{ $t("user.shift_permission.my_requests") }}
            </ion-label>
          </ion-segment-button>
          <ion-segment-button class="leaves-page-switcher-button" :value="VIEW.TO_APPROVE">
            <ion-label class="leaves-page-switcher-button-label">
              <IconCheck v-if="view === VIEW.TO_APPROVE" class="leaves-page-my-leaves-icon" />
              {{ $t("user.shift_permission.to_approve") }}
            </ion-label>
          </ion-segment-button>
        </ion-segment>
      </div>

      <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
        <ion-spinner name="crescent" />
      </ion-row>

      <p v-else-if="!requests.length" class="leaves-empty">
        {{
          view === VIEW.MINE
            ? $t("user.shift_permission.no_requests")
            : $t("user.shift_permission.no_pending")
        }}
      </p>

      <div v-else class="leaves-wrapper">
        <ion-row
          v-for="request in requests"
          :key="request.name"
          class="leaves ion-align-items-center ion-justify-content-between"
          @click="router.push(`/shift-permission/${request.name}`)"
        >
          <ion-row class="leaves-content ion-align-items-center">
            <ion-col size="3">
              <div class="leaves-icon-wrapper">
                <IconCheck
                  v-if="request.workflow_state === SHIFT_PERMISSION_STATUS.APPROVED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconClose
                  v-else-if="request.workflow_state === SHIFT_PERMISSION_STATUS.REJECTED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconBlock
                  v-else-if="request.workflow_state === SHIFT_PERMISSION_STATUS.CANCELLED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconAccountClock
                  v-else
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <p class="leaves-type">{{ $t(logTypeKey(request.log_type)) }}</p>
              </div>
            </ion-col>
            <div class="leaves-content-wrapper">
              <p class="leaves-label-white">
                <span :class="statusClass(request.workflow_state)">{{ request.workflow_state }}</span>
                - {{ request.name }}
              </p>
              <p class="leaves-label-white">
                <span class="leaves-label">{{ $t("user.shift_permission.date") }}:</span>
                {{ formatDateToDisplay(request.date) }}
                <span class="leaves-label">{{ $t("user.shift_permission.time") }}:</span>
                {{ toHourMinute(requestTime(request)) }}
              </p>
              <p class="leaves-label-white">
                <span class="leaves-label">{{ $t("user.leaves.card.date_posted") }}:</span>
                {{ formatDateToDisplay(request.creation, "DD MMM, YYYY") }}
              </p>
              <p
                v-if="request.approver_name && view === VIEW.MINE"
                class="leaves-label-white"
              >
                <span class="leaves-label">{{ $t("user.leaves.card.approver") }}:</span>
                {{ request.approver_name }}
              </p>
              <p v-if="view === VIEW.TO_APPROVE" class="leaves-label-white">
                {{ request.emp_name }}
              </p>
            </div>
          </ion-row>
          <ion-button fill="clear" class="leaves-redirect-button">
            <ArrowRight />
          </ion-button>
        </ion-row>
      </div>

      <ion-button class="leaves-add-button" @click="router.push('/shift-permission/add')">
        <IconPlus />
        <ion-text>
          <p class="leaves-add-button-label">{{ $t("user.shift_permission.new_request") }}</p>
        </ion-text>
      </ion-button>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
// Copied from views/leaves/LeavesListPage.vue so both lists look the same.
.leaves-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 0;
  --padding-end: 0;

  &-switcher {
    margin-top: 20px;
    border: 2px solid #8b9298;
    border-radius: 100px;

    &-button {
      --padding-top: 0;
      --padding-bottom: 0;
      --padding-start: 0;
      --padding-end: 0;

      --margin-top: 0;
      --margin-bottom: 0;
      --margin-start: 0;
      --margin-end: 0;

      --indicator-height: 0;

      --color: #e0e3e3;

      min-height: 40px;

      &.segment-button-checked {
        --color-checked: #d1e5f3;
        background: #364955;
      }

      &:first-child {
        border-right: 2px solid #8b9298;
        border-bottom: 0 !important;
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
      }

      &:last-child {
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
      }

      &-label {
        margin: 0;
        display: flex;
        gap: 8px;
        align-items: center;
        font-size: 0.875rem;
        line-height: 1.25rem;
        font-weight: 500;
        text-transform: none;
      }

      &::part(indicator) {
        height: 20px;
      }
    }
  }

  &-switcher-wrapper {
    padding: 0 15px;
  }

  &-my-leaves-icon {
    width: 18px;
    height: 18px;
  }

  &-header {
    position: sticky;
    top: 0;
    padding: 0 15px;
    z-index: 1;
    background: #191c1d;
  }
}

.leaves-empty {
  margin: 40px 16px;
  text-align: center;
  font-size: 0.875rem;
  color: #8b9298;
}

.leaves-wrapper {
  margin-top: 26px;
}

.leaves {
  border-bottom: 1px solid var(--ion-color-medium-shade);
  padding: 7px 8px 4px;
  margin-bottom: 4px;
  gap: 12px;
  flex-wrap: nowrap;

  &-icon-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    text-wrap: nowrap;
  }

  &-icon {
    width: 42px;
    height: 42px;
  }

  &-type {
    margin: 8px 0 0;
    font-size: 0.75rem;
    line-height: 1rem;
    color: #b5c9d7;
    font-weight: 500;
  }

  .leaves-content {
    flex-wrap: nowrap;
    gap: 12px;
    flex-grow: 1;
  }

  .leaves-label {
    font-size: 0.75rem;
    line-height: 1rem;
    color: #8b9298;
    &-white {
      margin: 4px 0 0;
      &:first-child {
        margin-top: 0;
      }
      font-size: 0.75rem;
      line-height: 1rem;
      color: #e0e3e3;
    }
  }

  &-redirect-button {
    --padding-end: 10px;
    --color: #d9d9d9;
  }
}

.leaves-add-button {
  position: fixed;
  bottom: calc(24px + env(safe-area-inset-bottom));
  right: 16px;
  z-index: 10;
  --background: #004c69;
  --background-hover: #014662;
  --background-activated: #004d6c;
  --background-focused: #004969;
  --color: #c1e8ff;
  --border-radius: 16px;
  --padding-end: 20px;

  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;

  &-label {
    margin: 16px 0 16px 12px;
  }
}

.leaves-content-wrapper {
  p {
    letter-spacing: 0.5px;
  }

  p:not(:first-child) {
    margin-top: 4px;
  }
}
</style>
