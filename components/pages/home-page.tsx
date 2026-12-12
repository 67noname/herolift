'use client';
import { countLabel } from '@/lib/format';

import { useState } from 'react';
import { Workout } from '@/lib/types';
import { calculateStats } from '@/lib/storage';
import { WorkoutEditor } from '@/components/workout/workout-editor';
import { FloatingButton } from '@/components/layout/floating-button';
import { motion } from 'framer-motion';
import { Calendar } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';

interface HomePageProps {
  workouts: Workout[];
  onWorkoutAdded: (workout: Workout) => Promise<void>;
}

export function HomePage({ workouts, onWorkoutAdded }: HomePageProps) {
  const { t, language, label, weight: weightText, dateText } = useLanguage();

  const [showEditor, setShowEditor] = useState(false);
  const [newRecord, setNewRecord] = useState<{
  weight: number;
  previousWeight: number;
} | null>(null);
  const stats = calculateStats(workouts);

const sortedWorkouts = [...workouts].sort(
  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
);

const lastWorkout = sortedWorkouts[0];

const bestSet = lastWorkout?.sets.length
  ? lastWorkout.sets.reduce((max, set) =>
      set.weight > max.weight ? set : max
    )
  : null;

const currentBestWeight =
  workouts.length > 0
    ? Math.max(
        ...workouts.flatMap((workout) =>
          workout.sets.map((set) => set.weight)
        )
      )
    : 0;

const maxWeight = currentBestWeight;

const handleWorkoutSave = async (workout: Workout) => {
  const workoutBestWeight =
    workout.sets.length > 0
      ? Math.max(...workout.sets.map((set) => set.weight))
      : 0;

  await onWorkoutAdded(workout);
  if (workoutBestWeight > currentBestWeight) {
    setNewRecord({
      weight: workoutBestWeight,
      previousWeight: currentBestWeight,
    });
  } else {
    setNewRecord(null);
  }

  setShowEditor(false);
};

  return (
    <>
      <div className="px-4 pt-6 pb-4">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-bold text-primary mb-1">{t.appName}</h1>
          <p className="text-muted-foreground text-sm">{t.nav.home}</p>
        </motion.div>

        {newRecord && (
  <motion.div
    initial={{ opacity: 0, y: 16, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    className="bg-primary/10 border border-primary/30 backdrop-blur-sm p-5 sm:p-6 rounded-2xl mt-6"
  >
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="font-bold text-primary mb-1">
          <span aria-hidden="true" className="me-1.5">🏆</span>{t.ui.newRecord}
        </h3>

        <p className="text-sm text-foreground">
          {t.ui.newMaximum} {weightText(newRecord.weight)} {t.common.kg}
        </p>

        {newRecord.previousWeight > 0 && (
          <p className="text-xs text-muted-foreground mt-1">
            {t.ui.previous} {weightText(newRecord.previousWeight)} {t.common.kg} · {t.ui.gain} +
            {weightText(newRecord.weight - newRecord.previousWeight)} {t.common.kg}
          </p>
        )}
      </div>

      <button
        onClick={() => setNewRecord(null)}
        className="text-muted-foreground hover:text-primary transition-colors text-lg leading-none"
      >
        ×
      </button>
    </div>
  </motion.div>
)}

        {/* Last Workout Card */}
        {lastWorkout && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl mt-6 mb-6"
          >
            <h3 className="font-semibold text-primary mb-3 text-sm">
              <span aria-hidden="true" className="me-1.5">📅</span>{t.home.lastWorkout}
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{t.home.date}:</span>
                <span className="text-foreground font-medium">{dateText(lastWorkout.date)}</span>
              </div>
              {bestSet && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{t.home.bestSet}:</span>
                  <span className="text-primary font-bold">
                    {weightText(bestSet.weight)} {t.common.kg} × {bestSet.reps}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{t.home.setCount}:</span>
                <span className="text-foreground font-medium">{lastWorkout.sets.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{t.home.feeling}:</span>
                <span className="text-primary font-medium capitalize">
                  {label(lastWorkout.feeling)}
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Stats Cards - 2x2 Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {/* Best Day */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground leading-tight">
                <span aria-hidden="true" className="me-1.5">🏆</span>{t.home.bestDay}
              </span>
            </div>
            <p className="text-2xl font-bold text-primary">{weightText(maxWeight)}</p>
            <p className="text-xs text-muted-foreground mt-1">{t.common.kg}</p>
          </motion.div>

          {/* Average Weight */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground leading-tight">
                <span aria-hidden="true" className="me-1.5">📊</span>{t.home.avgWeight}
              </span>
            </div>
            <p className="text-2xl font-bold text-primary">{weightText(stats.averageWeight)}</p>
            <p className="text-xs text-muted-foreground mt-1">{t.common.kg}</p>
          </motion.div>

          {/* Total Tonnage */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground leading-tight">
                <span aria-hidden="true" className="me-1.5">💪</span>{t.home.totalTonnage}
              </span>
            </div>
            <p className="text-2xl font-bold text-primary">{weightText(stats.totalTonnage)}</p>
            <p className="text-xs text-muted-foreground mt-1">{t.common.kg}</p>
          </motion.div>

          {/* Total Workouts */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground leading-tight">
                <span aria-hidden="true" className="me-1.5">🔥</span>{t.records.totalWorkouts}
              </span>
            </div>
            <p className="text-2xl font-bold text-primary">{stats.totalWorkouts}</p>
            <p className="text-xs text-muted-foreground mt-1">{countLabel(stats.totalWorkouts, language, 'workouts')}</p>
          </motion.div>
        </div>

        {/* Empty State */}
        {workouts.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12"
          >
            <Calendar size={48} className="text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground mb-2">{t.home.noWorkouts}</p>
            <p className="text-xs text-muted-foreground">
              {t.editor.save}
            </p>
          </motion.div>
        )}
      </div>

      {/* Floating Button */}
      <FloatingButton onClick={() => setShowEditor(true)} />

      {/* Workout Editor Modal */}
      {showEditor && (
        <WorkoutEditor onSave={handleWorkoutSave} onClose={() => setShowEditor(false)} />
      )}
    </>
  );
}
