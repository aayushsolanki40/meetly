import { useState, type FormEvent } from 'react';
import { Keyboard } from 'lucide-react';
import { normalizeMeetingCode } from '@meetly/shared';
import { Button, Input } from '@/components/atoms';

export interface MeetingCodeFormProps {
  onJoin: (code: string) => void;
}

/** "Enter a code or link" input with an inline Join action. */
export function MeetingCodeForm({ onJoin }: MeetingCodeFormProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = normalizeMeetingCode(value);
    if (!code) {
      setError('Enter a valid meeting code, like abc-defg-hij');
      return;
    }
    onJoin(code);
  };

  return (
    <form onSubmit={submit} className="flex items-start gap-2" noValidate>
      <Input
        label="Enter a code or link"
        hideLabel
        placeholder="Enter a code or link"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(undefined);
        }}
        leadingIcon={<Keyboard />}
        error={error}
        className="w-full sm:w-64"
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="submit" variant="text" size="lg" disabled={!value.trim()} className="px-4">
        Join
      </Button>
    </form>
  );
}
