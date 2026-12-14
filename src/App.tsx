import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ExamDataProvider, useExamData } from './context/ExamDataContext';
import { useTheme } from './hooks/useTheme';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { PracticePage } from './pages/PracticePage';
import { MockListPage } from './pages/MockListPage';
import { MockTestPage } from './pages/MockTestPage';
import { AdminKeyPage } from './pages/AdminKeyPage';

const AppShell: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { loading, error } = useExamData();
  const location = useLocation();

  // Hide global navbar during active timed CBT session (when not viewing a saved result)
  const isMockSessionRoute =
    location.pathname.startsWith('/mock/') && !location.search.includes('result=');

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Loading WBAAS Prelims question bank...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Could Not Load Dataset
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <p className="text-xs text-slate-500">
            Verify that <code>public/data/manifest.json</code> and{' '}
            <code>public/data/all_questions.json</code> exist.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {!isMockSessionRoute && <Navbar theme={theme} onToggleTheme={toggleTheme} />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/mock" element={<MockListPage />} />
          <Route path="/mock/:testId" element={<MockTestPage />} />
          <Route path="/admin" element={<AdminKeyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <ExamDataProvider>
        <AppShell />
      </ExamDataProvider>
    </BrowserRouter>
  );
}
