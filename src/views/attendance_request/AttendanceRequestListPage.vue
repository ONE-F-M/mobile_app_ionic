<script setup>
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
import attendanceRequest from "@/api/attendance_request";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import { ATTENDANCE_REQUEST_STATUS, reasonKey, statusClass } from "@/utils/attendanceRequest";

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
  date ? dayjs(date, "YYYY-MM-DD").format(format) : "";

const triggerBack = () => {
  router.push("/home");
};

const fetchView = async (name) => {
  const { data } = await attendanceRequest.listAttendanceRequests({ view: name });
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
    <ion-content class="ion-padding attendance-request-page">
      <PageHeader
        class="attendance-request-page-header"
        :title="$t('user.attendance_request.title')"
        @click-back="triggerBack"
      />

      <div class="attendance-request-page-switcher-wrapper">
        <ion-segment
          class="attendance-request-page-switcher"
          :value="view"
          @ionChange="view = $event.detail.value"
        >
          <ion-segment-button class="attendance-request-page-switcher-button" :value="VIEW.MINE">
            <ion-label class="attendance-request-page-switcher-button-label">
              {{ $t("user.attendance_request.my_requests") }}
            </ion-label>
          </ion-segment-button>
          <ion-segment-button class="attendance-request-page-switcher-button" :value="VIEW.TO_APPROVE">
            <ion-label class="attendance-request-page-switcher-button-label">
              {{ $t("user.attendance_request.to_approve") }}
              <span v-if="requestsByView[VIEW.TO_APPROVE].length">
                ({{ requestsByView[VIEW.TO_APPROVE].length }})
              </span>
            </ion-label>
          </ion-segment-button>
        </ion-segment>
      </div>

      <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
        <ion-spinner name="crescent" />
      </ion-row>

      <p v-else-if="!requests.length" class="attendance-request-empty">
        {{
          view === VIEW.MINE
            ? $t("user.attendance_request.no_requests")
            : $t("user.attendance_request.no_pending")
        }}
      </p>

      <div v-else class="attendance-request-wrapper">
        <ion-row
          v-for="request in requests"
          :key="request.name"
          class="attendance-request ion-align-items-center ion-justify-content-between"
          @click="router.push(`/attendance-request/${request.name}`)"
        >
          <ion-row class="attendance-request-content ion-align-items-center">
            <ion-col size="3">
              <div class="attendance-request-icon-wrapper">
                <IconCheck
                  v-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.APPROVED"
                  class="attendance-request-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconClose
                  v-else-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.REJECTED"
                  class="attendance-request-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconBlock
                  v-else-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.CANCELLED"
                  class="attendance-request-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconAccountClock
                  v-else
                  class="attendance-request-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <p class="attendance-request-type">{{ $t(reasonKey(request.reason)) }}</p>
              </div>
            </ion-col>
            <div class="attendance-request-content-wrapper">
              <p class="attendance-request-label-white">
                <span :class="statusClass(request.workflow_state)">{{ request.workflow_state }}</span>
                - {{ request.name }}
              </p>
              <p v-if="view === VIEW.TO_APPROVE" class="attendance-request-label-white">
                {{ request.employee_name }}
              </p>
              <p class="attendance-request-label-white">
                <span class="attendance-request-label">{{ $t("user.attendance_request.from_date") }}:</span>
                {{ formatDateToDisplay(request.from_date) }}
                <span class="attendance-request-label">{{ $t("user.attendance_request.to_date") }}:</span>
                {{ formatDateToDisplay(request.to_date) }}
              </p>
              <p v-if="request.half_day" class="attendance-request-label-white">
                <span class="attendance-request-label">{{ $t("user.attendance_request.half_day") }}:</span>
                {{ formatDateToDisplay(request.half_day_date) }}
              </p>
            </div>
          </ion-row>
          <ion-button fill="clear" class="attendance-request-redirect-button">
            <ArrowRight />
          </ion-button>
        </ion-row>
      </div>

      <ion-button class="attendance-request-add-button" @click="router.push('/attendance-request/add')">
        <IconPlus />
        <ion-text>
          <p class="attendance-request-add-button-label">
            {{ $t("user.attendance_request.new_request") }}
          </p>
        </ion-text>
      </ion-button>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
// Colours follow the Leaves list.
.attendance-request-page {
  --padding-top: 0;
  --padding-bottom: 96px;
  --padding-start: 0;
  --padding-end: 0;

  &-header {
    position: sticky;
    top: 0;
    padding: 0 15px;
    z-index: 1;
    background: #191c1d;
  }

  &-switcher-wrapper {
    padding: 0 15px;
  }

  &-switcher {
    margin-top: 20px;
    border: 2px solid #8b9298;
    border-radius: 100px;

    &-button {
      --padding-top: 0;
      --padding-bottom: 0;
      --padding-start: 0;
      --padding-end: 0;
      --indicator-height: 0;
      --color: #e0e3e3;

      min-height: 40px;

      &.segment-button-checked {
        --color-checked: #d1e5f3;
        background: #364955;
      }

      &:first-child {
        border-right: 2px solid #8b9298;
      }

      &-label {
        margin: 0;
        font-size: 0.875rem;
        line-height: 1.25rem;
        font-weight: 500;
        text-transform: none;
      }
    }
  }
}

.attendance-request-empty {
  margin: 40px 16px;
  text-align: center;
  font-size: 0.875rem;
  color: #8b9298;
}

.attendance-request-wrapper {
  margin-top: 26px;
}

.attendance-request {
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

  .attendance-request-content {
    flex-wrap: nowrap;
    gap: 12px;
    flex-grow: 1;
  }

  .attendance-request-label {
    font-size: 0.75rem;
    line-height: 1rem;
    color: #8b9298;

    &-white {
      margin: 4px 0 0;
      font-size: 0.75rem;
      line-height: 1rem;
      color: #e0e3e3;

      &:first-child {
        margin-top: 0;
      }
    }
  }

  &-redirect-button {
    --padding-end: 10px;
    --color: #d9d9d9;
  }
}

.attendance-request-content-wrapper p {
  letter-spacing: 0.5px;
}

.attendance-request-add-button {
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
</style>
