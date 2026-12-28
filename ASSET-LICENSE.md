# Asset and font notes

## Product photography

The nine product cutouts and the 3×3 master collage in `static/assets/images/`
were generated for this fictional MELLOWDAY portfolio project with OpenAI
ImageGen. The images are supplied with the project as visual assets and are
not included in the MIT license that applies to source code. No external image
URLs, stock-photo files or third-party image CDNs are used by the site.

The images depict fictional menu products. They are not documentation of an
actual café, recipe, ingredient specification or physical product.

## Desktop milk-splash fallback

`static/assets/images/milk-splash-fallback.png` is an original AI-generated
transparent RGBA liquid-splash asset created for the MELLOWDAY portfolio. It is
used when a browser cannot create a WebGL context, and is also visible as a
static visual fallback before JavaScript modules initialize (for example, in a
restricted `file://` preview). After a WebGL context is initialized, the static
fallback is hidden and the main desktop effect remains the locally implemented
procedural WebGL mesh. The splash fallback is
not included in the MIT source-code license.

## Fonts

No font binaries are bundled. The page uses a local system-font fallback by
default. Optional Unbounded and Raleway stylesheets may be requested from
Google Fonts only after the visitor chooses the affirmative font-loading
option in the consent dialog. Their licenses and source pages are documented
in `static/assets/fonts/README.md`.
