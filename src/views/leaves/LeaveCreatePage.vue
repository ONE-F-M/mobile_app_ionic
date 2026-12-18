<script setup>
import {
  IonContent,
  IonSelect,
  IonTextarea,
  IonPage,
  IonRow,
  IonSelectOption,
  IonButton,
  IonCol,
  useIonRouter,
  IonInput,
  onIonViewWillEnter,
  IonSpinner,
  IonItem,
  IonSearchbar,
  IonText,
  IonList,
  IonTitle,
  IonToolbar,
  IonModal,
  IonHeader,
  actionSheetController,
} from "@ionic/vue";
import { useI18n } from "vue-i18n";
import { Capacitor } from "@capacitor/core";
import { CameraSource } from "@capacitor/camera";
import { useFileAttachment } from "@/composable/useFileAttachment";
import PageHeader from "@/components/common/PageHeader.vue";

import { chevronDownOutline } from "ionicons/icons";
import Datepicker from "@/components/base/Datepicker.vue";
import { useLangStore } from "@/store/lang.js";
import { ref, reactive, computed, shallowRef, watch } from "vue";
import useDateHelper from "@/composable/useDateHelper";
import { useCustomToast } from "@/composable/toast.js";
import leave from "@/api/leave";
import { useUserStore } from "@/store/user.js";

const userStore = useUserStore();
const { showErrorToast } = useCustomToast();
const router = useIonRouter();
const langStore = useLangStore();
const { formatDate, dayjs } = useDateHelper();

const isLoading = ref(false);

const triggerBack = () => {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/app/leave-application");
  }
};

const selectedLeaveType = ref("");
watch(selectedLeaveType, () => {
  errors.leaveType = false;
  fetchLeaveBalance();
});
const selectedReason = ref("");
watch(selectedReason, () => {
  errors.reason = false;
});
const isAnnualLeave = computed(() => selectedLeaveType.value?.toLowerCase() === 'annual leave');
const isSickLeave = computed(() => selectedLeaveType.value?.toLowerCase() === 'sick leave');
const isRelieverRequired = computed(() => isAnnualLeave.value && !userStore.isShiftWorking);

const reliever_field_permission = ref(false);
const selectedReliever = ref("");
watch(selectedReliever, () => {
  errors.reliever = false;
  fetchReliever();
});

const leaveOptions = ref([]);
const relieverOptions = ref([]);
const requiredProofDocument = ref({});
const fetchLeaveTypes = async () => {
  try {
    const { data } = await leave.types({
      employee_id: userStore.user?.employee_id,
    });
    leaveOptions.value = Object.keys(data.data) || [];
    requiredProofDocument.value = data.data;
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

const fetchReliever = async () => {
  try {
    const datas = await leave.getEmployee_reliever_permission({employee_id: userStore.user?.employee_id});
    reliever_field_permission.value = datas.data.data
    if(reliever_field_permission.value){
        const { data } = await leave.getEmployeesList({});
        relieverOptions.value = data.data.map((employee) => ({
          key: employee.employee,
          value: `${employee.employee_name} | ${employee.employee_id} | ${employee.designation}`,
        }));
      }
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};

const searchQuery = ref("");
const filteredRelieverOptions = computed(() => {
  if (!searchQuery.value) return relieverOptions.value;
  return relieverOptions.value.filter((reliever) =>
    reliever.value.toLowerCase().includes(searchQuery.value.toLowerCase())
  );
});

const isModalOpen = ref(false);
const selectReliever = (reliever) => {
  selectedReliever.value = reliever.key;
  isModalOpen.value = false; 
  searchQuery.value = reliever.value;
};


const EMPTY_LEAVE_BALANCE = {
  expired_leaves: null,
  leave_type: "",
  leaves_pending_approval: null,
  leaves_taken: null,
  remaining_leaves: null,
  total_leaves: null,
};
const leaveBalance = ref({ ...EMPTY_LEAVE_BALANCE });
const fetchLeaveBalance = async () => {
  try {
    const { data } = await leave.balance({
      employee_id: userStore.user?.employee_id,
      leave_type: selectedLeaveType.value,
    });

    leaveBalance.value = { ...data.data };
  } catch (error) {
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  }
};
const clearLeaveBalance = () => {
  leaveBalance.value = { ...EMPTY_LEAVE_BALANCE };
};

const selectedDates = reactive({
  from_date: new Date(),
  to_date: null,
  resumption_date: null,
});
const selectedDateDifference = computed(() => {
  if (!selectedDates.from_date || !selectedDates.to_date) {
    return null;
  }

  const startDate = dayjs(selectedDates.from_date).startOf('day');
  const endDate = dayjs(selectedDates.to_date).startOf('day');

  return endDate.diff(startDate, "day") + 1; // Inclusive of end date
});

watch(() => selectedDates.resumption_date, (newResumptionDate) => {
  if (newResumptionDate) {
    selectedDates.to_date = dayjs(newResumptionDate).subtract(1, 'day').toDate();
    errors.resumption_date = false;
  } else {
    selectedDates.to_date = null;
  }
});

const formattedCurrentDate = formatDate(new Date(), "DD MMM, YYYY");

const isFromDatePickerOpen = shallowRef(false);
const isToDatePickerOpen = shallowRef(false);
const isResumptionDatePickerOpen = shallowRef(false);

const fileInput = ref();
const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
  });

const attachment = ref({
  name: null,
  base64: null,
});

const file = ref(null);
const onFileUpload = async (event) => {
  try {
    const uploadFile = event.target.files[0];

    attachment.value.base64 = await toBase64(uploadFile);
    attachment.value.name = uploadFile.name;

    errors.proofDocument = false;

    fileInput.value.value = null;
  } catch (e) {
    console.error(e);
    showErrorToast(t("utils.toast.upload_failed"));
  }
};

const { t } = useI18n();
const { pickPhoto } = useFileAttachment();

const pickProofPhoto = async (source) => {
  const photo = await pickPhoto("leave-proof", source);
  if (!photo) return;

  // Base64 without the "data:...;base64," prefix, like onFileUpload.
  attachment.value.base64 = photo.dataUrl.split(",")[1];
  attachment.value.name = photo.name;
  errors.proofDocument = false;
};

const onUploadClick = async () => {
  if (!Capacitor.isNativePlatform()) {
    fileInput.value?.click();
    return;
  }

  const sheet = await actionSheetController.create({
    buttons: [
      {
        text: t("user.leaves.create_leave.take_photo"),
        handler: () => {
          pickProofPhoto(CameraSource.Camera);
        },
      },
      {
        text: t("user.leaves.create_leave.choose_from_gallery"),
        handler: () => {
          pickProofPhoto(CameraSource.Photos);
        },
      },
      {
        text: t("user.leaves.create_leave.choose_file"),
        handler: () => {
          fileInput.value?.click();
        },
      },
      {
        text: t("user.leaves.create_leave.cancel"),
        role: "cancel",
      },
    ],
  });
  await sheet.present();
};

const errors = reactive({
  leaveType: false,
  fromDate: false,
  reason: false,
  proofDocument: false,
  reliever: false,
  resumption_date: false,
});
const validateForm = () => {
  errors.leaveType = !selectedLeaveType.value;
  errors.fromDate = !selectedDates.from_date;
  errors.resumption_date = !selectedDates.resumption_date;
  errors.reason = !selectedReason.value;
  errors.reliever = isRelieverRequired.value && !selectedReliever.value;

  // Validate Resumption Date is after From Date
  if (selectedDates.from_date && selectedDates.resumption_date) {
    const fromDate = dayjs(selectedDates.from_date).startOf('day');
    const resumptionDate = dayjs(selectedDates.resumption_date).startOf('day');
    errors.resumptionDateInvalid = resumptionDate.isBefore(fromDate.add(1, 'day'));
  } else {
    errors.resumptionDateInvalid = false;
  }

  if (!requiredProofDocument.value[selectedLeaveType.value]) {
    errors.proofDocument = false;
  } else {
    errors.proofDocument = !attachment.value.base64;
  }

  return (
    !errors.leaveType &&
    !errors.fromDate &&
    !errors.resumption_date &&
    !errors.resumptionDateInvalid &&
    !errors.reason &&
    !errors.proofDocument &&
    !errors.reliever
  );
};
const clearForm = () => {
  selectedLeaveType.value = "";
  selectedDates.from_date = new Date();
  selectedDates.to_date = null;
  selectedDates.resumption_date = null;
  selectedReason.value = "";
  attachment.value.name = null;
  attachment.value.base64 = null;
  file.value = null;
  selectedReliever.value=""
};
const onSubmit = async () => {
  const isValidForm = validateForm();

  if (!isValidForm) {
    return;
  }

  isLoading.value = true;

  if (leaveBalance.value.remaining_leaves - selectedDateDifference.value < 0) {
    return showErrorToast(t("utils.toast.not_enough_leaves"));
  }

  try {
    const data = {
      employee_id: userStore.user?.employee_id,
      from_date: dayjs(selectedDates.from_date).format("YYYY-MM-DD"),
      leave_type: selectedLeaveType.value,
      reliever : selectedReliever.value,

      reason: selectedReason.value,
      to_date: dayjs(selectedDates.to_date).format("YYYY-MM-DD"),
      resumption_date: dayjs(selectedDates.resumption_date).format("YYYY-MM-DD"),
    };

    if (requiredProofDocument.value[selectedLeaveType.value]) {
      data.proof_document = JSON.stringify({
        attachment_name: attachment.value.name,
        attachment: attachment.value.base64,
      });
    }

    await leave.createLeave(data);

    await userStore.prefetchLeaves(userStore.user?.employee_id);
    clearForm();
    triggerBack();
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

onIonViewWillEnter(async () => {
  clearForm();
  clearLeaveBalance();
  await fetchLeaveTypes();
  await fetchReliever();
});
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        :title="$t('user.leaves.new_leave_application')"
        class="leaves-page-header"
        @click-back="triggerBack"
      />

      <div class="leaves-create">
        <p class="leaves-create-label leaves-create-label__required">
          {{ $t("user.leaves.create_leave.type") }}
        </p>
        <ion-select
          v-model="selectedLeaveType"
          :placeholder="$t('user.leaves.select_leave_type')"
          interface="action-sheet"
          :interface-options="{
            buttons: [],
            cssClass: 'ion-select__hidden-cancel',
          }"
          class="ion-select__hidden-cancel"
          :class="{
            'ion-touched ion-invalid': errors.leaveType,
          }"
          :toggleIcon="chevronDownOutline"
          fill="outline"
        >
          <ion-select-option
            v-for="leaveOption in leaveOptions"
            :key="leaveOption"
            :value="leaveOption"
          >
            {{ leaveOption }}
          </ion-select-option>
        </ion-select>
        <span
          class="leaves-create-label-required leaves-create-label__required"
          :class="{
            'text-danger leaves-create-label__required-danger':
              errors.leaveType,
          }"
        >
          {{ $t("utils.required") }}
        </span>

        <div v-if="leaveBalance.leave_type" class="ion-margin-top">
          <p class="leaves-create-label">
            {{ $t("user.leaves.create_leave.details") }}
          </p>
          <div class="leaves-create-detail-card">
            <ion-row
              class="leaves-create-detail-card-total-leaves leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.leaves.create_leave.total_leaves") }}</p>
              <span>{{ leaveBalance.total_leaves }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.leaves.create_leave.expired_leaves") }}</p>
              <span>{{ leaveBalance.expired_leaves }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.leaves.create_leave.pending_leaves") }}</p>
              <span>{{ leaveBalance.leaves_pending_approval }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.leaves.create_leave.leaves_taken") }}</p>
              <span>{{ leaveBalance.leaves_taken }}</span>
            </ion-row>
            <ion-row
              class="leaves-create-detail-card-available-leaves leaves-create-detail-card-stats ion-align-items-center ion-justify-content-between"
            >
              <p>{{ $t("user.leaves.create_leave.available_leaves") }}</p>
              <span>{{ leaveBalance.remaining_leaves }}</span>
            </ion-row>
          </div>
        </div>

        <ion-row class="ion-margin-top">
          <ion-col size="6">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.leaves.from_date") }}
            </p>
           <!-- From Date Input -->
            <ion-input
              fill="outline"
              :placeholder="$t('user.leaves.from_date')"
              readonly
              :class="{ 'ion-touched ion-invalid': errors.fromDate }"
              :value="formatDate(selectedDates.from_date, 'DD-MM-YYYY')"
              @ion-focus="isFromDatePickerOpen = true"
            />
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{
                'text-danger leaves-create-label__required-danger':
                  errors.fromDate,
              }"
            >
              {{ $t("utils.required") }}
            </span>
          </ion-col>
          <ion-col size="6" v-if="selectedDates.resumption_date">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.leaves.to_date") }}
            </p>
          <ion-input
            fill="outline"
            :placeholder="$t('user.leaves.to_date')"
            readonly
            :value="selectedDates.to_date ? formatDate(selectedDates.to_date, 'DD-MM-YYYY') : ''"
          />
            <span
              class="leaves-create-label-required leaves-create-label__required"
            >
              {{ $t("utils.required") }}
            </span>
          </ion-col>
        </ion-row>

        <ion-row class="ion-margin-top">
          <ion-col size="12">
            <p class="leaves-create-label leaves-create-label__required">
              {{ $t("user.leaves.create_leave.resumption_date") }}
            </p>
            <ion-text color="danger" v-if="errors.resumptionDateInvalid">
               Resumption Date must be at least one day after From Date.
            </ion-text>
            <ion-input
              fill="outline"
              :placeholder="$t('user.leaves.create_leave.resumption_date')"
              readonly
              :class="{ 'ion-touched ion-invalid': errors.resumption_date }"
              :value="selectedDates.resumption_date ? formatDate(selectedDates.resumption_date, 'DD-MM-YYYY') : ''"
              @ion-focus="isResumptionDatePickerOpen = true"
            />
            <span
              class="leaves-create-label-required leaves-create-label__required"
              :class="{
                'text-danger leaves-create-label__required-danger':
                  errors.resumption_date,
              }"
            >
              {{ $t("utils.required") }}
            </span>
          </ion-col>
        </ion-row>
        <!-- From Date Picker -->
        <Datepicker
          :lang="langStore.lang"
          :is-open="isFromDatePickerOpen"
          v-model="selectedDates.from_date"
          @cancel="isFromDatePickerOpen = false"
          @ok="isFromDatePickerOpen = false"
        />
        <!-- Resumption Date Picker -->
        <Datepicker
          :lang="langStore.lang"
          :is-open="isResumptionDatePickerOpen"
          v-model="selectedDates.resumption_date"
          @cancel="isResumptionDatePickerOpen = false"
          @ok="isResumptionDatePickerOpen = false"
        />
        <div class="ion-margin-top">
          <p class="leaves-create-label leaves-create-label__required">
            {{ $t("user.leaves.detail.reason") }}
          </p>
          <ion-textarea
            v-model="selectedReason"
            :class="{
              'ion-touched ion-invalid': errors.reason,
            }"
            fill="outline"
            rows="6"
            :placeholder="$t('user.leaves.enter_reason')"
          />
          <span
            class="leaves-create-label-required leaves-create-label__required"
            :class="{
              'text-danger leaves-create-label__required-danger': errors.reason,
            }"
          >
            {{ $t("utils.required") }}
          </span>
        </div>

        <ion-row class="ion-margin-top" v-if="reliever_field_permission && !isSickLeave">
          <p class="leaves-create-label" :class="{'leaves-create-label__required': isRelieverRequired}" style="margin:12px 0 8px">
            {{ $t("user.leaves.create_leave.reliever") }}:
          </p>
          <ion-searchbar
            class="leaves-create-label__required"
            v-model="searchQuery"
            @click="isModalOpen = true"
            debounce="300"
            :placeholder="$t('user.leaves.select_reliever')"
          />
          
          <ion-modal :is-open="isModalOpen" @did-dismiss="isModalOpen = false">
              <ion-header>
                <ion-toolbar>
                  <ion-title>Select Reliever</ion-title>
                </ion-toolbar>
              </ion-header>
              <ion-content>
                <ion-searchbar
                  v-model="searchQuery"
                  debounce="300"
                  placeholder="Search relievers"
                />
                <ion-list class="scrollable-list">
                  <ion-item
                    v-for="reliever in filteredRelieverOptions"
                    :key="reliever.key"
                    @click="selectReliever(reliever)"
                  >
                    {{ reliever.value }}
                  </ion-item>
                </ion-list>
              </ion-content>
            </ion-modal>
            <span
              v-if="isRelieverRequired"
              class="leaves-create-label-required leaves-create-label__required"
              :class="{
                'text-danger leaves-create-label__required-danger':
                  errors.reliever,
              }"
            >
              {{ $t("utils.required") }}</span>
        </ion-row>

        <div
          v-if="requiredProofDocument[selectedLeaveType]"
          class="ion-margin-top"
        >
          <p
            class="leaves-create-label leaves-create-label__required"
            :class="{
              'text-danger leaves-create-label__required-danger':
                errors.proofDocument,
            }"
          >
            {{ $t("user.leaves.create_leave.proof_document") }}
          </p>
          <span
            v-if="attachment.name"
            class="title-medium leaves-create-proof-document-name"
          >
            {{ attachment.name }}
          </span>
          <ion-button
            shape="round"
            class="leaves-create-upload-button"
            expand="block"
            @click="onUploadClick"
          >
            {{ $t("user.leaves.create_leave.upload_proof_document") }}
          </ion-button>
          <input
            ref="fileInput"
            class="ion-hide"
            type="file"
            @change="onFileUpload"
          />
        </div>

        <div class="ion-margin-top leaves-create-summary-card">
          <div>
            <p class="leaves-create-summary-card-label">
              {{ $t("user.leaves.create_leave.posting_date") }}
            </p>
            <span class="leaves-create-summary-card-value">{{
              formattedCurrentDate
            }}</span>
          </div>

          <div
            v-if="typeof selectedDateDifference === 'number'"
            class="leaves-create-summary-card-value-wrapper"
          >
            <p class="leaves-create-summary-card-label">
              {{ $t("user.leaves.create_leave.total_leaves_days") }}
            </p>
            <span class="leaves-create-summary-card-value">{{
              selectedDateDifference
            }}</span>
          </div>
        </div>

        <ion-button
          shape="round"
          class="ion-margin-top"
          expand="block"
          @click="onSubmit"
        >
          <ion-spinner v-if="isLoading" name="crescent"></ion-spinner>
          <span v-else>
            {{ $t("user.leaves.create_leave.save_leaves_application") }}
          </span>
        </ion-button>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped lang="scss">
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

      font-size: 1rem;
      line-height: 1.5rem;
      color: #8b9298;
    }

    &-total-leaves {
      color: #c0c7cd;
    }

    &-available-leaves {
      color: #76d1ff;
    }
  }

  &-proof-document {
    &-name {
      color: #e0e3e3;
    }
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

  &-upload-button {
    --background: #004c69;
    --color: #c1e8ff;
  }
}
.scrollable-list {
  max-height: 70vh; /* Limits the height of the list */
  overflow-y: auto; /* Adds scrolling if the list exceeds the max height */
}

@media (max-width: 767px) {
  .scrollable-list {
    max-height: 50vh; /* Further limit the height for smaller screens */
  }
}
</style>
