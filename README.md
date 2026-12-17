# ClubeLocal Brasil

Diretório de comércio local com login por e-mail/senha, cadastro de estabelecimentos, busca, filtros e favoritos.
Stack: HTML + CSS + JavaScript (módulos ES) · Firebase Authentication · Cloud Firestore.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Estrutura das telas (acesso, lista, formulário) |
| `style.css` | Visual (tema vinho), responsivo, acessível |
| `script.js` | Login/cadastro, Firestore em tempo real, CRUD, favoritos |
| `firestore.rules` | Regras de segurança do banco (**publicar no Firebase**) |
| `.gitignore` | Arquivos que não vão para o GitHub |

## 1. Passos obrigatórios no Firebase (uma vez só)

1. **Authentication → Método de login:** E-mail/senha ativado (já feito).
2. **Authentication → Configurações → Domínios autorizados:** adicione `127.0.0.1`, `localhost` e, depois, o domínio publicado (ex.: `seuusuario.github.io`).
3. **Firestore Database → Regras:** cole o conteúdo de `firestore.rules` e clique em **Publicar**.
4. **Google Cloud Console → APIs e serviços → Credenciais → chave de API (Browser key):** em *Restrições de aplicativo*, escolha *Sites (referenciadores HTTP)* e liste `127.0.0.1:5500/*`, `localhost/*` e o seu domínio final. A chave do Firebase web é pública por natureza; a restrição evita uso abusivo.
5. *(Recomendado antes de divulgar)* **App Check** com reCAPTCHA v3 para barrar bots.

## 2. Rodar no computador

1. Abra a pasta `clubelocal` no VS Code.
2. Botão direito em `index.html` → **Open with Live Server** (`http://127.0.0.1:5500`).
3. Crie uma conta, confirme o e-mail (link na caixa de entrada/spam), clique em **Já confirmei** e cadastre um local.

> Abrir o `index.html` com duplo clique **não funciona** (módulos ES exigem servidor).

## 3. Editar pelo tablet (GitHub)

No terminal do VS Code, dentro da pasta `clubelocal`:

```bash
git init
git add .
git commit -m "ClubeLocal: versão inicial"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/clubelocal.git
git push -u origin main
```

- **No tablet:** abra o repositório no GitHub e pressione `.` (ou troque `github.com` por `github.dev` na URL) para editar com o VS Code no navegador. Faça *Commit*.
- **De volta ao PC:** `git pull`.
- Sempre o mesmo repositório e o mesmo projeto Firebase (`clube-local-br`): nada é recriado.

## 4. Publicar (quando estiver pronto)

- **GitHub Pages:** Settings → Pages → Deploy from branch → `main` / root. Adicione o domínio em *Domínios autorizados* do Firebase.
- **Ou Firebase Hosting:** `npm i -g firebase-tools`, `firebase login`, `firebase init hosting` (pasta pública `.`), `firebase deploy`.

## 5. Modelo de dados

```
itens/{id}
  nome, categoria, cidade, estado (UF), telefone (só dígitos),
  descricao, donoId, criadoEm, atualizadoEm

users/{uid}
  nome, email, favoritos: [idDoItem...], criadoEm
```

## 6. O que já está coberto

- Cadastro com nome, login, sair, **redefinição de senha**, **confirmação de e-mail** (com reenvio), mensagens de erro em português.
- Cadastro/edição/exclusão **somente pelo dono**; leitura só para logados; validação no app **e** nas regras.
- Busca sem acento, filtros por UF e categoria, abas *Explorar / Favoritos / Meus*, paginação (“Carregar mais”).
- Links de telefone e WhatsApp; favoritos por usuário.
- Proteção contra XSS (tudo renderizado com `textContent`).
- Atualização em tempo real e cache offline.
- Acessibilidade (rótulos, foco visível, `aria-live`, navegação por teclado) e layout responsivo.

## 7. Próximos passos sugeridos

- Fotos dos locais (Firebase Storage + regras de tamanho/tipo) — exige o plano Blaze.
- Horário de funcionamento, endereço com mapa e avaliações.
- Moderação (campo `status` + papel de admin via custom claims).
- Busca por proximidade (geohash) e PWA instalável (manifest + service worker).
- Se o diretório for público: troque `allow read: if logado()` por `if true` nas regras.
