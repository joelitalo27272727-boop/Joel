# Loja de Contas

## Antes de tudo
Apague o webhook antigo no Discord e crie outro. **Nunca** coloque webhook ou chave de API no GitHub.

## 1. Servidor (Cloudflare Worker, plano gratuito)
1. Em dash.cloudflare.com, crie um Worker, cole o `worker.js` e publique.
2. Em Settings > Variables and Secrets, adicione (como Secret):
   - `DISCORD_WEBHOOK`: o webhook NOVO
   - `DONO_ID`: seu ID de usuário (ative o Modo Desenvolvedor, toque no seu perfil, "Copiar ID")
   - `CONVITE`: link de convite do seu servidor, sem expiração
   - `SITE_ORIGEM`: ex. `https://seuusuario.github.io` (sem barra no fim)
   - `GEMINI_API_KEY` (obrigatória para a voz)
   - Opcionais: `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `CEREBRAS_API_KEY`

## 2. Site (GitHub Pages)
1. No `index.html`, edite o `CONFIG`: endereço do Worker, nome e cidade do Pix, produtos.
2. Envie ao repositório e ative Settings > Pages.

## 3. Login do Discord
Em discord.com/developers > seu app > OAuth2 > Redirects, adicione o endereço exato do site,
ex. `https://seuusuario.github.io/loja/`

## Importante
- O site **não confirma o Pix sozinho**. Confira no app do banco antes de entregar. Comprovante pode ser falso.
- Para adicionar outra IA, acrescente uma linha em `IAS` (worker.js) e o nome na lista `IAS` (index.html).
