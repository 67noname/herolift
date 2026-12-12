'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { en, ru } from '@/lib/i18n';

import { getSupabase } from '@/lib/supabase';
import { formatWeight, formatDate, type Language } from '@/lib/format';
import { useRef } from 'react';
function usePreferences() {
  const [language, selectLanguage] = useState<Language>('ru');
  const [ready, setReady] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [theme, selectTheme] = useState('graphite');
  function applyTheme(value: unknown) {
    if (value !== 'green' && value !== 'mono' && value !== 'graphite') return;
    const root = document.documentElement;
    if (root.dataset.theme !== value) {
      root.classList.add('theme-changing');
      root.dataset.theme = value;
      void root.offsetWidth;
      requestAnimationFrame(() => root.classList.remove('theme-changing'));
    }
    selectTheme(value);
    localStorage.setItem('theme', value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      value === 'green' ? '#07120a' : value === 'mono' ? '#000000' : '#050505');
  }
  async function changeTheme(value: string) {
    revision.current++;
    applyTheme(value);
    try {
      const result = await getSupabase()?.auth.updateUser({ data: { theme: value } });
      setSyncFailed(Boolean(result?.error));
    } catch { setSyncFailed(true); }
  }
  const revision = useRef(0);
  useEffect(() => {
    const saved: Language = document.documentElement.lang === 'ru' ? 'ru' : 'en';
    applyTheme(document.documentElement.dataset.theme || 'graphite');
    selectLanguage(saved);
    setReady(true);
    const client = getSupabase();
    if (!client) return;
    let active = true;
    const sync = async () => {
      const version = revision.current;
      const { data } = await client.auth.getUser();
      if (active && version === revision.current) applyTheme(data.user?.user_metadata?.theme);
      const remote = data.user?.user_metadata?.language;
      if (active && version === revision.current && (remote === 'en' || remote === 'ru')) {
        selectLanguage(remote);
        document.documentElement.lang = remote;
        localStorage.setItem('language', remote);
      }
    };
    const { data } = client.auth.onAuthStateChange((_event: string, session: {user?: {user_metadata?: {theme?: string; language?: string}}} | null) => {
      if (active) applyTheme(session?.user?.user_metadata?.theme);
      const remote = session?.user?.user_metadata?.language;
      if (active && (remote === 'ru' || remote === 'en')) {
        selectLanguage(remote);
        document.documentElement.lang = remote;
        localStorage.setItem('language', remote);
      }
    });
    const refresh = async () => {
      if (document.visibilityState === 'visible' && navigator.onLine &&
          (await client.auth.getSession()).data.session) await sync();
    };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => { active = false; data.subscription.unsubscribe(); window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    const update = () => {
      const theme = root.dataset.theme || 'graphite';
      document.querySelector('link[rel="manifest"]')?.setAttribute('href',
        '/app-manifest?theme=' + encodeURIComponent(theme) + '&lang=' + language);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [ready, language]);

  async function setLanguage(next: Language) {
    localStorage.setItem('language', next);
    document.documentElement.lang = next;
    selectLanguage(next);
    revision.current++;
    setSyncFailed(false);
    try {
      const result = await getSupabase()?.auth.updateUser({ data: { language: next } });
      setSyncFailed(Boolean(result?.error));
    } catch { setSyncFailed(true); }
  }
  const t = language === 'en' ? en : ru;
  function label(value: string) {
    for (const key of ['technique', 'unload', 'strength', 'easy'] as const) {
      if (value === ru.editor[key]) return t.editor[key];
    }
    for (const key of ['excellent', 'good', 'normal', 'hard'] as const) {
      if (value === key) return t.home[key];
    }
    return value;
  }
  const weight = (kg: number) => formatWeight(kg, language);
  const dateText = (value: string) => formatDate(value, language);
  return { theme, changeTheme, ready, syncFailed, language, setLanguage, t, label, weight, dateText };
}
const LanguageContext = createContext<ReturnType<typeof usePreferences> | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const prefs = usePreferences();
  return <LanguageContext.Provider value={prefs}>{prefs.ready && children}</LanguageContext.Provider>;
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider required');
  return context;
}
