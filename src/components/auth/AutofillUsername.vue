<script setup>
defineProps({ username: { type: String, default: "" } });
</script>

<template>
  <input
    class="autofill-username"
    type="text"
    name="username"
    autocomplete="username"
    :value="username"
    readonly
    tabindex="-1"
    aria-hidden="true"
  />
</template>

<style scoped>
.autofill-username {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
}
</style>
