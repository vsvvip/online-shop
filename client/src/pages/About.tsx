import { Link } from 'react-router-dom';
import { IconSparkle, IconTruck, IconCheck } from '../components/icons';
import { useLang } from '../i18n';

const L = {
  ru: {
    heroEyebrow: 'О бренде',
    heroTitle1: 'Одевайся ',
    heroTitleAccent: 'образами',
    heroTitle2: ', а не вещами',
    heroSub: 'JOJO — мужская одежда и готовые луки из Ташкента. Мы собираем образы за тебя: бери комплект целиком или отдельными вещами.',
    whoEyebrow: 'Кто мы',
    whoTitle: 'Магазин, где не нужно ломать голову над сочетаниями',
    p1: 'Мы заметили простую вещь: выбрать отдельную футболку или кроссовки легко, а вот собрать из них цельный образ — уже сложнее. Кто-то тратит часы, кто-то покупает наугад.',
    p2a: 'Поэтому JOJO делает работу за тебя. Наши стилисты собирают ',
    p2accent: 'готовые луки',
    p2b: ' — верх, низ, обувь и аксессуары, которые точно сочетаются. Хочешь — бери весь образ, хочешь — только понравившуюся вещь.',
    p3: 'Мы работаем для парней Узбекистана, которые хотят выглядеть стильно без лишних усилий.',
    f1t: 'Готовые образы',
    f1d: 'Не нужно думать над сочетаниями — стилисты уже собрали лук за тебя.',
    f2t: 'Проверенное качество',
    f2d: 'Отбираем вещи, которые хорошо сидят и долго служат.',
    f3t: 'Доставка по Узбекистану',
    f3d: 'Ташкент и вся страна. Оплата наличными при получении или переводом.',
    contactsEyebrow: 'Контакты',
    contactsTitle: 'Мы на связи',
    ctaCatalog: 'Смотреть каталог',
    ctaBuilder: 'Собрать образ',
  },
  uz: {
    heroEyebrow: 'Brend haqida',
    heroTitle1: 'Narsa emas, ',
    heroTitleAccent: 'obraz',
    heroTitle2: ' bilan kiyin',
    heroSub: 'JOJO — Toshkentdan erkaklar kiyimi va tayyor looklar. Obrazlarni siz uchun biz yig‘amiz: to‘plamni butunligicha yoki alohida buyumlar bilan oling.',
    whoEyebrow: 'Biz kimmiz',
    whoTitle: 'Kombinatsiyalar ustida bosh qotirish shart bo‘lmagan do‘kon',
    p1: 'Oddiy narsani payqadik: alohida futbolka yoki krossovka tanlash oson, lekin ulardan yaxlit obraz yig‘ish — ancha qiyin. Kimdir soatlab vaqt sarflaydi, kimdir tavakkaliga oladi.',
    p2a: 'Shuning uchun JOJO ishni siz uchun bajaradi. Stilistlarimiz ',
    p2accent: 'tayyor looklar',
    p2b: ' yig‘adi — ust, past, poyabzal va aksessuarlar bir-biriga aniq mos keladi. Xohlasangiz — butun obrazni, xohlasangiz — faqat yoqqan buyumni oling.',
    p3: 'Biz O‘zbekiston yigitlari uchun ishlaymiz — ortiqcha urinishlarsiz zamonaviy ko‘rinishni istaganlar uchun.',
    f1t: 'Tayyor obrazlar',
    f1d: 'Kombinatsiya haqida o‘ylash shart emas — stilistlar lookni siz uchun yig‘ib qo‘ygan.',
    f2t: 'Tekshirilgan sifat',
    f2d: 'Yaxshi o‘tiradigan va uzoq xizmat qiladigan buyumlarni tanlaymiz.',
    f3t: 'O‘zbekiston bo‘ylab yetkazib berish',
    f3d: 'Toshkent va butun mamlakat. To‘lov qo‘lga tekkanda naqd yoki o‘tkazma orqali.',
    contactsEyebrow: 'Kontaktlar',
    contactsTitle: 'Biz aloqadamiz',
    ctaCatalog: 'Katalogni ko‘rish',
    ctaBuilder: 'Obraz yig‘ish',
  },
};

export default function About() {
  const [lang] = useLang();
  const c = L[lang];

  const features = [
    { icon: <IconSparkle width={28} height={28} />, t: c.f1t, d: c.f1d },
    { icon: <IconCheck width={28} height={28} />, t: c.f2t, d: c.f2d },
    { icon: <IconTruck width={28} height={28} />, t: c.f3t, d: c.f3d },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="velvet relative overflow-hidden">
        <span className="pointer-events-none absolute -bottom-[3vw] right-[2vw] z-[1] select-none font-bebas leading-none text-white/[0.06] text-[30vw] md:text-[18vw]">
          JOJO
        </span>
        <div className="container-x relative z-[2] py-24 text-center">
          <span className="eyebrow" style={{ color: '#ffffff' }}>{c.heroEyebrow}</span>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-black uppercase leading-[0.95] tracking-tight md:text-6xl">
            {c.heroTitle1}<span style={{ color: '#f2e2ff' }}>{c.heroTitleAccent}</span>{c.heroTitle2}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/75">{c.heroSub}</p>
        </div>
      </section>

      {/* Story */}
      <section className="container-x py-16">
        <div className="mx-auto max-w-3xl">
          <span className="eyebrow">{c.whoEyebrow}</span>
          <h2 className="mt-2 font-display text-3xl md:text-4xl">{c.whoTitle}</h2>
          <div className="mt-6 space-y-4 leading-relaxed text-[var(--muted)]">
            <p>{c.p1}</p>
            <p>{c.p2a}<span className="text-[var(--off-white)]">{c.p2accent}</span>{c.p2b}</p>
            <p>{c.p3}</p>
          </div>
        </div>
      </section>

      {/* Why us */}
      <section className="bg-[var(--ink)] py-16">
        <div className="container-x grid gap-8 md:grid-cols-3">
          {features.map((b) => (
            <div key={b.t} className="card p-8 text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--accent)] text-[var(--accent)]">
                {b.icon}
              </div>
              <h3 className="font-display text-2xl">{b.t}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{b.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contacts + CTA */}
      <section className="velvet-deep relative overflow-hidden">
        <div className="container-x relative z-[2] py-20 text-center">
          <span className="eyebrow" style={{ color: '#ffffff' }}>{c.contactsEyebrow}</span>
          <h2 className="mt-2 font-display text-3xl md:text-4xl">{c.contactsTitle}</h2>
          <div className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-x-8 gap-y-3 text-white/85">
            <a href="https://t.me/jojo_uz" className="hover:text-white" target="_blank" rel="noopener">Telegram: @jojo_uz</a>
            <a href="tel:+998712000000" className="hover:text-white">+998 71 200 00 00</a>
            <a href="mailto:salom@jojo.uz" className="hover:text-white">salom@jojo.uz</a>
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/catalog" className="btn btn-gold">{c.ctaCatalog}</Link>
            <Link to="/builder" className="btn btn-outline">{c.ctaBuilder}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
