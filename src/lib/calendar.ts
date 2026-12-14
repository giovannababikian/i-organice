import { CalendarEvent, GoogleCalendarInfo } from '@/src/types';

function isNoisyCalendar(item: any): boolean {
  const idLower = (item.id || '').toLowerCase();
  const summaryLower = (item.summaryOverride || item.summary || '').toLowerCase();

  return (
    idLower.includes('#holiday@group.v.calendar.google.com') ||
    idLower.includes('holiday@group.calendar.google.com') ||
    idLower.includes('addressbook#contacts') ||
    idLower.includes('contacts@group.v.calendar.google.com') ||
    summaryLower.includes('feriados no brasil') ||
    summaryLower.includes('feriados nacionais') ||
    summaryLower.includes('holidays in') ||
    summaryLower.includes('aniversários') ||
    summaryLower.includes('birthdays') ||
    summaryLower.includes('fases da lua')
  );
}

export const fetchCalendarList = async (accessToken: string): Promise<GoogleCalendarInfo[]> => {
  const listResponse = await fetch(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!listResponse.ok) {
    if (listResponse.status === 401) {
      throw new Error('Unauthorized');
    }
    if (listResponse.status === 403) {
      const errBody = await listResponse.text().catch(() => '');
      throw new Error(`403 Forbidden: ${errBody || listResponse.statusText}`);
    }
    throw new Error(`Failed to fetch calendarList (${listResponse.status})`);
  }

  const listData = await listResponse.json();
  const items: any[] = listData.items || [];

  const filtered = items.filter((item: any) => {
    if (!item.id) return false;
    if (isNoisyCalendar(item)) return false;
    if (item.selected === false && item.hidden === true) return false;
    return true;
  });

  const mapped: GoogleCalendarInfo[] = filtered.map((item: any) => {
    const rawName = (item.summaryOverride || item.summary || '').trim();
    const isPrimary = Boolean(item.primary || item.id === 'primary');
    return {
      id: item.id,
      summary: rawName || (isPrimary ? 'Agenda Principal' : 'Agenda Compartilhada'),
      primary: isPrimary,
      backgroundColor: item.backgroundColor || undefined,
      accessRole: item.accessRole || undefined,
    };
  });

  mapped.sort((a, b) => {
    if (a.primary && !b.primary) return -1;
    if (!a.primary && b.primary) return 1;
    return a.summary.localeCompare(b.summary, 'pt-BR');
  });

  return mapped;
};

export const resolveAvailableCalendars = (
  configCalendars?: GoogleCalendarInfo[],
  rawEvents?: CalendarEvent[]
): GoogleCalendarInfo[] => {
  const map = new Map<string, GoogleCalendarInfo>();

  (configCalendars || []).forEach((c) => {
    if (c && c.id) {
      map.set(c.id, c);
    }
  });

  const hasPrimary = Array.from(map.values()).some((c) => c.primary);

  (rawEvents || []).forEach((ev) => {
    const calId = ev.calendarId || 'primary';
    if (calId === 'primary' && hasPrimary) return;
    if (!map.has(calId)) {
      map.set(calId, {
        id: calId,
        summary: ev.calendarSummary || (calId === 'primary' ? 'Agenda Principal' : calId),
        primary: calId === 'primary',
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    if (a.primary && !b.primary) return -1;
    if (!a.primary && b.primary) return 1;
    return a.summary.localeCompare(b.summary, 'pt-BR');
  });
};

export const fetchCalendarEvents = async (
  accessToken: string,
  monthsBack: number,
  monthsFwd: number,
  selectedCalendarIds?: string[]
): Promise<{ events: CalendarEvent[]; calendars: GoogleCalendarInfo[] }> => {
  const now = new Date();
  const safeMonthsBack = monthsBack ?? 15;
  const safeMonthsFwd = monthsFwd ?? 3;
  const start = new Date(now.getFullYear(), now.getMonth() - safeMonthsBack, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + safeMonthsFwd + 1, 1, 23, 59, 59, 999);

  const startIso = start.toISOString();
  const endIso = end.toISOString();

  let availableCalendars: GoogleCalendarInfo[] = [
    { id: 'primary', summary: 'Agenda Principal', primary: true },
  ];

  try {
    const fetchedList = await fetchCalendarList(accessToken);
    if (fetchedList.length > 0) {
      availableCalendars = fetchedList;
    }
  } catch (err: any) {
    if (err?.message === 'Unauthorized' || err?.message?.includes('403')) {
      throw err;
    }
    console.warn('Could not fetch calendar list, falling back to primary:', err);
  }

  let calendarsToFetch = availableCalendars;
  if (Array.isArray(selectedCalendarIds)) {
    const selectedSet = new Set(selectedCalendarIds);
    calendarsToFetch = availableCalendars.filter(
      (cal) => selectedSet.has(cal.id) || (Boolean(cal.primary) && selectedSet.has('primary'))
    );
  }

  if (calendarsToFetch.length === 0) {
    return { events: [], calendars: availableCalendars };
  }

  const allEvents: CalendarEvent[] = [];

  // Fetch events for each selected calendar with pagination support
  const fetchPromises = calendarsToFetch.map(async (cal) => {
    const calendarEvents: CalendarEvent[] = [];
    let pageToken: string | null = null;
    let pageCount = 0;
    const maxPages = 6; // Up to 6 pages * 2500 = 15,000 events max per calendar

    try {
      do {
        let url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          cal.id
        )}/events?timeMin=${encodeURIComponent(startIso)}&timeMax=${encodeURIComponent(
          endIso
        )}&singleEvents=true&orderBy=startTime&maxResults=2500`;

        if (pageToken) {
          url += `&pageToken=${encodeURIComponent(pageToken)}`;
        }

        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('Unauthorized');
          }
          if ((cal.primary || cal.id === 'primary') && response.status === 403) {
            const errBody = await response.text().catch(() => '');
            throw new Error(`403 Forbidden: ${errBody || response.statusText}`);
          }
          console.warn(`Failed to fetch events for calendar ${cal.id} (${cal.summary}):`, response.statusText);
          break;
        }

        const data = await response.json();
        const items = data.items || [];

        items.forEach((item: any) => {
          // Skip cancelled/deleted events
          if (item.status === 'cancelled') return;
          // Skip events without start/end
          if (!item.start || (!item.start.dateTime && !item.start.date)) return;

          calendarEvents.push({
            id: item.id || '',
            summary: item.summary || '',
            description: item.description || '',
            location: item.location || '',
            start: item.start || {},
            end: item.end || {},
            calendarId: cal.id,
            calendarSummary: cal.summary,
          });
        });

        pageToken = data.nextPageToken || null;
        pageCount++;
      } while (pageToken && pageCount < maxPages);

      return calendarEvents;
    } catch (error: any) {
      if (error?.message === 'Unauthorized' || error?.message?.includes('403')) {
        throw error;
      }
      console.warn(`Error fetching events for calendar ${cal.id} (${cal.summary}):`, error);
      return calendarEvents;
    }
  });

  const results = await Promise.all(fetchPromises);
  results.forEach((events) => {
    allEvents.push(...events);
  });

  // Deduplicate events by id
  const uniqueEvents: CalendarEvent[] = [];
  const seenIds = new Set<string>();

  for (const event of allEvents) {
    if (!event.id) {
      uniqueEvents.push(event);
      continue;
    }
    if (!seenIds.has(event.id)) {
      seenIds.add(event.id);
      uniqueEvents.push(event);
    }
  }

  return { events: uniqueEvents, calendars: availableCalendars };
};
