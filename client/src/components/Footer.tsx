import { Link } from 'react-router-dom';
import { useT } from '../i18n';

export default function Footer() {
  const t = useT();
  return (
    <footer className="velvet-deep relative mt-24 overflow-hidden border-t border-[var(--line-strong)]">
      <span className="pointer-events-none absolute -bottom-[5vw] -right-[1vw] z-[1] select-none font-bebas leading-none text-white/[0.04] text-[24vw] md:text-[13vw]">
        JOJO
      </span>
      <div className="container-x relative z-[2] grid gap-10 py-14 md:grid-cols-4">
        <div>
          <div className="mb-4 flex items-baseline">
            <span className="font-bebas text-3xl tracking-widest text-[var(--off-white)]">JOJO</span>
            <span className="ml-2 text-[10px] uppercase tracking-[0.3em] text-[var(--muted)]">{t('brand.tag')}</span>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-[var(--muted)]">{t('footer.tagline')}</p>
          <div className="mt-5 flex gap-3 text-xs uppercase tracking-widest text-[var(--muted)]">
            <a href="https://www.instagram.com/jojo.corporation/" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent)]">Instagram</a>
            <a href="https://t.me/JoJo_corporation" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent)]">Telegram</a>
            <a href="#" className="hover:text-[var(--accent)]">TikTok</a>
          </div>
        </div>

        <FooterCol title={t('footer.nav')}>
          <Link to="/" className="footer-link">{t('nav.home')}</Link>
          <Link to="/catalog" className="footer-link">{t('nav.catalog')}</Link>
          <Link to="/cart" className="footer-link">{t('cart.title')}</Link>
          <Link to="/account" className="footer-link">{t('account.dashboard')}</Link>
        </FooterCol>

        <FooterCol title={t('footer.support')}>
          <a href="https://t.me/JoJo_corporation" target="_blank" rel="noopener noreferrer" className="footer-link">Telegram: @JoJo_corporation</a>
          <a href="tel:+998712000000" className="footer-link">+998 71 200 00 00</a>
          <a href="#" className="footer-link">FAQ</a>
        </FooterCol>

        <FooterCol title={t('footer.payment')}>
          <div className="flex flex-wrap gap-2">
            {['Payme', 'Click', 'Uzum', 'VISA', 'МИР'].map((p) => (
              <span key={p} className="border border-[var(--line)] px-3 py-1.5 text-xs tracking-wider text-[var(--muted)]">
                {p}
              </span>
            ))}
          </div>
          <p className="mt-4 text-xs text-[var(--muted)]">{t('footer.paymentNote')}</p>
        </FooterCol>
      </div>

      <div className="relative z-[2] border-t border-[var(--line-strong)] py-5 text-center text-xs text-[var(--muted)]">
        <div className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
          <Link to="/legal/oferta" className="hover:text-[var(--off-white)]">Публичная оферта</Link>
          <Link to="/legal/return" className="hover:text-[var(--off-white)]">Возврат и обмен</Link>
          <Link to="/legal/privacy" className="hover:text-[var(--off-white)]">Конфиденциальность</Link>
        </div>
        © 2026 JOJO · Toshkent. {t('footer.rights')}. · {t('footer.prototype')}
      </div>

      <style>{`.footer-link{display:block;color:var(--muted);font-size:.875rem;margin-bottom:.6rem;transition:color .2s}.footer-link:hover{color:#fff}`}</style>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-4 text-xs uppercase tracking-[0.2em] text-[var(--off-white)]">{title}</h4>
      {children}
    </div>
  );
}
