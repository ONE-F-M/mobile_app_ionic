<script setup>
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
import IconCheck from "@/components/icon/Check.vue";
import IconClose from "@/components/icon/Close.vue";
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
const isActing = ref(false);
const confirmAction = ref(null); // "approve" | "reject" | null

const canApprove = computed(() => Boolean(details.value.can_approve));

const formatDateToDisplay = (date) => (date ? dayjs(date, "YYYY-MM-DD").format("DD MMM, YYYY") : "");
const formatDateTime = (value) => (value ? dayjs(value).format("DD MMM, YYYY · hh:mm A") : "");

const triggerBack = () => {
  router.push("/attendance-request");
};

const fetchDetails = async () => {
  isLoading.value = true;
  try {
    const { data } = await attendanceRequest.getAttendanceRequest(route.params.id);
    details.value = data?.data || {};
  } catch (error) {
    details.value = {};
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

const onConfirm = async () => {
  const action = confirmAction.value;
  isActing.value = true;
  try {
    if (action === "approve") {
      await attendanceRequest.approveAttendanceRequest(route.params.id);
      showSuccessToast(t("user.attendance_request.approved"));
    } else {
      await attendanceRequest.rejectAttendanceRequest(route.params.id);
      showSuccessToast(t("user.attendance_request.rejected"));
    }
    confirmAction.value = null;
    triggerBack();
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isActing.value = false;
  }
};

onIonViewWillEnter(fetchDetails);
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding attendance-request-page">
      <PageHeader
        :title="canApprove ? $t('user.attendance_request.review_request') : $t('user.attendance_request.title')"
        class="attendance-request-page-header"
        @click-back="triggerBack"
      />

      <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
        <ion-spinner name="crescent" />
      </ion-row>

      <div v-else-if="details.name" class="attendance-request-details">
        <p class="attendance-request-details-title">{{ details.name }}</p>

        <div class="attendance-request-details-card">
          <div class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.status") }}</p>
            <p class="attendance-request-details-card-value" :class="statusClass(details.workflow_state)">
              {{ details.workflow_state }}
            </p>
          </div>

          <div class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.employee") }}</p>
            <p class="attendance-request-details-card-value">{{ details.employee_name }}</p>
            <p class="attendance-request-details-card-sub">
              {{ details.employee_id || details.employee }}
              <span v-if="details.department"> · {{ details.department }}</span>
            </p>
          </div>

          <div class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.reason") }}</p>
            <p class="attendance-request-details-card-value">{{ $t(reasonKey(details.reason)) }}</p>
          </div>

          <ion-row>
            <ion-col size="6" class="ion-no-padding attendance-request-details-card-value-wrapper">
              <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.from_date") }}</p>
              <p class="attendance-request-details-card-value">{{ formatDateToDisplay(details.from_date) }}</p>
            </ion-col>
            <ion-col size="6" class="ion-no-padding attendance-request-details-card-value-wrapper">
              <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.to_date") }}</p>
              <p class="attendance-request-details-card-value">{{ formatDateToDisplay(details.to_date) }}</p>
            </ion-col>
          </ion-row>

          <div v-if="details.half_day" class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.half_day_date") }}</p>
            <p class="attendance-request-details-card-value">{{ formatDateToDisplay(details.half_day_date) }}</p>
          </div>

          <div class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.include_holidays") }}</p>
            <p class="attendance-request-details-card-value">
              {{ details.include_holidays ? $t("user.attendance_request.yes") : $t("user.attendance_request.no") }}
            </p>
          </div>

          <div v-if="details.shift" class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.shift") }}</p>
            <p class="attendance-request-details-card-value">{{ details.shift }}</p>
          </div>

          <div v-if="details.explanation" class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.explanation") }}</p>
            <p class="attendance-request-details-card-value">{{ details.explanation }}</p>
          </div>

          <div v-if="details.approver_name" class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.approver") }}</p>
            <p class="attendance-request-details-card-value">{{ details.approver_name }}</p>
          </div>

          <div class="attendance-request-details-card-value-wrapper">
            <p class="attendance-request-details-card-label">{{ $t("user.attendance_request.submitted_on") }}</p>
            <p class="attendance-request-details-card-value">{{ formatDateTime(details.creation) }}</p>
          </div>
        </div>

        <!-- AC-5: only the approver, while the request is pending -->
        <ion-row v-if="canApprove" class="ion-margin-top">
          <ion-col>
            <ion-button color="danger" expand="block" shape="round" @click="confirmAction = 'reject'">
              {{ $t("user.attendance_request.reject") }}
            </ion-button>
          </ion-col>
          <ion-col>
            <ion-button color="success" expand="block" shape="round" @click="confirmAction = 'approve'">
              {{ $t("user.attendance_request.approve") }}
            </ion-button>
          </ion-col>
        </ion-row>
      </div>
    </ion-content>

    <ion-modal :is-open="Boolean(confirmAction)" @didDismiss="confirmAction = null">
      <ion-row class="attendance-request-confirm ion-align-items-center ion-justify-content-center">
        <div class="attendance-request-confirm-card">
          <div
            :class="
              confirmAction === 'approve'
                ? 'attendance-request-confirm-card-icon-wrapper-accept'
                : 'attendance-request-confirm-card-icon-wrapper-reject'
            "
          >
            <IconCheck v-if="confirmAction === 'approve'" />
            <IconClose v-else />
          </div>
          <p class="attendance-request-confirm-card-title">
            {{
              confirmAction === "approve"
                ? $t("user.attendance_request.approve_title")
                : $t("user.attendance_request.reject_title")
            }}
          </p>
          <p class="attendance-request-confirm-card-description">
            {{ $t("user.attendance_request.confirm_text") }}
          </p>
          <ion-row class="ion-justify-content-end">
            <ion-button
              class="attendance-request-confirm-card-back"
              fill="clear"
              :disabled="isActing"
              @click="confirmAction = null"
            >
              {{ $t("utils.back") }}
            </ion-button>
            <ion-button
              fill="clear"
              :color="confirmAction === 'approve' ? 'success' : 'danger'"
              :disabled="isActing"
              @click="onConfirm"
            >
              <ion-spinner v-if="isActing" name="crescent" />
              <span v-else>{{ $t("utils.confirm") }}</span>
            </ion-button>
          </ion-row>
        </div>
      </ion-row>
    </ion-modal>
  </ion-page>
</template>

<style scoped lang="scss">
// Colours follow the Leave details screen.
.attendance-request-page {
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

.attendance-request-details {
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
      margin: 4px 0;
      font-size: 1rem;
      line-height: 1.5rem;
      color: #e0e3e3;
    }

    &-sub {
      margin: 0;
      font-size: 0.75rem;
      line-height: 1rem;
      color: #8b9298;
    }

    &-value-wrapper:not(:first-child) {
      margin-top: 16px;
    }
  }
}

.attendance-request-confirm {
  height: 100%;

  &-card {
    margin: 8px 20px;
    padding: 18px 16px 10px;
    background: #233036;
    border-radius: 28px;

    &-icon-wrapper-reject,
    &-icon-wrapper-accept {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 48px;
      width: 48px;
      margin: 0 auto;
      border-radius: 50%;
    }

    &-icon-wrapper-reject {
      background: #ffb3ac;
      color: #68000a;
    }

    &-icon-wrapper-accept {
      background: #52e169;
      color: #00390c;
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
}
</style>
