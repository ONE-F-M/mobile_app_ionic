<script setup>
// Mirrors views/leaves/LeaveDetailsPage.vue: same card, fonts, colours, buttons and dialogs.
import {
  IonButton,
  IonCol,
  IonContent,
  IonModal,
  IonPage,
  IonRow,
  IonSpinner,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import PageHeader from "@/components/common/PageHeader.vue";
import IconLeave from "@/components/icon/Leave.vue";
import attendanceRequest from "@/api/attendance_request";
import { useCustomToast } from "@/composable/toast";
import useDateHelper from "@/composable/useDateHelper";
import { reasonKey, statusClass } from "@/utils/attendanceRequest";

const router = useIonRouter();
const route = useRoute();
const { t } = useI18n();
const { dayjs } = useDateHelper();
const { showErrorToast, showSuccessToast } = useCustomToast();

const details = ref({});
const isLoading = ref(false);
const showAcceptModal = ref(false);
const showRejectModal = ref(false);

const canApprove = computed(() => Boolean(details.value.can_approve));

const formatDateToDisplay = (date) => (date ? dayjs(date).format("DD MMM, YYYY") : "");

const totalDays = computed(() => {
  const { from_date: fromDate, to_date: toDate } = details.value;
  if (!fromDate || !toDate) return null;
  return dayjs(toDate).startOf("day").diff(dayjs(fromDate).startOf("day"), "day") + 1;
});

const triggerBack = () => {
  router.push("/app/attendance-request");
};

const fetchDetails = async () => {
  try {
    const { data } = await attendanceRequest.getAttendanceRequest(route.params.id);
    details.value = data?.data || {};
  } catch (error) {
    details.value = {};
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

const act = async (approve) => {
  try {
    isLoading.value = true;
    if (approve) {
      await attendanceRequest.approveAttendanceRequest(route.params.id);
    } else {
      await attendanceRequest.rejectAttendanceRequest(route.params.id);
    }
    showAcceptModal.value = false;
    showRejectModal.value = false;
    router.push({ name: "attendance-request-list" });
    showSuccessToast(
      approve ? t("user.attendance_request.approved") : t("user.attendance_request.rejected"),
    );
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

onIonViewWillEnter(fetchDetails);
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        :title="$t('user.attendance_request.details_title')"
        class="leaves-page-header"
        @click-back="triggerBack"
      />
      <div class="leaves-details">
        <p class="leaves-details-title">{{ $route.params.id }}</p>

        <div class="leaves-details-card">
          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.status") }}</p>
            <p class="leaves-details-card-value" :class="statusClass(details.workflow_state)">
              {{ details.workflow_state }}
            </p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.employee") }}</p>
            <p class="leaves-details-card-value">
              {{ details.employee_name }}
              <span v-if="details.employee_id" class="leaves-details-card-sub">
                ({{ details.employee_id }})
              </span>
            </p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.reason") }}</p>
            <p class="leaves-details-card-value">
              {{ details.reason ? $t(reasonKey(details.reason)) : "" }}
            </p>
          </div>

          <div v-if="totalDays" class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.days_requested") }}</p>
            <p class="leaves-details-card-value">
              {{ totalDays }}
              {{ totalDays > 1 ? $t("user.attendance_request.days") : $t("user.attendance_request.day") }}
            </p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.posting_date") }}</p>
            <p class="leaves-details-card-value">{{ formatDateToDisplay(details.creation) }}</p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.leaves.detail.from") }}</p>
            <p class="leaves-details-card-value">{{ formatDateToDisplay(details.from_date) }}</p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.leaves.detail.till") }}</p>
            <p class="leaves-details-card-value">{{ formatDateToDisplay(details.to_date) }}</p>
          </div>

          <!-- Only older requests can carry a half day; the form no longer offers it. -->
          <div v-if="details.half_day" class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.half_day_date") }}</p>
            <p class="leaves-details-card-value">{{ formatDateToDisplay(details.half_day_date) }}</p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.include_holidays") }}</p>
            <p class="leaves-details-card-value">
              {{ details.include_holidays ? $t("user.attendance_request.yes") : $t("user.attendance_request.no") }}
            </p>
          </div>

          <div v-if="details.shift" class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.shift") }}</p>
            <p class="leaves-details-card-value">{{ details.shift }}</p>
          </div>

          <div class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.explanation") }}</p>
            <p class="leaves-details-card-value">{{ details.explanation }}</p>
          </div>

          <div v-if="details.approver_name" class="leaves-details-card-value-wrapper">
            <p class="leaves-details-card-label">{{ $t("user.attendance_request.approver") }}</p>
            <p class="leaves-details-card-value">{{ details.approver_name }}</p>
          </div>
        </div>

        <!-- AC-5: only the approver, while the request is pending -->
        <ion-row v-if="canApprove" class="ion-margin-top">
          <ion-col>
            <ion-button color="danger" expand="block" shape="round" @click="showRejectModal = true">
              {{ $t("user.attendance_request.reject_request") }}
            </ion-button>
          </ion-col>
          <ion-col>
            <ion-button color="success" expand="block" shape="round" @click="showAcceptModal = true">
              {{ $t("user.attendance_request.approve_request") }}
            </ion-button>
          </ion-col>
        </ion-row>
      </div>
    </ion-content>

    <ion-modal :is-open="showAcceptModal">
      <ion-row class="leave-confirm-location ion-align-items-center ion-justify-content-center">
        <div class="leave-confirm-card">
          <div class="leave-confirm-card-icon-wrapper-accept">
            <IconLeave />
          </div>
          <p class="leave-confirm-card-title">{{ $t("user.attendance_request.approve_title") }}</p>
          <p class="leave-confirm-card-description">{{ $t("user.attendance_request.confirm_text") }}</p>
          <ion-row class="ion-justify-content-end">
            <ion-button
              class="leave-confirm-card-back"
              fill="clear"
              :disabled="isLoading"
              @click="showAcceptModal = false"
            >
              {{ $t("utils.back") }}
            </ion-button>
            <ion-button fill="clear" color="success" :disabled="isLoading" @click="act(true)">
              <ion-spinner v-if="isLoading" name="crescent" />
              <span v-else>{{ $t("utils.confirm") }}</span>
            </ion-button>
          </ion-row>
        </div>
      </ion-row>
    </ion-modal>

    <ion-modal :is-open="showRejectModal">
      <ion-row class="leave-confirm-location ion-align-items-center ion-justify-content-center">
        <div class="leave-confirm-card">
          <div class="leave-confirm-card-icon-wrapper-reject">
            <IconLeave />
          </div>
          <p class="leave-confirm-card-title">{{ $t("user.attendance_request.reject_title") }}</p>
          <p class="leave-confirm-card-description">{{ $t("user.attendance_request.confirm_text") }}</p>
          <ion-row class="ion-justify-content-end">
            <ion-button
              class="leave-confirm-card-back"
              fill="clear"
              :disabled="isLoading"
              @click="showRejectModal = false"
            >
              {{ $t("utils.back") }}
            </ion-button>
            <ion-button fill="clear" color="danger" :disabled="isLoading" @click="act(false)">
              <ion-spinner v-if="isLoading" name="crescent" />
              <span v-else>{{ $t("utils.confirm") }}</span>
            </ion-button>
          </ion-row>
        </div>
      </ion-row>
    </ion-modal>
  </ion-page>
</template>

<style scoped lang="scss">
// Copied from views/leaves/LeaveDetailsPage.vue so both screens look the same.
.leaves-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 0;
  --padding-end: 0;

  &-header {
    position: sticky;
    top: 0;
    padding: 0 15px;
    z-index: 1;
    background: #191c1d;
  }
}

.leaves-details {
  padding: 16px;

  &-title {
    font-size: 0.875rem;
    line-height: 1.25rem;
    font-weight: 500;
    margin: 0 6px 16px;
  }

  &-card {
    padding: 24px 16px;
    border-radius: 16px;
    background: #1e2529;

    &-label {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.25rem;
      color: #8b9298;
    }

    &-value {
      margin: 4px 0 4px;
      font-size: 1rem;
      line-height: 1.5rem;
      color: #e0e3e3;
      word-break: break-word;
    }

    &-sub {
      font-size: 0.875rem;
      color: #8b9298;
    }

    &-value-wrapper {
      &:not(:first-child) {
        margin-top: 16px;
      }
    }
  }
}

.leave-confirm-location {
  height: 100%;
}

.leave-confirm-card {
  margin: 8px 20px;
  padding: 18px 16px 10px;
  background: #233036;
  border-radius: 28px;

  &-icon-wrapper-reject {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 48px;
    width: 48px;
    margin: 0 auto;
    background: #ffb3ac;
    color: #68000a;
    border-radius: 50%;
  }

  &-icon-wrapper-accept {
    display: flex;
    justify-content: center;
    align-items: center;
    height: 48px;
    width: 48px;
    margin: 0 auto;
    background: #52e169;
    color: #00390c;
    border-radius: 50%;
  }

  &-title {
    text-align: center;
    font-size: 1.5rem;
    line-height: 2rem;
    color: #e0e3e3;
  }

  &-description {
    font-size: 0.925rem;
    line-height: 1rem;
    color: #c0c7cd;
  }

  &-back {
    color: #c0c7cd;
  }
}
</style>
