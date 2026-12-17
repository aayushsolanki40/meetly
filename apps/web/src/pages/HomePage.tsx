import { useNavigate } from 'react-router';
import { MeetingCodeForm } from '@/components/molecules';
import { FeatureCarousel, NewMeetingMenu } from '@/components/organisms';
import { LandingTemplate } from '@/components/templates';

export function HomePage() {
  const navigate = useNavigate();
  return (
    <LandingTemplate>
      <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 py-10 sm:px-10 lg:grid-cols-2 lg:gap-8 lg:px-14">
        <div className="flex max-w-xl flex-col gap-6 max-lg:mx-auto max-lg:items-center max-lg:text-center">
          <h1 className="text-ink text-4xl font-normal leading-tight tracking-tight sm:text-[44px] sm:leading-[52px]">
            Meet face to face, <br className="hidden sm:inline" />
            from anywhere
          </h1>
          <p className="text-muted text-lg sm:text-xl">
            Secure, high-quality video meetings right in your browser — no downloads, no sign-ups.
          </p>
          <div className="mt-4 flex flex-col items-stretch gap-4 sm:flex-row sm:items-start">
            <NewMeetingMenu />
            <MeetingCodeForm onJoin={(code) => navigate(`/${code}`)} />
          </div>
          <hr className="border-line mt-6 w-full" />
          <p className="text-muted text-sm">
            Up to 8 people per meeting · Screen sharing · Chat, reactions & hand raise
          </p>
        </div>
        <FeatureCarousel />
      </div>
    </LandingTemplate>
  );
}
