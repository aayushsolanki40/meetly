import { useNavigate } from 'react-router';
import { Button } from '@/components/atoms';
import { MessageTemplate } from '@/components/templates';

export function NotFoundPage({
  title = 'Check your meeting code',
  description = 'Make sure you entered the correct meeting code in the URL, for example: abc-defg-hij',
}: {
  title?: string;
  description?: string;
}) {
  const navigate = useNavigate();
  return (
    <MessageTemplate
      title={title}
      description={description}
      actions={<Button onClick={() => navigate('/')}>Return to home screen</Button>}
    />
  );
}
