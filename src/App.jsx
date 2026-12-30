import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/index.js';
import {
  CardsPage,
  HomePage,
  LeaderboardPage,
  OnlineLobbyPage,
  PlayPage,
  PuzzlesPage,
  SettingsPage,
} from './pages/index.js';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/play" element={<PlayPage />} />
          <Route path="/online" element={<OnlineLobbyPage />} />
          <Route path="/puzzles" element={<PuzzlesPage />} />
          <Route path="/puzzles/:puzzleId" element={<PuzzlesPage />} />
          <Route path="/cards" element={<CardsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
