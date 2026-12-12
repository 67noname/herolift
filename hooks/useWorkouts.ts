'use client';

import { useCallback, useEffect, useState } from 'react';
import { dbService } from '@/lib/db';
import type { Workout } from '@/lib/types';

export function useWorkouts(userId: string | null) {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [owner, setOwner] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setError(null); setOwner(null); setAttempt(n => n + 1); }, []);
  useEffect(() => {
    let active = true;
    setOwner(null);
    setWorkouts([]);
    setError(null);
    if (userId) dbService.getWorkouts().then(data => {
      if (active) { setWorkouts(data); setOwner(userId); }
    }).catch(cause => { if (active) setError(cause); });
    return () => { active = false; };
  }, [userId, attempt]);

  async function addWorkout(workout: Workout) {
    if (workouts.length >= 5000) throw { code: 'workoutLimit' };
    await dbService.addWorkout(workout);
    setWorkouts(previous => [workout, ...previous.filter(item => item.id !== workout.id)]);
  }
  async function updateWorkout(id: string, workout: Workout) {
    await dbService.updateWorkout(id, workout);
    setWorkouts(previous => previous.map(item => item.id === id ? workout : item));
  }
  async function deleteWorkout(id: string) {
    await dbService.deleteWorkout(id);
    setWorkouts(previous => previous.filter(item => item.id !== id));
  }
  async function clearAllWorkouts() {
    await dbService.clearAllWorkouts();
    setWorkouts([]);
  }
  return { workouts, loading: owner !== userId && !error, error, retry,
    addWorkout, updateWorkout, deleteWorkout, clearAllWorkouts };
}
