import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useLang, pick } from '../i18n';
import LookCard from '../components/LookCard';
import { IconSparkle, IconTruck, IconCheck, IconRefresh } from '../components/icons';

export default function Home() {
  const t = useT();
  const [lang] = useLang();
  const [featured, setFeatured] = useState<Look[]>([]);

  useEffect(() => {
    api.getFeatured().then((r) => setFeatured(r.looks)).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="velvet relative overflow-hidden">
        {/* Oversized ghost wordmark */}
        <span className="pointer-events-none absolute -bottom-[3vw] right-[2vw] z-[1] select-none font-bebas leading-none text-white/[0.06] text-[30vw] md:text-[18vw]">
          JOJO
        </span>
        <div className="container-x relative z-[2] flex min-h-[82vh] flex-col justify-center py-24">
          <span className="eyebrow fade-up" style={{ color: '#ffffff' }}>{t('home.heroEyebrow')}</span>
          <h1 className="fade-up mt-4 max-w-4xl font-display text-5xl font-black uppercase leading-[0.95] tracking-tight sm:text-6xl md:text-8xl">
            {t('home.heroTitleA')} <span style={{ color: '#f2e2ff' }}>{t('home.heroTitleB')}</span>
          </h1>
          <p className="fade-up mt-6 max-w-xl text-lg text-white/75">{t('home.heroSubtitle')}</p>
          <div className="fade-up mt-9 flex flex-wrap gap-3">
            <Link to="/catalog" className="btn btn-gold">{pick({ ru: 'Смотреть каталог', uz: 'Katalogni ko‘rish' }, lang)}</Link>
            <Link to="/builder" className="btn btn-accent">{pick({ ru: 'Собрать образ', uz: 'Obraz yig‘ish' }, lang)}</Link>
            <a href="#featured" className="btn btn-outline">{t('home.ctaHits')}</a>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section id="featured" className="container-x py-20">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <span className="eyebrow">{t('home.featuredEyebrow')}</span>
            <h2 className="mt-2 font-display text-4xl">{t('home.featuredTitle')}</h2>
          </div>
          <Link to="/catalog" className="hidden text-xs uppercase tracking-widest text-[var(--gold)] hover:underline sm:block">
            {t('common.inCatalog')} →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {featured.map((l) => (
            <LookCard key={l.id} look={l} />
          ))}
        </div>
      </section>

      {/* Brand statement band */}
      <section className="velvet-deep relative overflow-hidden">
        <span className="pointer-events-none absolute -left-[3vw] top-1/2 z-[1] -translate-y-1/2 -rotate-6 select-none font-bebas leading-none text-white/[0.045] text-[26vw] md:text-[15vw]">
          JOJO
        </span>
        <div className="container-x relative z-[2] py-24 text-center md:py-28">
          <h2 className="mx-auto max-w-4xl font-display text-4xl font-black uppercase leading-[0.95] tracking-tight md:text-6xl">
            {pick({ ru: 'Одевайся образами,', uz: 'Buyum emas,' }, lang)}{' '}
            <span style={{ color: '#e9c6ff' }}>{pick({ ru: 'а не вещами', uz: 'obraz kiy' }, lang)}</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/70">
            {pick(
              {
                ru: 'Готовые луки, собранные за тебя. Просто выбери свой — остальное уже продумано.',
                uz: 'Siz uchun yig‘ilgan tayyor looklar. O‘zingnikini tanla — qolgani o‘ylab qo‘yilgan.',
              },
              lang
            )}
          </p>
          <Link to="/catalog" className="btn btn-gold mt-9">
            {pick({ ru: 'Смотреть образы', uz: 'Obrazlarni ko‘rish' }, lang)}
          </Link>
        </div>
      </section>

      {/* Why us */}
      <section className="bg-[var(--ink)] py-20">
        <div className="container-x grid gap-8 md:grid-cols-3">
          {[
            { icon: <IconSparkle width={28} height={28} />, title: t('home.why1t'), text: t('home.why1d') },
            { icon: <IconTruck width={28} height={28} />, title: t('home.why2t'), text: t('home.why2d') },
            { icon: <IconCheck width={28} height={28} />, title: t('home.why3t'), text: t('home.why3d') },
          ].map((b) => (
            <div key={b.title} className="card p-8 text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--accent)] text-[var(--accent)]">
                {b.icon}
              </div>
              <h3 className="font-display text-2xl">{b.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Newsletter */}
      <section className="container-x pb-24">
        <div className="card relative overflow-hidden p-10 text-center md:p-16">
          <IconRefresh className="mx-auto mb-4 text-[var(--gold)]" width={30} height={30} />
          <h2 className="font-display text-3xl md:text-4xl">{t('home.newsTitle')}</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-[var(--muted)]">{t('home.newsText')}</p>
          <form
            className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              useStore.getState().pushToast(t('home.newsToast'));
            }}
          >
            <input className="field" type="email" required placeholder={t('home.newsPlaceholder')} />
            <button className="btn btn-gold shrink-0" type="submit">{t('home.newsBtn')}</button>
          </form>
        </div>
      </section>
    </div>
  );
}
