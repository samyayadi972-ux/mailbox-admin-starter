# Checklist d'intégration dans un projet Next.js 16 existant

À faire dans l'ordre :

## 1. Pré-requis externes

- [ ] Compte Resend en place (https://resend.com)
- [ ] Domaine vérifié dans Resend (sending DKIM/SPF green)
- [ ] **Inbound activé** sur le même domaine (avec MX `inbound-smtp.us-east-X.amazonaws.com`)
- [ ] Webhook Resend créé pointant sur `https://[ton-site]/api/admin/mail/inbound`
- [ ] DNS Cloudflare (ou registrar) configuré avec les MX donnés par Resend
- [ ] DB Postgres créée (Neon : copier la `DATABASE_URL`)
- [ ] Vercel Blob store créé (Vercel dashboard → Storage)

## 2. Copie des fichiers depuis ce starter

```bash
cd ~/Desktop && git clone https://github.com/[ton-user]/mailbox-admin-starter.git
cd /chemin/vers/ton-projet

cp -r ~/Desktop/mailbox-admin-starter/src/lib/mail*.ts src/lib/
cp ~/Desktop/mailbox-admin-starter/src/lib/mailbox-config.ts src/lib/
cp ~/Desktop/mailbox-admin-starter/src/lib/resend.ts src/lib/
cp ~/Desktop/mailbox-admin-starter/src/lib/admin-auth.ts src/lib/
cp ~/Desktop/mailbox-admin-starter/src/lib/db.ts src/lib/

cp -r ~/Desktop/mailbox-admin-starter/src/components/mail src/components/
cp -r ~/Desktop/mailbox-admin-starter/src/app/admin src/app/
cp -r ~/Desktop/mailbox-admin-starter/src/app/api/admin src/app/api/
```

## 3. Dépendances npm

```bash
npm install --legacy-peer-deps \
  @base-ui/react @neondatabase/serverless \
  @tiptap/extension-link @tiptap/react @tiptap/starter-kit \
  @vercel/blob isomorphic-dompurify mailparser \
  resend sonner svix lucide-react

npm install --save-dev @types/mailparser
```

## 4. Variables d'environnement

Copier `.env.example` du starter en `.env.local`. Remplir :

```
ADMIN_PASSWORD=
DATABASE_URL=
RESEND_API_KEY=
RESEND_WEBHOOK_SECRET=
BLOB_READ_WRITE_TOKEN=
MAIL_OWN_ADDRESS=
MAIL_OWN_NAME=
MAIL_BRAND_NAME=
NEXT_PUBLIC_MAIL_BRAND_NAME=
```

Pousser ces vars sur Vercel (Production + Preview).

## 5. Toaster Sonner

Si pas déjà fait dans `src/app/layout.tsx` :

```tsx
import { Toaster } from "sonner";
// ...
<body>
  {children}
  <Toaster position="top-right" />
</body>
```

## 6. Middleware (optionnel mais recommandé)

Si tu veux cacher l'admin du domaine public, copier `examples/middleware.ts` à la racine de ton projet et adapter `PUBLIC_DOMAIN_HOSTS`.

## 7. Couleur de marque

Dans ton `globals.css` (Tailwind v4) :

```css
@theme inline {
  --color-accent-brand: oklch(0.65 0.2 280);   /* violet par défaut */
  --color-fg-primary: oklch(0.2 0.02 280);
  --color-fg-secondary: oklch(0.45 0.02 280);
  --color-fg-tertiary: oklch(0.6 0.01 280);
  --color-bg-base: oklch(0.99 0.003 280);
  --color-bg-raised: oklch(0.97 0.005 280);
  --color-bg-elevated: oklch(0.96 0.005 280);
  --color-border-subtle: oklch(0.92 0.005 280);
}
```

(Adapter les valeurs OKLCH selon ta palette.)

## 8. Premier déploiement

```bash
npx vercel deploy --prod
```

Tester :
- `https://[ton-site]/admin/login` → password = `ADMIN_PASSWORD`
- `https://[ton-site]/admin/mail`
- Composer un mail vers ton adresse perso → vérifier réception
- Envoyer un mail depuis ton perso vers `[MAIL_OWN_ADDRESS]` → vérifier qu'il arrive dans `/admin/mail` dans 5-10 sec

## 9. Tests E2E (optionnels)

Le webhook inbound est protégé par signature Svix. Pour tester sans Resend :

```bash
# script de test signé (à adapter si besoin) — voir le repo source
```

## Troubleshooting

- **500 sur /api/admin/mail/inbound** : vérifie `RESEND_WEBHOOK_SECRET` côté Vercel
- **Mail envoyé mais jamais reçu** : vérifie les MX dans `dig MX tondomaine.com`
- **`column "..." must appear in GROUP BY`** : tu as une vieille version, pull les derniers fichiers
- **`mailparser failed`** : c'est normal au premier cold start, le fallback structured fields prend le relais
