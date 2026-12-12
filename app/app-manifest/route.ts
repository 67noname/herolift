import manifest from '@/public/manifest.json';

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const theme = params.get('theme');
  const background = theme === 'green' ? '#07120a' : theme === 'mono' ? '#000000' : '#050505';
  const ru = params.get('lang') === 'ru';
  const [shortcut] = manifest.shortcuts;
  return Response.json({
    ...manifest, id: '/', lang: ru ? 'ru' : 'en',
    name: ru ? 'HeroLift — дневник тренировок' : manifest.name,
    description: ru ? 'Дневник тренировок по жиму лёжа' : manifest.description,
    theme_color: background, background_color: background,
    shortcuts: [{ ...shortcut, ...(ru && {name: 'Добавить тренировку', short_name: 'Добавить', description: 'Записать новую тренировку'}) }],
  }, { headers: { 'Cache-Control': 'no-cache', 'Content-Type': 'application/manifest+json' } });
}
