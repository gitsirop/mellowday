// FRONTEND TESTS: exercise catalog/cart logic and validate the static GitHub Pages package.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTS, formatPrice } from '../static/js/data.js';
import { Cart } from '../static/js/cart.js';
import { createSplashGeometry } from '../static/js/milk-splash.js';

// Resolve the project root relative to this test file so tests work from any shell directory.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readProjectFile = (relativePath) => fs.readFileSync(path.join(projectRoot, relativePath), 'utf8');

// Catalog integrity: only the six requested shakes and three requested buns are allowed.
test('catalog contains exactly nine specified product types', () => {
  assert.equal(PRODUCTS.length, 9);
  assert.equal(PRODUCTS.filter((product) => product.kind === 'milkshake').length, 6);
  assert.equal(PRODUCTS.filter((product) => product.kind === 'bun').length, 3);
});

test('catalog names match the requested nine-item menu', () => {
  assert.deepEqual(PRODUCTS.map((product) => product.name), [
    'Strawberry Cloud', 'Pistachio Velvet', 'Mango Glow',
    'Salted Caramel Dream', 'Double Cocoa', 'Blueberry Mist',
    'Raspberry Brioche', 'Cinnamon Melt', 'Lemon Cloud',
  ]);
});

test('each catalog item has a unique id, local transparent image and valid price', () => {
  const ids = PRODUCTS.map((product) => product.id);
  assert.equal(new Set(ids).size, 9);
  for (const product of PRODUCTS) {
    assert.ok(product.price >= 790 && product.price <= 1090);
    assert.ok(product.image.startsWith('./static/assets/images/'));
    assert.ok(product.image.endsWith('.png'));
    assert.ok(product.alt.length > 10);
  }
});

// Currency formatting remains Russian-locale and consistent across menu and cart.
test('prices are formatted in rubles', () => {
  assert.equal(formatPrice(990), '990 ₽');
  assert.equal(formatPrice(1090), '1 090 ₽');
});

// Cart state is isolated in memory and all totals come from the canonical catalog.
test('cart adds, increments and totals selected products', () => {
  const cart = new Cart();
  cart.add('strawberry-cloud');
  cart.increment('strawberry-cloud');
  cart.add('pistachio-velvet');
  assert.equal(cart.quantity('strawberry-cloud'), 2);
  assert.equal(cart.count(), 3);
  assert.equal(cart.total(PRODUCTS), 3070);
});

test('cart removes an item when quantity reaches zero', () => {
  const cart = new Cart();
  cart.add('mango-glow');
  cart.decrement('mango-glow');
  assert.equal(cart.quantity('mango-glow'), 0);
  assert.equal(cart.count(), 0);
  assert.equal(cart.entries().length, 0);
});

test('cart change callback fires after a state mutation', () => {
  let calls = 0;
  const cart = new Cart(() => { calls += 1; });
  cart.add('cinnamon-melt');
  cart.remove('cinnamon-melt');
  assert.equal(calls, 2);
});

// Static entry-point checks ensure the site is deployable at the repository root or a Pages subpath.
test('root index references relative CSS and JavaScript modules', () => {
  const html = readProjectFile('index.html');
  assert.match(html, /href="\.\/static\/css\/styles\.css\?v=20261228-3"/);
  assert.match(html, /src="\.\/static\/js\/app\.js\?v=20261228-3"/);
  assert.match(html, /content="noindex, nofollow, noarchive"/);
  assert.doesNotMatch(html, /\/api\//);
});

test('all nine local product PNG files are real RGBA PNGs', () => {
  for (const product of PRODUCTS) {
    const file = path.join(projectRoot, product.image.replace(/^\.\//, ''));
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', product.id);
    assert.equal(bytes[25], 6, `${product.id} should use PNG color type 6 (RGBA)`);
    assert.ok(bytes.length > 50_000, `${product.id} image should be a complete product photo`);
  }
});

test('master product collage is present and preserves RGBA alpha', () => {
  const bytes = fs.readFileSync(path.join(projectRoot, 'static/assets/images/mellowday-menu-collage.png'));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes[25], 6);
  assert.ok(bytes.length > 500_000);
});

// The requested bun copy and mobile-only finish must be wired to product kind, not static copy.
test('bun-specific hero copy and mobile product borders are implemented', () => {
  const app = readProjectFile('static/js/app.js');
  const css = readProjectFile('static/css/styles.css');
  assert.match(app, /Нежность в каждом укусе/);
  assert.match(app, /Насыщенная, нежная, твоя/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /hero-product-ingredients/);
  assert.match(css, /hero-media\.is-milkshake \.hero-product-blur/);
});

// The conveyor's primary control must clear both manual and explicit pause reasons.
test('resume action clears manual selection pause and updates its accessible label', () => {
  const carousel = readProjectFile('static/js/carousel.js');
  assert.match(carousel, /this\.selectionPause = false;/);
  assert.match(carousel, /Продолжить автопрокрутку/);
  assert.match(carousel, /userPaused = this\.explicitPause \|\| this\.selectionPause/);
});

// The milk splash is a local WebGL mesh, not a remote library or a video placeholder.
test('3D milk splash is implemented locally with WebGL and no remote imports', () => {
  const splash = readProjectFile('static/js/milk-splash.js');
  assert.match(splash, /getContext\('webgl'/);
  assert.match(splash, /createSplashGeometry/);
  assert.match(splash, /gl\.drawElements/);
  assert.doesNotMatch(splash, /https?:\/\//);
  assert.match(splash, /prefers-reduced-motion/);
});

// GitHub Pages is static-only: backend source and Python dependency manifests must stay absent.
test('project no longer contains a Python server or backend dependency files', () => {
  for (const removed of ['app', 'requirements.txt', 'requirements-dev.txt', '.env.example', 'pytest.ini']) {
    assert.equal(fs.existsSync(path.join(projectRoot, removed)), false, `${removed} should not be present`);
  }
  assert.ok(fs.existsSync(path.join(projectRoot, '.github/workflows/pages.yml')));
  assert.ok(fs.existsSync(path.join(projectRoot, '.nojekyll')));
  assert.ok(fs.existsSync(path.join(projectRoot, 'LICENSE')));
  assert.ok(fs.existsSync(path.join(projectRoot, 'ASSET-LICENSE.md')));
});

// Mobile hero positioning constrains tall PNG artwork to its frame; the old product oval is removed.
test('mobile hero artwork is absolutely bounded and the old oval layer is absent', () => {
  const html = readProjectFile('index.html');
  const css = readProjectFile('static/css/styles.css');
  assert.doesNotMatch(html, /hero-glass-orb/);
  assert.doesNotMatch(css, /hero-glass-orb|orb-breathe/);
  assert.match(css, /\.hero-product-image \{ position: absolute; left: 50%; top: 2%;/);
  assert.match(css, /transform: rotate\(6deg\)/);
  assert.doesNotMatch(css, /rotate\(-6deg\)/);
  assert.match(css, /\.hero-product-blur img \{ position: absolute;/);
});

// The conveyor centers every product and scales bun cutouts up without changing shake sizing.
test('carousel images are centered and buns receive their own enlarged composition', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /object-position: center center/);
  assert.match(css, /\.conveyor-item\[data-kind="bun"\] img \{ transform: scale\(1\.42\); \}/);
});

// The 3D canvas has a graceful visual fallback without remote dependencies.
test('desktop milk splash has a local fallback phase sequence', () => {
  const splash = readProjectFile('static/js/milk-splash.js');
  const css = readProjectFile('static/css/styles.css');
  assert.match(splash, /transitionFallback\(renderProduct\)/);
  assert.match(splash, /startFallbackBurst\(\)/);
  assert.match(css, /\.hero-media\.has-milk-splash-fallback\.splash-burst/);
  assert.match(css, /@media \(min-width: 1024px\)/);
});

// A meta Content Security Policy limits the static page to local resources and consent-gated font hosts.
test('index contains the restrictive static-site content security policy', () => {
  const html = readProjectFile('index.html');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /font-src 'self' https:\/\/fonts\.gstatic\.com/);
});


// Mobile product rail forms six shake cells followed by three wide bun cells.
test('mobile product rail uses a fixed two-row six-plus-three grid', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.conveyor-item\[data-kind="milkshake"\][\s\S]*?order: 1/);
  assert.match(css, /\.conveyor-item\[data-kind="bun"\][\s\S]*?grid-column: span 2/);
  assert.match(css, /\.conveyor-item img[\s\S]*?object-fit: contain/);
  const carousel = readProjectFile('static/js/carousel.js');
  assert.match(carousel, /visibleOrder\(\)[\s\S]*?this\.products\.map\(\(product\) => product\.id\)/);
  assert.match(carousel, /aria-pressed.*active/);
});

// Mobile hero keeps product art behind readable frosted labels and restores its own entrance animation.
test('mobile hero layers product behind bordered copy and animates product changes', () => {
  const css = readProjectFile('static/css/styles.css');
  const app = readProjectFile('static/js/app.js');
  assert.match(css, /\.hero-product-info\s*\{[\s\S]*?z-index: 6/);
  assert.match(css, /backdrop-filter: blur\(12px\)/);
  assert.match(css, /@keyframes mobile-product-enter/);
  assert.match(css, /mobile-product-exit\[data-kind=\"bun\"\][\s\S]*?animation-name: mobile-bun-exit/);
  assert.match(app, /mobile-product-exit/);
  assert.match(app, /mobile-product-enter/);
});

// Desktop milk surface has true volume cues and follows the menu screen's scroll progress.
test('desktop milk droplets are 3D-lit and respond to scroll', () => {
  const splash = readProjectFile('static/js/milk-splash.js');
  const app = readProjectFile('static/js/app.js');
  assert.match(splash, /addDroplet\(/);
  assert.match(splash, /sharpHighlight/);
  assert.match(splash, /uScroll/);
  assert.match(splash, /setScroll\(progress\)/);
  assert.match(app, /milkSplash\.setScroll\(/);
});


// The mobile lower-product blur is masked against the duplicate image itself, not the hero frame.
test('mobile blur falloff is attached to the product image and has no frame-wide mask', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /hero-product-blur img\[data-kind=\"milkshake\"\][\s\S]*?mask-image: linear-gradient\(to bottom/);
  assert.match(css, /hero-product-blur img[\s\S]*?-webkit-mask-image: linear-gradient\(to bottom/);
  assert.match(css, /hero-media\.is-milkshake \.hero-product-blur \{ opacity: 1; -webkit-mask-image: none; mask-image: none; \}/);
});

// Desktop keeps all nine products on one line with compact shake tiles and square-ish bun tiles.
test('desktop rail is a single flex row with balanced bun dimensions', () => {
  const css = readProjectFile('static/css/styles.css');
  const carousel = readProjectFile('static/js/carousel.js');
  assert.match(css, /@media \(min-width: 761px\)[\s\S]*?flex-flow: row nowrap/);
  assert.match(css, /flex: 0 0 clamp\(78px, 7vw, 90px\)/);
  assert.match(css, /flex-basis: clamp\(110px, 9vw, 124px\)/);
  assert.match(css, /height: 132px/);
  assert.match(carousel, /return this\.products\.map\(\(product\) => product\.id\)/);
});

// The milk shader stays bright and dense, while the product image is assigned a higher stacking layer.
test('desktop milk is rendered behind the product with an opaque warm-white shader', () => {
  const css = readProjectFile('static/css/styles.css');
  const splash = readProjectFile('static/js/milk-splash.js');
  assert.match(css, /\.hero-product-image \{ position: relative; z-index: 8; \}/);
  assert.match(css, /\.milk-splash-canvas,\s*\.milk-splash-fallback \{ z-index: 0; \}/);
  assert.doesNotMatch(css, /radial-gradient\(ellipse 42% 60% at 50% 49%, transparent 0 72%, #000 100%\)/);
  assert.match(splash, /vec3 milkWhite = vec3\(1\.0, 0\.998, 0\.985\)/);
  assert.match(splash, /creamFbm/);
  assert.match(splash, /float alpha = uOpacity \* clamp\(0\.965/);
  assert.match(splash, /crown \* crown \* ry \* 0\.22/);
});

// Generated 3D buffer attributes and triangle indices must remain aligned and in bounds.
test('procedural milk mesh returns valid 3D buffers and in-range indices', () => {
  const geometry = createSplashGeometry();
  const vertexCount = geometry.positions.length / 3;
  assert.ok(vertexCount > 7000);
  assert.equal(geometry.positions.length, geometry.normals.length);
  assert.equal(geometry.tones.length, vertexCount);
  assert.equal(geometry.indices.length % 3, 0);
  assert.ok(Math.max(...geometry.indices) < vertexCount);
  assert.ok(geometry.normals.every(Number.isFinite));
  for (let index = 0; index < geometry.normals.length; index += 3) {
    assert.ok(Math.hypot(geometry.normals[index], geometry.normals[index + 1], geometry.normals[index + 2]) > 0.001);
  }
});


// The mobile entrance animation must finish at the exact resting transform to avoid a second post-animation jump.
test('mobile shake entrance animation ends at its resting vertical position', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /@keyframes mobile-product-enter[\s\S]*?to \{ opacity: 1; transform: translateX\(-50%\) translateY\(0\) rotate\(6deg\) scale\(1\); \}/);
  assert.match(css, /\.hero-product-info \{[\s\S]*?top: clamp\(320px, 82vw, 352px\)/);
  assert.match(css, /\.page-container \{ padding-top: 12px; \}/);
});

// Product photos are confined to the card content box and preserve their complete transparent cutouts.
test('carousel product artwork is absolutely bounded and never cropped', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /\.conveyor-item img \{[\s\S]*?position: absolute;[\s\S]*?object-fit: contain/);
  assert.match(css, /width: calc\(100% - 8px\)/);
  assert.match(css, /height: calc\(100% - 8px\)/);
});

// Keep the procedural milk surface outside the central glass silhouette in addition to DOM z-index ordering.
test('milk mesh leaves a larger clear center under the featured product', () => {
  const splash = readProjectFile('static/js/milk-splash.js');
  assert.match(splash, /const innerRadius = 0\.66;/);
});

// Desktop hero spacing should stay compact after the image stage matches the portrait product proportions.
test('desktop hero copy stays low and the product rail follows the CTA closely', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?aspect-ratio: 1\.34 \/ 1/);
  assert.match(css, /\.hero-product-info \{\s*align-self: end;\s*padding-bottom: 0;/);
});


// Touch magnification remains anchored briefly and fades before the hero product returns to its default angle.
test('touch lens has a stable hold interval and a smooth fade-out', () => {
  const app = readProjectFile('static/js/app.js');
  const css = readProjectFile('static/css/styles.css');
  assert.match(app, /lensHideTimer = window\.setTimeout\(\(\) => hideLens\(620\), 2550\)/);
  assert.match(app, /heroImageFrame\.classList\.add\('is-lens-fading'\)/);
  assert.match(app, /Do not move the lens to the centre/);
  assert.match(css, /\.hero-media\.is-lens-fading \.product-lens-reveal \{ opacity: 0; \}/);
  assert.match(css, /\.hero-media\.is-lens-fading \.product-lens \{ opacity: 0; visibility: visible; \}/);
});

// Desktop label chips use native CSS borders so Chrome paints them even without backdrop-filter support.
test('desktop hero labels use larger, real borders instead of negative-z pseudo-elements', () => {
  const css = readProjectFile('static/css/styles.css');
  const desktopLabels = css.match(/\/\* DESKTOP\/TABLET HERO GLASS LABELS[\s\S]*?@media \(min-width: 761px\) \{[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(desktopLabels.length > 0);
  assert.match(desktopLabels, /border: 1px solid rgba\(202, 177, 190, \.78\)/);
  assert.match(desktopLabels, /background-color: rgba\(255, 252, 250, \.90\)/);
  assert.match(desktopLabels, /font-size: clamp\(10px, \.86vw, 11px\)/);
  assert.match(desktopLabels, /font-size: clamp\(12px, 1\.12vw, 15px\)/);
  assert.match(desktopLabels, /font-size: clamp\(13px, 1\.28vw, 18px\)/);
  assert.match(desktopLabels, /font-size: clamp\(11px, \.98vw, 13px\)/);
  assert.match(desktopLabels, /font-size: clamp\(10px, \.92vw, 12px\)/);
  assert.doesNotMatch(desktopLabels, /::before/);
});

// The active catalog outline is drawn inward so the scroll viewport cannot crop its rounded edges.
test('selected product tile keeps an inset outline at the clipping boundary', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.match(css, /\.conveyor-item\.is-current\s*\{[\s\S]*?outline: 1px solid/);
  assert.match(css, /outline-offset: -2px/);
  assert.match(css, /\.conveyor-item\.is-current:hover \{ transform: none; \}/);
});

// WebGL availability is reevaluated when responsive preview width or reduced-motion preference changes.
test('desktop milk scene reinitializes across responsive and motion preference changes', () => {
  const splash = readProjectFile('static/js/milk-splash.js');
  assert.match(splash, /this\.desktopQuery = window\.matchMedia\('\(min-width: 761px\)'\)/);
  assert.match(splash, /this\.webglQuery = window\.matchMedia\('\(min-width: 1024px\)'\)/);
  assert.match(splash, /this\.desktopQuery\.addEventListener\?\.\('change', this\.handleEnvironmentChange\)/);
  assert.match(splash, /this\.webglQuery\.addEventListener\?\.\('change', this\.handleEnvironmentChange\)/);
  assert.match(splash, /!this\.webglQuery\.matches \|\| this\.webglFailed \|\| this\.contextLost/);
  assert.match(splash, /this\.motionQuery\.addEventListener\?\.\('change', this\.handleEnvironmentChange\)/);
  assert.match(splash, /if \(this\.hasShownProduct\) this\.startBurst\(\)/);
  assert.match(splash, /webglcontextrestored/);
});

// The old central radial mask hid much of the already annular mesh and is intentionally absent.
test('desktop splash canvas has no centre-erasing mask and stays behind the product', () => {
  const css = readProjectFile('static/css/styles.css');
  assert.doesNotMatch(css, /mask-image:\s*radial-gradient\(ellipse 42% 60% at 50% 49%/);
  assert.match(css, /\.milk-splash-canvas,\s*\.milk-splash-fallback \{ z-index: 0; \}/);
  assert.match(css, /\.hero-product-image \{ position: relative; z-index: 8; \}/);
});

// Touch magnification pauses the auto-rotator until its fade has fully completed.
test('lens interaction pauses and resumes the product carousel around the fade interval', () => {
  const app = readProjectFile('static/js/app.js');
  assert.match(app, /carousel\?\.addPause\('lens'\)/);
  assert.match(app, /carousel\?\.removePause\('lens'\)/);
  assert.match(app, /carousel = new ProductCarousel/);
  assert.match(app, /lensFadeTimer = window\.setTimeout\([\s\S]*?carousel\?\.removePause\('lens'\)/);
});

// Chrome without a WebGL context receives the same milk effect as a real transparent local PNG.
test('WebGL fallback uses a separate transparent milk-splash asset behind the hero product', () => {
  const html = readProjectFile('index.html');
  const css = readProjectFile('static/css/styles.css');
  const splashPath = path.join(projectRoot, 'static/assets/images/milk-splash-fallback.png');
  const bytes = fs.readFileSync(splashPath);
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(bytes[25], 6, 'fallback splash should be an RGBA PNG');
  assert.match(html, /class="milk-splash-fallback__image" src="\.\/static\/assets\/images\/milk-splash-fallback\.png"/);
  assert.match(css, /\.milk-splash-fallback__image[\s\S]*?object-fit: contain/);
  assert.match(css, /\.hero-product-image \{ position: relative; z-index: 8; \}/);
  assert.match(css, /\.milk-splash-fallback \{[\s\S]*?z-index: 0/);
});


// The milk splash is also visible without JavaScript (e.g. a Chrome file:// preview blocked from running ES modules).
test('desktop milk fallback is visible before JS and hidden only after WebGL succeeds', () => {
  const css = readProjectFile('static/css/styles.css');
  const splash = readProjectFile('static/js/milk-splash.js');
  assert.match(css, /\.milk-splash-fallback\s*\{[\s\S]*?opacity: \.94;[\s\S]*?visibility: visible/);
  assert.match(css, /\.hero-media\.has-webgl-milk \.milk-splash-fallback\s*\{[\s\S]*?opacity: 0 !important;[\s\S]*?visibility: hidden/);
  assert.match(splash, /classList\.add\('has-webgl-milk'\)/);
  assert.match(splash, /classList\.remove\('has-webgl-milk'\)/);
});


// Desktop/tablet appearance and transitions must not be hidden behind the larger WebGL-only breakpoint.
test('desktop borders and milk fallback begin at 761px while WebGL remains 1024px+', () => {
  const css = readProjectFile('static/css/styles.css');
  const splash = readProjectFile('static/js/milk-splash.js');
  const html = readProjectFile('index.html');
  assert.match(css, /@media \(min-width: 761px\)[\s\S]*?\.milk-splash-fallback \{ display: block; \}/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?\.milk-splash-canvas \{ display: block; \}/);
  assert.match(css, /DESKTOP\/TABLET HERO GLASS LABELS[\s\S]*?@media \(min-width: 761px\)/);
  assert.match(splash, /matchMedia\('\(min-width: 761px\)'\)/);
  assert.match(splash, /matchMedia\('\(min-width: 1024px\)'\)/);
  assert.match(splash, /!this\.webglQuery\.matches \|\| this\.webglFailed \|\| this\.contextLost/);
  assert.match(html, /styles\.css\?v=20261228-3/);
  assert.match(html, /app\.js\?v=20261228-3/);
});

test('app cache-busts the changed milk module and records the deployed build id', () => {
  const html = readProjectFile('index.html');
  const app = readProjectFile('static/js/app.js');
  assert.match(html, /name="mellowday-build" content="2026\.12\.28\.3"/);
  assert.match(app, /from '\.\/milk-splash\.js\?v=20261228-3'/);
});
