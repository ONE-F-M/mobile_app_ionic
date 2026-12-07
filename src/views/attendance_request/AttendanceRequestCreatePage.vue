<script setup>
import {
  IonButton,
  IonCol,
  IonContent,
  IonInput,
  IonItem,
  IonLabel,
  IonPage,
  IonRow,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonToggle,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { reactive, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { chevronDownOutline } from "ionicons/icons";
import PageHeader from "@/components/common/PageHeader.vue";
import Datepicker from "@/components/base/Datepicker.vue";
import attendanceRequest from "@/api/attendance_request";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import { useLangStore } from "@/store/lang.js";
import { ATTENDANCE_REQUEST_REASONS, reasonKey } from "@/utils/attendanceRequest";

const router = useIonRouter();
const langStore = useLangStore();
const { t } = useI18n();
const { formatDate, dayjs } = useDateHelper();
const { showErrorToast, showSuccessToast } = useCustomToast();

const isLoading = ref(false);
const isSubmitting = ref(false);

// AC-1: filled from the logged-in user's Employee and shown read-only.
const employee = ref({});
const shiftTypes = ref([]);

const today = () => dayjs().startOf("day").toDate();

const form = reactive({
  reason: "",
  from_date: today(),
  to_date: today(),
  include_holidays: false,
  shift: null,
  explanation: "",
});

const errors = reactive({
  reason: false,
  explanation: false,
});

const isFromDatePickerOpen = shallowRef(false);
const isToDatePickerOpen = shallowRef(false);

const triggerBack = () => {
  router.push("/attendance-request");
};

watch(
  () => form.reason,
  () => {
    errors.reason = false;
  },
);

// To Date can never be before From Date.
watch(
  () => form.from_date,
  (fromDate) => {
    if (fromDate && dayjs(form.to_date).isBefore(dayjs(fromDate), "day")) {
      form.to_date = fromDate;
    }
  },
);

watch(
  () => form.explanation,
  () => {
    errors.explanation = false;
  },
);

const resetForm = () => {
  form.reason = "";
  form.from_date = today();
  form.to_date = today();
  form.include_holidays = false;
  form.shift = null;
  form.explanation = "";
  errors.reason = false;
  errors.explanation = false;
};

const fetchDefaults = async () => {
  isLoading.value = true;
  try {
    const { data } = await attendanceRequest.getFormDefaults();
    employee.value = data.data || {};

    // AC-2: only shift-working employees are offered the Shift field.
    if (employee.value.shift_working) {
      const shifts = await attendanceRequest.getShiftTypes();
      shiftTypes.value = shifts.data.data || [];
    } else {
      shiftTypes.value = [];
    }
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

const validateForm = () => {
  errors.reason = !form.reason;
  // Explanation is mandatory on the desk form.
  errors.explanation = !form.explanation.trim();
  return !errors.reason && !errors.explanation;
};

const toDateString = (date) => (date ? dayjs(date).format("YYYY-MM-DD") : "");

const onSubmit = async () => {
  if (!validateForm()) return;

  isSubmitting.value = true;
  try {
    const { data } = await attendanceRequest.createAttendanceRequest({
      reason: form.reason,
      from_date: toDateString(form.from_date),
      to_date: toDateString(form.to_date),
      include_holidays: form.include_holidays ? 1 : 0,
      shift: employee.value.shift_working && form.shift ? form.shift : "",
      explanation: form.explanation.trim(),
    });

    showSuccessToast(data?.data?.message || t("user.attendance_request.submitted"));
    resetForm();
    triggerBack();
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isSubmitting.value = false;
  }
};

onIonViewWillEnter(async () => {
  resetForm();
  await fetchDefaults();
});
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding attendance-request-page">
      <PageHeader
        :title="$t('user.attendance_request.title')"
        class="attendance-request-page-header"
        @click-back="triggerBack"
      />

      <div class="attendance-request-create">
        <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
          <ion-spinner name="crescent" />
        </ion-row>

        <template v-else>
          <!-- AC-1: read-only employee details -->
          <div class="attendance-request-create-employee-card">
            <p class="attendance-request-create-employee-name">
              {{ employee.employee_name }}
            </p>
            <p class="attendance-request-create-employee-sub">
              {{ employee.employee_id }}
              <span v-if="employee.department"> · {{ employee.department }}</span>
            </p>
            <p v-if="employee.company" class="attendance-request-create-employee-sub">
              {{ employee.company }}
            </p>
          </div>

          <div class="ion-margin-top">
            <p class="attendance-request-create-label attendance-request-create-label__required">
              {{ $t("user.attendance_request.reason") }}
            </p>
            <ion-segment
              class="attendance-request-switcher"
              :class="{ 'attendance-request-switcher__invalid': errors.reason }"
              :value="form.reason"
              @ionChange="form.reason = $event.detail.value"
            >
              <ion-segment-button
                v-for="reason in ATTENDANCE_REQUEST_REASONS"
                :key="reason"
                class="attendance-request-switcher-button"
                :value="reason"
              >
                <ion-label class="attendance-request-switcher-button-label">
                  {{ $t(reasonKey(reason)) }}
                </ion-label>
              </ion-segment-button>
            </ion-segment>
            <span
              class="attendance-request-create-label-required attendance-request-create-label__required"
              :class="{ 'text-danger attendance-request-create-label__required-danger': errors.reason }"
            >
              {{ $t("utils.required") }}
            </span>
          </div>

          <ion-row class="ion-margin-top">
            <ion-col size="6">
              <p class="attendance-request-create-label attendance-request-create-label__required">
                {{ $t("user.attendance_request.from_date") }}
              </p>
              <ion-input
                fill="outline"
                readonly
                :value="formatDate(form.from_date, 'DD-MM-YYYY')"
                @ion-focus="isFromDatePickerOpen = true"
              />
            </ion-col>
            <ion-col size="6">
              <p class="attendance-request-create-label attendance-request-create-label__required">
                {{ $t("user.attendance_request.to_date") }}
              </p>
              <ion-input
                fill="outline"
                readonly
                :value="formatDate(form.to_date, 'DD-MM-YYYY')"
                @ion-focus="isToDatePickerOpen = true"
              />
            </ion-col>
          </ion-row>

          <!-- Half Day is not offered: the desk hides it and approval marks whole days. -->
          <ion-item lines="none" class="attendance-request-create-toggle ion-margin-top">
            <ion-toggle v-model="form.include_holidays">
              {{ $t("user.attendance_request.include_holidays") }}
            </ion-toggle>
          </ion-item>

          <!-- AC-2: Shift only for shift-working employees -->
          <div v-if="employee.shift_working" class="ion-margin-top">
            <p class="attendance-request-create-label">
              {{ $t("user.attendance_request.shift") }}
            </p>
            <ion-select
              v-model="form.shift"
              :placeholder="$t('user.attendance_request.select_shift')"
              interface="action-sheet"
              :interface-options="{ buttons: [], cssClass: 'ion-select__hidden-cancel' }"
              class="ion-select__hidden-cancel"
              :toggleIcon="chevronDownOutline"
              fill="outline"
            >
              <ion-select-option :value="null">
                {{ $t("user.attendance_request.select_shift") }}
              </ion-select-option>
              <ion-select-option v-for="shift in shiftTypes" :key="shift" :value="shift">
                {{ shift }}
              </ion-select-option>
            </ion-select>
          </div>

          <div class="ion-margin-top">
            <p class="attendance-request-create-label attendance-request-create-label__required">
              {{ $t("user.attendance_request.explanation") }}
            </p>
            <ion-textarea
              v-model="form.explanation"
              fill="outline"
              rows="4"
              :class="{ 'ion-touched ion-invalid': errors.explanation }"
              :placeholder="$t('user.attendance_request.explanation_placeholder')"
            />
            <span
              class="attendance-request-create-label-required attendance-request-create-label__required"
              :class="{ 'text-danger attendance-request-create-label__required-danger': errors.explanation }"
            >
              {{ $t("utils.required") }}
            </span>
          </div>

          <div class="ion-margin-top attendance-request-create-summary-card">
            <p class="attendance-request-create-summary-card-label">
              {{ $t("user.attendance_request.approver") }}
            </p>
            <span class="attendance-request-create-summary-card-value">
              {{ employee.approver_name || $t("user.attendance_request.no_approver") }}
            </span>
          </div>

          <ion-button
            shape="round"
            class="ion-margin-top"
            expand="block"
            :disabled="isSubmitting"
            @click="onSubmit"
          >
            <ion-spinner v-if="isSubmitting" name="crescent" />
            <span v-else>{{ $t("user.attendance_request.submit") }}</span>
          </ion-button>
        </template>

        <Datepicker
          :lang="langStore.lang"
          :is-open="isFromDatePickerOpen"
          :min-date="today()"
          v-model="form.from_date"
          @cancel="isFromDatePickerOpen = false"
          @ok="isFromDatePickerOpen = false"
        />
        <Datepicker
          :lang="langStore.lang"
          :is-open="isToDatePickerOpen"
          :min-date="form.from_date"
          v-model="form.to_date"
          @cancel="isToDatePickerOpen = false"
          @ok="isToDatePickerOpen = false"
        />
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
// Colours follow the Leaves screens.
.attendance-request-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 0;
  --padding-end: 0;

  &-header {
    position: sticky;
    top: 0;
    padding: 0 15px;
    z-index: 5;
    background: #191c1d;
  }
}

.attendance-request-switcher {
  border: 2px solid #8b9298;
  border-radius: 100px;

  &__invalid {
    border-color: #ffb4a9;
  }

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

.attendance-request-create {
  padding: 16px 16px 0;

  &-label-required {
    display: block;
    margin: 4px 16px;
    font-size: 0.75rem;
    line-height: 1rem;
    color: #8b9298;
  }

  &-label {
    color: #c0c7cd;
    font-size: 0.875rem;
    line-height: 1.25rem;
    margin: 0 0 8px;

    &__required {
      &:after {
        content: "*";
        color: #8b9298;
      }

      &-danger {
        &:after {
          content: "*";
          color: #ffb4a9;
        }
      }
    }
  }

  &-employee-card {
    padding: 16px;
    border-radius: 16px;
    background: #1e2529;

    p {
      margin: 0;
    }
  }

  &-employee-name {
    font-size: 1rem;
    line-height: 1.5rem;
    color: #e0e3e3;
  }

  &-employee-sub {
    margin-top: 4px !important;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: #8b9298;
  }

  &-toggle {
    --padding-start: 0;
    --background: transparent;
    margin: 8px 0;
    color: #c0c7cd;
  }

  &-summary-card {
    padding: 16px;
    border-radius: 16px;
    background: #1e2529;

    p {
      margin: 0;
    }

    &-label {
      margin-bottom: 4px;
      font-size: 0.875rem;
      line-height: 1.25rem;
      color: #8b9298;
    }

    &-value {
      font-size: 1rem;
      line-height: 1.5rem;
      color: #e0e3e3;
    }
  }
}
</style>
