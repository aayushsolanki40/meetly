import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Avatar, Badge, Button, IconButton, Input } from '@/components/atoms';

describe('atoms', () => {
  it('Button renders variants and handles clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="danger" onClick={onClick}>
        Leave
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Leave' });
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn.className).toContain('bg-danger');
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('IconButton exposes an accessible label and pressed state', () => {
    render(<IconButton label="Raise hand" icon={<svg />} pressed />);
    expect(screen.getByRole('button', { name: 'Raise hand' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('Avatar shows the initial with a deterministic colour', () => {
    render(<Avatar name="grace hopper" />);
    const avatar = screen.getByRole('img', { name: 'grace hopper' });
    expect(avatar).toHaveTextContent('G');
    expect(avatar.style.backgroundColor).not.toBe('');
  });

  it('Badge hides at zero and caps large counts', () => {
    const { rerender, container } = render(<Badge count={0} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Badge count={150} />);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('Input links label, hint and error for assistive tech', () => {
    render(<Input label="Your name" error="Required" />);
    const input = screen.getByLabelText('Your name');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Required');
  });
});
