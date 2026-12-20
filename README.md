# Queue: orders and bookings

Live: https://syahman312.github.io/Queue/

One web app for three kinds of business:

| Tab | For | Customer picks | Blocks |
|---|---|---|---|
| 🍜 Food | stall / cafe | menu items + qty, pickup time or ASAP | nothing (untick an item when sold out) |
| ✂️ Services | barber, salon, car wash… | service, date, time slot | that time slot (by service duration) |
| 🏠 Rooms | homestay / room | room, check-in, check-out | those nights for that room |

A tab only shows if you have items of that type, so a food stall only sees Food.

Same stack as Nest (Home-Nest repo): `index.html` + `core.js`, vanilla JS, no build step, Google Sheet as the database via Apps Script, free on GitHub Pages.

## How it works
1. Customer opens the page, orders/books, enters name + phone.
2. They get an order number and a **Send on WhatsApp** button with the details pre-filled to you.
3. You open `https://syahman312.github.io/Queue/#owner`, enter your PIN, see **new / confirmed / today / all**, tap **Confirm → Done** or **Cancel** (cancel frees the slot/dates). **WhatsApp** replies to the customer with a ready confirmation message.
4. The customer's page shows **Your bookings** with a Sent → Confirmed → Done bar. It checks every 20 seconds and pops a message when you confirm or finish. Only orders placed on that phone show, and the server answers only when the order number and phone number both match.
5. Payment happens outside the app (cash / DuitNow on pickup or arrival).

The server re-checks every order (prices, open slots, room dates) inside a lock, so two customers can't take the same slot and nobody can change a price from their browser. The public page sees booked times and dates only, never names or phones.

## Phones and PC
- **iPhone / iPad:** open the link in Safari → Share → **Add to Home Screen**. It opens full screen like an app.
- **Android:** Chrome → ⋮ → **Install app** (or *Add to Home screen*). Taps give a small vibration.
- **PC:** works in any browser; the order form opens as a side panel. `Esc` closes it.
- Order forms slide up from the bottom on phones (swipe down to close). The page still opens with no signal; orders need a connection.

## Themes
Owner → Settings → **Theme**: Graphite + Mint, Kopi, Midnight + Coral, Daylight, or Auto (Kopi when the phone is in dark mode, Daylight in light mode). Tapping one previews it; **Save settings** applies it for every customer. Customers have no theme switch.

## Try it
Open `index.html`. With `API_URL` empty it runs in **demo mode**: sample menu, services and rooms, data stays in your browser, owner PIN `1234`.

## Go live
1. New Google Sheet **Queue DB** → Extensions → Apps Script.
2. Paste `Code.gs`. Add a second script file named `core` and paste `core.js` into it.
3. Project Settings → time zone **Kuala Lumpur**. Script properties → add `PIN` = your owner PIN (use 10+ digits).
4. Deploy → New deployment → **Web app**, execute as **Me**, access **Anyone**. Copy the `/exec` URL.
5. Put it in `API_URL` at the top of `index.html`, commit, and GitHub Pages serves it at `https://syahman312.github.io/Queue/`.
6. Open `#owner` → **Settings**: business name, WhatsApp number (`60123456789`), opening hours, slot length, how many customers at once. **Items**: add your menu / services / rooms.
7. Share the customer link (Instagram bio, WhatsApp status, a QR code on the counter).

After changing `Code.gs` or `core.js`: Deploy → Manage deployments → Edit → *New version* (keeps the URL). Keep `core.js` in the repo and in Apps Script the same.

Sheet tabs (made automatically): `items`, `orders`, `settings`. You can read and edit them directly.

Once a year, move **done** and **cancelled** orders older than 90 days from `orders` to another tab (e.g. `archive`). Every request reads the whole `orders` tab, so a smaller tab keeps the page fast. Keep open and future bookings where they are.

## Link to Business (optional)
Finished (**done**) orders can show up in the Business app as paid invoices.
1. Here: Script properties → add `EXPORT_KEY` = a long random text (keep it secret). Redeploy with *New version*.
2. In Business: add `QUEUE_URL` (this app's `/exec` URL) and `QUEUE_KEY` (the same text) to its Script Properties, redeploy, run `installTriggers()`, then Settings → Queue link → pick the account.

Business fetches only done orders from the last 90 days. Without `EXPORT_KEY` the link is off.

## Check the rules
`node core.test.js` → `core ok`, `theme ok`, `export ok`.

## Not in this draft
Online payment, closed days / holidays, per-staff schedules, email or push alerts to the owner, customer accounts, multiple shops in one Sheet.
