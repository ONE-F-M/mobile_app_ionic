<script setup>
import {
  IonButton,
  IonContent,
  IonPage,
  IonRow,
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
import {
  ATTENDANCE_REQUEST_STATUS,
  badgeClass,
  reasonKey,
  statusClass,
} from "@/utils/attendanceRequest";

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
const pendingCount = computed(() => requestsByView.value[VIEW.TO_APPROVE].length);

// Same status icons as the Leave list: approved check, rejected cross,
// cancelled block, and the person-with-clock for anything still waiting.
const STATUS_ICON = {
  [ATTENDANCE_REQUEST_STATUS.APPROVED]: IconCheck,
  [ATTENDANCE_REQUEST_STATUS.REJECTED]: IconClose,
  [ATTENDANCE_REQUEST_STATUS.CANCELLED]: IconBlock,
};
const statusIcon = (state) => STATUS_ICON[state] || IconAccountClock;

const formatDateToDisplay = (date) => (date ? dayjs(date, "YYYY-MM-DD").format("DD MMM YYYY") : "");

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
    <ion-content class="ion-padding ar-page ar-list-page">
      <PageHeader
        class="ar-page-header"
        :title="$t('user.attendance_request.title')"
        @click-back="triggerBack"
      />

      <div class="ar-body">
        <div class="ar-choice ar-list-switcher" role="tablist">
          <button
            type="button"
            role="tab"
            class="ar-choice-btn"
            :class="{ 'ar-choice-btn--active': view === VIEW.MINE }"
            :aria-selected="view === VIEW.MINE"
            @click="view = VIEW.MINE"
          >
            {{ $t("user.attendance_request.my_requests") }}
          </button>
          <button
            type="button"
            role="tab"
            class="ar-choice-btn"
            :class="{ 'ar-choice-btn--active': view === VIEW.TO_APPROVE }"
            :aria-selected="view === VIEW.TO_APPROVE"
            @click="view = VIEW.TO_APPROVE"
          >
            {{ $t("user.attendance_request.to_approve") }}
            <span v-if="pendingCount" class="ar-count">{{ pendingCount }}</span>
          </button>
        </div>

        <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
          <ion-spinner name="crescent" />
        </ion-row>

        <p v-else-if="!requests.length" class="ar-empty">
          {{
            view === VIEW.MINE
              ? $t("user.attendance_request.no_requests")
              : $t("user.attendance_request.no_pending")
          }}
        </p>

        <div v-else class="ar-list">
          <button
            v-for="request in requests"
            :key="request.name"
            type="button"
            class="ar-list-card"
            @click="router.push(`/attendance-request/${request.name}`)"
          >
            <div class="ar-list-icon-wrapper">
              <div class="ar-list-icon-circle" :class="statusClass(request.workflow_state)">
                <component :is="statusIcon(request.workflow_state)" class="ar-list-icon" />
              </div>
              <span class="ar-list-reason">{{ $t(reasonKey(request.reason)) }}</span>
            </div>

            <div class="ar-list-content">
              <div class="ar-list-top">
                <span class="ar-badge" :class="badgeClass(request.workflow_state)">
                  {{ request.workflow_state }}
                </span>
                <span class="ar-list-name">{{ request.name }}</span>
              </div>
              <p v-if="view === VIEW.TO_APPROVE" class="ar-list-employee">
                {{ request.employee_name }}
              </p>
              <p class="ar-list-dates">
                {{ formatDateToDisplay(request.from_date) }}
                <span v-if="request.to_date !== request.from_date">
                  → {{ formatDateToDisplay(request.to_date) }}
                </span>
              </p>
            </div>

            <ArrowRight class="ar-list-chevron" />
          </button>
        </div>
      </div>

      <ion-button class="ar-add-button" @click="router.push('/attendance-request/add')">
        <IconPlus />
        <ion-text>
          <p class="ar-add-button-label">{{ $t("user.attendance_request.new_request") }}</p>
        </ion-text>
      </ion-button>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
@use "./attendanceRequest.scss";

.ar-list-page {
  // Room for the floating New Request button.
  --padding-bottom: 104px;
}

.ar-list-switcher {
  margin: 8px 0 16px;
}

.ar-count {
  display: inline-block;
  min-width: 20px;
  margin-inline-start: 6px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ffb68d;
  color: #3a1a00;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 20px;
}

.ar-empty {
  margin: 48px 16px;
  text-align: center;
  font-size: 0.875rem;
  color: #8b9298;
}

.ar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ar-list-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 10px 12px 12px;
  border: 1px solid #364955;
  border-radius: 14px;
  background: #1e2529;
  color: inherit;
  font: inherit;
  text-align: start;
}

.ar-list-icon-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 72px;
  flex-shrink: 0;
}

.ar-list-icon-circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #233036;
}

.ar-list-icon {
  width: 26px;
  height: 26px;
}

.ar-list-reason {
  font-size: 0.6875rem;
  line-height: 0.875rem;
  font-weight: 500;
  text-align: center;
  color: #b5c9d7;
}

.ar-list-content {
  flex: 1;
  min-width: 0;
}

.ar-list-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ar-list-name {
  font-size: 0.75rem;
  color: #8b9298;
}

.ar-list-employee {
  margin: 6px 0 0;
  font-size: 0.9375rem;
  font-weight: 500;
  color: #e0e3e3;
}

.ar-list-dates {
  margin: 6px 0 0;
  font-size: 0.8125rem;
  color: #c0c7cd;
}

.ar-list-chevron {
  flex-shrink: 0;
  color: #8b9298;
}

// Same floating button as the Leaves list.
.ar-add-button {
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
