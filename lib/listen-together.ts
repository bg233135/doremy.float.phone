"use client";

export type ListenTogetherStatus =
  | "pending"
  | "active"
  | "declined"
  | "ended"
  | "cancelled";

export interface ListenTogetherSession {
  id: string;
  characterId: string;
  invitedBy: "user" | "character";
  status: ListenTogetherStatus;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  songTitle?: string;
  songArtist?: string;
}

const STORAGE_KEY = "float_listen_together_v1";

export const LISTEN_TOGETHER_EVENT =
  "float-listen-together-updated";

export function getListenTogether():
  ListenTogetherSession | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(
  session: ListenTogetherSession
): ListenTogetherSession {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(session)
  );

  window.dispatchEvent(
    new CustomEvent(LISTEN_TOGETHER_EVENT, {
      detail: session
    })
  );

  return session;
}

export function inviteListenTogether(
  characterId: string,
  invitedBy: "user" | "character",
  songTitle?: string,
  songArtist?: string
): ListenTogetherSession | null {
  if (!characterId) return null;

  const current = getListenTogether();

  if (
    current?.status === "active" ||
    current?.status === "pending"
  ) {
    return null;
  }

  return saveSession({
    id: crypto.randomUUID(),
    characterId,
    invitedBy,
    status: "pending",
    createdAt: Date.now(),
    startedAt: null,
    endedAt: null,
    songTitle,
    songArtist
  });
}

export function respondListenTogether(
  sessionId: string,
  responder: "user" | "character",
  accepted: boolean
): ListenTogetherSession | null {
  const current = getListenTogether();

  if (
    !current ||
    current.id !== sessionId ||
    current.status !== "pending" ||
    current.invitedBy === responder
  ) {
    return null;
  }

  return saveSession({
    ...current,
    status: accepted ? "active" : "declined",
    startedAt: accepted ? Date.now() : null,
    endedAt: accepted ? null : Date.now()
  });
}

export function endListenTogether(
  sessionId: string
): ListenTogetherSession | null {
  const current = getListenTogether();

  if (
    !current ||
    current.id !== sessionId ||
    current.status !== "active"
  ) {
    return null;
  }

  return saveSession({
    ...current,
    status: "ended",
    endedAt: Date.now()
  });
}

export function cancelListenTogether(
  sessionId: string,
  requester: "user" | "character"
): ListenTogetherSession | null {
  const current = getListenTogether();

  if (
    !current ||
    current.id !== sessionId ||
    current.status !== "pending" ||
    current.invitedBy !== requester
  ) {
    return null;
  }

  return saveSession({
    ...current,
    status: "cancelled",
    endedAt: Date.now()
  });
}

export function updateListenTogetherSong(
  songTitle: string,
  songArtist?: string
): ListenTogetherSession | null {
  const current = getListenTogether();

  if (!current || current.status !== "active") {
    return null;
  }

  if (
    current.songTitle === songTitle &&
    current.songArtist === songArtist
  ) {
    return current;
  }

  return saveSession({
    ...current,
    songTitle,
    songArtist
  });
}

export function getListenTogetherElapsed(
  session = getListenTogether()
): number {
  if (!session?.startedAt) return 0;

  const end = session.endedAt ?? Date.now();

  return Math.max(
    0,
    Math.floor((end - session.startedAt) / 1000)
  );
}
