import { defineConfig } from 'vite';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();

/**
 * Zero-dependency HTML partials. `<!-- @include nav -->` is replaced with
 * src/partials/nav.html at transform time, in dev and in build alike.
 * Twelve pages must not mean twelve copies of the navigation.
 */
function partials(dir = 'src/partials') {
  return {
    name: 'appunite-html-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<!--\s*@include\s+([\w-]+)\s*-->/g, (_m, name) => {
          const file = resolve(root, dir, `${name}.html`);
          if (!existsSync(file)) {
            throw new Error(`[partials] missing partial: ${dir}/${name}.html`);
          }
          return readFileSync(file, 'utf8').trimEnd();
        });
      },
    },
  };
}

/**
 * Serve /some-page as /some-page/index.html without redirecting.
 *
 * The canonical URLs on appunite.com have no trailing slash, so the markup must
 * keep linking that way. Vite's MPA dev server only resolves the directory form,
 * which made every in-site link 404 into a blank screen. Static hosts do this
 * resolution for us in production; this makes dev behave the same.
 */
function extensionlessRoutes() {
  const attach = (base) => (server) => {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = req.url.split('?');
      if (path !== '/' && !path.includes('.') && !path.endsWith('/')
          && existsSync(resolve(base, path.slice(1), 'index.html'))) {
        req.url = `${path}/${query ? `?${query}` : ''}`;
      }
      next();
    });
  };
  return {
    name: 'appunite-extensionless-routes',
    // dev reads the source tree; preview reads the built output
    configureServer: attach(root),
    configurePreviewServer: attach(resolve(root, 'dist')),
  };
}

/**
 * Emit a real document shell. The page sources start at <meta charset>, so the
 * browser's parser used to synthesise <html> itself — with no `lang`, on every
 * route. That costs an explicit language signal for search engines and makes
 * screen readers guess pronunciation. Wrapping once here fixes all 18 pages;
 * <head>/<body> stay implicit, exactly as the parser already inferred them.
 */
function htmlShell(lang = 'en') {
  return {
    name: 'appunite-html-shell',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        if (/<html[\s>]/i.test(html)) return html;
        return `<!DOCTYPE html>\n<html lang="${lang}">\n${html.trimEnd()}\n</html>\n`;
      },
    },
  };
}

export default defineConfig({
  plugins: [partials(), extensionlessRoutes(), htmlShell('en')],
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        elixir: resolve(root, 'elixir-development-service/index.html'),
        teamAugmentation: resolve(root, 'main-services/team-augmentation/index.html'),
        productDeliveryTeam: resolve(root, 'main-services/product-delivery-team/index.html'),
        mcpServer: resolve(root, 'main-services/mcp-server-implementation/index.html'),
        ai: resolve(root, 'ai/index.html'),
        frontend: resolve(root, 'services/frontend-development/index.html'),
        ios: resolve(root, 'services/ios-development/index.html'),
        android: resolve(root, 'services/android-development/index.html'),
        flutter: resolve(root, 'services/flutter-development/index.html'),
        design: resolve(root, 'services/design/index.html'),
        getInTouch: resolve(root, 'get-in-touch/index.html'),
        results: resolve(root, 'results/index.html'),
        aboutUs: resolve(root, 'about-us/index.html'),
        career: resolve(root, 'career/index.html'),
        blog: resolve(root, 'blog/index.html'),
        blogArticle: resolve(root, 'blog/article/index.html'),
        caseStudy: resolve(root, 'results/case-study/index.html'),
      },
    },
  },
});
