export interface GoogleTaskList {
  id: string;
  title: string;
  updated: string;
}

export interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: "completed" | "needsAction";
  completed?: string;
  due?: string;
  updated: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  from: string;
  subject: string;
  date: string;
  body?: string;
}

export interface GoogleMeetInfo {
  eventId: string;
  summary: string;
  meetLink: string;
  startTime: string;
  endTime: string;
}

// ==========================================
// GOOGLE TASKS API SERVICES
// ==========================================

export const fetchTaskLists = async (accessToken: string): Promise<GoogleTaskList[]> => {
  try {
    const res = await fetch("https://tasks.googleapis.com/tasks/v1/users/@default/lists", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to fetch task lists: ${res.status}`);
    }

    const data = await res.json();
    return data.items || [];
  } catch (error) {
    console.warn("Error in fetchTaskLists:", error);
    throw error;
  }
};

export const fetchTasks = async (accessToken: string, listId: string): Promise<GoogleTask[]> => {
  try {
    const url = `https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks?showCompleted=true&showHidden=true&maxResults=50`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to fetch tasks: ${res.status}`);
    }

    const data = await res.json();
    return data.items || [];
  } catch (error) {
    console.warn("Error in fetchTasks:", error);
    throw error;
  }
};

export const createGoogleTask = async (
  accessToken: string,
  listId: string,
  task: { title: string; notes?: string; due?: string }
): Promise<GoogleTask> => {
  try {
    const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(task),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to create task: ${res.status}`);
    }

    return await res.json();
  } catch (error) {
    console.warn("Error in createGoogleTask:", error);
    throw error;
  }
};

export const updateGoogleTask = async (
  accessToken: string,
  listId: string,
  taskId: string,
  updates: Partial<GoogleTask>
): Promise<GoogleTask> => {
  try {
    const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${taskId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to update task: ${res.status}`);
    }

    return await res.json();
  } catch (error) {
    console.warn("Error in updateGoogleTask:", error);
    throw error;
  }
};

export const deleteGoogleTask = async (accessToken: string, listId: string, taskId: string): Promise<void> => {
  try {
    const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${listId}/tasks/${taskId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to delete task: ${res.status}`);
    }
  } catch (error) {
    console.warn("Error in deleteGoogleTask:", error);
    throw error;
  }
};


// ==========================================
// GMAIL API SERVICES
// ==========================================

export const fetchGmailMessages = async (accessToken: string, maxResults = 8): Promise<GmailMessage[]> => {
  try {
    const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=category:primary`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const err = await listRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to list emails: ${listRes.status}`);
    }

    const listData = await listRes.json();
    const messages = listData.messages || [];

    // Fetch individual message details in parallel
    const detailPromises = messages.map(async (msg: { id: string }) => {
      try {
        const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!detailRes.ok) return null;

        const detailData = await detailRes.json();
        const headers = detailData.payload?.headers || [];
        
        const subject = headers.find((h: any) => h.name.toLowerCase() === "subject")?.value || "(No Subject)";
        const from = headers.find((h: any) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
        const date = headers.find((h: any) => h.name.toLowerCase() === "date")?.value || "";

        return {
          id: detailData.id,
          threadId: detailData.threadId,
          snippet: detailData.snippet || "",
          from,
          subject,
          date,
        };
      } catch (err) {
        console.warn("Failed to fetch message details for ID:", msg.id, err);
        return null;
      }
    });

    const results = await Promise.all(detailPromises);
    return results.filter((m): m is GmailMessage => m !== null);
  } catch (error) {
    console.warn("Error in fetchGmailMessages:", error);
    throw error;
  }
};

export const sendGmailMessage = async (
  accessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<void> => {
  try {
    const emailLines = [
      `To: ${to}`,
      "Content-Type: text/html; charset=utf-8",
      "MIME-Version: 1.0",
      `Subject: ${subject}`,
      "",
      `<div>${body.replace(/\n/g, "<br />")}</div>`
    ];
    
    const emailStr = emailLines.join("\r\n");
    
    // Custom Base64url encoder
    const base64Safe = btoa(unescape(encodeURIComponent(emailStr)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64Safe }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to send email: ${res.status}`);
    }
  } catch (error) {
    console.warn("Error in sendGmailMessage:", error);
    throw error;
  }
};


// ==========================================
// GOOGLE MEET API SERVICES (VIA CALENDAR CONFERENCES)
// ==========================================

export const createMeetEvent = async (
  accessToken: string,
  meetingTitle: string,
  durationMinutes = 30
): Promise<GoogleMeetInfo> => {
  try {
    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
    const requestId = `meet-request-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const url = "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1";
    
    const body = {
      summary: meetingTitle || "Instant Google Meet Session",
      description: "Synchronized workspace meeting session created via HumanOS Companion.",
      start: {
        dateTime: startTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      },
      conferenceData: {
        createRequest: {
          requestId: requestId,
          conferenceSolutionKey: {
            type: "hangoutsMeet",
          },
        },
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
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Failed to create meeting event: ${res.status}`);
    }

    const data = await res.json();
    
    // Extract video call conference URI
    const entryPoints = data.conferenceData?.entryPoints || [];
    const videoCallEntryPoint = entryPoints.find((ep: any) => ep.entryPointType === "video");
    const meetLink = videoCallEntryPoint?.uri || data.htmlLink || "https://meet.google.com";

    return {
      eventId: data.id,
      summary: data.summary,
      meetLink: meetLink,
      startTime: startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      endTime: endTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
  } catch (error) {
    console.warn("Error in createMeetEvent:", error);
    throw error;
  }
};
