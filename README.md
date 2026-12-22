# Norice website

Landing page and docs for **Norice**: a guard between AI agents and your wallet on Robinhood Chain. Every move is simulated, explained as a plain receipt, and waits for your signature.

Plain HTML, CSS and JavaScript. No framework, no build step.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Landing page with the wallet check, simulator and receipt reader |
| `docs.html` | How Norice works, with what is live today |
| `terms.html`, `privacy.html` | Early-access legal pages |
| `404.html` | Not-found page |
| `assets/v4.css` | All styles |
| `assets/v4.js` | Landing page interactions and the receipt reader |
| `assets/page.js` | Menu drawer, scroll and swipe animations (every page) |
| `assets/wallet.js` | Wallet check: open token permissions and revoke |
| `favicon.svg`, `og-image.png` | Tab icon and social share image |
| `robots.txt`, `sitemap.xml` | Search engine basics |
| `netlify.toml` | Netlify settings and security headers |

## Deploying

Netlify builds only the `main` branch. Work happens on `dev`; merging `dev` into `main` publishes the site (one deploy).

## Notes

- Not affiliated with or endorsed by Robinhood.
- $NORICE is an optional utility coin for fee discounts; get legal advice before selling or distributing it.
