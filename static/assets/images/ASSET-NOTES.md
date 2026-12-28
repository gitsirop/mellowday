# MELLOWDAY product photography

The `mellowday-menu-collage.png` file is the 3×3 transparent master image. The
nine PNG cutouts next to it are used individually by the hero stage, conveyor,
cart and product-picker dialog.

Catalog order:
1. Strawberry Cloud — strawberry, vanilla ice cream and milk.
2. Pistachio Velvet — pistachio paste, vanilla ice cream and milk.
3. Mango Glow — mango purée, yogurt and milk.
4. Salted Caramel Dream — salted caramel, vanilla ice cream and milk.
5. Double Cocoa — cocoa, dark chocolate and milk.
6. Blueberry Mist — blueberries, cream and milk.
7. Raspberry Brioche — raspberry, vanilla cream and brioche dough.
8. Cinnamon Melt — cinnamon, butter and vanilla glaze.
9. Lemon Cloud — lemon curd, vanilla cream and brioche dough.

All product cutouts and the milk-splash fallback are PNG/RGBA exports with transparency. The checkerboard shown in
some preview applications is a transparency indicator and is not baked into
the alpha channel. The images were generated specifically for this fictional
portfolio project; they are not photographs of a real commercial product.


## Desktop milk fallback behavior

`milk-splash-fallback.png` is a transparent, locally bundled visual fallback. On desktop widths it stays visible by default so the hero keeps its milk-splash layer even if a preview host prevents the JavaScript ES module from starting. Once the WebGL renderer initializes successfully, the page adds `has-webgl-milk` to the hero and hides the static PNG; if WebGL is unavailable, the JavaScript CSS-timed fallback phases can animate it. The product image remains on a higher stacking layer than both milk renderers.
