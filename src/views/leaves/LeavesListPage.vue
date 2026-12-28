<script setup>
import {
  IonButton,
  IonContent,
  IonHeader,
  IonPage,
  IonText,
  IonSegment,
  IonSegmentButton,
  IonRow,
  IonLabel,
  IonModal,
  useIonRouter,
  onIonViewWillEnter,
  IonInput,
  IonCol,
  IonCheckbox,
  IonRefresher,
  IonRefresherContent,
  IonChip,
} from "@ionic/vue";
import PageHeader from "@/components/common/PageHeader.vue";
import { computed, nextTick, ref, shallowRef, watch } from "vue";

import IconPlus from "@/components/icon/Plus.vue";
import ArrowRight from "@/components/icon/ArrowRight.vue";
import IconCheck from "@/components/icon/Check.vue";
import IconClose from "@/components/icon/Close.vue";
import IconAccountClock from "@/components/icon/AccountClock.vue";
import IconVisibility from "@/components/icon/Visibility.vue";
import IconBlock from "@/components/icon/Block.vue";
import leave from "@/api/leave";
import { useUserStore } from "@/store/user.js";
import { useCustomToast } from "@/composable/toast.js";
import { LEAVE_STATUS } from "@/types/enums";
import { LEAVE_ICON, getLeaveStatusInfo, leaveStatusClass } from "@/utils/leaveStatus";
import { useI18n } from "vue-i18n";
import Datepicker from "@/components/base/Datepicker.vue";
import { useLangStore } from "@/store/lang.js";
import useDateHelper from "@/composable/useDateHelper";

const router = useIonRouter();
const userStore = useUserStore();
const { showErrorToast } = useCustomToast();
const { formatDate, dayjs } = useDateHelper();
const { t } = useI18n();

const LEAVE_RESPONSE_TYPE = {
  MY_LEAVE: "my_leaves",
  REPORTS_TO: "reports_to",
};

const showTypeLeaves = ref(LEAVE_RESPONSE_TYPE.MY_LEAVE);
const openFilter = ref(false);
const isOpenDatePicker = ref(false);
const langStore = useLangStore();

const leaveStatuses = [
  {
    label: t("user.leaves.card.status.approved"),
    value: `${LEAVE_STATUS.APPROVED}`,
  },
  {
    label: t("user.leaves.card.status.rejected"),
    value: `${LEAVE_STATUS.REJECTED}`,
  },
  {
    label: t("user.leaves.card.status.cancelled"),
    value: `${LEAVE_STATUS.CANCELLED}`,
  },
  {
    label: t("user.leaves.card.status.open"),
    value: `${LEAVE_STATUS.OPEN}`,
  },
];
const selectedLeaveStatus = ref("");
const showStatuses = shallowRef(true);
watch(selectedLeaveStatus, () => {
  showStatuses.value = false;
  nextTick(() => {
    showStatuses.value = true;
  });
});

const selectedLeaveType = ref("");
const showTypes = shallowRef(true);
watch(selectedLeaveType, () => {
  showTypes.value = false;
  nextTick(() => {
    showTypes.value = true;
  });
});
const leaveOptions = ref([]);
const fetchLeaveTypes = async () => {
  try {
    const { data } = await leave.types({
      employee_id: userStore.user?.employee_id,
    });

    leaveOptions.value = Object.keys(data.data) || [];
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

const myLeaves = ref([]);
const leavesReportsTo = ref([]);
const leaves = computed(() => {
  if (showTypeLeaves.value === LEAVE_RESPONSE_TYPE.MY_LEAVE) {
    return [...myLeaves.value];
  }

  return [...leavesReportsTo.value];
});
const formatDateToDisplay = (date, format = "DD-MM-YYYY") => {
  return dayjs(date, "YYYY-MM-DD").format(format);
};

const LEAVE_ICON_COMPONENTS = {
  [LEAVE_ICON.OPEN]: IconAccountClock,
  [LEAVE_ICON.PENDING]: IconVisibility,
  [LEAVE_ICON.APPROVED]: IconCheck,
  [LEAVE_ICON.REJECTED]: IconClose,
  [LEAVE_ICON.CANCELLED]: IconBlock,
};

const getStatusIcon = (state) => LEAVE_ICON_COMPONENTS[getLeaveStatusInfo(state).icon] || null;

// Translated label for a workflow state; falls back to the stored state text.
const getStatusLabel = (state) => {
  const { labelKey } = getLeaveStatusInfo(state);
  return labelKey ? t(`user.leaves.state.${labelKey}`) : state;
};

const getRespondLabel = (state) => {
  const { respondKey } = getLeaveStatusInfo(state);
  return respondKey ? t(`user.leaves.state.${respondKey}`) : "";
};

const triggerBack = () => {
  router.canGoBack() ? router.back() : router.push("/app/dashboard");
};

const changeType = (e) => {
  showTypeLeaves.value = e.detail.value;
};
const onDismiss = () => {
  openFilter.value = false;
  fetchLeaves();
};
const closeModal = (e) => {
  if (e.detail.breakpoint === 0) {
    openFilter.value = false;
  }
};

const resetFilters = () => {
  selectedLeaveType.value = "";
  selectedLeaveStatus.value = "";

  const today = new Date();
  const lastYear = new Date();
  lastYear.setFullYear(today.getFullYear() - 1);

  selectedDates.value = {
    start: formatDate(lastYear, 'DD-MM-YYYY'), 
    end: formatDate(today, 'DD-MM-YYYY')
  };

  fetchLeaves();
};

const setLeaveType = (event) => {
  if (event.detail.value === selectedLeaveType.value) {
    selectedLeaveType.value = "";
    return;
  }
  selectedLeaveType.value = event.detail.value;
};

const setLeaveStatus = (event) => {
  if (event.detail.value === selectedLeaveStatus.value) {
    selectedLeaveStatus.value = "";
    return;
  }
  selectedLeaveStatus.value = event.detail.value;
};

const selectedDates = ref({
  start: dayjs().subtract(1, 'year').toDate(),
  end: new Date(),
});

const isFromDatePickerOpen = shallowRef(false);
const isToDatePickerOpen = shallowRef(false);

// Cache TTL — skip API call if data is < 5 minutes old
const CACHE_TTL = 5 * 60 * 1000;

const fetchLeaves = async ({ isInitial, keepOnError } = {}) => {
  const fromDate = dayjs(selectedDates.value.start).format("YYYY-MM-DD");
  const toDate = dayjs(selectedDates.value.end).format("YYYY-MM-DD");
  const leaveType = selectedLeaveType.value;
  const leaveStatus = selectedLeaveStatus.value;

  const isCacheFresh = Date.now() - userStore.lastLeavesFetch < CACHE_TTL;
  const isRangeMatch = userStore.cachedLeavesFrom === fromDate && userStore.cachedLeavesTo === toDate;
  // Note: prefetchLeaves always uses empty strings for type/status.
  // We can add them to the store if we want to support caching filtered views,
  // but for now let's at least check they are empty if we're using prefetch.
  const isFilterMatch = (userStore.cachedLeavesType ?? '') === leaveType && (userStore.cachedLeavesStatus ?? '') === leaveStatus;

  // If cache is fresh and everything matches, use it and skip the network call entirely
  if (isInitial && userStore.cachedLeavesList && isCacheFresh && isRangeMatch && isFilterMatch) {
    myLeaves.value = userStore.cachedLeavesList.my_leaves || [];
    leavesReportsTo.value = userStore.cachedLeavesList.reports_to || [];
    return;
  }

  // Show cached data immediately while fetching fresh data in background
  // only if the range/filters match to avoid showing wrong data.
  if (isInitial && userStore.cachedLeavesList && isRangeMatch && isFilterMatch) {
    myLeaves.value = userStore.cachedLeavesList.my_leaves || [];
    leavesReportsTo.value = userStore.cachedLeavesList.reports_to || [];
  }

  try {
    const { data } = await leave.getLeavesList({
      employee_id: userStore.user?.employee_id,
      from_date: fromDate,
      to_date: toDate,
      leave_type: leaveType,
      status: leaveStatus,
    });

    myLeaves.value = data.data.my_leaves || [];
    leavesReportsTo.value = data.data.reports_to || [];

    // Update cache and its parameters on successful fetch
    userStore.cachedLeavesList = data.data;
    userStore.cachedLeavesFrom = fromDate;
    userStore.cachedLeavesTo = toDate;
    userStore.cachedLeavesType = leaveType;
    userStore.cachedLeavesStatus = leaveStatus;
    userStore.lastLeavesFetch = Date.now();
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
    // A pull to refresh that fails keeps the list the user already has.
    if (!keepOnError) {
      myLeaves.value = [];
      leavesReportsTo.value = [];
    }
  } finally {
    isOpenDatePicker.value = false;
  }
};

const leaveBalances = ref([]);
const fetchLeaveBalances = async () => {
  try {
    const { data } = await leave.balance({ employee_id: userStore.user?.employee_id });
    leaveBalances.value = Object.entries(data.data || {}).map(([type, balance]) => ({
      type,
      remaining: balance.remaining_leaves,
    }));
  } catch (error) {
    leaveBalances.value = [];
    // 404 means no allocation this period: the list shows no chips.
    if (error?.data?.status_code !== 404) {
      showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
    }
  }
};

onIonViewWillEnter(async () => {
  await Promise.all([fetchLeaves({ isInitial: true }), fetchLeaveTypes(), fetchLeaveBalances()]);
});

// Without isInitial the cache is skipped.
const handleRefresh = async (event) => {
  try {
    await fetchLeaves({ keepOnError: true });
  } finally {
    event.target.complete();
  }
};
</script>

<template>
  <ion-page>
    <ion-header class="ion-no-border">
      <PageHeader
        class="leaves-page-header"
        :title="$t('user.leaves.leaves')"
        show-filter-button
        @open-filters="openFilter = true"
        @click-back="triggerBack"
      />
    </ion-header>
    <ion-content class="ion-padding leaves-page">
      <ion-refresher slot="fixed" @ionRefresh="handleRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <div class="leaves-page-switcher-wrapper">
        <ion-segment
          class="leaves-page-switcher"
          :value="showTypeLeaves"
          @ionChange="changeType"
        >
          <ion-segment-button
            class="leaves-page-switcher-button"
            value="my_leaves"
          >
            <ion-label class="leaves-page-switcher-button-label">
              <IconCheck class="leaves-page-my-leaves-icon" />
              {{ $t("user.leaves.my_leaves") }}
            </ion-label>
          </ion-segment-button>
          <ion-segment-button
            class="leaves-page-switcher-button"
            value="reports_to"
          >
            <ion-label class="leaves-page-switcher-button-label"
              >{{ $t("user.leaves.reports_to") }}
            </ion-label>
          </ion-segment-button>
        </ion-segment>
      </div>

      <div
        v-if="showTypeLeaves === LEAVE_RESPONSE_TYPE.MY_LEAVE && leaveBalances.length"
        class="leaves-balance"
      >
        <p class="leaves-balance-title">
          {{ $t("user.leaves.balance_title") }}
        </p>
        <div class="leaves-balance-chips">
          <ion-chip
            v-for="balance in leaveBalances"
            :key="balance.type"
            class="leaves-balance-chip"
          >
            {{ balance.type }}: {{ balance.remaining }}
          </ion-chip>
        </div>
      </div>

      <div class="leaves-wrapper">
        <ion-row
          v-for="leave in leaves"
          :key="leave.name"
          @click="router.push(`/app/leave-application/${leave.name}`)"
          class="leaves ion-align-items-center ion-justify-content-between"
        >
          <ion-row class="leaves-content ion-align-items-center">
            <ion-col size="3">
              <div v-if="leave.workflow_state" class="leaves-icon-wrapper">
                <component
                  :is="getStatusIcon(leave.workflow_state)"
                  v-if="getStatusIcon(leave.workflow_state)"
                  class="leaves-icon"
                  :class="leaveStatusClass(leave.workflow_state)"
                />
                <p class="leaves-type">
                  {{
                    $t(
                      `user.leaves.card.type.${leave.leave_type.toLowerCase().replaceAll(" ", "_")}`,
                    )
                  }}
                </p>
              </div>
            </ion-col>
            <div class="leaves-content-wrapper">
              <p class="leaves-label-white">
                <span :class="leaveStatusClass(leave.workflow_state)">{{
                  getStatusLabel(leave.workflow_state)
                }}</span>
                - {{ leave.name }}
              </p>
              <p
                v-if="getRespondLabel(leave.workflow_state)"
                class="leaves-label-white leaves-status__Pending"
              >
                {{ getRespondLabel(leave.workflow_state) }}
              </p>
              <p class="leaves-label-white">
                <span class="leaves-label"
                  >{{ $t("user.leaves.card.from") }}:</span
                >
                {{ formatDateToDisplay(leave.from_date) }}
                <span class="leaves-label"
                  >{{ $t("user.leaves.card.to") }}:</span
                >
                {{ formatDateToDisplay(leave.to_date) }}
              </p>
              <p class="leaves-label-white">
                <span class="leaves-label"
                  >{{ $t("user.leaves.card.date_posted") }}:</span
                >
                {{ formatDateToDisplay(leave.posting_date, "DD MMM, YYYY") }}
              </p>
              <p
                v-if="
                  leave.leave_approver_name &&
                  showTypeLeaves === LEAVE_RESPONSE_TYPE.MY_LEAVE
                "
                class="leaves-label-white"
              >
                <span class="leaves-label"
                  >{{ $t("user.leaves.card.approver") }}:</span
                >
                {{ leave.leave_approver_name }}
              </p>
              <p
                v-if="showTypeLeaves === LEAVE_RESPONSE_TYPE.REPORTS_TO"
                class="leaves-label-white"
              >
                {{ leave.employee_name }}
              </p>
            </div>
          </ion-row>
          <ion-button fill="clear" class="leaves-redirect-button">
            <ArrowRight />
          </ion-button>
        </ion-row>
      </div>

      <ion-button class="leaves-add-button" @click="router.push('/app/leave-application/new')">
        <IconPlus />
        <ion-text>
          <p class="leaves-add-button-label">
            {{ $t("user.leaves.apply_leave") }}
          </p>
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
              <p>
                {{ $t("utils.filter") }}
              </p>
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
                :placeholder="$t('user.leaves.from_date')"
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
                :placeholder="$t('user.leaves.to_date')"
                readonly
                :value="formatDate(selectedDates.end, 'DD-MM-YYYY')"
                @ion-focus="isToDatePickerOpen = true"
              />
            </ion-col>
          </ion-row>
         <!-- From Date Picker -->
        <Datepicker
          :lang="langStore.lang"
          :is-open="isFromDatePickerOpen"
          v-model="selectedDates.start"
          @cancel="isFromDatePickerOpen = false"
          @ok="isFromDatePickerOpen = false"
        />
        <!-- To Date Picker -->
        <Datepicker
          :lang="langStore.lang"
          :is-open="isToDatePickerOpen"
          v-model="selectedDates.end"
          @cancel="isToDatePickerOpen = false"
          @ok="isToDatePickerOpen = false"
        />
          <div>
            <div>
              <p class="leaves-filter-checkbox-list-title">
                {{ $t("user.leaves.leave_type") }}
              </p>
              <ion-radio-group @ionChange="setLeaveType" :value="selectedLeaveType">
      <div v-if="showTypes" class="leaves-filter-list">
        <label
          v-for="leaveOption in leaveOptions"
          
          :key="leaveOption"
          class="leaves-filter-item"
        >
          {{ leaveOption }}
          <ion-radio :value="leaveOption"></ion-radio>
        </label>
      </div>
    </ion-radio-group>
              <p class="leaves-filter-checkbox-list-title">Status</p>
              <ion-radio-group @ionChange="setLeaveStatus" :value="selectedLeaveStatus">
      <div v-if="showStatuses" class="leaves-filter-list">
        <label
          v-for="leaveStatus in leaveStatuses"
          
          :key="leaveStatus.value"
          class="leaves-filter-item"
        >
          {{ leaveStatus.label }}
          <ion-radio :value="leaveStatus.value"></ion-radio>
        </label>
      </div>
    </ion-radio-group>
            </div>
          </div>
        </div>
      </ion-modal>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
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
    padding: 0 15px;
    background: #191c1d;
  }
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

.leaves-balance {
  margin-bottom: 12px;
}

.leaves-balance-title {
  margin: 0 0 4px;
  font-weight: 600;
}

.leaves-balance-chips {
  display: flex;
  flex-wrap: wrap;
}

.leaves-balance-chip {
  max-width: 100%;
  white-space: normal;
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

.leaves-filter-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.leaves-filter-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  cursor: pointer;
}

ion-radio {
  --color: white;
  --color-checked: white;
  --border-color: white;
  --border-color-checked: white;
}

</style>
