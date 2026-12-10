<template>
  <ion-page>
    <ion-content class="ion-padding leaves-page">
      <PageHeader
        :title="$t('resignation.extension.title', 'Extend / Reduce Resignation')"
        class="leaves-page-header"
        @click-back="triggerBack"
      />

      <div v-if="resignationStore.loading" class="ion-text-center ion-padding loading-container">
        <ion-spinner name="crescent"></ion-spinner>
      </div>

      <template v-else>
        <ResignationTracker 
          :resignation="resignationStore.activeResignation" 
          :description="$t('resignation.extension.tracker_description', 'You are requesting to adjust the relieving date of the following active resignation:')"
        />

      <div v-if="resignationStore.activeResignation" class="leaves-create" :class="{'with-margin': resignationStore.activeResignation}">
        <ion-row class="form-row">
          <ion-col size="12">
            <BilingualText tag="p" class="leaves-create-label" tKey="resignation.employee_id" fallback="Employee ID" />
            <ion-input
              fill="outline"
              readonly
              :value="userStore.user?.employee_id"
            />
          </ion-col>

          <ion-col size="12" class="ion-margin-bottom">
            <BilingualText tag="p" class="leaves-create-label" tKey="resignation.current_relieving_date" fallback="Current Relieving Date (View Only)" />
            <ion-input
              fill="outline"
              readonly
              :value="resignationStore.activeResignation?.relieving_date"
              class="readonly-input"
            ></ion-input>
          </ion-col>

          <ion-col
            size="12"
            class="ion-margin-bottom"
          >
            <BilingualText
              tag="p"
              class="leaves-create-label leaves-create-label__required"
              tKey="resignation.extension.request_type"
              fallback="Request Type"
            />
            <ion-segment
              v-model="adjustmentType"
              class="request-type-segment"
            >
              <ion-segment-button value="Extension">
                <BilingualText
                  tag="span"
                  tKey="resignation.extension.type_extension"
                  fallback="Extension (later date)"
                />
              </ion-segment-button>
              <ion-segment-button value="Reduction">
                <BilingualText
                  tag="span"
                  tKey="resignation.extension.type_reduction"
                  fallback="Reduction (earlier date)"
                />
              </ion-segment-button>
            </ion-segment>
          </ion-col>

          <ion-col size="12">
            <BilingualText
              tag="p"
              class="leaves-create-label leaves-create-label__required"
              :class="{ 'text-danger': errors.extendedDate }"
              tKey="resignation.extended_relieving_date"
              fallback="New Relieving Date (Extension / Reduction)"
            />
            <div id="open-extended-modal" class="date-selector">
              <ion-input fill="outline" readonly :value="formattedExtendedDate || $t('resignation.click_to_select', 'Click to select date')" class="readonly-input">
                <ion-icon slot="start" :icon="calendarOutline"></ion-icon>
              </ion-input>
            </div>
            <ion-popover trigger="open-extended-modal" :keep-contents-mounted="true" class="custom-calendar-popover">
              <ion-datetime presentation="date" v-model="extendedDate" :min="minDate" class="brighter-calendar" color="primary" show-default-buttons="true"></ion-datetime>
            </ion-popover>
          </ion-col>
        </ion-row>

        <ion-row class="form-row">
          <ion-col size="12">
            <BilingualText
              tag="p"
              class="leaves-create-label leaves-create-label__required"
              :class="{ 'text-danger': errors.supervisor }"
              :tKey="supervisorLabelKey"
              :fallback="supervisorLabelFallback"
            />
            <ion-input
              :placeholder="$t('resignation.fetching_supervisor', 'Fetching assigned supervisor...')"
              fill="outline"
              readonly
              :value="supervisorSearch"
            ></ion-input>
          </ion-col>
        </ion-row>

        <ion-row class="form-row">
          <ion-col size="12">
            <BilingualText
              tag="p"
              class="leaves-create-label leaves-create-label__required"
              :class="{ 'text-danger': errors.reason }"
              tKey="resignation.extension.reason"
              fallback="Reason for Date Change"
            />
            <ion-input
              :placeholder="$t('resignation.detailed_reason', 'Detailed reason...')"
              fill="outline"
              v-model="reason"
            ></ion-input>
          </ion-col>
        </ion-row>

        <ion-row class="form-row">
          <ion-col size="12">
            <BilingualText
              tag="p"
              class="leaves-create-label leaves-create-label__required"
              :class="{ 'text-danger': errors.proofDocument }"
              tKey="resignation.extension.proof"
              fallback="New Signed Letter/Proof (Required)"
            />
            <img v-if="extensionFile.attachment.value.base64" :src="extensionFile.attachment.value.base64" class="proof-photo-preview" alt="" />

            <div class="upload-container">
              <ion-button fill="outline" color="primary" @click="extensionFile.takePhoto" class="upload-btn">
                <ion-icon slot="start" :icon="attachOutline"></ion-icon>
                <BilingualText tag="span" tKey="resignation.attach_document" fallback="Take Photo" />
              </ion-button>
            </div>
          </ion-col>
        </ion-row>

        <div class="form-row">
            <BilingualText tag="p" class="legal-notice" tKey="resignation.extension.legal_notice" fallback="By clicking submit, you are officially registering an intent to adjust the relieving date for any active resignation applications on file." />
        </div>

        <ion-button
          shape="round"
          class="submit-btn"
          expand="block"
          @click="onSubmit"
          :disabled="isLoading || supervisorLoading"
        >
          <ion-spinner v-if="isLoading" name="crescent"></ion-spinner>
          <BilingualText v-else tag="span" tKey="resignation.extension.submit" fallback="Submit Date Adjustment" />
        </ion-button>
      </div>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup>
import {
  IonContent,
  IonPage,
  IonButton,
  useIonRouter,
  IonInput,
  IonSpinner,
  IonRow,
  IonPopover,
  IonDatetime,
  IonIcon,
  IonCol,
  IonSegment,
  IonSegmentButton,
  onIonViewWillEnter,
} from "@ionic/vue";
import PageHeader from "@/components/common/PageHeader.vue";
import ResignationTracker from "@/components/resignation/ResignationTracker.vue";
import BilingualText from "@/components/base/BilingualText.vue";
import { ref, reactive, computed } from "vue";
import { calendarOutline, attachOutline } from "ionicons/icons";
import useDateHelper from "@/composable/useDateHelper";
import { useCustomToast } from "@/composable/toast.js";
import resignation from "@/api/resignation";
import { useUserStore } from "@/store/user.js";
import { useResignationStore } from "@/store/resignation.ts";
import { useFileAttachment } from "@/composable/useFileAttachment.ts";
import { useNoticePeriod } from "@/composable/useNoticePeriod";
import { useConfirmAlert } from "@/composable/useConfirmAlert.ts";
import { useI18n } from 'vue-i18n';
import { useSecondaryLanguage } from "@/composable/useSecondaryLanguage";

const userStore = useUserStore();
const resignationStore = useResignationStore();
const { t } = useI18n();
const { bilingual, bilingualInline } = useSecondaryLanguage();
const { showAcknowledge } = useConfirmAlert();
const { showErrorToast } = useCustomToast();
const { checkNoticePeriod } = useNoticePeriod();
const router = useIonRouter();

const isLoading = ref(false);
const supervisorLoading = ref(false);

const triggerBack = () => {
  router.canGoBack() ? router.back() : router.push("/app/employee-resignation");
};

const extensionFile = useFileAttachment();

const reason = ref("");
const adjustmentType = ref("Extension");

const { dayjs } = useDateHelper();
const minDate = new Date().toISOString().split('T')[0];
const extendedDate = ref(new Date().toISOString().split('T')[0]);
const formattedExtendedDate = computed(() => {
  if (!extendedDate.value) return "";
  return dayjs(extendedDate.value, "YYYY-MM-DD").format("DD-MM-YYYY");
});

const errors = reactive({
  supervisor: false,
  reason: false,
  proofDocument: false,
  extendedDate: false,
});
const selectedSupervisor = ref("");
const supervisorSearch = ref("");
const isLineManager = ref(false);
const supervisorLabelKey = computed(() =>
  isLineManager.value ? 'resignation.line_manager_name' : 'resignation.supervisor_name'
);
const supervisorLabelFallback = computed(() =>
  isLineManager.value ? 'Line Manager Name' : 'Supervisor Name'
);

const fetchSupervisor = async (empId) => {
  supervisorLoading.value = true;
  try {
    if (!empId) return;
    const res = await resignation.getEmployeeSupervisor(empId);
    const superData = res.data?.message || {};
    // Corporate hires have no Operations Manager step -- their "Supervisor"
    // is really their Line Manager (matches the ERP desk's own relabeling).
    isLineManager.value = !superData.shift_working;
    if (superData.user_id) {
      selectedSupervisor.value = superData.user_id;
      supervisorSearch.value = superData.full_name;
    }
  } catch (error) {
    console.error("Failed to load supervisor", error);
  } finally {
    supervisorLoading.value = false;
  }
};

const clearForm = () => {
  extensionFile.clearAttachment();
  selectedSupervisor.value = "";
  isLineManager.value = false;
  reason.value = "";
  adjustmentType.value = "Extension";
  extendedDate.value = new Date().toISOString().split('T')[0];
};

const validateForm = () => {
  errors.supervisor = !selectedSupervisor.value;
  errors.reason = !reason.value;
  errors.proofDocument = !extensionFile.attachment.value.base64;
  errors.extendedDate = !extendedDate.value;
  return !errors.supervisor && !errors.reason && !errors.proofDocument && !errors.extendedDate;
};

const submitData = async () => {
  isLoading.value = true;
  try {
    const data = {
      employee_id: userStore.user?.employee_id,
      supervisor: selectedSupervisor.value,
      reason: reason.value,
      extended_date: extendedDate.value,
      adjustment_type: adjustmentType.value,
      resignation_id: resignationStore.activeResignation?.name,
      attachment: {
        attachment_name: extensionFile.attachment.value.name,
        attachment: extensionFile.attachment.value.base64,
      },
    };
    await resignation.extendResignation(data);
    
    await showAcknowledge(
      bilingual(t('resignation.extension_success_title', 'Extension Submitted'), 'resignation.extension_success_title'),
      bilingual(t('resignation.extension_success_msg', 'Resignation extension has been submitted successfully.'), 'resignation.extension_success_msg'),
      bilingualInline(t('resignation.acknowledge', 'Acknowledge'), 'resignation.acknowledge')
    );
    clearForm();
    triggerBack();
    
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error || error?.message, error?.data?.status_code);
  } finally {
    isLoading.value = false;
  }
};

const onSubmit = async () => {
  if (!validateForm()) return;

  const activeResig = resignationStore.activeResignation;
  if (activeResig && activeResig.resignation_initiation_date) {
    let isPeriodValid;
    try {
      isPeriodValid = await checkNoticePeriod(
        resignationStore.activeResignation.resignation_initiation_date,
        extendedDate.value
      );
    } catch (error) {
      console.error("Notice period check failed:", error);
      showErrorToast(null, error?.message);
      return;
    }
    if (!isPeriodValid) {
      isLoading.value = false;
      return;
    }
  }
  submitData();
};

onIonViewWillEnter(async () => {
  clearForm();
  if (userStore.user?.employee_id && userStore.token) {
    await resignationStore.fetchActiveResignation();
    await fetchSupervisor(userStore.user.employee_id);
  }
});
</script>

<style scoped lang="scss">
.request-type-segment {
  margin-block-start: 4px;
}

.leaves-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 0;
  --padding-end: 0;

  &-header {
    position: sticky;
    top: 0;
    padding-inline: 15px;
    z-index: 5;
    background: #191c1d;
  }
}

.leaves-create {
  padding-inline: 16px;

  &.with-margin {
    margin-block-start: 16px;
  }

  .form-row {
    position: relative;
    margin-block-start: 16px;
  }

  &-label {
    color: var(--ion-color-step-600, #c0c7cd);
    font-size: 0.875rem;
    line-height: 1.25rem;
    margin-block: 0 8px;

    &__required {
      &:after {
        content: " *";
        color: #ffb4a9;
      }
    }
  }

  .readonly-input {
    pointer-events: none;
    opacity: 0.7;
  }

  .date-selector {
    cursor: pointer;
    width: 100%;
  }

  .proof-photo-preview {
    display: block;
    width: 100%;
    max-height: 220px;
    object-fit: cover;
    border-radius: 12px;
    margin-block-start: 8px;
  }

  .upload-container {
    display: flex;
    justify-content: flex-start;
    margin-block-start: 5px;
  }

  .upload-btn {
    text-transform: none;
    --border-radius: 8px;
  }

  .legal-notice {
    color: var(--ion-color-step-600, #c0c7cd);
    font-size: 14px;
  }

  .submit-btn {
    margin-block-start: 16px;
  }
}

.loading-container {
  margin-block-start: 50px;
}

ion-popover.custom-calendar-popover {
  --background: #2a2d32;
  --box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  --border-radius: 12px;
  --width: min(340px, 92vw);
}

ion-datetime.brighter-calendar {
  --background: #2a2d32;
  --background-rgb: 42, 45, 50;
  --title-color: #ffffff;
  --color: #ffffff;
  --wheel-fade-background-rgb: 42, 45, 50;
  --wheel-highlight-background: rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}
</style>
