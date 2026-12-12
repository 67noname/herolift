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
    const { data, error } = await getSupabase().from('workouts')
      .select('id,date,feeling,notes,tags,sets:workout_sets(weight,reps)')
      .order('date', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: Workout) => ({ ...row, tags: row.tags ?? [], sets: row.sets ?? [] }));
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
    try {
      const supabase = getSupabase();
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Delete all workouts for user
      const { error } = await supabase
        .from('workouts')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;
    } catch (error) {
      console.error('[v0] Clear all workouts error:', error);
      throw error;
    }
  },

};
