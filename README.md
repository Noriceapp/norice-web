# Norice website

Landing page for **Norice**: AI agents for Bitcoin, Ethereum, Robinhood Chain and other chains that simulate every transaction and wait for your signature.

Plain HTML, CSS and JavaScript. No framework, no build step.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Landing page (roster, chat demo, cellar, the Gate, developers, pricing, waitlist) |
| `docs.html` | Developer docs |
| `terms.html`, `privacy.html` | **Drafts.** Have a lawyer review before going live |
| `thanks.html` | Shown after the waitlist form if JavaScript is off |
| `404.html` | Not-found page (Netlify uses it automatically) |
| `assets/style.css` | All styles |
| `assets/main.js` | All interactions (no dependencies) |
| `favicon.svg`, `og-image.png` | Tab icon and social share image (1200×630) |
| `netlify.toml` | Netlify settings and security headers |

## Preview locally

```
python3 -m http.server 8080
```

Then open http://localhost:8080. The waitlist form only saves emails once the site is on Netlify.

## Deploy on Netlify

1. Push this repo to GitHub.
2. On Netlify: **Add new project → Import an existing project → GitHub**, then pick this repo.
3. Leave the build command empty. The publish directory is `.` (already set in `netlify.toml`).
4. Deploy. Every push to `main` deploys again automatically.
5. **Domain:** Project configuration → Domain management → add your domain.

### Waitlist emails

The form uses **Netlify Forms** (`data-netlify="true"`, form name `waitlist`).
After the first deploy, submissions appear under **Forms → waitlist** in the Netlify dashboard.
Turn on email notifications there if you want each signup in your inbox.
Check your Netlify plan's form submission limit.

## Fill in before launch

Search the files for `[` to find every placeholder:

- `[your-domain]`: your real domain (index.html meta tags, docs code samples)
- `[PRICE]`, `[FEE]`, `[N]`, `[DISCOUNT]`, `[AMOUNT]`: pricing and demo numbers
- `[CONTACT EMAIL]`, `[YOUR COMPANY]`, `[handle]`, `[DISCORD LINK]`, `[YOUR-ORG]`
- `[0x…]`: the $NORICE contract address once deployed (docs.html)
- Everything in `terms.html` and `privacy.html` marked `[BRACKETED]`

## Notes

- Not affiliated with any chain, exchange or wallet provider.
- $NORICE is described as an optional utility coin for fee discounts. Get legal advice before selling or distributing it.
