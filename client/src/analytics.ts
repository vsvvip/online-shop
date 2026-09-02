// Yandex.Metrica для JoJo.co.
//
// Номер счётчика берётся из VITE_YM_ID (при сборке) или из константы ниже.
// Пока номер не задан — весь модуль ничего не делает (ни скрипта, ни запросов),
// поэтому его безопасно держать в проде до подключения счётчика.
//
// Как включить: создай счётчик на https://metrika.yandex.ru → впиши его номер
// в YM_ID ниже (или задай VITE_YM_ID) и пересобери клиент.
const YM_ID = ((import.meta as any).env?.VITE_YM_ID as string | undefined) || '112192806'; // ← номер счётчика Metrica

declare global {
  interface Window {
    ym?: (...args: unknown[]) => void;
  }
}

let started = false;

// Подгружает tag.js и инициализирует счётчик (defer:true — первый «хит»
// отправляем сами из trackPageview, чтобы корректно считать SPA-переходы).
export function initAnalytics(): void {
  if (started || !YM_ID || typeof window === 'undefined') return;
  started = true;

  /* eslint-disable */
  (function (m: any, e: Document, t: string, r: string, i: string) {
    m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
    m[i].l = 1 * (new Date() as any);
    for (let j = 0; j < e.scripts.length; j++) { if ((e.scripts[j] as HTMLScriptElement).src === r) return; }
    const k = e.createElement(t) as HTMLScriptElement;
    const a = e.getElementsByTagName(t)[0];
    k.async = true; k.src = r;
    a.parentNode!.insertBefore(k, a);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
  /* eslint-enable */

  window.ym!(Number(YM_ID), 'init', {
    defer: true,
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: true,
  });
}

// Отправляет просмотр страницы (вызывается на каждый переход в SPA).
export function trackPageview(url: string): void {
  if (!YM_ID || !window.ym) return;
  window.ym(Number(YM_ID), 'hit', url);
}
