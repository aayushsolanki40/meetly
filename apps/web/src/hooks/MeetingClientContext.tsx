import { createContext, useContext } from 'react';
import type { MeetingClient } from '@/lib/MeetingClient';

export const MeetingClientContext = createContext<MeetingClient | null>(null);

export function useMeetingClient(): MeetingClient {
  const client = useContext(MeetingClientContext);
  if (!client) throw new Error('useMeetingClient must be used inside <MeetingClientContext>');
  return client;
}
