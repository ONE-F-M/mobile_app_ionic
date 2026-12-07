<script setup>
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonList,
  IonModal,
  IonPage,
  IonRow,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, reactive, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { calendarOutline } from "ionicons/icons";
import PageHeader from "@/components/common/PageHeader.vue";
import Datepicker from "@/components/base/Datepicker.vue";
import attendanceRequest from "@/api/attendance_request";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import { useLangStore } from "@/store/lang.js";
import { ATTENDANCE_REQUEST_REASONS, initials, reasonKey } from "@/utils/attendanceRequest";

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

// Shift picker: a searchable list in a modal, like Reliever on the Leave form.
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

const employeeSubline = computed(() =>
  [employee.value.employee_id, employee.value.department].filter(Boolean).join(" · "),
);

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
    <ion-content class="ion-padding ar-page">
      <PageHeader
        :title="$t('user.attendance_request.title')"
        class="ar-page-header"
        @click-back="triggerBack"
      />

      <div class="ar-body">
        <ion-row v-if="isLoading" class="ion-justify-content-center ion-margin-top">
          <ion-spinner name="crescent" />
        </ion-row>

        <template v-else>
          <!-- AC-1: read-only employee details -->
          <div class="ar-emp-card">
            <div class="ar-avatar">{{ initials(employee.employee_name) }}</div>
            <div>
              <p class="ar-emp-name">{{ employee.employee_name }}</p>
              <p class="ar-emp-sub">{{ employeeSubline }}</p>
              <p v-if="employee.company" class="ar-emp-sub">{{ employee.company }}</p>
            </div>
          </div>

          <div class="ar-field">
            <p class="ar-label">
              {{ $t("user.attendance_request.reason") }}<span class="ar-req">*</span>
            </p>
            <div class="ar-choice" :class="{ 'ar-choice--invalid': errors.reason }" role="radiogroup">
              <button
                v-for="reason in ATTENDANCE_REQUEST_REASONS"
                :key="reason"
                type="button"
                role="radio"
                class="ar-choice-btn"
                :class="{ 'ar-choice-btn--active': form.reason === reason }"
                :aria-checked="form.reason === reason"
                @click="form.reason = reason"
              >
                {{ $t(reasonKey(reason)) }}
              </button>
            </div>
            <p v-if="errors.reason" class="ar-error">{{ $t("utils.required") }}</p>
          </div>

          <div class="ar-grid ar-field">
            <div>
              <p class="ar-label">
                {{ $t("user.attendance_request.from_date") }}<span class="ar-req">*</span>
              </p>
              <button type="button" class="ar-input" @click="isFromDatePickerOpen = true">
                {{ formatDate(form.from_date, "DD MMM YYYY") }}
                <ion-icon :icon="calendarOutline" class="ar-input-icon" />
              </button>
            </div>
            <div>
              <p class="ar-label">
                {{ $t("user.attendance_request.to_date") }}<span class="ar-req">*</span>
              </p>
              <button type="button" class="ar-input" @click="isToDatePickerOpen = true">
                {{ formatDate(form.to_date, "DD MMM YYYY") }}
                <ion-icon :icon="calendarOutline" class="ar-input-icon" />
              </button>
            </div>
          </div>

          <!-- Half Day is not offered: the desk hides it and approval marks whole days. -->
          <div class="ar-card ar-field">
            <div class="ar-card-row">
              <span class="ar-card-switch-label">{{ $t("user.attendance_request.include_holidays") }}</span>
              <ion-toggle
                v-model="form.include_holidays"
                class="ar-toggle"
                :aria-label="$t('user.attendance_request.include_holidays')"
              />
            </div>
          </div>

          <!-- AC-2: Shift only for shift-working employees, picked like Reliever on the Leave form -->
          <div v-if="employee.shift_working" class="ar-field">
            <p class="ar-label">{{ $t("user.attendance_request.shift") }}</p>
            <ion-searchbar
              class="ar-searchbar"
              :value="form.shift || ''"
              readonly
              :placeholder="$t('user.attendance_request.select_shift')"
              @click="openShiftModal"
            />
          </div>

          <div class="ar-field">
            <p class="ar-label">
              {{ $t("user.attendance_request.explanation") }}<span class="ar-req">*</span>
            </p>
            <textarea
              v-model="form.explanation"
              class="ar-textarea"
              :class="{ 'ar-textarea--invalid': errors.explanation }"
              rows="3"
              :placeholder="$t('user.attendance_request.explanation_placeholder')"
            />
            <p v-if="errors.explanation" class="ar-error">{{ $t("utils.required") }}</p>
          </div>

          <p class="ar-section">{{ $t("user.attendance_request.approver") }}</p>
          <div class="ar-card">
            <div class="ar-card-row">
              <span class="ar-card-key">{{ $t("user.attendance_request.approver") }}</span>
              <span class="ar-card-value">
                {{ employee.approver_name || $t("user.attendance_request.no_approver") }}
              </span>
            </div>
          </div>

          <ion-button class="ar-submit" expand="block" :disabled="isSubmitting" @click="onSubmit">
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
            <ion-list class="ar-shift-list">
              <ion-item v-if="form.shift" button @click="selectShift(null)">
                <span class="ar-shift-clear">{{ $t("user.attendance_request.clear_shift") }}</span>
              </ion-item>
              <ion-item
                v-for="shift in filteredShiftTypes"
                :key="shift"
                button
                :class="{ 'ar-shift-selected': shift === form.shift }"
                @click="selectShift(shift)"
              >
                {{ shift }}
              </ion-item>
              <ion-item v-if="!filteredShiftTypes.length" lines="none">
                <span class="ar-shift-clear">{{ $t("user.attendance_request.no_shift_match") }}</span>
              </ion-item>
            </ion-list>
          </ion-content>
        </ion-modal>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
@use "./attendanceRequest.scss";

.ar-searchbar {
  padding: 0;
  --background: #1e2529;
  --border-radius: 12px;
  --box-shadow: none;
  --placeholder-color: #8b9298;
  --placeholder-opacity: 1;
  --color: #e0e3e3;
  --icon-color: #8b9298;
  min-height: 46px;
  border: 1px solid #364955;
  border-radius: 12px;
}

.ar-shift-list {
  max-height: 70vh;
  overflow-y: auto;
}

.ar-shift-selected {
  --color: #c1e8ff;
  font-weight: 600;
}

.ar-shift-clear {
  color: #8b9298;
}

@media (max-width: 767px) {
  .ar-shift-list {
    max-height: 60vh;
  }
}
</style>
