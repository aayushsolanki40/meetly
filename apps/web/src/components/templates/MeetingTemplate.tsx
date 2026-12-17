import type { ReactNode } from 'react';
import { ToastViewport } from '@/components/organisms';

export interface MeetingTemplateProps {
  stage: ReactNode;
  panel?: ReactNode;
  controls: ReactNode;
  overlay?: ReactNode;
  banner?: ReactNode;
}

/** Dark full-viewport call layout: stage (+ side panel) above the control bar. */
export function MeetingTemplate({ stage, panel, controls, overlay, banner }: MeetingTemplateProps) {
  return (
    <div
      className="bg-stage flex h-dvh flex-col overflow-hidden text-white"
      data-testid="meeting-room"
    >
      {banner}
      <div className="flex min-h-0 flex-1 gap-4 px-4 pt-4 max-sm:px-2 max-sm:pt-2">
        <section aria-label="Participants" className="relative min-h-0 min-w-0 flex-1">
          {stage}
          {overlay}
        </section>
        {panel}
      </div>
      {controls}
      <ToastViewport className="bottom-24" />
    </div>
  );
}
