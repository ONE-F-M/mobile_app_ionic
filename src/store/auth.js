import { defineStore } from "pinia";
import { authStorage } from "@/utils/authStorage";

export const useAuthStore = defineStore("auth", {
  state: () => {
    return {
      userName: null,
      employeeId: null,
      employeeIdentificator: null,
      userId: null,
      tempId: null,
      isRegistered: false,
      passwordToken: null,
      verificationMethod: null,
      fcmToken: null,
      lastEmployeeId: null,
    };
  },
  // The last ID lives under its own key: logout wipes the "auth" key, and the
  // ID has to survive that so the Employee ID screen can prefill it.
  persist: [
    { storage: authStorage, omit: ["lastEmployeeId"] },
    { key: "lastEmployeeId", storage: authStorage, pick: ["lastEmployeeId"] },
  ],
  actions: {
    setUserName(userName) {
      this.userName = userName;
    },

    setEmployeeId(id) {
      this.employeeId = id;
    },

    setEmployeeIdentificator(id) {
      this.employeeIdentificator = id;
    },

    setRegistered(status) {
      this.isRegistered = status;
    },

    setUserId(id) {
      this.userId = id;
    },

    setTempId(id) {
      this.tempId = id;
    },

    setFcmToken(token) {
      this.fcmToken = token;
    },

    setVerificationMethod(method) {
      this.verificationMethod = method;
    },

    setLastEmployeeId(id) {
      this.lastEmployeeId = id;
    },

    clearLastEmployeeId() {
      this.lastEmployeeId = null;
    },

    setPasswordCode(code) {
      this.passwordToken = code;
    },

    reset() {
      this.userName = null;
      this.employeeId = null;
      this.userId = null;
      this.isRegistered = false;
      this.passwordToken = null;
      this.tempId = null;
      this.verificationMethod = null;
    },
  },
});
