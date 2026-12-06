# ToolsVault Fresh-Start UI & CSS Ruleset

You are rebuilding `toolsvault.org` as a fast, zero-bloat static Jekyll site. Keep the exact structural classes, spacing, and card/grid geometry of the original `assets/css/main.css` and `_layouts/default.html`, while removing extra bloat (favorites, view counters, fragmented per-tool CSS files) and eliminating generic AI visual clichés.

## 1. Architecture & File Rules
- **Stack:** Static Jekyll (`_layouts/default.html`, `_includes/header.html`, `_includes/footer.html`, `_tools/*.md` collections).
- **Single Consolidated Stylesheet:** Keep all base, layout, and tool UI styles in `assets/css/main.css`. Never create standalone per-tool stylesheets (`tpc.css`, `tpd.css`, `tpm.css`, etc.).
- **Self-Hosted Fonts Only:** Use the local `'Inter'` font faces (`400, 500, 600, 700` from `/assets/fonts/inter-*.woff2`) with `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` fallback. Never add Google Fonts or external CDNs.
- **Minimal Vanilla JS:** Keep JS restricted to the `toolsvault_theme` toggle (`#theme-toggle`), mobile nav drawer (`#menu-toggle`, `#nav-overlay`), client-side search/category filter, and core interactive tool logic.

## 2. Theme Tokens (Define in `:root` & `[data-theme="light"]` in `main.css`)
Preserve the exact CSS custom property names used throughout `main.css`, using a crisp, utilitarian developer palette (slate/zinc surfaces + cobalt blue accent instead of generic AI purple):

```css
:root,
[data-theme="dark"] {
  --bg: #0c0e12;
  --bg-elev: #14171f;
  --bg-elev2: #1e222d;
  --text: #f1f5f9;
  --text-dim: #94a3b8;
  --text-muted: #64748b;
  --border: #262b38;
  --accent: #3b82f6;
  --accent-hover: #2563eb;
  --accent-soft: rgba(59, 130, 246, 0.14);
  --accent-ring: rgba(59, 130, 246, 0.25);
  --link: #60a5fa;
  --link-hover: #93c5fd;
}

[data-theme="light"] {
  --bg: #f8fafc;
  --bg-elev: #ffffff;
  --bg-elev2: #f1f5f9;
  --text: #0f172a;
  --text-dim: #475569;
  --text-muted: #64748b;
  --border: #e2e8f0;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-soft: rgba(37, 99, 235, 0.1);
  --accent-ring: rgba(37, 99, 235, 0.2);
  --link: #2563eb;
  --link-hover: #1d4ed8;
}
```
Never hardcode hex colors inside component rules—always reference these `var(--*)` tokens.

## 3. Exact Structural Classes & Geometry (Reuse, Do Not Invent)
- **Container & Shell:**
  - `.container`: `max-width: 1200px; margin: 0 auto; padding: 0 1.5rem;`
  - `.site-header`: `sticky; top: 0; z-index: 100; background: var(--bg-elev); border-bottom: 1px solid var(--border); padding: 1rem 0;`
  - `.logo` (`1.25rem`, `700` weight), `.main-nav` (`gap: 1.5rem`), `.nav-link` (`0.95rem`, `500` weight, `2px` bottom border indicator).
  - `main`: `flex: 1; padding: 3rem 0;`
- **Hero:**
  - `.hero`: `text-align: center; padding: 3.5rem 0 2.5rem;`
  - `.hero h1`: `font-size: 3rem; font-weight: 700; letter-spacing: -0.025em; color: var(--text);` (Solid `var(--text)` only—do NOT use `background-clip: text` gradients).
  - `.hero p`: `font-size: 1.2rem; color: var(--text-dim); max-width: 600px; margin: 0 auto;`
- **Search & Filter Controls:**
  - `.search-bar`: `max-width: 500px; margin: 0 auto;`, input `padding: .75rem 1rem .75rem 2.5rem; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-elev);` with `box-shadow: 0 0 0 3px var(--accent-ring)` on `:focus`.
  - `.filter-section`: `display: flex; flex-wrap: wrap; gap: .5rem; justify-content: center; margin-bottom: 2rem;`
  - `.filter-btn`: `padding: .4rem 1rem; border-radius: 9999px; font-size: .875rem; border: 1px solid var(--border); background: var(--bg-elev); color: var(--text-dim);`
- **Category Sections & Vault Cards:**
  - `.category-section` (`margin-bottom: 3rem`) with `.category-header` (`border-bottom: 1px solid var(--border); padding-bottom: .75rem; margin-bottom: 1.5rem;`) and `.category-count` pill.
  - `.tools-grid`: `display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.5rem;`
  - `.tool-card`: `background: var(--bg-elev); border: 1px solid var(--border); border-radius: 8px; padding: 1.5rem; display: flex; flex-direction: column; height: 100%;` Hover: `border-color: var(--accent); transform: translateY(-2px);` (zero drop shadows).
  - Inside `.tool-card`: `.tool-header` (`h3` at `1.1rem`, `600` weight), `.tool-description` (`0.95rem`, `var(--text-dim)`), `.tool-footer` with `.tool-tags` (`.tag` at `0.75rem`, `background: var(--bg-elev2)`, `border-radius: 4px`) and `.btn-link` (`0.875rem`, `var(--link)`).
- **Detail & Tool Pages:**
  - `.about-page, .tool-page`: `max-width: 800px; margin: 0 auto;` (expand to `max-width: 1400px` via `.tool-page:has(.tui.<slug>)` only for multi-pane canvas/editor tools).
  - `.disclaimer`: `max-width: 760px; padding: .85rem 1.1rem; background: var(--bg-elev); border: 1px solid var(--border); border-left: 3px solid var(--accent); border-radius: 8px;`
- **Footer:**
  - `.site-footer`: `background: var(--bg-elev); border-top: 1px solid var(--border); padding: 3.5rem 0 1.5rem;` with `.footer-cols` (`repeat(auto-fit, minmax(160px, 1fr))`) and `.footer-bottom`.

## 4. Strict Anti-Bloat & Anti-AI-Slop Bans
- **Strip Extra Bloat:** Do NOT generate favorites systems (`.fav-btn`, `.fav-count`), fake user stats, newsletter forms, or decorative badges unless explicitly requested.
- **No Emojis:** Never place emojis in `.tool-icon`, headings, tags, or navigation links. Use clean `16px–20px` single-stroke inline SVGs (`stroke="currentColor"`) if an icon is needed.
- **No AI Clichés:** Strictly ban purple/violet gradients (`#8b5cf6`, `#6366f1`), gradient text (`bg-clip: text`), glowing orbs, `backdrop-filter: blur` glassmorphism, heavy card `box-shadow` elevations, and scale-bounce hover animations.
- **Direct Utility Copy:** Write concise, literal descriptions of what each tool does. Never use marketing hype words ("Supercharge," "Unleash," "Seamless," "Elevate," "Next-gen").
