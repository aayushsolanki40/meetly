import type { ClientConfigDTO, MeetingDTO } from '@meetly/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export const api = {
  createMeeting: () => request<MeetingDTO>('/meetings', { method: 'POST' }),
  getMeeting: (code: string) => request<MeetingDTO>(`/meetings/${encodeURIComponent(code)}`),
  getClientConfig: () => request<ClientConfigDTO>('/config'),
};
