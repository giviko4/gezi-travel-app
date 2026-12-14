import { Capacitor } from '@capacitor/core';
import {
  PushNotifications,
  Token,
  PushNotificationSchema,
  ActionPerformed,
} from '@capacitor/push-notifications';
import { supabase } from '../supabase';

const PUSH_TOKEN_STORAGE_KEY = 'gezi_push_token';
const APP_LANGUAGE_STORAGE_KEY = 'gezi_app_language';
const NOTIFICATION_CHANNEL_ID = 'gezi_notifications';

let activeUserId: string | null = null;
let activeLanguage = 'en';
let listenersAttached = false;
let navigationHandler: ((data: Record<string, string>) => void) | null = null;
let foregroundHandler: ((notification: PushNotificationSchema) => void) | null = null;

function resolveLanguage(preferred?: string): string {
  if (preferred === 'en' || preferred === 'ka' || preferred === 'ru') return preferred;
  try {
    const saved = localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ka' || saved === 'ru') return saved;
  } catch (_) {}
  return 'en';
}

async function savePushTokenToSupabase(userId: string, token: string, language?: string): Promise<void> {
  const platform = Capacitor.getPlatform();
  const lang = resolveLanguage(language || activeLanguage);
  try {
    localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  } catch (_) {}

  // Prefer SECURITY DEFINER RPC so switching accounts on the same phone safely reassigns the device token
  const { error: rpcError } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
    p_language: lang,
  });

  if (!rpcError) return;

  // Fallback to direct table upsert if RPC has not been applied yet
  const { error: upsertError } = await supabase.from('push_tokens').upsert(
    {
      user_id: userId,
      token,
      platform,
      language: lang,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'token' }
  );

  if (upsertError) {
    console.warn('[Push] Failed to persist push token:', upsertError.message);
  }
}

export async function updatePushTokenLanguage(userId: string, language: string): Promise<void> {
  activeLanguage = resolveLanguage(language);
  if (!userId || !Capacitor.isNativePlatform()) return;

  try {
    const token = localStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
    if (!token) return;
    await savePushTokenToSupabase(userId, token, activeLanguage);
  } catch (_) {}
}

export async function initPushNotifications(
  userId: string,
  options?: {
    language?: string;
    onNavigate?: (data: Record<string, string>) => void;
    onForegroundNotification?: (notification: PushNotificationSchema) => void;
  }
): Promise<void> {
  if (!userId || !Capacitor.isNativePlatform()) return;

  activeUserId = userId;
  activeLanguage = resolveLanguage(options?.language);
  navigationHandler = options?.onNavigate ?? null;
  foregroundHandler = options?.onForegroundNotification ?? null;

  try {
    if (Capacitor.getPlatform() === 'android') {
      await PushNotifications.createChannel({
        id: NOTIFICATION_CHANNEL_ID,
        name: 'Gezi Updates',
        description: 'Bookings, messages, and trip notifications',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
      });
    }

    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === 'prompt' || permStatus.receive === 'prompt-with-rationale') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      return;
    }

    if (!listenersAttached) {
      listenersAttached = true;

      await PushNotifications.addListener('registration', async (token: Token) => {
        if (!activeUserId || !token?.value) return;
        await savePushTokenToSupabase(activeUserId, token.value, activeLanguage);
      });

      await PushNotifications.addListener('registrationError', (err) => {
        console.warn('[Push] Registration error:', err);
      });

      await PushNotifications.addListener(
        'pushNotificationReceived',
        (notification: PushNotificationSchema) => {
          if (foregroundHandler) {
            foregroundHandler(notification);
          }
        }
      );

      await PushNotifications.addListener(
        'pushNotificationActionPerformed',
        (action: ActionPerformed) => {
          const rawData = action?.notification?.data || {};
          const normalizedData: Record<string, string> = {};
          Object.keys(rawData).forEach((key) => {
            if (rawData[key] !== undefined && rawData[key] !== null) {
              normalizedData[key] = String(rawData[key]);
            }
          });
          if (navigationHandler) {
            navigationHandler(normalizedData);
          }
        }
      );
    }

    // Re-sync cached token immediately with current user and language
    try {
      const cachedToken = localStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
      if (cachedToken) {
        await savePushTokenToSupabase(userId, cachedToken, activeLanguage);
      }
    } catch (_) {}

    await PushNotifications.register();
  } catch (err) {
    console.warn('[Push] Initialization skipped/failed:', err);
  }
}

export async function unregisterPushToken(userId?: string): Promise<void> {
  activeUserId = null;
  if (!Capacitor.isNativePlatform()) return;

  try {
    const token = localStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
    if (userId && token) {
      await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('token', token);
    }
  } catch (err) {
    console.warn('[Push] Failed to unregister push token:', err);
  }
}
