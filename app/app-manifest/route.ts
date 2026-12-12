import manifest from '@/public/manifest.json';

import type { NextRequest } from 'next/server';

export function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const [savedTheme, language] = (request.cookies.get('herolift_display')?.value ?? '').split('.');
  const theme = savedTheme || params.get('theme');
  const background = theme === 'green' ? '#07120a' : theme === 'mono' ? '#000000' : '#050505';
  const ru = (language || params.get('lang') || 'ru') === 'ru';
  const [shortcut] = manifest.shortcuts;
  return Response.json({
    ...manifest, id: '/', lang: ru ? 'ru' : 'en',
    name: ru ? 'HeroLift — дневник тренировок' : manifest.name,
    description: ru ? 'Дневник тренировок по жиму лёжа' : manifest.description,
    theme_color: background, background_color: background,
    shortcuts: [{ ...shortcut, ...(ru && {name: 'Добавить тренировку', short_name: 'Добавить', description: 'Записать новую тренировку'}) }],
  }, { headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie', 'Content-Type': 'application/manifest+json' } });
}
