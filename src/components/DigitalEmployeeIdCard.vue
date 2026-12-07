<script setup>
/**
 * WI-005238 / HD Ticket 18863.
 *
 * The Digital Employee ID QR, shown inline on the Profile screen. Everything is
 * built server side from the employee's Employee ID record, QR image included, so
 * this component fetches and renders and derives no identity data of its own.
 *
 * The employee's name and id are already shown at the top of the Profile screen,
 * so the card deliberately carries only the QR and one line beneath it: the scan
 * hint normally, or the warning when the card has not been issued yet.
 */
import { onMounted, reactive, ref } from "vue";
import { IonSpinner } from "@ionic/vue";

import profile from "@/api/profile";
import { useUserStore } from "@/store/user";

const userStore = useUserStore();

const state = reactive({
  loading: false,
  // "none" means the employee has no Employee ID record at all, which is a
  // different message from a request that failed.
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

onMounted(load);

// Exposed so the card can be refreshed without remounting the Profile screen.
defineExpose({ load });
</script>

<template>
  <div class="digital-id">
    <div v-if="state.loading" class="digital-id-centred">
      <ion-spinner name="crescent" />
    </div>

    <div v-else-if="state.outcome" class="digital-id-centred body-small">
      {{
        state.outcome === "none"
          ? $t("user.profile.digital_id.none")
          : $t("user.profile.digital_id.error")
      }}
    </div>

    <div v-else-if="card && card.qr_code_image_link" class="digital-id-qr">
      <img
        :src="card.qr_code_image_link"
        :alt="$t('user.profile.digital_id.title')"
      />

      <p
        class="digital-id-caption body-small"
        :class="{ 'digital-id-pending': !card.is_issued }"
        :data-test="card.is_issued ? 'scan-hint' : 'not-issued'"
      >
        {{
          card.is_issued
            ? $t("user.profile.digital_id.scan_hint")
            : $t("user.profile.digital_id.not_issued")
        }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.digital-id-centred {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 6rem;
  text-align: center;
  padding: 0 1rem;
  opacity: 0.7;
}

.digital-id-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  padding: 0.5rem 1rem 1rem;
}

/* The QR is scanned off the screen, so it needs a white quiet zone around it
   whatever theme the rest of the app is in. */
.digital-id-qr img {
  width: 11rem;
  max-width: 60vw;
  height: auto;
  background: #ffffff;
  padding: 0.75rem;
  border-radius: 0.5rem;
}

.digital-id-caption {
  text-align: center;
  margin: 0;
  max-width: 22rem;
  opacity: 0.7;
}

/* Worded and coloured so an unissued card cannot be mistaken for proof of identity. */
.digital-id-pending {
  color: var(--ion-color-warning, #f5c518);
  opacity: 1;
}
</style>
