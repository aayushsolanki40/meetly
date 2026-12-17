import { createBrowserRouter, RouterProvider } from 'react-router';
import { HomePage } from '@/pages/HomePage';
import { MeetingPage } from '@/pages/MeetingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/:code', element: <MeetingPage /> },
  {
    path: '*',
    element: (
      <NotFoundPage
        title="Page not found"
        description="The page you are looking for doesn't exist."
      />
    ),
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
