# Sou Acend

Loja de Bíblias, livros cristãos, papelaria e camisas. Site estático, com pedido pelo WhatsApp e painel do lojista.

| Arquivo | O que é |
|---|---|
| `index.html`, `loja.js`, `estilo.css` | A loja |
| `admin.html`, `painel.js`, `vendas.js` | O painel com login, custos e dashboard de vendas |
| `dados.js` | Funções usadas pelos dois |
| `produtos.json`, `loja.json` | Produtos de exemplo e dados iniciais |
| `config.js` | Conexão com o Firebase |
| `firestore.rules` | Regras de segurança do banco |

## Ligar o painel
1. Em console.firebase.google.com, crie um projeto só para a Acend.
2. Crie o Firestore em `southamerica-east1`, no modo produção.
3. Em Authentication, ative E-mail/senha e adicione o seu usuário.
4. Em Firestore, Regras, cole `firestore.rules` com o seu e-mail e publique.
5. Coloque `apiKey` e `projectId` em `config.js`.
6. Entre em `admin.html`, preencha os dados da loja e cadastre os produtos.

## Custos e vendas
O preço de custo e as vendas ficam em coleções separadas (`custos` e `vendas`), que só o administrador lê. Nunca coloque custo em `produtos.json`: ele é público.
Sem Firebase, o painel guarda tudo só no navegador. Ao ligar o Firebase, clique em Importar produtos, em Produtos, no mesmo navegador.

## Colocar no ar
Em Settings, Pages, publique a branch `main`. No plano grátis do GitHub, o Pages exige repositório público.
Não coloque senhas nem chaves secretas neste repositório.
