# Publicação (Supabase + Vercel)

## 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Aplique as migrations com a [Supabase CLI](https://supabase.com/docs/guides/cli):

   ```bash
   supabase link --project-ref <ref-do-projeto>
   supabase db push
   ```

3. (Opcional) Para ter a música de demonstração em produção, rode `supabase/seed.sql` no SQL Editor. **Nunca** rode `seed.local.sql` em produção.
4. Em Authentication > URL Configuration:
   - **Site URL:** o domínio da Vercel (ex.: `https://voicetabs.vercel.app`);
   - **Redirect URLs:** `https://<dominio>/minha-conta`.
5. Promova o primeiro admin. Crie a conta pelo site e rode no SQL Editor:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'seu-email@exemplo.com');
   ```

## 2. Vercel

1. Importe o repositório `Jlyonea/VoiceTabs`.
2. **Root Directory:** `web` (o preset Vite é detectado; `vercel.json` já redireciona as rotas para o `index.html`).
3. Variáveis de ambiente (Project Settings > Environment Variables), de Supabase > Project Settings > API:

   | Variável | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | URL do projeto |
   | `VITE_SUPABASE_ANON_KEY` | chave `anon` (pública) |

   A `service_role` key **nunca** vai para a Vercel nem para o repositório: ela só é usada pelo pipeline, na máquina do admin.

4. Faça o deploy e teste login, busca e a página da música. O microfone exige HTTPS (a Vercel já usa).

## 3. Checklist antes de publicar

- [ ] Nenhuma letra sem licença no banco de produção: só conteúdo próprio, de domínio público ou licenciado.
- [ ] `supabase/seed.local.sql` e arquivos de áudio fora do repositório (já estão no `.gitignore`).
- [ ] Nenhuma chave no código: só `.env.local` (local) e variáveis da Vercel.
- [ ] Músicas incompletas como `draft` (só o admin vê).
- [ ] Cada música publicada com vídeo do YouTube tem o offset ajustado em **Ajuste do vídeo**.
- [ ] Site URL e Redirect URLs do Supabase apontando para o domínio final.

## Desenvolvimento local com Supabase

```bash
supabase start          # Postgres, Auth e API locais (requer Docker)
supabase db reset       # aplica migrations + seed.sql + seed.local.sql (se existir)
```

Copie `web/.env.example` para `web/.env.local` e preencha com a URL e a anon key mostradas pelo `supabase start`. Sem esse arquivo o site roda em **modo demonstração**, com a música de exemplo local.
