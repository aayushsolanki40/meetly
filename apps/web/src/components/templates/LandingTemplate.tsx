import type { ReactNode } from 'react';
import { AppHeader, ToastViewport } from '@/components/organisms';

/** Light, header-first layout used by the home and lobby screens. */
export function LandingTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-white">
      <AppHeader />
      <main className="flex flex-1 flex-col">{children}</main>
      <ToastViewport />
    </div>
  );
}
