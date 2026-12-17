import type { ReactNode } from 'react';
import { LandingTemplate } from './LandingTemplate';

export interface MessageTemplateProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
}

/** Centered status screen (left call, removed, invalid code, errors). */
export function MessageTemplate({ title, description, actions, footer }: MessageTemplateProps) {
  return (
    <LandingTemplate>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-24 text-center">
        <h1 className="text-ink text-[28px] font-normal leading-9 sm:text-4xl">{title}</h1>
        {description && <div className="text-muted max-w-md text-base">{description}</div>}
        {actions && (
          <div className="flex flex-wrap items-center justify-center gap-3">{actions}</div>
        )}
        {footer}
      </div>
    </LandingTemplate>
  );
}
