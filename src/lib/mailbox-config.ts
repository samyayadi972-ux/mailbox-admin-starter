/**
 * Configuration centrale de la boîte mail. Toutes les valeurs sont env-driven
 * pour permettre la réutilisation cross-projets sans toucher au code.
 *
 * Chaque variable a une valeur par défaut sécuritaire. Override via .env.local :
 *
 *   MAIL_OWN_ADDRESS=info@tonsite.com
 *   MAIL_OWN_NAME=Mon Site
 *   MAIL_BRAND_NAME=Mon Site
 *   MAIL_ADMIN_ROUTE_PREFIX=/admin
 */

export const MAILBOX_CONFIG = {
  /** Adresse mail propriétaire de la boîte (utilisée comme FROM côté envoi) */
  ownAddress: process.env.MAIL_OWN_ADDRESS ?? "admin@example.com",
  /** Nom affiché en FROM */
  ownName: process.env.MAIL_OWN_NAME ?? "Admin",
  /** Nom de marque affiché dans les titres / signature par défaut */
  brandName: process.env.MAIL_BRAND_NAME ?? process.env.MAIL_OWN_NAME ?? "Admin",
  /** Préfixe de route admin (sans slash final) — utilisé surtout côté docs */
  adminRoutePrefix: process.env.MAIL_ADMIN_ROUTE_PREFIX ?? "/admin",
} as const;

/** FROM formaté pour Resend ("Name <email>") */
export const RESEND_FROM = `${MAILBOX_CONFIG.ownName} <${MAILBOX_CONFIG.ownAddress}>`;
