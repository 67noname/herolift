'use client';

import { useLanguage } from '@/components/language-provider';
import { networkMessage, timeoutMessage } from '@/lib/network';
import { useEffect, useState } from 'react';
import { BottomNav } from '@/components/layout/bottom-nav';
import { HomePage } from '@/components/pages/home-page';
import { HistoryPage } from '@/components/pages/history-page';
import { AnalyticsPage } from '@/components/pages/analytics-page';
import { RecordsPage } from '@/components/pages/records-page';
import { SettingsPage } from '@/components/pages/settings-page';
import { LoginPage } from '@/components/auth/login-page';
import { SetupPage } from '@/components/setup/setup-page';
import { useAuth } from '@/hooks/useAuth';
import { useWorkouts } from '@/hooks/useWorkouts';

export default function App() {
  const { language } = useLanguage();
  const [online, setOnline] = useState(navigator.onLine);
  const [currentTab, setCurrentTab] = useState('home');
  const { user, loading: authLoading, isConfigured } = useAuth();
  const {
    workouts,
    loading,
    error, retry,
    addWorkout,
    updateWorkout,
    deleteWorkout,
    clearAllWorkouts,
  } = useWorkouts(user?.id || null);

  useEffect(() => {
    function reconnect() { setOnline(true); if (error) retry(); }
    function offline() { setOnline(false); }
    window.addEventListener('online', reconnect);
    window.addEventListener('offline', offline);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.error);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('offline', offline);
    };
  }, [retry, error]);
  const loadingText = language === 'ru' ? 'Загрузка…' : 'Loading…';
  const issue = !online ? { code: 'offline' } : error;
  const status = <section className={`grid justify-center text-center gap-4 p-6 ${issue ? 'min-h-[75dvh] content-center' : 'pwa-loading min-h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] content-center'}`} aria-live="polite">
    {Boolean(issue) && <h1 className="text-3xl font-bold text-primary">HeroLift</h1>}
    <p>{(issue as {code?: string})?.code === 'timeout'
      ? timeoutMessage(language)
      : issue ? networkMessage(issue, language) : loadingText}</p>
    {Boolean(issue) && <button className="bg-primary text-primary-foreground rounded-full py-3 px-5" onClick={() => {
      setOnline(navigator.onLine); if (error) retry();
    }}>{language === 'ru' ? 'Повторить' : 'Try again'}</button>}
  </section>;
  if (!online && !user) return status;

  if (!isConfigured) {
    return <SetupPage />;
  }

  if (authLoading) {
    return (
      <div className="pwa-loading min-h-dvh bg-background flex items-center justify-center">
        <div className="relative text-center">
          <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin absolute bottom-full left-1/2 -translate-x-1/2 mb-4" />
          <p className="text-muted-foreground">{loadingText}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <>
      {!online && status}
      <main hidden={!online} className="min-h-screen bg-background pb-24">
      {currentTab !== 'settings' && (error || loading) ? status : <>
      {currentTab === 'home' && (
        <HomePage workouts={workouts} onWorkoutAdded={addWorkout} />
      )}
      {currentTab === 'history' && (
                <HistoryPage
          workouts={workouts}
          onWorkoutDeleted={deleteWorkout}
          onWorkoutUpdated={updateWorkout}
        />
      )}
      {currentTab === 'analytics' && <AnalyticsPage workouts={workouts} />}
      {currentTab === 'records' && <RecordsPage workouts={workouts} />}
      </>}
      {currentTab === 'settings' && (
        <SettingsPage
          workouts={workouts}
          loading={loading}
          error={error ? networkMessage(error, language) : null}
          onClearAllWorkouts={clearAllWorkouts}
        />
      )}

      <BottomNav currentTab={currentTab} onTabChange={setCurrentTab} />
      </main>
    </>
  );
}
