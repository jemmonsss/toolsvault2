# UI & Design Rules

Follow these rules strictly for all HTML, CSS, and frontend components. Never fall back on generic AI SaaS defaults.

## 1. Visual & Color Constraints
- **No AI clichés:** Do not use purple/indigo/cyan gradients (`#6366f1`, `#8b5cf6`), glowing background orbs, glassmorphism (`backdrop-filter: blur`), or dark-mode neon borders.
- **Restrained palette:** Stick to a high-contrast neutral base (e.g., off-white `#FAFAFA` or crisp `#FFFFFF` with `#111111` ink) and **one** intentional accent color.
- **No decorative emojis:** Never use emojis as icons, bullet points, or section headers. Use crisp, single-weight SVG icons (e.g., Lucide or Heroicons) or plain typographic markers.

## 2. Typography
- **Avoid default AI fonts:** Do not use Inter or Roboto. Use `Plus Jakarta Sans`, `DM Sans`, `Instrument Serif`, or `IBM Plex Mono` (import via Google Fonts if needed).
- **Clear hierarchy:** Use tight tracking (`-0.02em`) on large headings and generous line-height (`1.6`) on body text. Keep body copy max-width around `65ch` for readability.

## 3. Layout & Structure
- **Break the 3-card grid:** Do not default to centered hero text followed by three identical feature cards. Alternate between asymmetric 2-column splits, bordered tables, clean lists, and full-width editorial blocks.
- **Crisp borders over drop shadows:** Define containers using subtle `1px solid` borders (`#E5E5E5`) and deliberate spacing rather than heavy `box-shadow` elevations.
- **No marketing fluff:** Write direct, concrete UI copy. Avoid buzzwords like "unleash," "elevate," "revolutionize," or "next-g
- en."
