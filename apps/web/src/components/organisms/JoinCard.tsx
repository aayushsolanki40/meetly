import { useState, type FormEvent } from 'react';
import { LIMITS } from '@meetly/shared';
import { Button, Input, Spinner } from '@/components/atoms';
import { plural } from '@/lib/format';

export interface JoinCardProps {
  participantCount: number | null;
  defaultName: string;
  joining: boolean;
  error?: string | null;
  onJoin: (name: string) => void;
  onNameChange?: (name: string) => void;
}

export function JoinCard({
  participantCount,
  defaultName,
  joining,
  error,
  onJoin,
  onNameChange,
}: JoinCardProps) {
  const [name, setName] = useState(defaultName);
  const trimmed = name.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (trimmed && !joining) onJoin(trimmed);
  };

  const presence =
    participantCount === null
      ? 'Checking who is here…'
      : participantCount === 0
        ? 'No one else is here'
        : `${plural(participantCount, 'person', 'people')} ${participantCount === 1 ? 'is' : 'are'} in this call`;

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-sm flex-col items-center gap-6 text-center"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-ink text-[28px] font-normal leading-9">Ready to join?</h1>
        <p className="text-muted text-sm" data-testid="presence">
          {presence}
        </p>
      </div>
      <Input
        label="Your name"
        placeholder="What's your name?"
        value={name}
        maxLength={LIMITS.NAME_MAX}
        autoComplete="name"
        autoFocus={!defaultName}
        onChange={(e) => {
          setName(e.target.value);
          onNameChange?.(e.target.value);
        }}
        className="w-full text-left"
        hint={`${trimmed.length}/${LIMITS.NAME_MAX}`}
      />
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={!trimmed || joining}
        className="min-w-40"
        leadingIcon={joining ? <Spinner className="size-5" label="Joining" /> : undefined}
      >
        {joining ? 'Joining…' : 'Join now'}
      </Button>
    </form>
  );
}
