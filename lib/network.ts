export const messages = {
  workoutLimit: ['В аккаунте уже 5000 тренировок.', 'Your account already has 5000 workouts.'],
  offline: ['Проверьте подключение к интернету.', 'Check your internet connection.'],
  timeout: ['Сервис не ответил за 10 секунд. Повторите попытку.', 'The service did not respond within 10 seconds. Try again.'],
  network: ['Не удалось подключиться к сервису. Проверьте сеть.', 'Could not connect to the service. Check your network.'],
  unavailable: ['Сервис временно недоступен.', 'The service is temporarily unavailable.'],
  auth: ['Сеанс истёк. Войдите снова.', 'Your session has expired. Sign in again.'],
  invalidLogin: ['Не удалось подтвердить вход. Запросите новую ссылку.', 'Could not verify sign-in. Request a new link.'],
  permission: ['Недостаточно прав для этого действия.', 'You do not have permission for this action.'],
  limit: ['Слишком много запросов. Попробуйте позже.', 'Too many requests. Try again later.'],
  server: ['Ошибка сервера. Попробуйте позже.', 'The server encountered an error. Try again later.'],
  database: ['Не удалось выполнить операцию в базе данных.', 'The database could not complete this operation.'],
  unknown: ['Не удалось выполнить запрос. Попробуйте ещё раз.', 'The request failed. Try again.'],
} as const;
export function networkMessage(error: unknown, language: 'en' | 'ru') {
  const e = error as { code?: string; status?: number; message?: string } | null;
  if (e?.code === 'clearWait') {
    const seconds = Number((error as {seconds: number}).seconds);
    const wait = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    return language === 'ru' ? `Повторная очистка доступна через ${wait} (мин:сек).` : `You can clear all workouts again in ${wait} (min:sec).`;
  }
  const status = e?.status;
  const code = e?.code ?? '';
  let kind: keyof typeof messages = 'unknown';
  if (code in messages && Object.hasOwn(messages, code)) kind = code as keyof typeof messages;
  else if (code === 'HL500') kind = 'workoutLimit';
  else if (code === 'HL030') return language === 'ru' ? 'Допустимо от 1 до 30 подходов.' : 'Use 1 to 30 sets.';
  else if (code === 'HL100') return language === 'ru' ? 'Вес больше 0 и до 1000 кг, повторения от 1 до 100, целые.' : 'Use a weight above 0 and up to 1000 kg and 1 to 100 whole reps.';
  else if (['otp_expired','bad_jwt','session_not_found','refresh_token_not_found','invalid_credentials'].includes(code)) kind = 'invalidLogin';
  else if (status === 401 || code === 'PGRST301') kind = 'auth';
  else if (status === 403 || code === '42501') kind = 'permission';
  else if (status === 429) kind = 'limit';
  else if ([502, 503, 504].includes(status ?? 0)) kind = 'unavailable';
  else if (status && status >= 500) kind = 'server';
  else if (/^[0-9A-Z]{5}$|^PGRST/.test(code)) kind = 'database';
  else if (error instanceof TypeError) kind = 'network';
  return messages[kind][language === 'en' ? 1 : 0];
}

// Supabase's REST and auth clients both understand JSON error responses.
export async function serviceFetch(input: RequestInfo | URL, init?: RequestInit) {
  const controller = new AbortController();
  const signal = init?.signal ? AbortSignal.any([init.signal, controller.signal]) : controller.signal;
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(input, { ...init, signal });
    // Keep the deadline active while reading the body.
    if (response.status === 204 || response.status === 205 || response.status === 304) return response;
    const body = response.body ? await response.arrayBuffer() : null;
    if (!response.ok) {
      const original = new TextDecoder().decode(body ?? new ArrayBuffer(0));
      let detail;
      try { detail = JSON.parse(original); } catch {}
      const status = response.status;
      const code = status === 401 ? 'auth' : status === 403 ? 'permission' : status === 429 ? 'limit' :
        [502,503,504].includes(status) ? 'unavailable' : status >= 500 ? 'server' : detail?.code ?? 'unknown';
      return Response.json({ ...detail, code, message: detail?.message ?? code }, { status });
    }
    return new Response(body, { status: response.status, headers: response.headers });
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    const code = controller.signal.aborted ? 'timeout' : navigator.onLine ? 'network' : 'offline';
    const isAuth = String(input).includes('/auth/v1/');
    return Response.json({ code, message: code }, { status: isAuth ? 503 : 400 });
  } finally {
    clearTimeout(timer);
  }
}
