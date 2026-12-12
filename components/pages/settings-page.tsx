'use client';
import { showMessage } from '@/lib/dialog';

import { Trash2, Image, LogOut, Loader, FileSpreadsheet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { networkMessage } from '@/lib/network';
import { useLanguage } from '@/components/language-provider';
import { useAuth } from '@/hooks/useAuth';
import type { Workout } from '@/lib/types';
import { getSupabase } from '@/lib/supabase';
import { downloadWorkoutExcel } from '@/lib/export-excel';

interface SettingsPageProps {
  onLogout?: () => void;
  workouts: Workout[];
  loading: boolean;
  error: string | null;
  onClearAllWorkouts: () => Promise<void>;
}

type SoundMode = 'on' | 'off';

export function SettingsPage({
  onLogout,
  workouts,
  loading,
  error,
  onClearAllWorkouts,
}: SettingsPageProps) {
  const { t, language, setLanguage, theme, changeTheme, syncFailed, weight } = useLanguage();

  const [isExporting, setIsExporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [soundMode, setSoundMode] = useState<SoundMode>('on');

  const { logout } = useAuth();

  useEffect(() => {
    const savedSoundMode =
      (localStorage.getItem('soundMode') as SoundMode | null) || 'on';

    setSoundMode(savedSoundMode);
  }, []);

  const changeSoundMode = (newMode: SoundMode) => {
    setSoundMode(newMode);
    localStorage.setItem('soundMode', newMode);
  };

  async function authorizeExport(format: 'excel' | 'png') {
    const { data: seconds, error } = await getSupabase().rpc('request_workout_export', { p_format: format });
    if (error) throw new Error(networkMessage(error, language));
    if (!Number.isInteger(seconds) || seconds < 0) throw new Error(networkMessage({}, language));
    if (seconds === 0) return true;
    const wait = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    const name = format === 'excel' ? 'Excel' : 'PNG';
    await showMessage(language === 'ru'
      ? `Повторный экспорт ${name} будет доступен через ${wait} (мин:сек).`
      : `You can export ${name} again in ${wait} (min:sec).`);
    return false;
  }

  const handleExportExcel = async () => {
    if (loading) return;

    if (error) {
      void showMessage(t.ui.couldNotLoadWorkoutsRetryLoading);
      return;
    }

    if (workouts.length === 0) {
      void showMessage(t.ui.noWorkoutsToExport);
      return;
    }

    try {
      await downloadWorkoutExcel(workouts, language, () => authorizeExport('excel'));
    } catch (err) {
      console.error('Ошибка экспорта Excel:', err);
      void showMessage(
        err instanceof Error
          ? err.message
          : t.ui.couldNotCreateSpreadsheet
      );
    }
  };

  const handleExportPNG = async () => {
    if (isExporting) return;

    if (loading || error) {
      void showMessage(
        loading
          ? t.ui.workoutsAreLoadingTryAgainShortly
          : t.ui.couldNotLoadWorkoutsRetryLoading
      );
      return;
    }

    setIsExporting(true);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;

      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error(t.ui.couldNotCreateTheImage);
      }

      const styles = getComputedStyle(document.documentElement);
      const color = (name: string) => styles.getPropertyValue('--' + name).trim();
      const accent = color('primary');
      const fontFamily = 'Arial, Helvetica, sans-serif';

      const formatNumber = (value: number) =>
        value.toLocaleString(language, {
          maximumFractionDigits: 2,
        });

      const drawText = (
        text: string,
        x: number,
        y: number,
        size: number,
        color: string,
        maxWidth: number,
        bold = false,
        align: CanvasTextAlign = 'left'
      ) => {
        ctx.textAlign = align;
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = color;

        let fontSize = size;

        const setFont = () => {
          ctx.font = `${bold ? '700' : '400'} ${fontSize}px ${fontFamily}`;
        };

        setFont();

        while (ctx.measureText(text).width > maxWidth && fontSize > 12) {
          fontSize -= 1;
          setFont();
        }

        ctx.fillText(text, x, y, maxWidth);
      };

      const roundedRect = (
        x: number,
        y: number,
        width: number,
        height: number,
        radius: number
      ) => {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(
          x + width,
          y + height,
          x + width - radius,
          y + height
        );
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
      };

      const totalWorkouts = workouts.length;

      const totalSets = workouts.reduce(
        (total, workout) => total + workout.sets.length,
        0
      );

      const totalTonnage = workouts.reduce(
        (total, workout) =>
          total +
          workout.sets.reduce(
            (sum, set) => sum + set.weight * set.reps,
            0
          ),
        0
      );

      const personalBest = workouts.reduce(
        (best, workout) =>
          workout.sets.reduce(
            (maximum, set) => Math.max(maximum, set.weight),
            best
          ),
        0
      );

      const sumWeights = workouts.reduce(
        (total, workout) =>
          total + workout.sets.reduce((sum, set) => sum + set.weight, 0),
        0
      );

      const averageWeight =
        totalSets > 0 ? sumWeights / totalSets : 0;

      const stats = [
        {
          label: t.ui.personalBest,
          value: `${weight(personalBest)} ${t.common.kg}`,
        },
        {
          label: t.ui.averageWeight,
          value: `${weight(averageWeight)} ${t.common.kg}`,
        },
        {
          label: t.ui.totalTonnage,
          value: `${weight(totalTonnage)} ${t.common.kg}`,
        },
        {
          label: t.ui.workoutsText,
          value: formatNumber(totalWorkouts),
        },
      ];

      ctx.fillStyle = color('background');
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      drawText(
        'HeroLift',
        540,
        140,
        72,
        accent,
        952,
        true,
        'center'
      );

      drawText(
        t.ui.allTimeStats,
        540,
        200,
        28,
        color('muted-foreground'),
        952,
        false,
        'center'
      );

      const cardWidth = 464;
      const cardHeight = 280;
      const gap = 24;
      const left = 64;
      const top = 280;

      stats.forEach((stat, index) => {
        const x = left + (index % 2) * (cardWidth + gap);
        const y = top + Math.floor(index / 2) * (cardHeight + gap);
        const centerX = x + cardWidth / 2;

        roundedRect(x, y, cardWidth, cardHeight, 32);

        ctx.fillStyle = color('card');
        ctx.fill();

        ctx.strokeStyle = color('border');
        ctx.lineWidth = 2;
        ctx.stroke();

        drawText(
          stat.label,
          centerX,
          y + 82,
          38,
          color('foreground'),
          cardWidth - 64,
          true,
          'center'
        );

        drawText(
          stat.value,
          centerX,
          y + 190,
          60,
          accent,
          cardWidth - 64,
          true,
          'center'
        );
      });

      const today = new Date();

      drawText(
        `${language === 'ru' ? 'Дата выгрузки' : 'Export date'}: ${today.toLocaleDateString(language)}`,
        540,
        968,
        24,
        color('muted-foreground'),
        952,
        false,
        'center'
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error(t.ui.couldNotCreatePng));
          }
        }, 'image/png');
      });

      if (!await authorizeExport('png')) return;
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `HeroLift-${today.getFullYear()}-${month}-${day}.png`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error('Ошибка экспорта PNG:', err);
      void showMessage(
        err instanceof Error
          ? err.message
          : t.ui.couldNotSaveImage
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearAll = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await onClearAllWorkouts();
      setShowDeleteConfirm(false);
    } catch (err) {
      console.error('Ошибка удаления данных:', err);
      void showMessage(networkMessage(err, language));
    } finally {
      setClearing(false);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const result = await logout();
      if (!result.success) throw new Error(result.error);

      if (onLogout) {
        onLogout();
      }
    } catch (err) {
      console.error('Ошибка выхода:', err);
      void showMessage(err instanceof Error ? err.message : networkMessage(err, language));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="px-4 pt-6 pb-4">
      <div>
        <h1 className="text-3xl font-bold text-primary mb-1">
          <span aria-hidden="true" className="me-1.5">⚙️</span>{t.settings.title}
        </h1>

        <p className="text-muted-foreground text-sm">
          {t.nav.settings}
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <button
          type="button"
          onClick={handleExportPNG}
          disabled={isExporting || loading}
          className="w-full bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl flex items-center justify-between group disabled:opacity-50 hover:bg-card/60 hover:border-border/40 transition-colors duration-300"
        >
          <div className="text-left">
            <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
              {t.settings.exportPNG}
            </h3>

            <p className="text-sm text-muted-foreground">
              <span aria-hidden="true" className="me-1.5">📊</span>{t.ui.shareResults}
            </p>
          </div>

          <Image
            size={24}
            className="text-primary group-hover:scale-110 transition-transform"
          />
        </button>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={loading}
          className="w-full bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl flex items-center justify-between group disabled:opacity-50 hover:bg-card/60 hover:border-border/40 transition-colors duration-300"
        >
          <div className="text-left">
            <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
              {t.ui.exportExcel}
            </h3>

            <p className="text-sm text-muted-foreground">
              {t.ui.allWorkoutsInAnXlsxFile}
            </p>
          </div>

          <FileSpreadsheet
            size={24}
            className="text-primary group-hover:scale-110 transition-transform"
          />
        </button>

        <section className="bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl">
          <h3 className="font-semibold mb-4">🌐 {language === 'ru' ? 'Язык приложения' : 'App language'}</h3>
          <div className="flex bg-secondary rounded-full p-1">
            {(['ru', 'en'] as const).map(code => (
              <button type="button" key={code} lang={code} aria-pressed={language === code}
                onClick={() => setLanguage(code)}
                className={`flex-1 py-2 rounded-full text-sm font-medium ${language === code ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
                {code === 'ru' ? 'Русский' : 'English'}
              </button>
            ))}
          </div>
          {syncFailed && <p role="alert">{language === 'ru' ? 'Настройка сохранена на устройстве. Повторите выбор для синхронизации.' : 'Preference saved on this device. Select it again to retry sync.'}</p>}
        </section>

        <div className="bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-foreground">
                <span aria-hidden="true" className="me-1.5">🎨</span>{t.ui.appTheme}
              </h3>

              <p className="text-sm text-muted-foreground">
                {t.ui.chooseYourHeroliftTheme}
              </p>
            </div>
          </div>

          <div className="flex bg-secondary rounded-full p-1">
            <button
              type="button"
              aria-pressed={theme === 'graphite'}
              onClick={() => changeTheme('graphite')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                theme === 'graphite'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              Graphite
            </button>

            <button
              type="button"
              aria-pressed={theme === 'green'}
              onClick={() => changeTheme('green')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                theme === 'green'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              Hero Green
            </button>

            <button
              type="button"
              aria-pressed={theme === 'mono'}
              onClick={() => changeTheme('mono')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                theme === 'mono'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              Hero Mono
            </button>
          </div>
        </div>

        <div className="bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-foreground">
                <span aria-hidden="true" className="me-1.5">🔊</span>{t.ui.sounds}
              </h3>

              <p className="text-sm text-muted-foreground">
                {t.ui.manageAppSounds}
              </p>
            </div>
          </div>

          <div className="flex bg-secondary rounded-full p-1">
            <button
              type="button"
              onClick={() => changeSoundMode('on')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                soundMode === 'on'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {t.ui.allOn}
            </button>

            <button
              type="button"
              onClick={() => changeSoundMode('off')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                soundMode === 'off'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {t.ui.allOff}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="w-full bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl flex items-center justify-between group disabled:opacity-50 hover:bg-destructive/10 transition-colors duration-300"
        >
          <div className="text-left">
            <h3 className="font-semibold text-destructive group-hover:text-destructive/80 transition-colors">
              {t.ui.signOut}
            </h3>

            <p className="text-sm text-muted-foreground">
              {t.ui.endThisSession}
            </p>
          </div>

          {isLoggingOut ? (
            <Loader
              size={24}
              className="text-destructive animate-spin"
            />
          ) : (
            <LogOut
              size={24}
              className="text-destructive group-hover:scale-110 transition-transform"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
          className="w-full bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl flex items-center justify-between group hover:bg-destructive/10 transition-colors duration-300"
        >
          <div className="text-left">
            <h3 className="font-semibold text-destructive group-hover:text-destructive/80 transition-colors">
              {t.settings.clearData}
            </h3>

            <p className="text-sm text-muted-foreground">
              <span aria-hidden="true" className="me-1.5">🗑️</span>{t.ui.permanentlyDeleteAllWorkouts}
            </p>
          </div>

          <Trash2
            size={24}
            className="text-destructive group-hover:scale-110 transition-transform"
          />
        </button>

        {showDeleteConfirm && (
          <div className="bg-card/40 border border-destructive/50 backdrop-blur-sm p-6 rounded-2xl">
            <p className="text-foreground mb-4 font-medium">
              {t.settings.clearConfirm}
            </p>

            <p className="text-sm text-muted-foreground mb-4">
              {t.ui.thisPermanentlyDeletesAllYourWorkout}
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearAll}
                className="flex-1 py-3 bg-destructive text-destructive-foreground font-bold rounded-lg hover:bg-destructive/90 transition-colors text-sm"
              >
                {t.settings.deleteConfirm}
              </button>

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-3 bg-secondary text-foreground font-bold rounded-lg hover:bg-secondary/80 transition-colors text-sm"
              >
                {t.settings.cancel}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-card/40 border border-border/20 backdrop-blur-sm p-6 rounded-2xl mt-6 text-center">
        <p className="text-sm text-primary font-medium mb-2">
          {t.appName}
        </p>

        <p className="text-xs text-muted-foreground">
          {t.settings.version}
        </p>

        <p className="text-xs text-muted-foreground mt-3">
          ✨ {t.ui.premiumWorkoutTracker}
        </p>
      </div>
    </div>
  );
}
