# 0017. Feedback dos testadores por e-mail

- **Status:** aceita
- **Data:** 2026-12-23

## Contexto
- Antes da abertura para desconhecidos, que vão chegar pelo LinkedIn, quem testar precisa de um jeito simples de mandar sugestões e relatar problemas (issue #15).
- Esses testadores não têm, necessariamente, conta no GitHub. Por isso o contato por issue, que a `/privacidade/` usava, não serve.
- O link precisa funcionar dentro do app, depois do login, e na `/sobre/`, que é estática e não tem login (ADR 0014).
- O projeto não pode gerar custo fora dos planos gratuitos nem guardar dado pessoal sem necessidade.

## Decisão
O canal é um link `mailto:` "Enviar sugestão ou problema", com o assunto já preenchido e o endereço também escrito na tela, para quem não tem um app de e-mail configurado. Ele aparece em três lugares: no rodapé de todas as telas depois do login (`AppLayout`), na seção final da `/sobre/` e no contato da `/privacidade/`, no lugar da issue no GitHub.

O endereço fica em `frontend/src/feedback.ts`. As páginas estáticas repetem o mesmo endereço, e os testes conferem que ele é o mesmo nos três lugares.

## Alternativas
- **Formulário gratuito (Google Forms, Tally):** não exige conta, mas acrescenta mais uma empresa com os dados, mais uma conta a manter e tira a pessoa do app.
- **Formulário no app, gravando no banco:** guarda dados novos, que entrariam na privacidade e na exclusão de conta. Exige modelo, migração, endpoint e admin. Na `/sobre/`, sem login, precisaria de um endpoint público com limite contra spam. Como o plano gratuito não manda aviso, o responsável só veria o retorno abrindo o admin.

## Consequências
- O app não guarda nenhum dado novo. A mensagem fica na caixa de e-mail do responsável, no Gmail, e a privacidade diz isso. É o mesmo provedor que qualquer contato por e-mail usaria, sem conta nova para ninguém.
- O endereço fica público e pode receber spam, que o filtro do provedor de e-mail segura.
- Trocar o endereço exige mudar os três lugares. Se esquecer um, os testes falham.
- O link `mailto:` não é uma navegação de página, então não passa pelo service worker e as rotas dele não mudam (issue #28).
