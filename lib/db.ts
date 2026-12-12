'use client';

import { getSupabase } from './supabase';
import { Workout } from './types';

async function verifyMutation(error: { code?: string }, id: string, present: boolean) {
  if (['timeout', 'network', 'offline', 'server', 'unavailable'].includes(error.code ?? '')) {
    const result = await getSupabase().from('workouts').select('id').eq('id', id).maybeSingle();
    if (!result.error && Boolean(result.data) === present) return;
  }
  throw error;
}

export const dbService = {
  async getWorkouts(): Promise<Workout[]> {
    const workouts: Workout[] = [];
    let cursor: string | undefined;
    while (true) {
      let query = getSupabase().from('workouts')
        .select('id,date,feeling,notes,tags,sets:workout_sets(weight,reps)')
        .order('id').limit(250);
      if (cursor) query = query.gt('id', cursor);
      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) break;
      for (const row of data) workouts.push({ ...row, tags: row.tags ?? [], sets: row.sets ?? [] });
      cursor = data[data.length - 1].id;
    }
    return workouts.sort((a, b) => b.date.localeCompare(a.date));
  },

  async addWorkout(workout: Workout): Promise<void> {
    const { error } = await getSupabase().rpc('create_workout_v1', {
      p_id: workout.id, p_date: workout.date, p_feeling: workout.feeling,
      p_notes: workout.notes, p_tags: workout.tags, p_sets: workout.sets,
    });
    if (error) await verifyMutation(error, workout.id, true);
  },

  async updateWorkout(id: string, workout: Workout): Promise<void> {
    const supabase = getSupabase();

    const { error } = await supabase.rpc('edit_workout_v1', {
      p_workout_id: id,
      p_date: workout.date,
      p_feeling: workout.feeling,
      p_notes: workout.notes ?? '',
      p_tags: workout.tags ?? [],
      p_sets: workout.sets.map((set) => ({
        weight: set.weight,
        reps: set.reps,
      })),
    });

    if (error) {
      if (['timeout', 'network', 'offline', 'server', 'unavailable'].includes(error.code)) {
        const { data: saved, error: readError } = await supabase.from('workouts')
          .select('date,feeling,notes,tags,sets:workout_sets(weight,reps)').eq('id', id).maybeSingle();
        // Embedded rows have no guaranteed order. Keep duplicates when comparing sets.
        const setValues = (sets: Workout['sets']) => sets.map(s => [s.weight, s.reps])
          .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        if (!readError && saved && saved.date === workout.date && saved.feeling === workout.feeling &&
            (saved.notes ?? '') === (workout.notes ?? '') &&
            JSON.stringify(saved.tags ?? []) === JSON.stringify(workout.tags ?? []) &&
            JSON.stringify(setValues(saved.sets ?? [])) === JSON.stringify(setValues(workout.sets))) return;
      }
      console.error('Ошибка изменения тренировки:', error);
      throw error;
    }
  },

 async deleteWorkout(id: string): Promise<void> {
  try {
    const supabase = getSupabase();

    const { error } = await supabase.rpc('delete_workout', {
      p_workout_id: id,
    });

    if (error) await verifyMutation(error, id, false);
  } catch (error) {
    console.error('[v0] Delete workout error:', error);
    throw error;
  }
},
  
  async clearAllWorkouts(): Promise<void> {
    const { data: seconds, error } = await getSupabase().rpc('clear_workouts_v1');
    if (error) throw error;
    if (seconds !== 0) throw { code: 'clearWait', seconds };
  },
};
