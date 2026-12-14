import { CalendarEvent } from '@/src/types';

export const fetchCalendarEvents = async (
  accessToken: string,
  monthsBack: number,
  monthsFwd: number
): Promise<CalendarEvent[]> => {
  const now = new Date();
  const safeMonthsBack = monthsBack ?? 15;
  const safeMonthsFwd = monthsFwd ?? 3;
  const start = new Date(now.getFullYear(), now.getMonth() - safeMonthsBack, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + safeMonthsFwd + 1, 1, 23, 59, 59, 999);

  const startIso = start.toISOString();
  const endIso = end.toISOString();

  let calendarsToFetch: Array<{ id: string; summary: string }> = [{ id: 'primary', summary: 'Principal' }];

  try {
    const listResponse = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (listResponse.ok) {
      const listData = await listResponse.json();
      const items = listData.items || [];

      // Filter calendars to fetch:
      // Include primary, and any other relevant shared / shift / work calendars
      // Ignore purely noisy public calendars (holidays, contacts, weather)
      const filtered = items.filter((item: any) => {
        if (!item.id || item.id === 'primary') return false; // Primary is already explicitly added first

        const idLower = (item.id || '').toLowerCase();
        const summaryLower = (item.summary || '').toLowerCase();

        const isNoisy =
          idLower.includes('#holiday@group.v.calendar.google.com') ||
          idLower.includes('holiday@group.calendar.google.com') ||
          idLower.includes('addressbook#contacts') ||
          idLower.includes('contacts@group.v.calendar.google.com') ||
          summaryLower.includes('feriados no brasil') ||
          summaryLower.includes('feriados nacionais') ||
          summaryLower.includes('holidays in') ||
          summaryLower.includes('aniversários') ||
          summaryLower.includes('birthdays') ||
          summaryLower.includes('fases da lua');

        if (isNoisy) return false;

        // Keep all active, selected, or non-hidden calendars
        if (item.selected === false && item.hidden === true) return false;
        return true;
      });

      calendarsToFetch = [
        { id: 'primary', summary: 'Principal' },
        ...filtered.map((item: any) => ({
          id: item.id,
          summary: item.summary || 'Agenda Compartilhada',
        })),
      ];
    } else if (listResponse.status === 401) {
      throw new Error('Unauthorized');
    } else {
      console.warn('Could not fetch calendar list, status:', listResponse.status);
    }
  } catch (err: any) {
    if (err?.message === 'Unauthorized') {
      throw err;
    }
    console.warn('Could not fetch calendar list, falling back to primary:', err);
  }

  const allEvents: CalendarEvent[] = [];

  // Fetch events for each calendar with pagination support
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
          if (cal.id === 'primary' && response.status === 403) {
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

  return uniqueEvents;
};

