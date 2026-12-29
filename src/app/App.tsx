import { Provider } from 'react-redux';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { LoginPage } from '../features/auth/LoginPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { DrawPage } from '../features/draw/DrawPage';
import { GameEntry } from '../features/games/GameEntry';
import { GameLayout } from '../features/games/GameLayout';
import { HistoryPage } from '../features/games/HistoryPage';
import { PreparePage } from '../features/games/PreparePage';
import { SetupPage } from '../features/games/SetupPage';
import { SummaryPage } from '../features/games/SummaryPage';
import { GroupHomePage } from '../features/groups/GroupHomePage';
import { GroupLayout } from '../features/groups/GroupLayout';
import { GroupsPage } from '../features/groups/GroupsPage';
import { InvitePage } from '../features/groups/InvitePage';
import { MembersPage } from '../features/groups/MembersPage';
import { NewGroupPage } from '../features/groups/NewGroupPage';
import { PlayerPage } from '../features/players/PlayerPage';
import { PlayersPage } from '../features/players/PlayersPage';
import { RoundSetsPage } from '../features/sets/RoundSetsPage';
import { NotFoundPage } from '../shared/ui/NotFoundPage';
import { store } from './store';

const router = createBrowserRouter([
  { path: '/', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/groups', element: <GroupsPage /> },
      { path: '/groups/new', element: <NewGroupPage /> },
      { path: '/invite/:token', element: <InvitePage /> },
      {
        path: '/g/:slug',
        element: <GroupLayout />,
        children: [
          { index: true, element: <GroupHomePage /> },
          { path: 'history', element: <HistoryPage /> },
          { path: 'players', element: <PlayersPage /> },
          { path: 'players/:playerId', element: <PlayerPage /> },
          { path: 'settings', element: <MembersPage /> },
          {
            path: ':gameNo',
            element: <GameLayout />,
            children: [
              { index: true, element: <GameEntry /> },
              { path: 'setup', element: <SetupPage /> },
              { path: 'r/:roundNo/prepare', element: <PreparePage /> },
              { path: 'r/:roundNo/draw', element: <DrawPage /> },
              { path: 'r/:roundNo/sets', element: <RoundSetsPage /> },
              { path: 'summary', element: <SummaryPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);

export function App() {
  return (
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  );
}
