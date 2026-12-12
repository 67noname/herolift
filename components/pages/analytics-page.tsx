'use client';
import { countLabel } from '@/lib/format';


import { useState } from 'react';
import { Workout } from '@/lib/types';
import { getWorkoutsByDateRange, calculateStats } from '@/lib/storage';
import { motion } from 'framer-motion';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  type Plugin,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { useLanguage } from '@/components/language-provider';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const responsiveBars: Plugin<'bar'> = {
  id: 'responsiveTonnageBars',
  beforeUpdate(chart) {
    // Preserve the phone proportions and grow the cap with the actual canvas.
    chart.data.datasets[0].maxBarThickness = Math.min(96, Math.max(36, chart.width * 0.1));
  },
};

interface AnalyticsPageProps {
  workouts: Workout[];
}

export function AnalyticsPage({ workouts }: AnalyticsPageProps) {
  const { t, language, label, weight: weightText, dateText } = useLanguage();

  const [period, setPeriod] = useState<'week' | 'month'>('month');

  const getDateRange = () => {
    const now = new Date();
    const start = new Date();

    if (period === 'week') {
      start.setDate(now.getDate() - 7);
    } else {
      start.setMonth(now.getMonth() - 1);
    }

    return { start, end: now };
  };

  const { start, end } = getDateRange();

const periodWorkouts = [...getWorkoutsByDateRange(workouts, start, end)].sort(
  (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
);

const stats = calculateStats(periodWorkouts);

  // Prepare chart data
  const styles = getComputedStyle(document.documentElement);
  const color = (token: string) => styles.getPropertyValue('--' + token).trim();
  const chartData = {
    labels: periodWorkouts.map((w) => dateText(w.date)),
    maxWeightData: periodWorkouts.map((w) => Math.max(...w.sets.map((s) => s.weight), 0)),
    tonnageData: periodWorkouts.map((w) => w.sets.reduce((acc, s) => acc + s.weight * s.reps, 0)),
  };

  const lineChartConfig = {
    labels: chartData.labels,
    datasets: [
      {
        label: t.editor.weight + ' (' + t.common.kg + ')',
        data: chartData.maxWeightData,
        borderColor: color('chart-1'),
        backgroundColor: color('chart-1'),
        tension: 0.4,
        fill: true,
        pointBackgroundColor: color('chart-1'),
        pointBorderColor: color('background'),
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  const barChartConfig = {
    labels: chartData.labels,
    datasets: [
      {
        label: t.history.tonnage + ' (' + t.common.kg + ')',
        data: chartData.tonnageData,
        backgroundColor: color('chart-1'),
        borderColor: color('chart-2'),
        borderWidth: 1,
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    locale: language,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: color('foreground'),
          usePointStyle: true,
        },
      },
    },
    scales: {
      y: {
        backgroundColor: 'transparent',
        grid: {
          color: color('border'),
        },
        ticks: {
          color: color('muted-foreground'),
        },
      },
      x: {
        grid: {
          color: color('border'),
        },
        ticks: {
          autoSkip: true,
          autoSkipPadding: 8,
          maxRotation: 0,
          callback: (value: string | number) => {
            const day = periodWorkouts[Number(value)]?.date;
            return day ? new Date(day + 'T12:00:00').toLocaleDateString(language, { month: '2-digit', day: '2-digit' }) : '';
          },
          color: color('muted-foreground'),
        },
      },
    },
  };

  const periodLabels = {
    week: t.home.week,
    month: t.home.month,
  };

  return (
    <div className="px-4 pt-6 pb-4">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-bold text-primary mb-1"><span aria-hidden="true" className="me-1.5">📊</span>{t.analytics.title}</h1>
        <p className="text-muted-foreground text-sm">{t.nav.analytics}</p>
      </motion.div>

      {/* Period Selector */}
      <div className="flex gap-2 mt-6 mb-6">
        {(['week', 'month'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-4 py-2 rounded-lg font-medium transition-all text-sm ${
              period === p
                ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/50'
                : 'bg-secondary text-foreground hover:bg-secondary/80'
            }`}
          >
            {periodLabels[p]}
          </button>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl hover:bg-card/60 hover:border-border/40 transition-all duration-300"
        >
          <p className="text-xs text-muted-foreground mb-1">{t.analytics.avgWeight}</p>
          <p className="text-2xl font-bold text-primary">{weightText(stats.averageWeight)}</p>
          <p className="text-xs text-muted-foreground">{t.common.kg}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl hover:bg-card/60 hover:border-border/40 transition-all duration-300"
        >
          <p className="text-xs text-muted-foreground mb-1">{t.analytics.workoutCount}</p>
          <p className="text-2xl font-bold text-primary">{stats.totalWorkouts}</p>
          <p className="text-xs text-muted-foreground">{countLabel(stats.totalWorkouts, language, 'workouts')}</p>
        </motion.div>
      </div>

      {/* Charts */}
      {chartData.labels.length > 0 ? (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl hover:bg-card/60 hover:border-border/40 transition-all duration-300 mb-6"
          >
            <h3 className="font-semibold text-primary mb-4">{t.analytics.maxWeight}</h3>
            <div className="relative w-full min-w-0 h-52 sm:h-64 lg:h-[300px]">
              <Line data={lineChartConfig} options={chartOptions} />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-card/40 border border-border/20 backdrop-blur-sm p-5 sm:p-6 rounded-2xl hover:bg-card/60 hover:border-border/40 transition-all duration-300"
          >
            <h3 className="font-semibold neon-text mb-4">{t.ui.tonnageByWorkout}</h3>
            <div className="relative w-full min-w-0 h-52 sm:h-64 lg:h-[300px]">
              <Bar plugins={[responsiveBars]} data={barChartConfig} options={chartOptions} />
            </div>
          </motion.div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <p className="text-muted-foreground">{t.ui.noDataForThisPeriod}</p>
        </motion.div>
      )}
    </div>
  );
}
