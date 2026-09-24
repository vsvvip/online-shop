import { useStore } from './store';

export type Lang = 'ru' | 'uz';

// Bilingual value used across product data.
export interface Loc {
  ru: string;
  uz: string;
}
export const pick = (v: Loc | string, lang: Lang): string =>
  typeof v === 'string' ? v : v[lang];

// Nested dictionary. Keys accessed via dot-path, e.g. t('nav.home').
const dict = {
  ru: {
    brand: { tag: 'стиль' },
    nav: { home: 'Главная', catalog: 'Каталог', builder: 'Собрать образ', about: 'О нас', contacts: 'Контакты' },
    header: { search: 'Поиск (минимум 3 символа)…', profile: 'Профиль', favorites: 'Избранное', cart: 'Корзина', menu: 'Меню' },
    common: {
      addToCart: 'В корзину', outOfStock: 'Нет в наличии', save: 'Сохранить', ok: 'ОК',
      loading: 'Загрузка…', from: 'от', to: 'до', reviews: 'отзывов', economy: 'экономия',
      inCatalog: 'Весь каталог', back: 'Назад', next: 'Далее', free: 'Бесплатно',
    },
    home: {
      heroEyebrow: 'Готовые образы · Ташкент',
      heroTitleA: 'Одевайся стильно —', heroTitleB: 'без лишних раздумий',
      heroSubtitle: 'Готовые мужские комплекты и отдельные вещи. Мы подскажем, что с чем сочетается, и поможем собрать твой образ.',
      ctaLooks: 'Смотреть каталог', ctaHits: 'Хиты',
      featuredEyebrow: 'Выбор редакции', featuredTitle: 'Рекомендуемые образы',
      whyEyebrow: 'Почему мы',
      why1t: 'Готовые образы', why1d: 'Каждый лук — законченный комплект. Не нужно думать, как комбинировать.',
      why2t: 'Доставка по Узбекистану', why2d: 'По Ташкенту — день в день. По регионам — 2-4 дня. Бесплатно от порога суммы.',
      why3t: 'Честное качество', why3d: 'Проверяем каждую вещь перед отправкой. Возврат в течение 7 дней.',
      reviewsEyebrow: 'Нам доверяют', reviewsTitle: 'Отзывы клиентов',
      newsTitle: 'Подпишись на скидки', newsText: 'Первым узнавай о новинках и распродажах. Промокод на первый заказ уже внутри.',
      newsPlaceholder: 'Твой email', newsBtn: 'Подписаться', newsToast: 'Спасибо! Проверь почту — промокод внутри ✨',
    },
    catalog: {
      eyebrow: 'Каталог', titleAll: 'Весь каталог', search: 'Поиск',
      tabAll: 'Всё', tabLooks: 'Готовые луки', tabItems: 'Отдельные вещи',
      filters: 'Фильтры', reset: 'Сбросить', style: 'Стиль', season: 'Сезон', size: 'Размер',
      color: 'Цвет', priceUpTo: 'Цена: до', found: 'Найдено',
      price: 'Цена, сум', priceFrom: 'от', priceTo: 'до', availability: 'Наличие', inStock: 'Только в наличии',
      nothing: 'Ничего не найдено', nothingHint: 'Попробуй изменить фильтры',
      sortPopular: 'По популярности', sortPriceAsc: 'Сначала дешевле', sortPriceDesc: 'Сначала дороже',
      sortNew: 'Новинки', sortRating: 'По отзывам',
    },
    product: {
      composition: 'Состав лука', size: 'Размер', color: 'Цвет', left: 'Осталось только', sets: 'шт.',
      delivery: 'Доставка по Узбекистану 1-4 дня', return: 'Возврат в течение 7 дней',
      description: 'Описание', stylistAdvice: 'Совет стилиста', materialsCare: 'Материалы и уход',
      materials: 'Материалы', care: 'Уход', reviewsTitle: 'Отзывы',
      basedOn: 'на основе', leaveReview: 'Оставить отзыв', reviewToast: 'Спасибо! Отзыв отправлен на модерацию',
      noReviews: 'Пока нет отзывов. Будь первым!', addToBuilder: 'Примерить в образе',
      inSize: 'в размере', sizeOut: 'Этого размера сейчас нет в наличии', chooseSize: 'Выберите размер',
      notify: 'Сообщить о поступлении', notifyHint: 'Оставьте номер — сообщим, когда этот вариант вернётся',
      notifyPhone: 'Ваш номер телефона', notifySend: 'Уведомить меня',
      notifySent: 'Готово! Сообщим, когда товар снова появится.', notifyErr: 'Не удалось отправить, попробуйте ещё раз',
    },
    cart: {
      emptyTitle: 'Корзина пуста', emptySubtitle: 'Самое время выбрать свой образ', goCatalog: 'В каталог',
      title: 'Корзина', size: 'Размер', remove: 'Удалить', continue: 'Продолжить покупки',
      summary: 'Итого', promo: 'Промокод', promoApplied: 'Применён', subtotal: 'Подытог',
      discount: 'Скидка', shipping: 'Доставка', total: 'Итого', addMore: 'Добавь ещё на',
      forFreeShip: 'для бесплатной доставки', checkout: 'Оформить заказ', shippingAtCheckout: 'при оформлении',
    },
    checkout: {
      title: 'Оформление заказа', step: 'Шаг', of: 'из',
      s1: 'Контакты', s2: 'Доставка', s3: 'Способ', s4: 'Оплата',
      name: 'ФИО', phone: 'Телефон', email: 'Email', subscribe: 'Подписаться на скидки',
      city: 'Город', address: 'Адрес (улица, дом, кв.)', note: 'Примечание курьеру (опционально)',
      cardLabel: 'Оплата картой (Payme / Click / Uzum)',
      paymentNote: 'После нажатия «Оплатить» в реальной версии откроется защищённая страница Payme / Click. В прототипе оплата эмулируется.',
      yourOrder: 'Ваш заказ', pay: 'Оплатить', processing: 'Обработка…',
      namePh: 'Алишер Каримов', phonePh: '+998 90 123 45 67', emailPh: 'you@example.com',
      addressPh: 'ул. Амира Темура, д. 15, кв. 7', cityPh: 'Ташкент', notePh: 'Позвонить за час',
    },
    thanks: {
      title: 'Спасибо за заказ!', orderNo: 'Номер заказа', sumPaid: 'оплата подтверждена', onSum: 'На сумму',
      whatNext: 'Что дальше', n1: 'Мы получили заказ', n2: 'Упакуем товар', n3: 'Отправим трек-номер в SMS',
      n4: 'Товар приедет за 1-4 дня', track: 'Трек-номер', emailSent: 'Письмо с деталями отправлено на',
      trackOrder: 'Отследить заказ', continue: 'Продолжить покупки',
    },
    account: {
      login: 'Вход', register: 'Регистрация',
      loginSub: 'Войди, чтобы видеть заказы и избранное.', registerSub: 'Создай аккаунт за 30 секунд.',
      name: 'Имя', namePh: 'Как тебя зовут', email: 'Email', password: 'Пароль',
      loginBtn: 'Войти', registerBtn: 'Зарегистрироваться',
      toLogin: 'Уже есть аккаунт? Войти', toRegister: 'Нет аккаунта? Регистрация',
      demoNote: 'Демо-режим: подойдёт любой email и пароль.',
      dashboard: 'Личный кабинет', myOrders: 'Мои заказы', profile: 'Профиль',
      favorites: 'Избранное', logout: 'Выход', welcome: 'Добро пожаловать',
      noOrders: 'Заказов пока нет', firstOrder: 'Сделать первый заказ',
      noFav: 'В избранном пусто', findFav: 'Найти любимый образ',
      profileSaved: 'Профиль сохранён', newPassword: 'Новый пароль',
      st_processing: 'Обработка', st_shipped: 'Отправлено', st_delivered: 'Доставлено', st_cancelled: 'Отменён',
    },
    builder: {
      title: 'Собрать образ', eyebrow: 'Примерочная', preview: 'Твой образ',
      emptyBoard: 'Выбери вещи из каталога справа — они соберутся в образ',
      subtitle: 'Собери свой комплект по слотам и посмотри, как вещи сочетаются. Затем добавь весь образ в корзину одним нажатием.',
      pickPrompt: 'Выбери вещь', empty: 'Слот пуст', clickToAdd: 'Нажми на вещь ниже',
      total: 'Стоимость образа', addAll: 'Добавить образ в корзину', clear: 'Очистить',
      itemsCount: 'вещей в образе', pickerTitle: 'Каталог вещей', allSlots: 'Все',
      tipTitle: 'Советы стилиста', remove: 'Убрать',
      tipBase: 'Держи образ в 2-3 близких тонах — это выглядит дороже.',
      tipShoesBelt: 'Обувь и ремень лучше подбирать в одном тоне.',
      tipNeutral: 'К яркому верху бери нейтральный низ, и наоборот.',
      tipLayers: 'Добавь верхнюю одежду — слои делают образ интереснее.',
      tipShoes: 'Не забудь про обувь — она завершает образ.',
      addedToBuilder: 'Добавлено в примерочную',
    },
    footer: {
      tagline: 'Готовые образы и отдельные вещи для мужчин. Одевайся стильно — без навыков стилизации.',
      nav: 'Навигация', support: 'Поддержка', payment: 'Оплата',
      paymentNote: 'Оплата картой онлайн через Payme, Click и Uzum.',
      rights: 'Все права защищены', prototype: 'Прототип',
    },
    cat: { casual: 'Casual', street: 'Street', classic: 'Classic', sport: 'Sport', minimalist: 'Minimalist' },
    season: { summer: 'Лето', autumn: 'Осень', winter: 'Зима', spring: 'Весна', all: 'Всесезон' },
    colorName: { black: 'Чёрный', white: 'Белый', gray: 'Серый', grey: 'Серый', blue: 'Синий', beige: 'Бежевый', green: 'Зелёный', brown: 'Коричневый', red: 'Красный' },
    slot: { top: 'Верх', bottom: 'Низ', shoes: 'Обувь', outer: 'Верхняя одежда', head: 'Головной убор', accessory: 'Аксессуар' },
    item: { single: 'Отдельная вещь' },
  },
  uz: {
    brand: { tag: 'uslub' },
    nav: { home: 'Bosh sahifa', catalog: 'Katalog', builder: 'Obraz yig‘ish', about: 'Biz haqimizda', contacts: 'Aloqa' },
    header: { search: 'Qidiruv (kamida 3 belgi)…', profile: 'Profil', favorites: 'Saralangan', cart: 'Savat', menu: 'Menyu' },
    common: {
      addToCart: 'Savatga', outOfStock: 'Sotuvda yo‘q', save: 'Saqlash', ok: 'OK',
      loading: 'Yuklanmoqda…', from: 'dan', to: 'gacha', reviews: 'sharh', economy: 'tejamkorlik',
      inCatalog: 'Butun katalog', back: 'Orqaga', next: 'Keyingi', free: 'Bepul',
    },
    home: {
      heroEyebrow: 'Tayyor obrazlar · Toshkent',
      heroTitleA: 'Zamonaviy kiyin —', heroTitleB: 'ortiqcha bosh qotirmasdan',
      heroSubtitle: 'Tayyor erkaklar komplektlari va alohida buyumlar. Nima nimaga mos kelishini aytamiz va obrazingni yig‘ishga yordam beramiz.',
      ctaLooks: 'Katalogni ko‘rish', ctaHits: 'Xitlar',
      featuredEyebrow: 'Tahririyat tanlovi', featuredTitle: 'Tavsiya etilgan obrazlar',
      whyEyebrow: 'Nega biz',
      why1t: 'Tayyor obrazlar', why1d: 'Har bir luk — tugallangan komplekt. Qanday birlashtirishni o‘ylamaysiz.',
      why2t: 'O‘zbekiston bo‘ylab yetkazib berish', why2d: 'Toshkent bo‘yicha — shu kuni. Viloyatlarga — 2-4 kun. Belgilangan summadan bepul.',
      why3t: 'Halol sifat', why3d: 'Har bir buyumni jo‘natishdan oldin tekshiramiz. 7 kun ichida qaytarish.',
      reviewsEyebrow: 'Bizga ishonishadi', reviewsTitle: 'Mijozlar sharhlari',
      newsTitle: 'Chegirmalarga obuna bo‘l', newsText: 'Yangiliklar va aksiyalardan birinchi bo‘lib xabardor bo‘l. Birinchi buyurtmaga promokod ichida.',
      newsPlaceholder: 'Emailingiz', newsBtn: 'Obuna bo‘lish', newsToast: 'Rahmat! Pochtangizni tekshiring — promokod ichida ✨',
    },
    catalog: {
      eyebrow: 'Katalog', titleAll: 'Butun katalog', search: 'Qidiruv',
      tabAll: 'Hammasi', tabLooks: 'Tayyor luklar', tabItems: 'Alohida buyumlar',
      filters: 'Filtrlar', reset: 'Tozalash', style: 'Uslub', season: 'Fasl', size: 'O‘lcham',
      color: 'Rang', priceUpTo: 'Narx: gacha', found: 'Topildi',
      price: 'Narx, so‘m', priceFrom: 'dan', priceTo: 'gacha', availability: 'Mavjudligi', inStock: 'Faqat sotuvda',
      nothing: 'Hech narsa topilmadi', nothingHint: 'Filtrlarni o‘zgartirib ko‘ring',
      sortPopular: 'Ommaboplik bo‘yicha', sortPriceAsc: 'Avval arzoni', sortPriceDesc: 'Avval qimmati',
      sortNew: 'Yangi', sortRating: 'Sharhlar bo‘yicha',
    },
    product: {
      composition: 'Luk tarkibi', size: 'O‘lcham', color: 'Rang', left: 'Faqat', sets: 'dona qoldi',
      delivery: 'O‘zbekiston bo‘ylab 1-4 kun', return: '7 kun ichida qaytarish',
      description: 'Tavsif', stylistAdvice: 'Stilist maslahati', materialsCare: 'Material va parvarish',
      materials: 'Materiallar', care: 'Parvarish', reviewsTitle: 'Sharhlar',
      basedOn: 'asosida', leaveReview: 'Sharh qoldirish', reviewToast: 'Rahmat! Sharh moderatsiyaga yuborildi',
      noReviews: 'Hozircha sharh yo‘q. Birinchi bo‘ling!', addToBuilder: 'Obrazda ko‘rish',
      inSize: 'o‘lchamda', sizeOut: 'Bu o‘lcham hozir sotuvda yo‘q', chooseSize: 'O‘lchamni tanlang',
      notify: 'Kelganda xabar berish', notifyHint: 'Raqamingizni qoldiring — bu variant qaytganda xabar beramiz',
      notifyPhone: 'Telefon raqamingiz', notifySend: 'Menga xabar bering',
      notifySent: 'Tayyor! Mahsulot qaytganda xabar beramiz.', notifyErr: 'Yuborilmadi, qayta urinib ko‘ring',
    },
    cart: {
      emptyTitle: 'Savat bo‘sh', emptySubtitle: 'Obrazingizni tanlash vaqti keldi', goCatalog: 'Katalogga',
      title: 'Savat', size: 'O‘lcham', remove: 'O‘chirish', continue: 'Xaridni davom ettirish',
      summary: 'Jami', promo: 'Promokod', promoApplied: 'Qo‘llandi', subtotal: 'Oraliq summa',
      discount: 'Chegirma', shipping: 'Yetkazib berish', total: 'Jami', addMore: 'Yana qo‘shing',
      forFreeShip: 'bepul yetkazish uchun', checkout: 'Buyurtma berish', shippingAtCheckout: 'buyurtma berishda',
    },
    checkout: {
      title: 'Buyurtmani rasmiylashtirish', step: 'Qadam', of: 'dan',
      s1: 'Aloqa', s2: 'Yetkazish', s3: 'Usul', s4: 'To‘lov',
      name: 'F.I.Sh.', phone: 'Telefon', email: 'Email', subscribe: 'Chegirmalarga obuna bo‘lish',
      city: 'Shahar', address: 'Manzil (ko‘cha, uy, xonadon)', note: 'Kuryerga izoh (ixtiyoriy)',
      cardLabel: 'Karta bilan to‘lov (Payme / Click / Uzum)',
      paymentNote: '«To‘lash» tugmasidan so‘ng haqiqiy versiyada Payme / Click sahifasi ochiladi. Prototipda to‘lov taqlid qilinadi.',
      yourOrder: 'Buyurtmangiz', pay: 'To‘lash', processing: 'Ishlanmoqda…',
      namePh: 'Alisher Karimov', phonePh: '+998 90 123 45 67', emailPh: 'you@example.com',
      addressPh: 'Amir Temur ko‘chasi, 15-uy, 7-xonadon', cityPh: 'Toshkent', notePh: 'Bir soat oldin qo‘ng‘iroq qiling',
    },
    thanks: {
      title: 'Buyurtmangiz uchun rahmat!', orderNo: 'Buyurtma raqami', sumPaid: 'to‘lov tasdiqlandi', onSum: 'Summaga',
      whatNext: 'Keyin nima bo‘ladi', n1: 'Buyurtmani qabul qildik', n2: 'Mahsulotni qadoqlaymiz', n3: 'Trek-raqamni SMS orqali yuboramiz',
      n4: 'Mahsulot 1-4 kunda yetib boradi', track: 'Trek-raqam', emailSent: 'Tafsilotlar quyidagi emailga yuborildi:',
      trackOrder: 'Buyurtmani kuzatish', continue: 'Xaridni davom ettirish',
    },
    account: {
      login: 'Kirish', register: 'Ro‘yxatdan o‘tish',
      loginSub: 'Buyurtma va saralanganlarni ko‘rish uchun kiring.', registerSub: '30 soniyada hisob yarating.',
      name: 'Ism', namePh: 'Ismingiz', email: 'Email', password: 'Parol',
      loginBtn: 'Kirish', registerBtn: 'Ro‘yxatdan o‘tish',
      toLogin: 'Hisobingiz bormi? Kiring', toRegister: 'Hisob yo‘qmi? Ro‘yxatdan o‘ting',
      demoNote: 'Demo-rejim: istalgan email va parol mos keladi.',
      dashboard: 'Shaxsiy kabinet', myOrders: 'Buyurtmalarim', profile: 'Profil',
      favorites: 'Saralangan', logout: 'Chiqish', welcome: 'Xush kelibsiz',
      noOrders: 'Hozircha buyurtma yo‘q', firstOrder: 'Birinchi buyurtma berish',
      noFav: 'Saralangan bo‘sh', findFav: 'Sevimli obrazni topish',
      profileSaved: 'Profil saqlandi', newPassword: 'Yangi parol',
      st_processing: 'Ishlanmoqda', st_shipped: 'Jo‘natildi', st_delivered: 'Yetkazildi', st_cancelled: 'Bekor qilindi',
    },
    builder: {
      title: 'Obraz yig‘ish', eyebrow: 'Kiyib ko‘rish', preview: 'Sizning obraz',
      emptyBoard: 'O‘ngdagi katalogdan buyum tanlang — ular obrazga yig‘iladi',
      subtitle: 'Komplektingizni slotlar bo‘yicha yig‘ing va buyumlar qanday mos kelishini ko‘ring. So‘ng butun obrazni bir bosishda savatga qo‘shing.',
      pickPrompt: 'Buyum tanlang', empty: 'Slot bo‘sh', clickToAdd: 'Quyidagi buyumni bosing',
      total: 'Obraz narxi', addAll: 'Obrazni savatga qo‘shish', clear: 'Tozalash',
      itemsCount: 'buyum obrazda', pickerTitle: 'Buyumlar katalogi', allSlots: 'Hammasi',
      tipTitle: 'Stilist maslahatlari', remove: 'Olib tashlash',
      tipBase: 'Obrazni 2-3 yaqin ohangda tuting — bu qimmatroq ko‘rinadi.',
      tipShoesBelt: 'Poyabzal va kamarni bir ohangda tanlagan ma’qul.',
      tipNeutral: 'Yorqin yuqoriga neytral past oling va aksincha.',
      tipLayers: 'Ustki kiyim qo‘shing — qatlamlar obrazni qiziqarli qiladi.',
      tipShoes: 'Poyabzalni unutmang — u obrazni yakunlaydi.',
      addedToBuilder: 'Kiyib ko‘rishga qo‘shildi',
    },
    footer: {
      tagline: 'Erkaklar uchun tayyor obrazlar va alohida buyumlar. Stilist mahoratisiz zamonaviy kiyining.',
      nav: 'Navigatsiya', support: 'Qo‘llab-quvvatlash', payment: 'To‘lov',
      paymentNote: 'Payme, Click va Uzum orqali onlayn karta to‘lovi.',
      rights: 'Barcha huquqlar himoyalangan', prototype: 'Prototip',
    },
    cat: { casual: 'Casual', street: 'Street', classic: 'Classic', sport: 'Sport', minimalist: 'Minimalist' },
    season: { summer: 'Yoz', autumn: 'Kuz', winter: 'Qish', spring: 'Bahor', all: 'Har fasl' },
    colorName: { black: 'Qora', white: 'Oq', gray: 'Kulrang', grey: 'Kulrang', blue: 'Ko‘k', beige: 'Bej', green: 'Yashil', brown: 'Jigarrang', red: 'Qizil' },
    slot: { top: 'Yuqori', bottom: 'Past', shoes: 'Poyabzal', outer: 'Ustki kiyim', head: 'Bosh kiyim', accessory: 'Aksessuar' },
    item: { single: 'Alohida buyum' },
  },
} as const;

function get(obj: unknown, path: string): string {
  const val = path.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), obj);
  return typeof val === 'string' ? val : path;
}

export type TFunc = (key: string) => string;

/** Hook: returns a translation function bound to the current language. */
export function useT(): TFunc {
  const lang = useStore((s) => s.lang);
  return (key: string) => get(dict[lang], key);
}

export function useLang(): [Lang, (l: Lang) => void] {
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  return [lang, setLang];
}

const SUFFIX: Record<Lang, string> = { ru: 'сум', uz: 'so‘m' };

/** Format an integer amount in Uzbek so'm, e.g. 549000 → "549 000 сум". */
export function formatMoney(n: number, lang: Lang): string {
  return new Intl.NumberFormat('ru-RU').format(n) + ' ' + SUFFIX[lang];
}

/** Hook: returns a money formatter bound to the current language. */
export function useMoney(): (n: number) => string {
  const lang = useStore((s) => s.lang);
  return (n: number) => formatMoney(n, lang);
}
