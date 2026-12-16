<script setup>
// Mirrors views/leaves/LeaveCreatePage.vue: same fields, fonts, colours and spacing.
import {
  IonButton,
  IonCheckbox,
  IonCol,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonModal,
  IonPage,
  IonRow,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, reactive, ref, shallowRef, watch } from "vue";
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
const formattedCurrentDate = formatDate(new Date(), "DD MMM, YYYY");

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

const selectedDateDifference = computed(() => {
  if (!form.from_date || !form.to_date) return null;
  return dayjs(form.to_date).startOf("day").diff(dayjs(form.from_date).startOf("day"), "day") + 1;
});

// Shift picker: a searchable list in a modal, as Reliever on the Leave form.
const isShiftModalOpen = shallowRef(false);
const shiftSearch = ref("");
const filteredShiftTypes = computed(() => {
  const query = shiftSearch.value.trim().toLowerCase();
  if (!query) return shiftTypes.value;
  return shiftTypes.value.filter((shift) => shift.toLowerCase().includes(query));
});
const openShiftModal = () => {
  shiftSearch.value = "";
  isShiftModalOpen.value = true;
};
const selectShift = (shift) => {
  form.shift = shift;
  isShiftModalOpen.value = false;
};

const triggerBack = () => {
  router.push("/app/attendance-request");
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
  errors.explanation = !(form.explanation || "").trim();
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
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        :title="$t('user.attendance_request.new_request_title')"
        class="leaves-page-header"
        @click-back="triggerBack"
      />

      <div class="leaves-create">
        <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
          <ion-spinner name="crescent" />
        </ion-row>

        <template v-else>
          <!-- AC-1: read-only employee details, in the Leave balance card style -->
          <p class="leaves-create-label">
            {{ $t("user.attendance_request.employee_details") }}
          </p>
          <div class="leaves-create-detail-card">
            <ion-row
              class="leaves-create-detail-card-total-leaves leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.attendance_request.employee") }}</p>
              <span>{{ employee.employee_name }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.attendance_request.employee_id") }}</p>
              <span>{{ employee.employee_id }}</span>
            </ion-row>
            <ion-row
              v-if="employee.department"
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.attendance_request.department") }}</p>
              <span class="leaves-create-detail-card-value">{{ employee.department }}</span>
            </ion-row>
            <ion-row
              v-if="employee.company"
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.attendance_request.company") }}</p>
              <span class="leaves-create-detail-card-value">{{ employee.company }}</span>
            </ion-row>
          </div>

          <div class="ion-margin-top">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.attendance_request.reason") }}
            </p>
            <ion-select
              v-model="form.reason"
              :placeholder="$t('user.attendance_request.select_reason')"
              interface="action-sheet"
              :interface-options="{
                buttons: [],
                cssClass: 'ion-select__hidden-cancel',
              }"
              class="ion-select__hidden-cancel"
              :class="{ 'ion-touched ion-invalid': errors.reason }"
              :toggleIcon="chevronDownOutline"
              fill="outline"
            >
              <ion-select-option
                v-for="reason in ATTENDANCE_REQUEST_REASONS"
                :key="reason"
                :value="reason"
              >
                {{ $t(reasonKey(reason)) }}
              </ion-select-option>
            </ion-select>
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{ 'text-danger leaves-create-label__required-danger': errors.reason }"
            >
              {{ $t("utils.required") }}
            </span>
          </div>

          <ion-row class="ion-margin-top">
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.attendance_request.from_date") }}
              </p>
              <ion-input
                fill="outline"
                readonly
                :placeholder="$t('user.attendance_request.from_date')"
                :value="formatDate(form.from_date, 'DD-MM-YYYY')"
                @ion-focus="isFromDatePickerOpen = true"
              />
              <span class="leaves-create-label-required leaves-create-label__required">
                {{ $t("utils.required") }}
              </span>
            </ion-col>
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.attendance_request.to_date") }}
              </p>
              <ion-input
                fill="outline"
                readonly
                :placeholder="$t('user.attendance_request.to_date')"
                :value="formatDate(form.to_date, 'DD-MM-YYYY')"
                @ion-focus="isToDatePickerOpen = true"
              />
              <span class="leaves-create-label-required leaves-create-label__required">
                {{ $t("utils.required") }}
              </span>
            </ion-col>
          </ion-row>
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

          <!-- Half Day is not offered: the desk hides it and approval marks whole days. -->
          <ion-item lines="none" class="leaves-create-checkbox ion-margin-top">
            <ion-checkbox v-model="form.include_holidays" label-placement="end" justify="start">
              {{ $t("user.attendance_request.include_holidays") }}
            </ion-checkbox>
          </ion-item>

          <!-- AC-2: Shift only for shift-working employees, picked like Reliever on the Leave form -->
          <div v-if="employee.shift_working" class="ion-margin-top">
            <p class="leaves-create-label">{{ $t("user.attendance_request.shift") }}:</p>
            <ion-searchbar
              :value="form.shift || ''"
              readonly
              :placeholder="$t('user.attendance_request.select_shift')"
              @click="openShiftModal"
            />
            <ion-modal :is-open="isShiftModalOpen" @did-dismiss="isShiftModalOpen = false">
              <ion-header>
                <ion-toolbar>
                  <ion-title>{{ $t("user.attendance_request.select_shift_title") }}</ion-title>
                </ion-toolbar>
              </ion-header>
              <ion-content>
                <ion-searchbar
                  v-model="shiftSearch"
                  debounce="300"
                  :placeholder="$t('user.attendance_request.search_shift')"
                />
                <ion-list class="scrollable-list">
                  <ion-item v-if="form.shift" @click="selectShift(null)">
                    {{ $t("user.attendance_request.clear_shift") }}
                  </ion-item>
                  <ion-item v-for="shift in filteredShiftTypes" :key="shift" @click="selectShift(shift)">
                    {{ shift }}
                  </ion-item>
                </ion-list>
              </ion-content>
            </ion-modal>
          </div>

          <div class="ion-margin-top">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.attendance_request.explanation") }}
            </p>
            <ion-textarea
              v-model="form.explanation"
              :class="{ 'ion-touched ion-invalid': errors.explanation }"
              fill="outline"
              rows="6"
              :placeholder="$t('user.attendance_request.explanation_placeholder')"
            />
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{ 'text-danger leaves-create-label__required-danger': errors.explanation }"
            >
              {{ $t("utils.required") }}
            </span>
          </div>

          <div class="ion-margin-top leaves-create-summary-card">
            <div>
              <p class="leaves-create-summary-card-label">
                {{ $t("user.attendance_request.posting_date") }}
              </p>
              <span class="leaves-create-summary-card-value">{{ formattedCurrentDate }}</span>
            </div>

            <div
              v-if="typeof selectedDateDifference === 'number'"
              class="leaves-create-summary-card-value-wrapper"
            >
              <p class="leaves-create-summary-card-label">
                {{ $t("user.attendance_request.total_days") }}
              </p>
              <span class="leaves-create-summary-card-value">{{ selectedDateDifference }}</span>
            </div>

            <div class="leaves-create-summary-card-value-wrapper">
              <p class="leaves-create-summary-card-label">
                {{ $t("user.attendance_request.approver") }}
              </p>
              <span class="leaves-create-summary-card-value">
                {{ employee.approver_name || $t("user.attendance_request.no_approver") }}
              </span>
            </div>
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

.scrollable-list {
  max-height: 70vh;
  overflow-y: auto;
}

@media (max-width: 767px) {
  .scrollable-list {
    max-height: 50vh;
  }
}
</style>
