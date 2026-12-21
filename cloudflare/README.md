# Pubblicazione su Cloudflare Pages

1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `Lorenzo-Zuin/its-a-me-lorenzo`.
2. Framework preset: **Astro**. Build command: `npm run build`. Output: `dist`. Variabile `NODE_VERSION` = `22`.
3. Custom domains → aggiungere `lorenzozuin.com`.

Ogni push su `main` pubblica il sito. Ogni pull request ha un'anteprima con un indirizzo proprio.
