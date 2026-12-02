# 200 Games

Play five free online games in a browser, including BLINKER, CHROMA, Last Take, Velvet Valley and AFTERMARKET. GitHub Pages publishes the root of `main`. [Play 200 Games](https://afkpeery.github.io/200games/) · [Laptop controls and game picks](https://afkpeery.github.io/200games/laptop-games/)

Open `index.html` to preview the site with the prerendered controller animation. To preview the interactive 3D controller locally, run `python3 -m http.server 8000` in this directory and open `http://localhost:8000`.

## Sponsorship and aggregate measurement

The game directory and BLINKER each have one clearly labeled placement. Both start open. Their in-page links describe the inventory and offer an analytics opt-out. The site measures page views and estimates daily browsers across its ten public pages. BLINKER also records the first round started per navigation.

Once the operator has approved hosting, payment, creative, and dates, add the entry for `directory` or `blinker` to `bookings` in `sponsor.mjs`. Fields are `name`, `cta`, `destination` (approved HTTPS URL), `campaign` (lowercase slug), and `start` and `end` (UTC YYYY-MM-DD, end exclusive). Each placement supports one booking at a time. The client sets campaign parameters on the destination and uses the fixed placement name for reporting. Empty and expired placements show availability.

QA uses `?nvos_qa=1` on the first game page and stays marked in that tab. To exclude this browser across sessions, follow the opt-out on `sponsorship.html`. Local previews send no events. Production sends credential-free aggregate counters to the operator's shared receiver, without referrers. One qualifying placement view requires at least 50% visibility in a foreground tab for a continuous second. Reports cannot establish unique people or advertiser conversions. Package-free checks run with `node --test tests/sponsor.test.mjs`.

### Read visitor reports

In Codex with Sites connected, ask “Show the last seven complete UTC days of 200 Games daily browsers, page views by page, BLINKER starts and sponsor placement views. Read every page of the Sponsor traffic counter’s DB table daily_counts. Include only site 200games and qa 0. Show a row with zero for missing days.” The account that owns the counter can read its database through Sites. Its public HTTP endpoint accepts writes only.

The `total` column holds the count for a particular UTC `day`, `site`, `slot` (page label), `event` and `qa` flag. Sum `page_view` across pages for overall traffic. Sum `daily_browser` across entry pages for a **single day** to estimate participating browser profiles. A seven-day sum counts browser-days and includes repeat visitors on different days. For placements, `inventory_view` measures open inventory, `slot_view` measures booked inventory and `cta_click` measures booked-link clicks.

The browser keeps only the last counted UTC date to recognize earlier activity that day. It sends the daily flag with a page view, so this metric needs no additional request, tracking cookie or visitor ID. Shared profiles, cleared storage, multiple devices, privacy settings and simultaneous tabs in browsers without Web Locks affect the estimate. Daily browser counts begin with the release that added the flag. [Privacy and measurement choices](https://afkpeery.github.io/200games/privacy.html)
