# IP Lang Switcher

<img src="src/icon.svg" width="96" align="right" alt="">

Firefox extension that makes the language (and optionally the time zone) a website sees match the country of your current IP address – for example when you use a VPN. The browser's own interface language is not changed.

**[Install from addons.mozilla.org](https://addons.mozilla.org/firefox/addon/ip-lang-switcher/)** · Firefox 140+ · Firefox for Android 142+

<!-- Add screenshots to docs/screenshots and uncomment:
![Popup](docs/screenshots/popup.png)
-->

## Why

A VPN hides your IP address, but your browser still tells every site which language you speak (the `Accept-Language` header, `navigator.languages`, `Intl`) and which time zone you are in. A German IP address with a Polish browser in the `Europe/Warsaw` time zone is easy to spot. This extension removes that mismatch.

## What it changes

| What | How |
|---|---|
| `Accept-Language` header | rewritten on every request, in the same format Firefox uses (e.g. `de,en-US;q=0.7,en;q=0.3`) |
| `navigator.language`, `navigator.languages` | overridden in the page before page scripts run |
| default locale of `Intl.*`, `toLocaleString()`, `localeCompare()` | follows the new language list |
| time zone (optional) | the whole `Date` API (getters, setters, constructor, parsing, `toString`, `getTimezoneOffset`), the `Intl` default time zone and `Temporal.Now` |

## How the country is detected

Nine public IP geolocation services are queried in parallel: am.i.mullvad.net, ipinfo.io, country.is, ipwho.is, geojs.io, freeipapi.com, Cloudflare trace, ifconfig.co and ip.sb.

- at least 3 must respond, and one country needs at least 2 votes and a clear majority;
- if there is no clear result, the previous country is kept;
- every 45 seconds the extension checks whether your public IP changed (and re-runs detection if it did), plus a full check every 30 minutes;
- the country can also be chosen manually in the popup.

## Popup

- detected country, the resulting header, language list and time zone
- results from every service
- whether the current tab actually sees the new values
- switches: enabled (all sites), enabled on the current site (remembered), match time zone
- manual country, interface language (11 languages)

## Exceptions

Nothing is changed inside anti-bot verification frames (Cloudflare Turnstile, hCaptcha, reCAPTCHA, Arkose), because they reject browsers with overridden functions. Any site can be switched off from the popup.

## Limitations

- Web Workers keep the real language and time zone.
- Pages that are already open keep the old values in JavaScript until reloaded (the header changes immediately).
- `privacy.resistFingerprinting` overrides these values; keep it disabled.
- Not intended for Tor Browser or Mullvad Browser: they already give every user the same language and time zone, and an extension would make you stand out.

## Privacy

No data is sent to the developer. No analytics, no tracking. See [PRIVACY.md](PRIVACY.md).

## Development

The extension is plain, hand-written JavaScript – no build step, no dependencies. The `src` folder is exactly what is published on AMO.

```sh
npm install          # installs web-ext (only needed for lint/build/run)
npm run lint         # Mozilla's add-on linter
npm test             # logic tests (Node 20+)
npm run test:tz      # compares the time zone emulation with the native engine (Linux/macOS, bash)
npm run start        # opens Firefox with the extension loaded
npm run build        # creates an unsigned .xpi in web-ext-artifacts/
```

To load it by hand: `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on…* → pick `src/manifest.json`.

### Translations

Interface texts live in `src/_locales/<lang>/messages.json`. Corrections from native speakers are welcome – open a pull request or an issue.

## License

[GPL-3.0-or-later](LICENSE)
