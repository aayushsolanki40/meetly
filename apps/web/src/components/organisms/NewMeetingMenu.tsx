import { useState } from 'react';
import { Link2, Plus, Video } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button, Spinner } from '@/components/atoms';
import { CopyField, Dialog, Menu } from '@/components/molecules';
import { api } from '@/lib/api';
import { meetingUrl } from '@/lib/format';
import { toast } from '@/store/toastStore';

/** "New meeting" split action: create a link for later or start instantly. */
export function NewMeetingMenu() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [laterCode, setLaterCode] = useState<string | null>(null);

  const create = async (instant: boolean) => {
    setBusy(true);
    try {
      const { code } = await api.createMeeting();
      if (instant) navigate(`/${code}`);
      else setLaterCode(code);
    } catch {
      toast('Could not create a meeting. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Menu
        items={[
          {
            id: 'later',
            label: 'Create a meeting for later',
            icon: <Link2 />,
            onSelect: () => void create(false),
          },
          {
            id: 'instant',
            label: 'Start an instant meeting',
            icon: <Plus />,
            onSelect: () => void create(true),
          },
        ]}
        trigger={(props) => (
          <Button
            size="lg"
            leadingIcon={busy ? <Spinner className="size-5" /> : <Video />}
            disabled={busy}
            className="rounded-md px-5 sm:rounded-full"
            {...props}
          >
            New meeting
          </Button>
        )}
      />
      <Dialog
        open={!!laterCode}
        onClose={() => setLaterCode(null)}
        title="Here's the link to your meeting"
      >
        <p className="text-muted text-sm">
          Copy this link and send it to people you want to meet with. Save it so you can use it
          later, too.
        </p>
        {laterCode && <CopyField value={meetingUrl(laterCode)} />}
        <div className="flex justify-end">
          <Button variant="text" onClick={() => laterCode && navigate(`/${laterCode}`)}>
            Join now
          </Button>
        </div>
      </Dialog>
    </>
  );
}
