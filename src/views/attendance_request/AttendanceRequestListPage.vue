<script setup>
// Mirrors views/leaves/LeavesListPage.vue: same switcher, rows, icons, fonts and colours.
import {
  IonButton,
  IonCheckbox,
  IonCol,
  IonContent,
  IonInput,
  IonLabel,
  IonModal,
  IonPage,
  IonRow,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  onIonViewWillEnter,
  useIonRouter,
} from "@ionic/vue";
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import PageHeader from "@/components/common/PageHeader.vue";
import IconPlus from "@/components/icon/Plus.vue";
import ArrowRight from "@/components/icon/ArrowRight.vue";
import IconCheck from "@/components/icon/Check.vue";
import IconClose from "@/components/icon/Close.vue";
import IconAccountClock from "@/components/icon/AccountClock.vue";
import IconBlock from "@/components/icon/Block.vue";
import Datepicker from "@/components/base/Datepicker.vue";
import attendanceRequest from "@/api/attendance_request";
import { useCustomToast } from "@/composable/toast.js";
import useDateHelper from "@/composable/useDateHelper";
import { useLangStore } from "@/store/lang.js";
import {
  ATTENDANCE_REQUEST_REASONS,
  ATTENDANCE_REQUEST_STATUS,
  reasonKey,
  statusClass,
} from "@/utils/attendanceRequest";

const router = useIonRouter();
const { showErrorToast } = useCustomToast();
const { formatDate, dayjs } = useDateHelper();
const { t } = useI18n();
const langStore = useLangStore();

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
  router.push("/app");
};

// Filter: the same bottom sheet as the Leave list, posted date range first.
const openFilter = ref(false);
const isFromDatePickerOpen = shallowRef(false);
const isToDatePickerOpen = shallowRef(false);

const defaultDates = () => ({
  start: dayjs().subtract(1, "year").toDate(),
  end: new Date(),
});
const selectedDates = ref(defaultDates());
// Till can never be before From.
watch(
  () => selectedDates.value.start,
  (start) => {
    if (start && dayjs(selectedDates.value.end).isBefore(dayjs(start), "day")) {
      selectedDates.value.end = start;
    }
  },
);

const reasonOptions = ATTENDANCE_REQUEST_REASONS.map((reason) => ({
  label: t(reasonKey(reason)),
  value: reason,
}));
const statusOptions = [
  { label: t("user.attendance_request.statuses.pending_approval"), value: ATTENDANCE_REQUEST_STATUS.PENDING },
  { label: t("user.attendance_request.statuses.approved"), value: ATTENDANCE_REQUEST_STATUS.APPROVED },
  { label: t("user.attendance_request.statuses.rejected"), value: ATTENDANCE_REQUEST_STATUS.REJECTED },
  { label: t("user.attendance_request.statuses.cancelled"), value: ATTENDANCE_REQUEST_STATUS.CANCELLED },
];

// Re-render the checkbox lists so only the chosen box stays ticked, as the Leave list does.
const selectedReason = ref("");
const showReasons = shallowRef(true);
watch(selectedReason, () => {
  showReasons.value = false;
  nextTick(() => {
    showReasons.value = true;
  });
});

const selectedStatus = ref("");
const showStatuses = shallowRef(true);
watch(selectedStatus, () => {
  showStatuses.value = false;
  nextTick(() => {
    showStatuses.value = true;
  });
});

const setReason = (event) => {
  selectedReason.value = event.detail.value === selectedReason.value ? "" : event.detail.value;
};

const setStatus = (event) => {
  selectedStatus.value = event.detail.value === selectedStatus.value ? "" : event.detail.value;
};

const onDismiss = () => {
  openFilter.value = false;
  fetchRequests();
};

const closeModal = (e) => {
  if (e.detail.breakpoint === 0) {
    openFilter.value = false;
  }
};

const resetFilters = () => {
  selectedReason.value = "";
  selectedStatus.value = "";
  selectedDates.value = defaultDates();
  fetchRequests();
};

const fetchView = async (name) => {
  const params = {
    view: name,
    from_date: dayjs(selectedDates.value.start).format("YYYY-MM-DD"),
    to_date: dayjs(selectedDates.value.end).format("YYYY-MM-DD"),
  };
  if (selectedReason.value) params.reason = selectedReason.value;
  // To Approve only ever holds pending requests, so status narrows My Requests only.
  if (selectedStatus.value && name === VIEW.MINE) params.status = selectedStatus.value;
  const { data } = await attendanceRequest.listAttendanceRequests(params);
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
        :title="$t('user.attendance_request.title')"
        show-filter-button
        @open-filters="openFilter = true"
        @click-back="triggerBack"
      />

      <div class="leaves-page-switcher-wrapper">
        <ion-segment class="leaves-page-switcher" :value="view" @ionChange="changeView">
          <ion-segment-button class="leaves-page-switcher-button" :value="VIEW.MINE">
            <ion-label class="leaves-page-switcher-button-label">
              <IconCheck v-if="view === VIEW.MINE" class="leaves-page-my-leaves-icon" />
              {{ $t("user.attendance_request.my_requests") }}
            </ion-label>
          </ion-segment-button>
          <ion-segment-button class="leaves-page-switcher-button" :value="VIEW.TO_APPROVE">
            <ion-label class="leaves-page-switcher-button-label">
              <IconCheck v-if="view === VIEW.TO_APPROVE" class="leaves-page-my-leaves-icon" />
              {{ $t("user.attendance_request.to_approve") }}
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
            ? $t("user.attendance_request.no_requests")
            : $t("user.attendance_request.no_pending")
        }}
      </p>

      <div v-else class="leaves-wrapper">
        <ion-row
          v-for="request in requests"
          :key="request.name"
          class="leaves ion-align-items-center ion-justify-content-between"
          @click="router.push(`/app/attendance-request/${request.name}`)"
        >
          <ion-row class="leaves-content ion-align-items-center">
            <ion-col size="3">
              <div class="leaves-icon-wrapper">
                <IconCheck
                  v-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.APPROVED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconClose
                  v-else-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.REJECTED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconBlock
                  v-else-if="request.workflow_state === ATTENDANCE_REQUEST_STATUS.CANCELLED"
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <IconAccountClock
                  v-else
                  class="leaves-icon"
                  :class="statusClass(request.workflow_state)"
                />
                <p class="leaves-type">{{ $t(reasonKey(request.reason)) }}</p>
              </div>
            </ion-col>
            <div class="leaves-content-wrapper">
              <p class="leaves-label-white">
                <span :class="statusClass(request.workflow_state)">{{ request.workflow_state }}</span>
                - {{ request.name }}
              </p>
              <p class="leaves-label-white">
                <span class="leaves-label">{{ $t("user.leaves.card.from") }}:</span>
                {{ formatDateToDisplay(request.from_date) }}
                <span class="leaves-label">{{ $t("user.leaves.card.to") }}:</span>
                {{ formatDateToDisplay(request.to_date) }}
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
                {{ request.employee_name }}
              </p>
            </div>
          </ion-row>
          <ion-button fill="clear" class="leaves-redirect-button">
            <ArrowRight />
          </ion-button>
        </ion-row>
      </div>

      <ion-button class="leaves-add-button" @click="router.push('/app/attendance-request/new')">
        <IconPlus />
        <ion-text>
          <p class="leaves-add-button-label">{{ $t("user.attendance_request.new_request") }}</p>
        </ion-text>
      </ion-button>

      <ion-modal
        :is-open="openFilter"
        :initial-breakpoint="0.85"
        class="leaves-filter-modal"
        :breakpoints="[0, 0.85]"
        @didDismiss="onDismiss"
        @ionBreakpointDidChange="closeModal"
      >
        <div class="leaves-filter-modal-content">
          <ion-row class="ion-justify-content-between ion-align-items-center">
            <ion-row class="ion-align-items-center">
              <ion-button
                fill="clear"
                color="light"
                class="leaves-filter-modal-close-button"
                @click="openFilter = false"
              >
                <IconClose />
              </ion-button>
              <p>{{ $t("utils.filter") }}</p>
            </ion-row>
            <ion-button fill="clear" @click="resetFilters">
              {{ $t("utils.reset") }}
            </ion-button>
          </ion-row>
          <ion-row class="ion-margin-top">
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.leaves.detail.from") }}
              </p>
              <ion-input
                fill="outline"
                :placeholder="$t('user.attendance_request.from_date')"
                readonly
                :value="formatDate(selectedDates.start, 'DD-MM-YYYY')"
                @ion-focus="isFromDatePickerOpen = true"
              />
            </ion-col>
            <ion-col size="6">
              <p class="leaves-create-label leaves-create-label__required">
                {{ $t("user.leaves.detail.till") }}
              </p>
              <ion-input
                fill="outline"
                :placeholder="$t('user.attendance_request.to_date')"
                readonly
                :value="formatDate(selectedDates.end, 'DD-MM-YYYY')"
                @ion-focus="isToDatePickerOpen = true"
              />
            </ion-col>
          </ion-row>
          <Datepicker
            :lang="langStore.lang"
            :is-open="isFromDatePickerOpen"
            v-model="selectedDates.start"
            @cancel="isFromDatePickerOpen = false"
            @ok="isFromDatePickerOpen = false"
          />
          <Datepicker
            :lang="langStore.lang"
            :is-open="isToDatePickerOpen"
            :min-date="selectedDates.start"
            v-model="selectedDates.end"
            @cancel="isToDatePickerOpen = false"
            @ok="isToDatePickerOpen = false"
          />
          <div>
            <p class="leaves-filter-checkbox-list-title">
              {{ $t("user.attendance_request.reason") }}
            </p>
            <div v-if="showReasons" class="leaves-filter-checkbox-list">
              <ion-checkbox
                v-for="option in reasonOptions"
                :key="option.value"
                :checked="selectedReason === option.value"
                :value="option.value"
                @ionChange="setReason($event)"
              >
                {{ option.label }}
              </ion-checkbox>
            </div>
            <template v-if="view === VIEW.MINE">
              <p class="leaves-filter-checkbox-list-title">
                {{ $t("user.attendance_request.status") }}
              </p>
              <div v-if="showStatuses" class="leaves-filter-checkbox-list">
                <ion-checkbox
                  v-for="option in statusOptions"
                  :key="option.value"
                  :checked="selectedStatus === option.value"
                  :value="option.value"
                  @ionChange="setStatus($event)"
                >
                  {{ option.label }}
                </ion-checkbox>
              </div>
            </template>
          </div>
        </div>
      </ion-modal>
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

.leaves-filter-modal {
  &::part(content) {
    border-radius: 28px 28px 0 0;

    background: #1e2529;
  }

  &-content {
    padding: 16px;
  }

  &-close-button {
    --padding-top: 6px;
    --padding-bottom: 6px;
    --padding-start: 6px;
    --padding-end: 6px;
  }
}

.leaves-filter-checkbox-list-title {
  margin: 16px 0;
}

.leaves-filter-checkbox-list {
  display: flex;
  flex-direction: column;

  ion-checkbox {
    margin-top: 12px;
    padding: 8px 0;
  }
}
</style>
