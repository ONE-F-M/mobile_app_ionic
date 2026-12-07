<script setup>
// Mirrors views/leaves/LeaveCreatePage.vue: same fields, fonts, colours and spacing.
import {
  IonButton,
  IonCol,
  IonContent,
  IonDatetime,
  IonInput,
  IonPage,
  IonPopover,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, reactive, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { chevronDownOutline } from "ionicons/icons";
import PageHeader from "@/components/common/PageHeader.vue";
import Datepicker from "@/components/base/Datepicker.vue";
import shiftPermission from "@/api/shift_permission";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import { useLangStore } from "@/store/lang.js";
import { SHIFT_PERMISSION_LOG_TYPES, logTypeKey, toHourMinute } from "@/utils/shiftPermission";

const router = useIonRouter();
const langStore = useLangStore();
const { t } = useI18n();
const { formatDate, dayjs } = useDateHelper();
const { showErrorToast, showSuccessToast } = useCustomToast();

const isLoading = ref(false);
const isSubmitting = ref(false);

// AC-2: filled from the logged-in user's Employee and shown read-only.
const employee = ref({});

// AC-3: the shift for the picked date. Submit stays disabled until it loads.
const shift = ref(null);
const isShiftLoading = ref(false);
const shiftError = ref("");

const today = () => dayjs().startOf("day").toDate();
const formattedCurrentDate = formatDate(new Date(), "DD MMM, YYYY");

const form = reactive({
  date: today(),
  log_type: "",
  time: "",
  reason: "",
});

const errors = reactive({
  log_type: false,
  time: false,
  reason: false,
});

const isDatePickerOpen = shallowRef(false);
const isTimePickerOpen = shallowRef(false);

// AC-4: IN asks for the arrival time, OUT for the leaving time.
const timeLabel = computed(() =>
  form.log_type === "OUT"
    ? t("user.shift_permission.leaving_time")
    : t("user.shift_permission.arrival_time"),
);

const canSubmit = computed(() => Boolean(shift.value) && !isShiftLoading.value && !isSubmitting.value);

const triggerBack = () => {
  router.push("/shift-permission");
};

const toDateString = (date) => (date ? dayjs(date).format("YYYY-MM-DD") : "");

const fetchShift = async () => {
  const date = toDateString(form.date);
  shift.value = null;
  shiftError.value = "";
  if (!date) return;

  isShiftLoading.value = true;
  try {
    const { data } = await shiftPermission.getShiftDetails(date);
    // A slower answer for an earlier date must not replace the current one.
    if (date === toDateString(form.date)) shift.value = data?.data || null;
  } catch (error) {
    if (date !== toDateString(form.date)) return;
    shiftError.value = error?.data?.error || t("user.shift_permission.no_shift");
    showErrorToast(error?.data?.message, shiftError.value, error?.data?.status_code);
  } finally {
    isShiftLoading.value = false;
  }
};

watch(
  () => form.date,
  () => fetchShift(),
);

// Changing the log type hides the other time field and clears its value.
watch(
  () => form.log_type,
  () => {
    form.time = "";
    errors.log_type = false;
    errors.time = false;
  },
);

watch(
  () => form.time,
  () => {
    errors.time = false;
  },
);

watch(
  () => form.reason,
  () => {
    errors.reason = false;
  },
);

const onTimeChange = (event) => {
  form.time = toHourMinute(event.detail.value);
  isTimePickerOpen.value = false;
};

const resetForm = () => {
  form.date = today();
  form.log_type = "";
  form.time = "";
  form.reason = "";
  errors.log_type = false;
  errors.time = false;
  errors.reason = false;
};

const fetchDefaults = async () => {
  isLoading.value = true;
  try {
    const { data } = await shiftPermission.getFormDefaults();
    employee.value = data.data || {};
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

const validateForm = () => {
  errors.log_type = !form.log_type;
  errors.time = !form.time;
  errors.reason = !(form.reason || "").trim();
  return !errors.log_type && !errors.time && !errors.reason;
};

const onSubmit = async () => {
  if (!validateForm() || !canSubmit.value) return;

  isSubmitting.value = true;
  try {
    const time = `${form.time}:00`;
    const { data } = await shiftPermission.createShiftPermission({
      date: toDateString(form.date),
      log_type: form.log_type,
      reason: form.reason.trim(),
      arrival_time: form.log_type === "IN" ? time : null,
      leaving_time: form.log_type === "OUT" ? time : null,
    });

    showSuccessToast(data?.data?.message || t("user.shift_permission.submitted"));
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
  await Promise.all([fetchDefaults(), fetchShift()]);
});
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        :title="$t('user.shift_permission.new_request_title')"
        class="leaves-page-header"
        @click-back="triggerBack"
      />

      <div class="leaves-create">
        <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
          <ion-spinner name="crescent" />
        </ion-row>

        <template v-else>
          <!-- AC-2: read-only employee details, in the Leave balance card style -->
          <p class="leaves-create-label">
            {{ $t("user.shift_permission.employee_details") }}
          </p>
          <div class="leaves-create-detail-card">
            <ion-row
              class="leaves-create-detail-card-total-leaves leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.shift_permission.employee") }}</p>
              <span>{{ employee.employee_name }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.shift_permission.employee_id") }}</p>
              <span>{{ employee.employee_id }}</span>
            </ion-row>
            <ion-row
              v-if="employee.department"
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.shift_permission.department") }}</p>
              <span class="leaves-create-detail-card-value">{{ employee.department }}</span>
            </ion-row>
          </div>

          <ion-row class="ion-margin-top">
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.shift_permission.date") }}
              </p>
              <ion-input
                fill="outline"
                readonly
                :placeholder="$t('user.shift_permission.date')"
                :value="formatDate(form.date, 'DD-MM-YYYY')"
                @ion-focus="isDatePickerOpen = true"
              />
              <span class="leaves-create-label-required leaves-create-label__required">
                {{ $t("utils.required") }}
              </span>
            </ion-col>
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.shift_permission.log_type") }}
              </p>
              <ion-select
                v-model="form.log_type"
                :placeholder="$t('user.shift_permission.select_log_type')"
                interface="action-sheet"
                :interface-options="{
                  buttons: [],
                  cssClass: 'ion-select__hidden-cancel',
                }"
                class="ion-select__hidden-cancel"
                :class="{ 'ion-touched ion-invalid': errors.log_type }"
                :toggleIcon="chevronDownOutline"
                fill="outline"
              >
                <ion-select-option
                  v-for="logType in SHIFT_PERMISSION_LOG_TYPES"
                  :key="logType"
                  :value="logType"
                >
                  {{ $t(logTypeKey(logType)) }}
                </ion-select-option>
              </ion-select>
              <span
                class="leaves-create-label-required leaves-create-label__required"
                :class="{ 'text-danger leaves-create-label__required-danger': errors.log_type }"
              >
                {{ $t("utils.required") }}
              </span>
            </ion-col>
          </ion-row>
          <Datepicker
            :lang="langStore.lang"
            :is-open="isDatePickerOpen"
            :min-date="today()"
            v-model="form.date"
            @cancel="isDatePickerOpen = false"
            @ok="isDatePickerOpen = false"
          />

          <!-- AC-4: only the time that matches the log type -->
          <div v-if="form.log_type" class="ion-margin-top">
            <p class="leaves-create-label leaves-create-label__required">{{ timeLabel }}</p>
            <ion-input
              fill="outline"
              readonly
              :placeholder="$t('user.shift_permission.select_time')"
              :value="form.time"
              :class="{ 'ion-touched ion-invalid': errors.time }"
              @ion-focus="isTimePickerOpen = true"
            />
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{ 'text-danger leaves-create-label__required-danger': errors.time }"
            >
              {{ $t("utils.required") }}
            </span>
            <ion-popover
              :is-open="isTimePickerOpen"
              :keep-contents-mounted="true"
              class="calendar-popover"
              @did-dismiss="isTimePickerOpen = false"
            >
              <ion-datetime
                class="calendar"
                color="primary"
                presentation="time"
                :value="form.time || undefined"
                show-default-buttons
                @ion-change="onTimeChange"
                @ion-cancel="isTimePickerOpen = false"
              />
            </ion-popover>
          </div>

          <!-- AC-3: the shift for the date, read-only -->
          <p class="leaves-create-label ion-margin-top">
            {{ $t("user.shift_permission.shift_details") }}
          </p>
          <div class="leaves-create-detail-card">
            <ion-row v-if="isShiftLoading" class="ion-justify-content-center">
              <ion-spinner name="crescent" />
            </ion-row>
            <template v-else-if="shift">
              <ion-row
                class="leaves-create-detail-card-total-leaves leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
              >
                <p>{{ $t("user.shift_permission.shift") }}</p>
                <span class="leaves-create-detail-card-value">{{ shift.shift }}</span>
              </ion-row>
              <ion-row
                class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
              >
                <p>{{ $t("user.shift_permission.roster_type") }}</p>
                <span class="leaves-create-detail-card-value">{{ shift.roster_type }}</span>
              </ion-row>
              <ion-row
                class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
              >
                <p>{{ $t("user.shift_permission.approver") }}</p>
                <span class="leaves-create-detail-card-value">{{ shift.approver_name }}</span>
              </ion-row>
            </template>
            <p v-else class="leaves-create-detail-card-stats">
              {{ shiftError || $t("user.shift_permission.no_shift") }}
            </p>
          </div>

          <div class="ion-margin-top">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.shift_permission.reason") }}
            </p>
            <ion-textarea
              v-model="form.reason"
              :class="{ 'ion-touched ion-invalid': errors.reason }"
              fill="outline"
              rows="6"
              :placeholder="$t('user.shift_permission.reason_placeholder')"
            />
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{ 'text-danger leaves-create-label__required-danger': errors.reason }"
            >
              {{ $t("utils.required") }}
            </span>
          </div>

          <div class="ion-margin-top leaves-create-summary-card">
            <div>
              <p class="leaves-create-summary-card-label">
                {{ $t("user.shift_permission.posting_date") }}
              </p>
              <span class="leaves-create-summary-card-value">{{ formattedCurrentDate }}</span>
            </div>

            <div class="leaves-create-summary-card-value-wrapper">
              <p class="leaves-create-summary-card-label">
                {{ $t("user.shift_permission.approver") }}
              </p>
              <span class="leaves-create-summary-card-value">
                {{ shift?.approver_name || $t("user.shift_permission.no_approver") }}
              </span>
            </div>
          </div>

          <ion-button
            shape="round"
            class="ion-margin-top"
            expand="block"
            :disabled="!canSubmit"
            @click="onSubmit"
          >
            <ion-spinner v-if="isSubmitting" name="crescent" />
            <span v-else>{{ $t("user.shift_permission.submit") }}</span>
          </ion-button>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
// Copied from views/leaves/LeaveCreatePage.vue so both forms look the same.
.leaves-page {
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

.leaves-create {
  padding: 0 16px 0;

  &-label-required {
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

  &-detail-card {
    padding: 16px;
    border-radius: 16px;
    background: #1e2529;

    p {
      margin: 0;
    }

    &-stats {
      &:not(:first-child) {
        margin-top: 20px;
      }

      flex-wrap: nowrap;
      gap: 12px;
      font-size: 1rem;
      line-height: 1.5rem;
      color: #8b9298;
    }

    &-total-leaves {
      color: #c0c7cd;
    }

    &-value {
      text-align: end;
    }
  }

  &-checkbox {
    --padding-start: 0;
    --background: transparent;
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

    &-value-wrapper {
      margin-top: 8px;
    }
  }
}

// Time picker popover, copied from views/legal/penalty/Create.vue (the app's existing time picker).
ion-popover.calendar-popover {
  --background: #2a2d32;
  --box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  --border-radius: 12px;
  --width: min(340px, 92vw);
}

ion-datetime.calendar {
  --background: #2a2d32;
  --background-rgb: 42, 45, 50;
  --title-color: #ffffff;
  --color: #ffffff;
  --wheel-fade-background-rgb: 42, 45, 50;
  --wheel-highlight-background: rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}

.scrollable-list {
  max-height: 70vh;
  overflow-y: auto;
}

@media (max-width: 767px) {
  // Time picker popover, copied from views/legal/penalty/Create.vue (the app's existing time picker).
ion-popover.calendar-popover {
  --background: #2a2d32;
  --box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  --border-radius: 12px;
  --width: min(340px, 92vw);
}

ion-datetime.calendar {
  --background: #2a2d32;
  --background-rgb: 42, 45, 50;
  --title-color: #ffffff;
  --color: #ffffff;
  --wheel-fade-background-rgb: 42, 45, 50;
  --wheel-highlight-background: rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}

.scrollable-list {
    max-height: 50vh;
  }
}
</style>
