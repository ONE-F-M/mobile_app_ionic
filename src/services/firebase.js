let firebaseApp = null;
let messagingPromise = null;
let onMessageAttached = false;


export async function initializeFirebase() {
    if (!firebaseApp) {
      const { initializeApp } = await import("firebase/app");
      const firebaseConfig = {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
        measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      };
      firebaseApp = initializeApp(firebaseConfig);
    }
    return firebaseApp;
  }

  // Resolves to null on browsers without web push, such as iPhone Safari, Huawei and MIUI.
  export function getFirebaseMessaging() {
    if (!messagingPromise) {
      messagingPromise = setUpMessaging().catch((error) => {
        // Allow a later call to try again.
        messagingPromise = null;
        throw error;
      });
    }
    return messagingPromise;
  }

  async function setUpMessaging() {
    const { isSupported, getMessaging, onMessage } = await import("firebase/messaging");
    if (!(await isSupported())) return null;

    const app = await initializeFirebase();
    const messaging = getMessaging(app);

    if (!onMessageAttached) {
      onMessageAttached = true;
      try {
          onMessage(messaging, async (payload) => {
            // Show through the service worker: `new Notification()` is an illegal
            // constructor on Chrome for Android. Taps are handled by the
            // notificationclick listener in public/firebase-messaging-sw.js.
            try {
              if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
              if (!("serviceWorker" in navigator)) return;

              const registration = await navigator.serviceWorker.getRegistration(
                "/firebase-cloud-messaging-push-scope"
              );
              if (!registration) return;

              await registration.showNotification(payload?.notification?.title || "Notification", {
                body: payload?.notification?.body || "",
                icon: payload?.notification?.icon || "/logo.png",
                data: { url: payload?.data?.url },
              });
            } catch (error) {
              console.error("Error showing foreground notification:", error);
            }
          });
      } catch (error) {
        console.error("Error initializing Firebase:", error);
      }
    }
    return messaging;
  }
