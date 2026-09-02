import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { useT, useLang } from '../i18n';
import { IconBag, IconHeart, IconUser, IconSearch, IconMenu, IconClose } from './icons';

export default function Header() {
  const t = useT();
  const [lang, setLang] = useLang();
  const cartCount = useStore((s) => s.cartCount());
  const favCount = useStore((s) => s.favorites.length);
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const nav = [
    { to: '/', label: t('nav.home') },
    { to: '/catalog', label: t('nav.catalog') },
    { to: '/builder', label: t('nav.builder') },
    { to: '/about', label: t('nav.about') },
  ];

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim().length >= 2) {
      navigate(`/catalog?q=${encodeURIComponent(search.trim())}`);
      setMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[rgba(10,10,10,0.85)] backdrop-blur-md">
      <div className="container-x flex items-center justify-between gap-4 py-4">
        <Link to="/" className="flex shrink-0 items-baseline">
          <span className="text-[2rem] leading-none tracking-tight text-[var(--off-white)]" style={{ fontFamily: "'Playfair Display', serif", fontWeight: 500 }}>JoJo</span>
          <span className="text-[1rem] leading-none tracking-tight text-[var(--accent)]" style={{ fontFamily: "'Playfair Display', serif", fontWeight: 500 }}>.co</span>
        </Link>

        <form onSubmit={submitSearch} className="relative hidden flex-1 max-w-md md:block">
          <input
            className="field"
            style={{ paddingLeft: '2.75rem' }}
            placeholder={t('header.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" width={18} height={18} />
        </form>

        <nav className="hidden items-center gap-6 lg:flex">
          {nav.map((n) => (
            <NavLink
              key={n.label}
              to={n.to}
              className={({ isActive }) =>
                `text-xs font-semibold uppercase tracking-widest transition-colors hover:text-[var(--accent)] ${
                  isActive ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                }`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <LangToggle lang={lang} setLang={setLang} />
          <Link to="/account" className="text-[var(--off-white)] transition-colors hover:text-[var(--accent)]" aria-label={t('header.profile')}>
            <IconUser />
          </Link>
          <Link to="/account?tab=favorites" className="relative text-[var(--off-white)] transition-colors hover:text-[var(--accent)]" aria-label={t('header.favorites')}>
            <IconHeart />
            {favCount > 0 && <Badge n={favCount} />}
          </Link>
          <Link to="/cart" className="relative text-[var(--off-white)] transition-colors hover:text-[var(--accent)]" aria-label={t('header.cart')}>
            <IconBag />
            {cartCount > 0 && <Badge n={cartCount} />}
          </Link>
          <button className="text-[var(--off-white)] lg:hidden" onClick={() => setMenuOpen((v) => !v)} aria-label={t('header.menu')}>
            {menuOpen ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-[var(--line)] bg-[var(--black)] px-5 py-5 lg:hidden">
          <form onSubmit={submitSearch} className="relative mb-4 md:hidden">
            <input
              className="field"
              style={{ paddingLeft: '2.75rem' }}
              placeholder={t('header.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" width={18} height={18} />
          </form>
          <div className="flex flex-col gap-4">
            {nav.map((n) => (
              <Link
                key={n.label}
                to={n.to}
                onClick={() => setMenuOpen(false)}
                className="text-sm uppercase tracking-widest text-[var(--off-white)]"
              >
                {n.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

function LangToggle({ lang, setLang }: { lang: 'ru' | 'uz'; setLang: (l: 'ru' | 'uz') => void }) {
  return (
    <div className="flex items-center border border-[var(--line)] text-[11px] font-semibold">
      {(['ru', 'uz'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`px-2 py-1 uppercase transition-colors ${
            lang === l ? 'bg-[var(--accent)] text-white' : 'text-[var(--muted)] hover:text-[var(--accent)]'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--gold)] px-1 text-[10px] font-bold text-black">
      {n}
    </span>
  );
}
