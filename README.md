# 🥬 Controle de Hortifrúti

App para controlar compras, estoque, vendas por cliente e fiado.
Os dados ficam salvos no próprio celular (navegador).

---

## ✅ Como publicar na Vercel (grátis)

### Opção mais fácil — pelo site, sem terminal

1. Crie uma conta no **GitHub** (github.com) se ainda não tiver.
2. Crie um repositório novo (ex: `hortifruti`) e suba **todos os arquivos desta pasta** para ele.
   - Dá pra arrastar os arquivos direto na página "uploading an existing file" do GitHub.
3. Entre em **vercel.com** e faça login com a conta do GitHub.
4. Clique em **Add New → Project**, escolha o repositório `hortifruti`.
5. A Vercel detecta o Vite sozinho. Só clique em **Deploy**.
6. Em ~1 minuto sai um link tipo `https://hortifruti.vercel.app` — esse é o app.

### Opção pelo terminal (se preferir)

```bash
npm install
npm install -g vercel
vercel
```

Siga as perguntas e o link aparece no fim.

---

## 📱 Como o seu amigo instala no celular

1. Abrir o link da Vercel no navegador do celular.
2. **Android (Chrome):** menu (⋮) → "Adicionar à tela inicial".
   **iPhone (Safari):** botão compartilhar → "Adicionar à Tela de Início".
3. Vira um ícone igual a um app. Pronto.

---

## 💾 IMPORTANTE: backup dos dados

Os dados ficam **só nesse celular**. Se trocar de aparelho, formatar ou
limpar o navegador, os dados somem. Para não perder nada:

- Use o botão **💾 Backup** uma vez por semana — ele baixa um arquivo.
  Mande esse arquivo pro WhatsApp dele mesmo, fica guardado.
- Para recuperar, use **↺ Restaurar** e selecione o arquivo de backup.
- O botão **⬇ Excel** gera a planilha de relatório (abre no Excel).

---

## 🛠️ Rodar no computador para testar

```bash
npm install
npm run dev
```

Abre em `http://localhost:5173`.
