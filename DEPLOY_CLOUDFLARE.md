# Publicação na Cloudflare (D1 + R2 + Workers / Pages)

## 1. Pré-requisitos
```bash
npm install -g wrangler
wrangler login
```

## 2. Criar Base de Dados Cloudflare D1
```bash
wrangler d1 create confeiteira_milionaria_db
```
Copia o `database_id` devolvido para `wrangler.toml` e executa as migrations:
```bash
wrangler d1 migrations apply confeiteira_milionaria_db --remote
```

## 3. Criar Bucket Cloudflare R2
```bash
wrangler r2 bucket create confeiteira-milionaria-assets
```

## 4. Configurar Segredos em Produção
```bash
wrangler secret put SESSION_SECRET
wrangler secret put ADMIN_PASSCODE
```

## 5. Build e Deploy
```bash
npm run build
wrangler pages deploy dist
```
