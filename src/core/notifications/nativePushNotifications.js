import {shouldPresentChatNotification} from "../chatNotificationPreferences.js";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { LocalNotifications } from "@capacitor/local-notifications";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, getActiveFirebaseFunctionsBaseUrl } from "../../firebaseConfig.js";

// Deduplicate the retained native event and the pending launch fallback.
const openedNotifications = new Map();
async function routeNotification(notification, callback, onIgnored) {
  const data=notification?.data||{};
  if(data.recipientUid && data.recipientUid!==auth.currentUser?.uid){
    if(notification?.openId) await FieldNotifications.acknowledgeOpen({openId:notification.openId}).catch(()=>{});
    onIgnored?.();return;
  }
  const key=String(notification?.openId || notification?.id || data.notificationKey || "") + ":" + String(data.type||"");
  for(const [id,time] of openedNotifications)if(Date.now()-time>5000)openedNotifications.delete(id);
  if(key!==":" && openedNotifications.has(key))return;
  if(key!==":")openedNotifications.set(key,Date.now());
  try {
    await callback?.(notification);
    if(notification?.openId) await FieldNotifications.acknowledgeOpen({openId:notification.openId}).catch(()=>{});
  }
  catch(error){openedNotifications.delete(key);console.error("[NativePush] Notification navigation failed",error);}
}

const DEVICE_ID_KEY = "fanm_native_push_device_id_v1";

const FieldNotifications = registerPlugin("FieldNotifications");

export async function pendingNativeNotificationOpen() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android" ||
      !Capacitor.isPluginAvailable("FieldNotifications")) return null;
  try { return (await FieldNotifications.getPendingOpen()).notification || null; }
  catch { return null; }
}


async function showForegroundNotification(notification = {}) {
  if (notification.data?.type === "pool_alert") return;
  if (!await shouldPresentChatNotification(notification.data)) return;
  const title = String(
    notification.title ||
    notification.data?.title ||
    "5 Asides Near Me"
  );

  const body = String(
    notification.body ||
    notification.data?.body ||
    "You have a new notification."
  );

  const data=notification.data||{};
  if(Capacitor.getPlatform()==="android"){
    if(data.nativePresented!=="true"){
      const key=String(notification.id||data.pollId||data.storyId||data.matchDayId||Date.now());
      let id=0;for(let i=0;i<key.length;i++)id=((id<<5)-id+key.charCodeAt(i))|0;
      await FieldNotifications.show({id:Math.max(1,id&0x7fffffff),title,body,notification:{...notification,title,body,data}});
    }
    return;
  }
  window.dispatchEvent(new CustomEvent("fanm-notification",{detail:{...notification,title,body}}));
  // Android uses the notification tray; web keeps the compact banner.
}

function getOrCreateDeviceId() {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;

    const generated =
      globalThis.crypto?.randomUUID?.() ||
      `device_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `device_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

export function isNativePushAvailable() {
  return Capacitor.isNativePlatform();
}

export async function initialiseNativePushNotifications({
  authUser,
  identity,
  activeClubId,
  onNotificationOpened,
  onNotificationIgnored,
  signal,
}) {
  if (!isNativePushAvailable()) return () => {};
  if (!authUser?.uid) return () => {};
  const firebaseUser=auth.currentUser;
  if(firebaseUser?.uid!==authUser.uid)return () => {};

  const listenerHandles = [];
  let stopped=false;
  const removeListeners=()=>{
    stopped=true;
    listenerHandles.splice(0).forEach(handle=>handle.remove());
    signal?.removeEventListener("abort",removeListeners);
  };
  const keep=handle=>{if(stopped)handle.remove();else listenerHandles.push(handle);};
  if(signal?.aborted)return removeListeners;
  signal?.addEventListener("abort",removeListeners,{once:true});
  const onOpen=notification=>stopped?Promise.resolve():routeNotification(notification,onNotificationOpened,onNotificationIgnored);
  const onToastOpen=event=>onOpen(event.detail);
  window.addEventListener("fanm-notification-open",onToastOpen);
  keep({remove:()=>window.removeEventListener("fanm-notification-open",onToastOpen)});
  const deviceId = getOrCreateDeviceId();
  // Install tap listeners before any network-dependent registration work.
  let nativeCapabilities={};
  if (Capacitor.getPlatform() === "android" &&
      Capacitor.isPluginAvailable("FieldNotifications")) {
    keep(await FieldNotifications.addListener(
      "opened", notification => onOpen(notification)
    ));
  }


  keep(
    await PushNotifications.addListener(
      "registration",
      async ({ value: token }) => {
        try {
          if(auth.currentUser?.uid!==authUser.uid)return;
          const registrationId = `${authUser.uid}_${deviceId}`;
          await deviceRequest({action:'register',deviceId,token,platform:Capacitor.getPlatform(),liveScoreVersion:nativeCapabilities.liveScore===1?'1':'0'});
          if(!activeClubId)return;
          await setDoc(
            doc(
              db,
              "clubs",
              activeClubId,
              "notificationDevices",
              registrationId
            ),
            {
              token,
              enabled: true,
              platform: Capacitor.getPlatform(),
              appId: "com.fiveasidesnearme.app",
              firebaseUid: authUser.uid,
              email: authUser.email || identity?.email || "",
              memberId:
                identity?.memberId || authUser.memberId || "",
              playerId:
                identity?.playerId || authUser.playerId || "",
              displayName:
                identity?.fullName ||
                identity?.shortName ||
                authUser.fullName ||
                authUser.shortName ||
                "",
              role:
                identity?.role ||
                identity?.actingRole ||
                authUser.role ||
                "player",
              clubId: activeClubId,
              deviceId,
              registeredAt: serverTimestamp(),
              lastSeenAt: serverTimestamp(),
            },
            { merge: true }
          );

          console.info(
            "[NativePush] Registration saved."
          );
        } catch (error) {
          console.error(
            "[NativePush] Failed saving registration:",
            error
          );
        }
      }
    )
  );

  keep(
    await PushNotifications.addListener(
      "registrationError",
      error => {
        console.error("[NativePush] Registration error:", error);
      }
    )
  );

  keep(
    await PushNotifications.addListener(
      "pushNotificationReceived",
      async notification => {
        console.info(
          "[NativePush] Notification received:",
          notification.data?.type || "update"
        );

        try {
          if(notification.data?.type==='guest_scout_invitation')window.dispatchEvent(new Event('guest-scout-refresh'));
          await showForegroundNotification(notification);
        } catch (error) {
          console.error(
            "[NativePush] Foreground presentation failed:",
            error
          );
        }
      }
    )
  );

  keep(
    await LocalNotifications.addListener(
      "localNotificationActionPerformed",
      action => {
        const notification = {
          id: String(action.notification?.id || ""),
          title: action.notification?.title || "",
          body: action.notification?.body || "",
          data: action.notification?.extra || {},
        };

        console.info(
          "[NativePush] Foreground notification opened:",
          notification
        );

        onOpen(notification);
      }
    )
  );

  keep(
    await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      action => {
        console.info(
          "[NativePush] Notification opened:",
          action.notification
        );

        try {
          onOpen(action.notification);
        } catch (error) {
          console.error(
            "[NativePush] Notification routing failed:",
            error
          );
        }
      }
    )
  );

  const pending = await pendingNativeNotificationOpen();
  if (pending) await onOpen(pending);

  if(stopped)return removeListeners;
  let claims;
  try { claims=(await firebaseUser.getIdTokenResult()).claims; }
  catch (error) {
    console.warn("[NativePush] Token registration postponed; tap navigation remains available.",error);
    return removeListeners;
  }
  if(stopped || auth.currentUser?.uid!==authUser.uid || claims.cameraSession || !claims.email_verified)
    return removeListeners;
  nativeCapabilities=await FieldNotifications.capabilities().catch(()=>({}));

  let permission = await PushNotifications.checkPermissions();

  if (["prompt","prompt-with-rationale"].includes(permission.receive)) {
    permission = await PushNotifications.requestPermissions();
  }

  if (permission.receive !== "granted") {
    console.info("[NativePush] Permission not granted.");
    return removeListeners;
  }

  await PushNotifications.register();

  return removeListeners;
}

export async function disableNativeNotificationRegistration(){
  const uid=auth.currentUser?.uid;if(!uid||!Capacitor.isNativePlatform())return;
  await deviceRequest({action:'disable',deviceId:getOrCreateDeviceId()});
  await PushNotifications.unregister();
}

async function deviceRequest(body){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Sign in first.');
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false})}/notificationDevice`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(auth.currentUser?.uid!==user.uid)throw Error('Your account changed. Reopen this check.');
 if(!response.ok||result.error)throw Error(result.error||'Phone registration failed.');return result;
}
