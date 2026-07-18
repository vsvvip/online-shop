import { Link } from 'react-router-dom';
import { useT } from '../i18n';

export default function Footer() {
  const t = useT();
  return (
    <footer className="mt-24 border-t border-[var(--line)] bg-[var(--ink)]">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div>
          <div className="mb-4">
            <span className="font-bebas text-3xl tracking-widest text-[var(--gold)]">JOJO</span>
            <span className="ml-1 font-display text-sm italic">{t('brand.tag')}</span>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-[var(--muted)]">{t('footer.tagline')}</p>
          <div className="mt-5 flex gap-3 text-xs uppercase tracking-widest text-[var(--muted)]">
            <a href="#" className="hover:text-[var(--gold)]">Instagram</a>
            <a href="#" className="hover:text-[var(--gold)]">Telegram</a>
            <a href="#" className="hover:text-[var(--gold)]">TikTok</a>
          </div>
        </div>

        <FooterCol title={t('footer.nav')}>
          <Link to="/" className="footer-link">{t('nav.home')}</Link>
          <Link to="/catalog" className="footer-link">{t('nav.catalog')}</Link>
          <Link to="/cart" className="footer-link">{t('cart.title')}</Link>
          <Link to="/account" className="footer-link">{t('account.dashboard')}</Link>
        </FooterCol>

        <FooterCol title={t('footer.support')}>
          <a href="mailto:salom@jojo.uz" className="footer-link">salom@jojo.uz</a>
          <a href="#" className="footer-link">Telegram: @jojo_uz</a>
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

      <div className="border-t border-[var(--line)] py-5 text-center text-xs text-[var(--muted)]">
        © 2026 JOJO · Toshkent. {t('footer.rights')}. · {t('footer.prototype')}
      </div>

      <style>{`.footer-link{display:block;color:var(--muted);font-size:.875rem;margin-bottom:.6rem;transition:color .2s}.footer-link:hover{color:var(--gold)}`}</style>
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
