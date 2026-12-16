# 0010. Hospedagem no PythonAnywhere gratuito

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
O app será validado de verdade numa casa: alguém abre a lista no caminho do mercado. Requisitos: custo zero sem cartão, servidor que **não demora a acordar**, dados que **não somem** e pouca manutenção. Planos gratuitos conferidos em dez/2026.

## Decisão
PythonAnywhere no plano gratuito: um app web Django (WSGI), sempre no ar, com SQLite em disco persistente ([0009](0009-banco-sqlite.md)) e o frontend servido pelo próprio Django ([0008](0008-frontend-servido-pelo-django.md)). O deploy é por um script no console (atualizar o código, instalar dependências, migrar, coletar estáticos, recarregar o app).

## Alternativas
- **Render gratuito + Neon:** deploy automático e PostgreSQL sem expiração, mas a API dorme após 15 min e leva ~1 min para acordar, justo quando a pessoa está no mercado. Fica como plano B.
- **Koyeb:** fontes conflitantes sobre o servidor gratuito dormir; não dá para decidir com segurança.
- **Fly.io:** sem plano gratuito para contas novas.
- **VM gratuita da Oracle:** nunca dorme, mas exige manutenção do servidor e a Oracle desliga VMs ociosas.

## Consequências
- O app gratuito precisa ser renovado com um clique a cada mês (o PythonAnywhere avisa por e-mail).
- Sem deploy automático pelo CI; o script de deploy fica versionado e documentado.
- Endereço `<usuario>.pythonanywhere.com`, sem domínio próprio.
- Risco: o PythonAnywhere já reduziu o plano gratuito em jan/2026. Se piorar, o plano B é o Render + Neon, sem mudar a arquitetura.
