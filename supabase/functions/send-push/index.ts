import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  schema: string;
  record: Record<string, unknown> | null;
}

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

type Lang = 'en' | 'ka' | 'ru';

const LABELS: Record<
  Lang,
  {
    bookingRequestTitle: string;
    bookingConfirmedHostTitle: string;
    bookingConfirmedGuestTitle: string;
    requestSentTitle: string;
    bookingDeclinedTitle: string;
    bookingCancelledTitle: string;
    rescheduleRequestedTitle: string;
    rescheduleApprovedTitle: string;
    rescheduleDeclinedTitle: string;
    guestBookedConfirmed: (guest: string, title: string, when: string) => string;
    guestWantsToBook: (guest: string, title: string, when: string) => string;
    guestStayRequest: (guest: string, nights: string, start: string, end: string) => string;
    selfConfirmed: (title: string) => string;
    selfRequestSent: (title: string) => string;
    hostConfirmed: (title: string) => string;
    hostDeclined: (title: string) => string;
    guestCancelled: (title: string) => string;
    rescheduleRequestedBody: (guest: string, title: string, when: string) => string;
    rescheduleApprovedBody: (title: string, when: string) => string;
    rescheduleDeclinedBody: (title: string) => string;
  }
> = {
  en: {
    bookingRequestTitle: 'New Booking Request',
    bookingConfirmedHostTitle: 'New Confirmed Booking',
    bookingConfirmedGuestTitle: 'Booking Confirmed!',
    requestSentTitle: 'Request Sent',
    bookingDeclinedTitle: 'Booking Declined',
    bookingCancelledTitle: 'Booking Cancelled',
    rescheduleRequestedTitle: 'Reschedule Requested',
    rescheduleApprovedTitle: 'Reschedule Approved!',
    rescheduleDeclinedTitle: 'Reschedule Declined',
    guestBookedConfirmed: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestWantsToBook: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestStayRequest: (g, n, s, e) => `${g} • ${n} nights (${s} – ${e})`,
    selfConfirmed: (t) => `Your booking for "${t}" is confirmed.`,
    selfRequestSent: (t) => `"${t}" — awaiting host confirmation.`,
    hostConfirmed: (t) => `"${t}" was confirmed by the host.`,
    hostDeclined: (t) => `"${t}" was declined by the host.`,
    guestCancelled: (t) => `"${t}" was cancelled by the guest.`,
    rescheduleRequestedBody: (g, t, w) => `${g} requested a new time for "${t}" (${w}).`,
    rescheduleApprovedBody: (t, w) => `"${t}" rescheduled to ${w}.`,
    rescheduleDeclinedBody: (t) => `Reschedule request for "${t}" was declined. Original date kept.`,
  },
  ka: {
    bookingRequestTitle: 'ახალი ჯავშნის მოთხოვნა',
    bookingConfirmedHostTitle: 'ახალი დადასტურებული ჯავშანი',
    bookingConfirmedGuestTitle: 'ჯავშანი დადასტურდა!',
    requestSentTitle: 'მოთხოვნა გაგზავნილია',
    bookingDeclinedTitle: 'ჯავშანი უარყოფილია',
    bookingCancelledTitle: 'ჯავშანი გაუქმდა',
    rescheduleRequestedTitle: 'დროის შეცვლის მოთხოვნა',
    rescheduleApprovedTitle: 'დროის შეცვლა დადასტურდა!',
    rescheduleDeclinedTitle: 'დროის შეცვლა უარყოფილია',
    guestBookedConfirmed: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestWantsToBook: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestStayRequest: (g, n, s, e) => `${g} • ${n} ღამე (${s} – ${e})`,
    selfConfirmed: (t) => `თქვენი ჯავშანი "${t}"-ზე დადასტურდა.`,
    selfRequestSent: (t) => `"${t}" — ელოდება მასპინძლის დასტურს.`,
    hostConfirmed: (t) => `"${t}" დადასტურდა მასპინძლის მიერ.`,
    hostDeclined: (t) => `"${t}" უარყოფილია მასპინძლის მიერ.`,
    guestCancelled: (t) => `"${t}" გაუქმდა სტუმრის მიერ.`,
    rescheduleRequestedBody: (g, t, w) => `${g} ითხოვს დროის შეცვლას: "${t}" (${w}).`,
    rescheduleApprovedBody: (t, w) => `"${t}" გადატანილია: ${w}.`,
    rescheduleDeclinedBody: (t) => `"${t}"-ზე დროის შეცვლა უარყოფილია. ძალაშია ძველი თარიღი.`,
  },
  ru: {
    bookingRequestTitle: 'Новый запрос на бронь',
    bookingConfirmedHostTitle: 'Новое подтвержденное бронирование',
    bookingConfirmedGuestTitle: 'Бронь подтверждена!',
    requestSentTitle: 'Запрос отправлен',
    bookingDeclinedTitle: 'Бронирование отклонено',
    bookingCancelledTitle: 'Бронь отменена',
    rescheduleRequestedTitle: 'Запрос на перенос времени',
    rescheduleApprovedTitle: 'Перенос одобрен!',
    rescheduleDeclinedTitle: 'Перенос отклонён',
    guestBookedConfirmed: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestWantsToBook: (g, t, w) => `${g} • "${t}"${w ? ` (${w})` : ''}`,
    guestStayRequest: (g, n, s, e) => `${g} • ${n} ноч. (${s} – ${e})`,
    selfConfirmed: (t) => `Ваше бронирование "${t}" подтверждено.`,
    selfRequestSent: (t) => `"${t}" — ожидает подтверждения организатора.`,
    hostConfirmed: (t) => `"${t}" подтверждено организатором.`,
    hostDeclined: (t) => `"${t}" отклонено организатором.`,
    guestCancelled: (t) => `"${t}" отменено гостем.`,
    rescheduleRequestedBody: (g, t, w) => `${g} просит перенести "${t}" (${w}).`,
    rescheduleApprovedBody: (t, w) => `"${t}" перенесено на ${w}.`,
    rescheduleDeclinedBody: (t) => `Запрос на перенос "${t}" отклонён. Осталась прежняя дата.`,
  },
};

function formatLocalizedPush(
  rawTitle: string,
  rawMessage: string,
  preferredLanguage?: string
): { title: string; body: string } {
  const lang: Lang = preferredLanguage === 'ka' || preferredLanguage === 'ru' ? preferredLanguage : 'en';
  const l = LABELS[lang];
  const title = (rawTitle || '').trim();
  const msg = (rawMessage || '').trim();

  const conciseMatch = msg.match(/^(.+?)\s*•\s*"(.+?)"(?:\s*\(([^)]+)\))?$/);
  if (conciseMatch) {
    const guest = conciseMatch[1].trim();
    const tour = conciseMatch[2].trim();
    const when = (conciseMatch[3] || '').trim();
    const lowerTitle = title.toLowerCase();
    const isConfirmed =
      lowerTitle.includes('confirmed') ||
      title.includes('დადასტურ') ||
      lowerTitle.includes('подтвержден');
    return {
      title: isConfirmed ? l.bookingConfirmedHostTitle : l.bookingRequestTitle,
      body: isConfirmed
        ? l.guestBookedConfirmed(guest, tour, when)
        : l.guestWantsToBook(guest, tour, when),
    };
  }

  const kaReqMatch = msg.match(/^(.+?)-მა გამოაგზავნა ჯავშნის მოთხოვნა "(.+?)"-ზე (\S+)\s*\/\s*([^\s.]+)/);
  if (kaReqMatch) {
    return {
      title: l.bookingRequestTitle,
      body: l.guestWantsToBook(kaReqMatch[1], kaReqMatch[2], `${kaReqMatch[3]}, ${kaReqMatch[4]}`),
    };
  }

  const kaInstMatch = msg.match(/^(.+?)-მა დაჯავშნა "(.+?)" (\S+)\s*\/\s*([^\s.]+)/);
  if (kaInstMatch) {
    return {
      title: l.bookingConfirmedHostTitle,
      body: l.guestBookedConfirmed(kaInstMatch[1], kaInstMatch[2], `${kaInstMatch[3]}, ${kaInstMatch[4]}`),
    };
  }

  const triggerMatch = msg.match(/^(.+?)-ს სურს დაჯავშნოს:\s*"(.+?)"/);
  if (triggerMatch) {
    return {
      title: l.bookingRequestTitle,
      body: l.guestWantsToBook(triggerMatch[1], triggerMatch[2], ''),
    };
  }

  const stayMatch = msg.match(/^New Stay Request:\s*(.+?)\s+for\s+(\d+)\s+nights?\s*\((.+?)\s*-\s*(.+?)\)/i);
  if (stayMatch) {
    return {
      title: l.bookingRequestTitle,
      body: l.guestStayRequest(stayMatch[1], stayMatch[2], stayMatch[3], stayMatch[4]),
    };
  }

  const selfConfirmedKa = msg.match(/^თქვენი ჯავშანი "(.+?)"-ზე წარმატებით დადასტურდა/);
  const selfConfirmedEn = msg.match(/^Your booking for "(.+?)" is confirmed/i);
  if (selfConfirmedKa || selfConfirmedEn) {
    return {
      title: l.bookingConfirmedGuestTitle,
      body: l.selfConfirmed((selfConfirmedKa || selfConfirmedEn)![1]),
    };
  }

  const selfSentKa = msg.match(/^თქვენი ჯავშნის მოთხოვნა "(.+?)"-ზე გაეგზავნა მასპინძელს/);
  const selfSentEn = msg.match(/^"(.+?)"\s*—\s*awaiting host confirmation/i);
  if (selfSentKa || selfSentEn) {
    return {
      title: l.requestSentTitle,
      body: l.selfRequestSent((selfSentKa || selfSentEn)![1]),
    };
  }

  const hostAccKa = msg.match(/^თქვენი ჯავშანი ტურზე "(.+?)" დადასტურდა მასპინძლის მიერ/);
  const hostAccEn = msg.match(/^"(.+?)" was confirmed by the host/i);
  if (hostAccKa || hostAccEn) {
    return {
      title: l.bookingConfirmedGuestTitle,
      body: l.hostConfirmed((hostAccKa || hostAccEn)![1]),
    };
  }

  const hostDecKa = msg.match(/^თქვენი ჯავშნის მოთხოვნა "(.+?)"-ზე გაუქმებულია მასპინძლის მიერ/);
  const hostDecEn = msg.match(/^"(.+?)" was declined by the host/i);
  if (hostDecKa || hostDecEn) {
    return {
      title: l.bookingDeclinedTitle,
      body: l.hostDeclined((hostDecKa || hostDecEn)![1]),
    };
  }

  const guestCancEn = msg.match(/^Booking for "(.+?)" has been cancelled by the guest/i);
  const guestCancShort = msg.match(/^"(.+?)" was cancelled by the guest/i);
  if (guestCancEn || guestCancShort) {
    return {
      title: l.bookingCancelledTitle,
      body: l.guestCancelled((guestCancEn || guestCancShort)![1]),
    };
  }

  const reschReqEn = msg.match(/^(.+?) is requesting to reschedule "(.+?)" to (.+)\.$/i);
  const reschReqShort = msg.match(/^(.+?) requested a new time for "(.+?)" \((.+)\)\.?$/i);
  if (reschReqEn || reschReqShort) {
    const m = (reschReqEn || reschReqShort)!;
    return {
      title: l.rescheduleRequestedTitle,
      body: l.rescheduleRequestedBody(m[1], m[2], m[3].replace(/\s*@\s*/g, ', ')),
    };
  }

  const reschAppEn = msg.match(/^Your booking for "(.+?)" has been rescheduled to (.+)\.$/i);
  const reschAppShort = msg.match(/^"(.+?)" rescheduled to (.+)\.$/i);
  if (reschAppEn || reschAppShort) {
    const m = (reschAppEn || reschAppShort)!;
    return {
      title: l.rescheduleApprovedTitle,
      body: l.rescheduleApprovedBody(m[1], m[2].replace(/\s*@\s*/g, ', ')),
    };
  }

  const reschDecEn = msg.match(/^Your reschedule request for "(.+?)" was declined/i);
  const reschDecShort = msg.match(/^Reschedule request for "(.+?)" was declined/i);
  if (reschDecEn || reschDecShort) {
    const m = (reschDecEn || reschDecShort)!;
    return {
      title: l.rescheduleDeclinedTitle,
      body: l.rescheduleDeclinedBody(m[1]),
    };
  }

  return { title: rawTitle, body: rawMessage };
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleanPem = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleanPem);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getFirebaseAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const keyData = pemToArrayBuffer(sa.private_key);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyData,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsignedJwt)
  );
  const jwt = `${unsignedJwt}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Failed to obtain FCM OAuth token: ${errText}`);
  }

  const tokenJson = await tokenRes.json();
  return tokenJson.access_token;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const saRaw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_JSON');
  const expectedSecret = Deno.env.get('PUSH_WEBHOOK_SECRET');

  if (!supabaseUrl || !serviceRoleKey || !saRaw) {
    return new Response(
      JSON.stringify({ error: 'Missing required server secrets' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const providedSecret = req.headers.get('x-webhook-secret');
  const authHeader = req.headers.get('authorization');
  const hasValidWebhookSecret = Boolean(expectedSecret && providedSecret === expectedSecret);
  const hasValidServiceRoleAuth = authHeader === `Bearer ${serviceRoleKey}`;

  if (!hasValidWebhookSecret && !hasValidServiceRoleAuth) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let sa: ServiceAccount;
  try {
    sa = JSON.parse(saRaw);
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid FIREBASE_SERVICE_ACCOUNT_JSON' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const payload = (await req.json()) as WebhookPayload;
  if (payload.type !== 'INSERT' || !payload.record) {
    return new Response(JSON.stringify({ skipped: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const record = payload.record;

  let targetUserId = '';
  let title = 'Gezi';
  let body = '';
  let data: Record<string, string> = {};
  let isMessagePush = false;

  if (payload.table === 'notifications') {
    targetUserId = String(record.user_id || '');
    title = String(record.title || 'Gezi');
    body = String(record.message || 'You have a new update');
    data = {
      type: String(record.type || 'notification'),
      booking_id: record.booking_id ? String(record.booking_id) : '',
      tour_id: record.tour_id ? String(record.tour_id) : '',
      notification_id: record.id ? String(record.id) : '',
    };
  } else if (payload.table === 'messages') {
    isMessagePush = true;
    targetUserId = String(record.receiver_id || '');
    const senderId = String(record.sender_id || '');
    let senderName = 'New Message';

    if (senderId) {
      const { data: senderProfile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', senderId)
        .maybeSingle();
      if (senderProfile?.full_name) {
        senderName = senderProfile.full_name;
      }
    }

    title = senderName;
    body = String(record.content || 'Sent you a message');
    data = {
      type: 'message',
      sender_id: senderId,
      message_id: record.id ? String(record.id) : '',
    };
  } else {
    return new Response(JSON.stringify({ skipped: 'unsupported_table' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!targetUserId) {
    return new Response(JSON.stringify({ skipped: 'missing_target_user' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: tokens, error: tokenErr } = await supabase
    .from('push_tokens')
    .select('id, token, language')
    .eq('user_id', targetUserId);

  if (tokenErr || !tokens || tokens.length === 0) {
    return new Response(JSON.stringify({ sent: 0, reason: 'no_tokens' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const accessToken = await getFirebaseAccessToken(sa);
  const fcmUrl = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

  let sentCount = 0;
  const invalidTokenIds: string[] = [];

  for (const row of tokens) {
    const localized = isMessagePush
      ? { title, body }
      : formatLocalizedPush(title, body, row.language as string | undefined);

    const fcmRes = await fetch(fcmUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: row.token,
          notification: {
            title: localized.title,
            body: localized.body,
          },
          data,
          android: {
            priority: 'HIGH',
            notification: {
              channel_id: 'gezi_notifications',
              sound: 'default',
            },
          },
        },
      }),
    });

    if (fcmRes.ok) {
      sentCount++;
    } else {
      const errBody = await fcmRes.text();
      if (
        errBody.includes('UNREGISTERED') ||
        errBody.includes('registration-token-not-registered')
      ) {
        invalidTokenIds.push(row.id);
      } else {
        console.error('FCM send failed:', fcmRes.status, errBody);
      }
    }
  }

  if (invalidTokenIds.length > 0) {
    await supabase.from('push_tokens').delete().in('id', invalidTokenIds);
  }

  return new Response(
    JSON.stringify({ sent: sentCount, cleaned: invalidTokenIds.length }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
