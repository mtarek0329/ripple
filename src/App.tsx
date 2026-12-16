import { createBrowserRouter, Navigate, RouterProvider, type RouteObject } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { CandidateLayout } from './components/layout/SubTabs';
import { DisruptionIncidentPage } from './pages/DisruptionIncident';
import { TimetableBoardPage } from './pages/TimetableBoard';
import { ImpactPanelPage } from './pages/ImpactPanel';
import { HeatmapPage } from './pages/Heatmap';
import { AffectedStudentsPage } from './pages/AffectedStudents';
import { SettingsPage } from './pages/Settings';
import { ComingSoonPage } from './pages/ComingSoon';

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Navigate to="/incidents" replace /> },
      { path: '/incidents', element: <DisruptionIncidentPage /> },
      { path: '/incidents/:id', element: <DisruptionIncidentPage /> },
      { path: '/timetable', element: <TimetableBoardPage /> },
      {
        element: <CandidateLayout />,
        children: [
          { path: '/impact/:candidateId', element: <ImpactPanelPage /> },
          { path: '/heatmap/:candidateId', element: <HeatmapPage /> },
          { path: '/heatmap/:candidateId/by-course', element: <HeatmapPage byCourse /> },
          { path: '/students/:candidateId', element: <AffectedStudentsPage /> },
        ],
      },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/spring/:feature', element: <ComingSoonPage /> },
      { path: '*', element: <Navigate to="/incidents" replace /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export default function App() {
  return <RouterProvider router={router} />;
}
