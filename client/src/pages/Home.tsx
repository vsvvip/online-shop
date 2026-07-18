import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Look } from '../types';
import { api } from '../api';
import { useStore } from '../store';
import { useT, useLang, pick } from '../i18n';
import LookCard from '../components/LookCard';
import Stars from '../components/Stars';
import { IconSparkle, IconTruck, IconCheck, IconRefresh } from '../components/icons';

const REVIEWS = [
  { name: 'Алишер, 27', photo: 'https://picsum.photos/seed/m-boy-1/200/200', text: { ru: 'Заказал «Toshkent Casual» — теперь это мой любимый образ. Ничего докупать не надо, всё собрано!', uz: '«Toshkent Casual» buyurtma qildim — endi bu sevimli obrazim. Hech narsa qo‘shib olish shart emas!' } },
  { name: 'Бекзод, 31', photo: 'https://picsum.photos/seed/m-boy-2/200/200', text: { ru: 'Удобно, что не надо думать над сочетаниями. Пришло всё вместе, качество на уровне.', uz: 'Kombinatsiyalar haqida o‘ylamaslik qulay. Hammasi birga keldi, sifati zo‘r.' } },
  { name: 'Санжар, 24', photo: 'https://picsum.photos/seed/m-boy-3/200/200', text: { ru: 'Классический комплект спас перед важной встречей. Выглядел на уровне.', uz: 'Klassik komplekt muhim uchrashuv oldidan qutqardi. Darajada ko‘rindim.' } },
];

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
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://picsum.photos/seed/jojo-hero-men/1920/1080"
            alt="JOJO"
            className="h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent" />
        </div>
        <div className="container-x relative flex min-h-[78vh] flex-col justify-center py-24">
          <span className="eyebrow fade-up">{t('home.heroEyebrow')}</span>
          <h1 className="fade-up mt-4 max-w-3xl font-display text-5xl font-black leading-[1.05] md:text-7xl">
            {t('home.heroTitleA')} <span className="italic text-[var(--gold)]">{t('home.heroTitleB')}</span>
            <IconSparkle className="ml-2 inline text-[var(--gold)]" width={40} height={40} />
          </h1>
          <p className="fade-up mt-6 max-w-xl text-lg text-[var(--muted)]">{t('home.heroSubtitle')}</p>
          <div className="fade-up mt-9 flex flex-wrap gap-4">
            <Link to="/catalog" className="btn btn-gold">{t('home.ctaLooks')}</Link>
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

      {/* Why us */}
      <section className="bg-[var(--ink)] py-20">
        <div className="container-x grid gap-8 md:grid-cols-3">
          {[
            { icon: <IconSparkle width={28} height={28} />, title: t('home.why1t'), text: t('home.why1d') },
            { icon: <IconTruck width={28} height={28} />, title: t('home.why2t'), text: t('home.why2d') },
            { icon: <IconCheck width={28} height={28} />, title: t('home.why3t'), text: t('home.why3d') },
          ].map((b) => (
            <div key={b.title} className="card p-8 text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--gold)] text-[var(--gold)]">
                {b.icon}
              </div>
              <h3 className="font-display text-2xl">{b.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews */}
      <section className="container-x py-20">
        <div className="mb-10 text-center">
          <span className="eyebrow">{t('home.reviewsEyebrow')}</span>
          <h2 className="mt-2 font-display text-4xl">{t('home.reviewsTitle')}</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {REVIEWS.map((r) => (
            <figure key={r.name} className="card p-7">
              <Stars rating={5} />
              <blockquote className="mt-4 font-display text-lg italic leading-relaxed">«{pick(r.text, lang)}»</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <img src={r.photo} alt={r.name} className="h-11 w-11 rounded-full object-cover" />
                <span className="text-sm text-[var(--gold)]">{r.name}</span>
              </figcaption>
            </figure>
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
