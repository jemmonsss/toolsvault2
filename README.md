# Toolsvault

A lightweight, static Jekyll collection of free, ad-free browser tools. The image background remover, contrast checker, and text counter work locally without uploading user content.

## Run locally

Requires Ruby and Bundler/Jekyll:

```sh
bundle exec jekyll serve
```

Then visit `http://localhost:4000/toolsvault2/` (or adjust `baseurl` in `_config.yml` for your local setup).

## Publish with GitHub Pages

This repository is configured as a project site at `https://jemmonsss.github.io/toolsvault2/`. In repository settings, enable Pages from the `main` branch and root directory. Jekyll builds the site; no build plugins or server-side application are needed.

## Background remover

Supports PNG/JPEG/WEBP/GIF images up to 25 MB and 25 megapixels. It uses a color-distance chroma key with tolerance and edge softness controls, plus remove/restore brush strokes, color picking, original/result preview, and transparent PNG export. It is designed for solid-color backgrounds; it is not an AI subject detector. All image processing stays in the browser.
