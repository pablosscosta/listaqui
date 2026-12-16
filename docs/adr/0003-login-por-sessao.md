# 0003. Login por sessão do Django, sem JWT

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O MVP de 2025 usava JWT com refresh token em cookie `httpOnly`, mas a renovação nunca funcionou (o endpoint esperava o token no corpo) e a sessão se perdia ao recarregar a página. O app será usado por uma casa (poucas pessoas), sempre pelo navegador, com frontend e API na mesma origem ([0008](0008-frontend-servido-pelo-django.md)).

## Decisão
- Usuário customizado desde a primeira migração (`accounts.User`): login por e-mail (único, em minúsculas) e `display_name`, que aparece em "Ana vai comprar".
- Autenticação por **sessão do Django** (cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção, 90 dias) com proteção CSRF; o DRF usa `SessionAuthentication` e exige login por padrão.
- Fora do MVP: recuperação de senha por e-mail e login social. Se alguém esquecer a senha, ela é trocada pelo admin do Django.

## Alternativas
- **Manter o JWT:** mais peças (refresh, rotação, armazenamento do access token) sem benefício para um cliente só, na mesma origem.
- **Só nome + link de convite, sem senha:** perder o celular ou limpar o navegador tiraria o acesso, e quem tivesse o link entraria na casa.
- **Link mágico por e-mail:** exige serviço de e-mail configurado e cada login depende do e-mail.
- **Login social:** OAuth configurado por ambiente; trabalho demais para uma casa.

## Consequências
- A sessão sobrevive ao recarregar e ao fechar o app, sem código de renovação.
- Toda requisição que altera dados precisa enviar o token CSRF (o frontend lê o cookie `csrftoken`).
- Trocar o usuário customizado depois seria uma migração difícil; por isso ele existe desde a fundação.
