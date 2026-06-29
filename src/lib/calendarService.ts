export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  status?: string;
  htmlLink?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}

export const fetchUpcomingEvents = async (accessToken: string): Promise<GoogleCalendarEvent[]> => {
  try {
    // Fetch upcoming 10 events from primary calendar
    const nowISO = new Date().toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      nowISO
    )}&orderBy=startTime&singleEvents=true&maxResults=15`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Failed to fetch events: ${res.status}`);
    }

    const data = await res.json();
    return data.items || [];
  } catch (error) {
    console.warn("Error in fetchUpcomingEvents:", error);
    throw error;
  }
};

export const createCalendarEvent = async (
  accessToken: string,
  event: {
    title: string;
    description?: string;
    startTime: string; // ISO String
    endTime: string; // ISO String
  }
): Promise<GoogleCalendarEvent> => {
  try {
    const url = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const body = {
      summary: event.title,
      description: event.description || "Created via HumanOS Cognitive Companion",
      start: {
        dateTime: event.startTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      },
      end: {
        dateTime: event.endTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Failed to create event: ${res.status}`);
    }

    return await res.json();
  } catch (error) {
    console.warn("Error in createCalendarEvent:", error);
    throw error;
  }
};

export const deleteCalendarEvent = async (accessToken: string, eventId: string): Promise<void> => {
  try {
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Failed to delete event: ${res.status}`);
    }
  } catch (error) {
    console.warn("Error in deleteCalendarEvent:", error);
    throw error;
  }
};
