import { Language } from '../types';

export interface LocalizedNotificationCopy {
  title: string;
  message: string;
}

const LABELS: Record<
  Language,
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
    guestFallback: string;
    experienceFallback: string;
    nightsWord: string;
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
    guestFallback: 'Guest',
    experienceFallback: 'Experience',
    nightsWord: 'nights',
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
    guestFallback: 'მოგზაური',
    experienceFallback: 'ტური',
    nightsWord: 'ღამე',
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
    guestFallback: 'Гость',
    experienceFallback: 'Тур',
    nightsWord: 'ноч.',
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

export function formatNotificationCopy(
  rawTitle: string,
  rawMessage: string,
  language: Language,
  senderName?: string
): LocalizedNotificationCopy {
  const lang: Language = language === 'ka' || language === 'ru' ? language : 'en';
  const l = LABELS[lang];
  const title = (rawTitle || '').trim();
  const msg = (rawMessage || '').trim();

  // 1. Canonical / clean concise format: "guest • \"tour\" (date, time)"
  const conciseMatch = msg.match(/^(.+?)\s*•\s*"(.+?)"(?:\s*\(([^)]+)\))?$/);
  if (conciseMatch) {
    const guest = conciseMatch[1].trim() || senderName || l.guestFallback;
    const tour = conciseMatch[2].trim();
    const when = (conciseMatch[3] || '').trim();
    const lowerTitle = title.toLowerCase();
    const isConfirmed =
      lowerTitle.includes('confirmed') ||
      title.includes('დადასტურ') ||
      lowerTitle.includes('подтвержден');
    return {
      title: isConfirmed ? l.bookingConfirmedHostTitle : l.bookingRequestTitle,
      message: isConfirmed
        ? l.guestBookedConfirmed(guest, tour, when)
        : l.guestWantsToBook(guest, tour, when),
    };
  }

  // 2. Old Georgian booking request
  const kaReqMatch = msg.match(/^(.+?)-მა გამოაგზავნა ჯავშნის მოთხოვნა "(.+?)"-ზე (\S+)\s*\/\s*([^\s.]+)/);
  if (kaReqMatch) {
    return {
      title: l.bookingRequestTitle,
      message: l.guestWantsToBook(kaReqMatch[1], kaReqMatch[2], `${kaReqMatch[3]}, ${kaReqMatch[4]}`),
    };
  }

  // 3. Old Georgian instant booking
  const kaInstMatch = msg.match(/^(.+?)-მა დაჯავშნა "(.+?)" (\S+)\s*\/\s*([^\s.]+)/);
  if (kaInstMatch) {
    return {
      title: l.bookingConfirmedHostTitle,
      message: l.guestBookedConfirmed(kaInstMatch[1], kaInstMatch[2], `${kaInstMatch[3]}, ${kaInstMatch[4]}`),
    };
  }

  // 4. Trigger format: "guest-ს სურს დაჯავშნოს: \"title\""
  const triggerMatch = msg.match(/^(.+?)-ს სურს დაჯავშნოს:\s*"(.+?)"/);
  if (triggerMatch) {
    return {
      title: l.bookingRequestTitle,
      message: l.guestWantsToBook(triggerMatch[1], triggerMatch[2], ''),
    };
  }

  // 5. Stay request
  const stayMatch = msg.match(/^New Stay Request:\s*(.+?)\s+for\s+(\d+)\s+nights?\s*\((.+?)\s*-\s*(.+?)\)/i);
  if (stayMatch) {
    return {
      title: l.bookingRequestTitle,
      message: l.guestStayRequest(stayMatch[1], stayMatch[2], stayMatch[3], stayMatch[4]),
    };
  }

  // 6. Self confirmed
  const selfConfirmedKa = msg.match(/^თქვენი ჯავშანი "(.+?)"-ზე წარმატებით დადასტურდა/);
  const selfConfirmedEn = msg.match(/^Your booking for "(.+?)" is confirmed/i);
  if (selfConfirmedKa || selfConfirmedEn) {
    return {
      title: l.bookingConfirmedGuestTitle,
      message: l.selfConfirmed((selfConfirmedKa || selfConfirmedEn)![1]),
    };
  }

  // 7. Self request sent
  const selfSentKa = msg.match(/^თქვენი ჯავშნის მოთხოვნა "(.+?)"-ზე გაეგზავნა მასპინძელს/);
  const selfSentEn = msg.match(/^"(.+?)"\s*—\s*awaiting host confirmation/i);
  if (selfSentKa || selfSentEn) {
    return {
      title: l.requestSentTitle,
      message: l.selfRequestSent((selfSentKa || selfSentEn)![1]),
    };
  }

  // 8. Host accepted booking
  const hostAccKa = msg.match(/^თქვენი ჯავშანი ტურზე "(.+?)" დადასტურდა მასპინძლის მიერ/);
  const hostAccEn = msg.match(/^"(.+?)" was confirmed by the host/i);
  if (hostAccKa || hostAccEn) {
    return {
      title: l.bookingConfirmedGuestTitle,
      message: l.hostConfirmed((hostAccKa || hostAccEn)![1]),
    };
  }

  // 9. Host declined booking
  const hostDecKa = msg.match(/^თქვენი ჯავშნის მოთხოვნა "(.+?)"-ზე გაუქმებულია მასპინძლის მიერ/);
  const hostDecEn = msg.match(/^"(.+?)" was declined by the host/i);
  if (hostDecKa || hostDecEn) {
    return {
      title: l.bookingDeclinedTitle,
      message: l.hostDeclined((hostDecKa || hostDecEn)![1]),
    };
  }

  // 10. Guest cancelled booking
  const guestCancEn = msg.match(/^Booking for "(.+?)" has been cancelled by the guest/i);
  const guestCancShort = msg.match(/^"(.+?)" was cancelled by the guest/i);
  if (guestCancEn || guestCancShort) {
    return {
      title: l.bookingCancelledTitle,
      message: l.guestCancelled((guestCancEn || guestCancShort)![1]),
    };
  }

  // 11. Reschedule requested / approved / declined
  const reschReqEn = msg.match(/^(.+?) is requesting to reschedule "(.+?)" to (.+)\.$/i);
  const reschReqShort = msg.match(/^(.+?) requested a new time for "(.+?)" \((.+)\)\.?$/i);
  if (reschReqEn || reschReqShort) {
    const m = (reschReqEn || reschReqShort)!;
    return {
      title: l.rescheduleRequestedTitle,
      message: l.rescheduleRequestedBody(m[1], m[2], m[3].replace(/\s*@\s*/g, ', ')),
    };
  }

  const reschAppEn = msg.match(/^Your booking for "(.+?)" has been rescheduled to (.+)\.$/i);
  const reschAppShort = msg.match(/^"(.+?)" rescheduled to (.+)\.$/i);
  if (reschAppEn || reschAppShort) {
    const m = (reschAppEn || reschAppShort)!;
    return {
      title: l.rescheduleApprovedTitle,
      message: l.rescheduleApprovedBody(m[1], m[2].replace(/\s*@\s*/g, ', ')),
    };
  }

  const reschDecEn = msg.match(/^Your reschedule request for "(.+?)" was declined/i);
  const reschDecShort = msg.match(/^Reschedule request for "(.+?)" was declined/i);
  if (reschDecEn || reschDecShort) {
    const m = (reschDecEn || reschDecShort)!;
    return {
      title: l.rescheduleDeclinedTitle,
      message: l.rescheduleDeclinedBody(m[1]),
    };
  }

  return { title: rawTitle, message: rawMessage };
}
