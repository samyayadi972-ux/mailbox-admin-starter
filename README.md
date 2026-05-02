# mailbox-admin-starter

Boîte mail admin Gmail-like complète pour app Next.js 16 — envoi + réception + threading + UI riche, déployable sur Vercel en quelques minutes.

## Ce que tu obtiens

- Inbox / Suivis / Envoyés / Brouillons / Archives / Corbeille
- **Envoi** via Resend (depuis ton domaine custom)
- **Réception** via Resend Inbound webhook (parsing MIME complet, threading, pièces jointes)
- **Compose** : éditeur tiptap, drag & drop fichiers, auto-save brouillons, 3 modes (drawer / modal centré / fullscreen), undo send 5s
- **Lecture** : threading visuel, citation auto en réponse, **réponse rapide inline** ⌘↵
- **Inbox enrichie** : filtres rapides (Non lus / Étoilés / Avec PJ), tri (Date / Expéditeur / Sujet), sélection multiple + actions groupées (archiver / corbeille / mark read), recherche FTS Postgres
- **Contacts** mémorisés automatiquement à chaque envoi/réception, avec autocomplétion sur le champ "À"
- **Raccourcis clavier** Gmail-style : `c` `j` `k` `r` `a` `f` `e` `#` `s` `u` `?` `/`
- **Settings** : signature HTML configurable, densité compact/confortable, sons notif, mails par page
- Skeletons + empty states + toasts + title page `(N) Boîte mail`

## Stack

- Next.js 16 App Router (Turbopack)
- React 19
- Tailwind CSS v4
- Postgres via `@neondatabase/serverless` (Neon recommandé, autre Postgres OK)
- Resend (envoi + inbound)
- Vercel Blob (pièces jointes)
- base-ui (Dialog), tiptap (éditeur), sonner (toasts), svix (vérif webhook), mailparser, isomorphic-dompurify, lucide-react

## Pré-requis

1. **Compte Vercel** (Hobby gratuit suffit)
2. **Compte Resend** :
   - Domaine vérifié (DKIM/SPF), sending activé
   - **Inbound activé** sur le même domaine (catch-all)
   - **Webhook** créé pointant sur `https://[ton-site]/admin/api/admin/mail/inbound`
3. **DB Postgres** (Neon recommandé — pool gratuit suffit)
4. **DNS** géré quelque part (Cloudflare recommandé) — il faudra y ajouter les MX Resend Inbound
5. **Vercel Blob store** créé (panel Vercel)

## Installation dans un projet Next.js existant

### 1. Cloner et copier les fichiers

```bash
git clone https://github.com/[ton-user]/mailbox-admin-starter.git /tmp/mailbox-starter
cp -r /tmp/mailbox-starter/src/lib/mail*.ts ./src/lib/
cp -r /tmp/mailbox-starter/src/lib/mailbox-config.ts ./src/lib/
cp -r /tmp/mailbox-starter/src/lib/resend.ts ./src/lib/
cp -r /tmp/mailbox-starter/src/lib/admin-auth.ts ./src/lib/   # si tu n'as pas déjà un système
cp -r /tmp/mailbox-starter/src/lib/db.ts ./src/lib/           # si tu n'as pas déjà un client SQL
cp -r /tmp/mailbox-starter/src/components/mail ./src/components/
cp -r /tmp/mailbox-starter/src/app/admin ./src/app/
cp -r /tmp/mailbox-starter/src/app/api/admin ./src/app/api/
```

### 2. Installer les dépendances

```bash
npm install --legacy-peer-deps \
  @base-ui/react \
  @neondatabase/serverless \
  @tiptap/extension-link @tiptap/react @tiptap/starter-kit \
  @vercel/blob \
  isomorphic-dompurify \
  mailparser \
  resend \
  sonner \
  svix \
  lucide-react

npm install --save-dev @types/mailparser
```

### 3. Variables d'environnement

Copier `.env.example` vers `.env.local` et remplir.

Sur Vercel : ajouter les mêmes variables dans Project Settings → Environment Variables (Production + Preview + Development).

### 4. DNS : MX records pour la réception

Dans le dashboard Resend :
- Activer Inbound sur le domaine
- Récupérer le record MX donné (ex. `inbound-smtp.us-east-1.amazonaws.com`)
- L'ajouter chez ton registrar / Cloudflare avec priorité 10

Dans le dashboard Resend → Webhooks :
- Endpoint : `https://[ton-site]/api/admin/mail/inbound`
- Event : `email.received`
- Récupère le `whsec_...` → l'ajouter dans la var `RESEND_WEBHOOK_SECRET`

### 5. Middleware (optionnel mais recommandé)

Si ton site est public mais que tu veux **cacher l'admin du domaine principal**, ajoute un middleware qui 404 silencieusement `/admin/*` sur l'apex MAIS qui laisse passer le webhook inbound. Voir l'exemple dans `examples/middleware.ts`.

### 6. Premier accès

- `https://[ton-site]/admin/login` → mot de passe = `ADMIN_PASSWORD`
- `https://[ton-site]/admin/mail`

La DB se crée toute seule à la première requête (`ensureMailSchema()`).

## Personnalisation

### Branding (couleur, nom)

- **Nom** : variables `MAIL_BRAND_NAME` + `NEXT_PUBLIC_MAIL_BRAND_NAME`
- **Couleur** : la classe `accent-brand` est utilisée partout. Définis-la dans ton `globals.css` Tailwind v4 :
  ```css
  @theme {
    --color-accent-brand: oklch(0.65 0.2 280);  /* violet par défaut */
    /* ou pour orange :
    --color-accent-brand: oklch(0.7 0.18 50);
    */
  }
  ```

### Adresse mail

Variables `MAIL_OWN_ADDRESS` + `MAIL_OWN_NAME`. Utilisées comme FROM dans tous les envois.

### Préfixe de route

Par défaut `/admin/mail`. Si tu veux `/console/mail` : renomme le dossier `src/app/admin` → `src/app/console` ET `src/app/api/admin` → `src/app/api/console`. Met à jour `MAIL_ADMIN_ROUTE_PREFIX` (cosmétique). Et fais un `find/replace` global dans le code (les liens internes utilisent `/admin/mail/...` en dur).

## Architecture

```
src/
├── lib/
│   ├── mailbox-config.ts     # configuration centrale (env-driven)
│   ├── resend.ts             # client Resend
│   ├── admin-auth.ts         # cookie httpOnly + ADMIN_PASSWORD
│   ├── db.ts                 # @neondatabase/serverless wrapper
│   ├── mail-db.ts            # schema + ensureMailSchema()
│   ├── mail-helpers.ts       # normalize, htmlToText, etc. (sans deps)
│   ├── mail-mime.ts          # parsing MIME (lazy-loaded par /inbound)
│   ├── mail-sanitize.ts      # DOMPurify
│   ├── mail-attachments.ts   # Vercel Blob upload/del
│   ├── mail-queries.ts       # listThreads, getThread, bulk, etc.
│   └── mail-contacts.ts      # auto-upsert + search
├── components/mail/          # 14 composants UI
└── app/
    ├── admin/
    │   ├── login/            # /admin/login
    │   └── mail/             # /admin/mail/*
    │       ├── layout.tsx
    │       ├── page.tsx
    │       ├── [folder]/
    │       ├── thread/[threadId]/
    │       ├── settings/
    │       └── contacts/
    └── api/admin/
        ├── login/
        ├── logout/
        └── mail/             # 16 routes API
```

## Limitations connues

- Auth = un seul mot de passe. Pour multi-utilisateurs : remplace `isAdmin()` par ton système (NextAuth, Clerk, etc.)
- Pas d'éditeur HTML brut (juste tiptap WYSIWYG)
- Pas d'export `.eml`/`.mbox`
- Pas de PGP / chiffrement E2E

## Licence

MIT.
