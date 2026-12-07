<script setup>
/**
 * WI-005238 / HD Ticket 18863.
 *
 * The General Manager asked for a Digital Employee ID under Profile that can be
 * switched to and carries a QR code. Everything shown here is built server side from
 * the employee's Employee ID record, QR image included, so this component only
 * fetches and renders. It never derives identity data of its own.
 *
 * A card that has not been issued yet is still shown, marked, rather than hidden:
 * most employees have a record that is still in the request workflow, and hiding
 * those would leave them looking at a blank screen.
 */
import { onMounted, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { IonSpinner } from "@ionic/vue";

import profile from "@/api/profile";
import { useUserStore } from "@/store/user";
import useDisplayImage from "@/composable/useDisplayImage";

const { locale } = useI18n();
const userStore = useUserStore();
const { formatImageUrl } = useDisplayImage();

const state = reactive({
  loading: false,
  // "none" means the employee has no Employee ID record at all, which is a different
  // message from a request that failed.
  outcome: null,
});
const card = ref(null);

const load = async () => {
  if (state.loading) return;

  state.loading = true;
  state.outcome = null;
  card.value = null;

  try {
    const { data } = await profile.getDigitalEmployeeId({
      employee_id: userStore.user?.employee_id,
    });

    card.value = data?.data ?? null;
    if (!card.value) state.outcome = "none";
  } catch (error) {
    // 404 is the ordinary "no card yet" answer, not a failure worth alarming about.
    state.outcome = error?.data?.status_code === 404 ? "none" : "error";
    if (state.outcome === "error") console.error(error);
  } finally {
    state.loading = false;
  }
};

const localisedName = () =>
  (locale.value === "ar" && card.value?.employee_name_in_arabic) ||
  card.value?.employee_name ||
  "";

const localisedDesignation = () =>
  (locale.value === "ar" && card.value?.designation_in_arabic) ||
  card.value?.designation ||
  "";

// IonModal does not render its children until it is presented (@ionic/vue renders
// the slot only once isOpen is true), so mounting IS opening: this fetches when the
// sheet opens and refetches on each reopen, and costs nothing for an employee who
// never opens it. Do not move this to the parent's @willPresent: at that point Vue
// has not re-rendered yet, so a template ref to this component is still null.
onMounted(load);

// Exposed so the sheet can be refreshed without being reopened.
defineExpose({ load });
</script>

<template>
  <div class="digital-id">
    <div v-if="state.loading" class="digital-id-centred">
      <ion-spinner name="crescent" />
    </div>

    <div v-else-if="state.outcome" class="digital-id-centred body-medium">
      {{
        state.outcome === "none"
          ? $t("user.profile.digital_id.none")
          : $t("user.profile.digital_id.error")
      }}
    </div>

    <div v-else-if="card" class="digital-id-card">
      <div
        v-if="!card.is_issued"
        class="digital-id-pending body-small"
        data-test="not-issued"
      >
        {{ $t("user.profile.digital_id.not_issued") }}
      </div>

      <div class="digital-id-identity">
        <img
          class="digital-id-photo"
          :src="formatImageUrl(card.employee_image_link) || '/profile_picture.png'"
          :alt="localisedName()"
        />
        <div class="digital-id-names">
          <div class="digital-id-name title-medium">{{ localisedName() }}</div>
          <div class="digital-id-job body-small">{{ localisedDesignation() }}</div>
        </div>
      </div>

      <dl class="digital-id-facts body-small">
        <div class="digital-id-fact">
          <dt>{{ $t("user.profile.digital_id.employee_id") }}</dt>
          <dd>{{ card.employee_id }}</dd>
        </div>
        <div v-if="card.date_of_joining" class="digital-id-fact">
          <dt>{{ $t("user.profile.digital_id.joined") }}</dt>
          <dd>{{ card.date_of_joining }}</dd>
        </div>
        <div v-if="card.nationality" class="digital-id-fact">
          <dt>{{ $t("user.profile.digital_id.nationality") }}</dt>
          <dd>{{ card.nationality }}</dd>
        </div>
      </dl>

      <div v-if="card.qr_code_image_link" class="digital-id-qr">
        <img :src="card.qr_code_image_link" :alt="$t('user.profile.digital_id.title')" />
        <p class="digital-id-hint body-small">
          {{ $t("user.profile.digital_id.scan_hint") }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.digital-id-centred {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 12rem;
  text-align: center;
  padding: 1rem;
}

.digital-id-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
}

.digital-id-pending {
  background: var(--ion-color-warning, #f5c518);
  color: var(--ion-color-warning-contrast, #1f1f1f);
  border-radius: 0.5rem;
  padding: 0.625rem 0.75rem;
  text-align: center;
}

.digital-id-identity {
  display: flex;
  align-items: center;
  gap: 0.875rem;
}

.digital-id-photo {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.digital-id-names {
  min-width: 0;
}

.digital-id-name,
.digital-id-job {
  overflow-wrap: anywhere;
}

.digital-id-facts {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
}

.digital-id-fact {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.digital-id-fact dt {
  opacity: 0.7;
}

.digital-id-fact dd {
  margin: 0;
  text-align: end;
  overflow-wrap: anywhere;
}

/* The QR is scanned off the screen, so it needs size and a white quiet zone around
   it whatever theme the rest of the app is in. */
.digital-id-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.digital-id-qr img {
  width: 13rem;
  max-width: 70vw;
  height: auto;
  background: #ffffff;
  padding: 0.75rem;
  border-radius: 0.5rem;
}

.digital-id-hint {
  text-align: center;
  opacity: 0.7;
  margin: 0;
}
</style>
