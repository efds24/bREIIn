import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { Chatbot } from './components/Chatbot';
import { Dashboard } from './components/Dashboard';
import { Archivos } from './components/Archivos';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [
      {
        index: true,
        Component: Chatbot,
      },
      {
        path: 'dashboard',
        Component: Dashboard,
      },
      {
        path: 'archivos',
        Component: Archivos,
      },
    ],
  },
]);
