# 0006. Sincronização por consulta periódica, sem tempo real

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
Quando alguém marca "Eu compro", os outros membros precisam ver isso logo, mas não no mesmo segundo: alguns segundos de atraso não causam compra duplicada numa casa. A hospedagem gratuita escolhida ([0010](0010-hospedagem-pythonanywhere.md)) não suporta conexões longas (WebSocket/SSE).

## Decisão
O frontend recarrega a lista ao abrir o app, ao voltar para ele (foco da janela) e a cada 10 segundos enquanto ele está visível, com o `refetchInterval` do TanStack Query. A tela pausa a consulta quando está em segundo plano.

## Alternativas
- **WebSocket (Django Channels) ou SSE:** tempo real de verdade, mas exige servidor ASGI com conexões longas, incompatível com a hospedagem gratuita, e mais peças para manter.
- **Recarregar só manualmente:** o "eu compro" de outra pessoa poderia passar despercebido.

## Consequências
- Atraso de até ~10 s entre um membro agir e os outros verem.
- Carga baixa: poucas pessoas por casa e nenhuma consulta com o app em segundo plano.
- O 409 de [0005](0005-eu-compro-atomico.md) cobre o caso de alguém agir sobre uma tela desatualizada.
