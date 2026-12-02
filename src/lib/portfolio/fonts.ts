/**
 * Type faces used only by the portfolio templates.
 *
 * The studio site itself needs three families; the hundred template concepts
 * use nine more between them. Loading all twelve on every page made visitors
 * to the homepage download fonts they would never see, so the template faces
 * are requested only by the portfolio routes.
 */

export const PORTFOLIO_FONT_STYLESHEET =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Archivo+Black&family=DM+Serif+Display:ital@0;1&family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@300;400;500;600;700&family=Space+Grotesk:wght@300..700&family=Syne:wght@600;700;800&display=swap";

/** Ready to spread into a route's `head().links`. */
export const PORTFOLIO_FONT_LINKS = [
  { rel: "stylesheet", href: PORTFOLIO_FONT_STYLESHEET },
] as const;
