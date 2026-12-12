# OrgaNice

Controle financeiro pessoal e gerenciamento de plantões de forma privada, com integração com o Google Agenda e isolamento total dos dados por conta no Firebase Firestore.

## Isolamento por Conta

Cada usuário autenticado via Google Sign-In possui seus dados estritamente isolados por `uid` tanto no cliente quanto nas regras do Firestore (`firestore.rules`):

- Perfil e configurações: `/users/{userId}`
- Gastos: `/gastos/{gastoId}` (vinculado a `userId`)
- Plantões manuais e extras: `/manualShifts/{shiftId}` (vinculado a `userId`)
- Ajustes pontuais / status de recebimento: `/overrides/{overrideId}` (vinculado a `userId`)

## Como hospedar no GitHub e publicar no Netlify

### 1. Subir para o GitHub

```bash
git init
git add .
git commit -m "Versão inicial OrgaNice"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

### 2. Publicar no Netlify

1. Acesse [app.netlify.com](https://app.netlify.com) e clique em **Add new site** → **Import an existing project** → **GitHub**.
2. Selecione o repositório do OrgaNice.
3. O arquivo `netlify.toml` já configura automaticamente:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **SPA Redirects:** `/* -> /index.html` (`200`) e `public/_redirects`.
4. Clique em **Deploy site**.

### 3. Configurar autenticação no Firebase Console

1. Copie o domínio gerado no Netlify (ex.: `meu-organice.netlify.app` ou seu domínio personalizado).
2. Abra o **Firebase Console** → projeto **organice-c3b3e**.
3. Vá em **Authentication** → **Settings** → **Authorized domains** → **Add domain**.
4. Cole o domínio do Netlify (sem `https://`) e salve.
5. Para usar o **Login Nativo (e-mail, senha e recuperação por e-mail)**, vá em **Authentication** → **Sign-in method** → **Add new provider** → **Email/Password**, ative **Email/Password** e clique em **Save**.
6. Em **Firestore Database → Rules**, publique o conteúdo do arquivo `firestore.rules` deste projeto.
7. Para o **Modo Google Agenda**, ative a **Google Calendar API** e publique a tela de permissão OAuth (**Publicar aplicativo**) no Google Cloud Console do projeto **organice-c3b3e**.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

Para validar tipos e build de produção:

```bash
npm run lint
npm run build
```
