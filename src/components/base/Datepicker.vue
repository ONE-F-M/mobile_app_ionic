<script setup>
import { computed } from "vue";
import { IonButton, IonModal, IonRow } from "@ionic/vue";
import useDateHelper from "@/composable/useDateHelper";
// OPTIMIZATION: Import v-calendar locally instead of globally.
// This defers the ~80 KB v-calendar bundle to only load when
// a page with a date picker is actually visited.
import { DatePicker as VDatePicker } from "v-calendar";
import "v-calendar/style.css";

const { formatDate } = useDateHelper();

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  modelValue: {
    type: [Date, Object],
    default: () => new Date(),
  },
  lang: {
    type: String,
    required: true,
  },
  minDate: {
    type: [Date, String],
    default: null,
  },
  range: {
    type: Boolean,
    default: false,
  },
});
const emit = defineEmits(["update:model-value", "cancel", "ok"]);

const selectedDate = computed({
  get() {
    return props.modelValue;
  },
  set(value) {
    emit("update:model-value", value);
  },
});
</script>

<template>
  <ion-modal
    class="datepicker-modal"
    :is-open="isOpen"
    @did-dismiss="emit('cancel')"
  >
    <ion-row
      class="datepicker-wrapper ion-align-items-center ion-justify-content-center"
    >
      <div class="datepicker-card">
        <div class="datepicker-card-header-wrapper">
          <div class="datepicker-card-title">
            {{ $t("utils.select_date") }}
          </div>
          <ion-row class="ion-justify-content-between ion-align-items-center">
            <h3 v-if="range" class="datepicker-card-header">
              {{ formatDate(selectedDate?.start, "ddd, MMM D") }} -
              {{ formatDate(selectedDate?.end, "ddd, MMM D") }}
            </h3>
            <h3 v-else class="datepicker-card-header">
              {{ formatDate(selectedDate, "ddd, MMM D") }}
            </h3>
            <!--                <ion-button class="ckeckin-datepicker-edit-button" fill="clear">-->
            <!--                  <IconEdit />-->
            <!--                </ion-button>-->
          </ion-row>
        </div>
        <VDatePicker
          v-model="selectedDate"
          class="datepicker-range"
          :locale="lang"
          mode="date"
          :is-range="range"
          is-required
          :min-date="minDate"
          expanded
          title-position="left"
        />
        <ion-row class="ion-justify-content-end datepicker-card-footer-wrapper">
          <ion-button fill="clear" @click="emit('cancel')">
            {{ $t("utils.cancel") }}
          </ion-button>
          <ion-button
            fill="clear"
            :disabled="!selectedDate"
            @click="emit('ok')"
          >
            {{ $t("utils.ok") }}
          </ion-button>
        </ion-row>
      </div>
    </ion-row>
  </ion-modal>
</template>

<style scoped lang="scss">
@use "../../theme/datepicker.scss";
</style>
