<script setup>
import {
  IonButton,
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
import { badgeClass, initials, reasonKey } from "@/utils/attendanceRequest";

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

const formatDateToDisplay = (date) => (date ? dayjs(date, "YYYY-MM-DD").format("DD MMM YYYY") : "");
const formatDateTime = (value) => (value ? dayjs(value).format("DD MMM YYYY · hh:mm A") : "");

const employeeSubline = computed(() =>
  [details.value.employee_id || details.value.employee, details.value.department]
    .filter(Boolean)
    .join(" · "),
);

// Request Details rows, shown only when they have a value.
const detailRows = computed(() => {
  const d = details.value;
  const rows = [
    { key: "reason", value: d.reason ? t(reasonKey(d.reason)) : "" },
    { key: "from_date", value: formatDateToDisplay(d.from_date) },
    { key: "to_date", value: formatDateToDisplay(d.to_date) },
    // Only older requests can carry a half day; the form no longer offers it.
    { key: "half_day_date", value: d.half_day ? formatDateToDisplay(d.half_day_date) : "" },
    { key: "shift", value: d.shift },
    {
      key: "include_holidays",
      value: d.name ? t(`user.attendance_request.${d.include_holidays ? "yes" : "no"}`) : "",
    },
    { key: "approver", value: d.approver_name },
    { key: "submitted_on", value: formatDateTime(d.creation) },
  ];
  return rows.filter((row) => row.value);
});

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
    <ion-content class="ion-padding ar-page">
      <PageHeader
        :title="canApprove ? $t('user.attendance_request.review_request') : $t('user.attendance_request.title')"
        class="ar-page-header"
        @click-back="triggerBack"
      />

      <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
        <ion-spinner name="crescent" />
      </ion-row>

      <div v-else-if="details.name" class="ar-body">
        <div class="ar-details-top">
          <span class="ar-details-name">{{ details.name }}</span>
          <span class="ar-badge" :class="badgeClass(details.workflow_state)">
            {{ details.workflow_state }}
          </span>
        </div>

        <div class="ar-emp-card">
          <div class="ar-avatar">{{ initials(details.employee_name) }}</div>
          <div>
            <p class="ar-emp-name">{{ details.employee_name }}</p>
            <p class="ar-emp-sub">{{ employeeSubline }}</p>
          </div>
        </div>

        <p class="ar-section">{{ $t("user.attendance_request.request_details") }}</p>
        <div class="ar-card">
          <div v-for="row in detailRows" :key="row.key" class="ar-card-row">
            <span class="ar-card-key">{{ $t(`user.attendance_request.${row.key}`) }}</span>
            <span class="ar-card-value">{{ row.value }}</span>
          </div>
        </div>

        <template v-if="details.explanation">
          <p class="ar-section">{{ $t("user.attendance_request.explanation") }}</p>
          <div class="ar-input ar-input--readonly">{{ details.explanation }}</div>
        </template>

        <!-- AC-5: only the approver, while the request is pending -->
        <div v-if="canApprove" class="ar-actions">
          <button type="button" class="ar-action ar-action--approve" @click="confirmAction = 'approve'">
            ✓ {{ $t("user.attendance_request.approve") }}
          </button>
          <button type="button" class="ar-action ar-action--reject" @click="confirmAction = 'reject'">
            ✕ {{ $t("user.attendance_request.reject") }}
          </button>
        </div>
      </div>
    </ion-content>

    <ion-modal :is-open="Boolean(confirmAction)" @didDismiss="confirmAction = null">
      <ion-row class="ar-confirm ion-align-items-center ion-justify-content-center">
        <div class="ar-confirm-card">
          <div
            :class="
              confirmAction === 'approve'
                ? 'ar-confirm-card-icon-wrapper-accept'
                : 'ar-confirm-card-icon-wrapper-reject'
            "
          >
            <IconCheck v-if="confirmAction === 'approve'" />
            <IconClose v-else />
          </div>
          <p class="ar-confirm-card-title">
            {{
              confirmAction === "approve"
                ? $t("user.attendance_request.approve_title")
                : $t("user.attendance_request.reject_title")
            }}
          </p>
          <p class="ar-confirm-card-description">
            {{ $t("user.attendance_request.confirm_text") }}
          </p>
          <ion-row class="ion-justify-content-end">
            <ion-button
              class="ar-confirm-card-back"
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
@use "./attendanceRequest.scss";

.ar-details-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 2px 14px;
}

.ar-details-name {
  font-size: 0.8125rem;
  color: #8b9298;
}

// Confirmation dialog: same as the Leave approve/reject dialog.
.ar-confirm {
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
