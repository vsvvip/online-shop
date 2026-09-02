# 🚀 JOJO — запуск в интернет (VPS + Caddy)

Пошагово: от пустого сервера до работающего `https://твой-домен`.
Стек: **один Node-процесс** отдаёт витрину + API + `/admin`, данные в **SQLite** на диске, фото в `server/uploads`. HTTPS — автоматически через **Caddy**.

Ориентир по стоимости: домен .uz ~150 тыс. сум/год + VPS ~4–6 $/мес.

---

## 0. Что купить заранее

1. **Домен** (например на `ahost.uz`, `uzinfocom` или любом регистраторе .uz). Пусть будет `jojo.uz`.
2. **VPS** с Ubuntu 22.04/24.04 (Hetzner, Contabo — дешевле; подойдёт минимальный: 1–2 CPU, 2 ГБ RAM). Запиши его **IP-адрес**.
3. **DNS**: в панели домена создай две A-записи на IP сервера:
   - `@`  → IP (это `jojo.uz`)
   - `www` → IP
   Подожди 5–30 минут, пока записи разойдутся.

---

## 1. Заходим на сервер

```bash
ssh root@IP_СЕРВЕРА
```

## 2. Ставим Node 22, инструменты сборки и Caddy

```bash
# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs build-essential python3 git rsync

# Caddy (авто-HTTPS)
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update && apt-get install -y caddy

node -v   # должно показать v22.x
```

## 3. Загружаем код на сервер

На **своём компьютере** (Git Bash / PowerShell), из папки `clothing`, отправь проект в `/opt/jojo`
(без `node_modules` и `dist` — их соберём на сервере):

```bash
rsync -avz --exclude node_modules --exclude dist --exclude '*.log' \
  ./ root@IP_СЕРВЕРА:/opt/jojo/
```

> Нет rsync? Заархивируй папку `clothing` (без `node_modules`) в zip, залей через `scp`, распакуй на сервере в `/opt/jojo`.

## 4. Устанавливаем зависимости и собираем витрину

На **сервере**:

```bash
cd /opt/jojo
npm --prefix server install --omit=dev
npm --prefix client install
npm --prefix client run build     # создаёт client/dist
```

## 5. Настройки (.env)

```bash
cd /opt/jojo/server
cp .env.example .env
nano .env
```

Обязательно поменяй:
- `ADMIN_KEY` — придумай длинный пароль администратора (по нему вход в `/admin`).
- `CARD_NUMBER`, `CARD_HOLDER`, `CARD_BANK` — реквизиты для оплаты переводом.
- (по желанию) `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — уведомления о заказах.

Сохрани: `Ctrl+O`, `Enter`, `Ctrl+X`.

## 6. Переносим текущую витрину (твои 14 товаров)

Твой каталог (товары, цены, остатки по размерам, скидки, сочетания) лежит в локальной базе.
Чтобы на сайте было **то же, что у тебя сейчас**, скопируй базу на сервер.

На **своём компьютере**:

```bash
scp server/data/jojo.db root@IP_СЕРВЕРА:/opt/jojo/server/data/jojo.db
```

> Хочешь начать **с чистого листа** (демо-каталог из сида) — просто пропусти этот шаг, база создастся сама при первом запуске.
> ⚠️ Перед реальными продажами замени демо-фото (picsum) на настоящие — это Этап 0 из плана.

## 7. Автозапуск через systemd

```bash
sudo cp /opt/jojo/deploy/jojo.service /etc/systemd/system/jojo.service
# если код не в /opt/jojo — поправь WorkingDirectory внутри файла (nano)
sudo systemctl daemon-reload
sudo systemctl enable --now jojo
sudo systemctl status jojo      # должно быть active (running)
```

Проверка локально на сервере:

```bash
curl -s http://127.0.0.1:4000/api/health   # {"ok":true}
```

## 8. Домен + HTTPS через Caddy

```bash
# впиши свой домен в конфиг
nano /opt/jojo/deploy/Caddyfile          # замени jojo.uz / www.jojo.uz
sudo cp /opt/jojo/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy сам получит SSL-сертификат. Через минуту открой:
- **`https://jojo.uz`** — витрина
- **`https://jojo.uz/admin`** — админка

## 9. После запуска

- Зайди в `/admin` под логином владельца и **смени пароль** (Сменить пароль).
- Оформи тестовый заказ, проверь, что он виден в админке и дашборде.
- Проверь загрузку фото товара (должны открываться по `https://…/uploads/…`).

---

## 🔄 Обновление сайта позже (когда я внесу правки)

На своём компьютере:
```bash
npm --prefix client run build          # пересобрать витрину (если менялся фронт)
rsync -avz --exclude node_modules ./ root@IP_СЕРВЕРА:/opt/jojo/
```
На сервере:
```bash
cd /opt/jojo && npm --prefix server install --omit=dev
sudo systemctl restart jojo
```

## 💾 Резервные копии базы (важно!)

Настрой ежедневный бэкап SQLite:
```bash
mkdir -p /opt/backups
( crontab -l 2>/dev/null; echo "0 3 * * * cp /opt/jojo/server/data/jojo.db /opt/backups/jojo-\$(date +\%F).db" ) | crontab -
```
Раз в неделю скачивай свежий бэкап себе на компьютер (`scp`).

---

## Частые проблемы

- **Сайт не открывается / нет HTTPS** — проверь, что A-записи домена указывают на IP сервера (`ping jojo.uz`), и `journalctl -u caddy -f`.
- **502 Bad Gateway** — Node не запущен: `sudo systemctl status jojo`, логи `journalctl -u jojo -f`.
- **better-sqlite3 не ставится** — убедись, что установлен `build-essential python3` (шаг 2).
- **Фото не грузятся по https** — уже учтено (`trust proxy` в сервере); проверь, что открываешь сайт по `https://`, а не по IP.
