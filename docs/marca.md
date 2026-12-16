# Guia de marca: Listaqui

## Posicionamento
**Lista de compras compartilhada pela casa, com lista do mês, lista de urgentes e aviso de quem vai comprar cada item.**

Para quem divide uma casa e as compras dela. O diferencial é o "Eu compro": todo mundo vê quem vai comprar o quê, inclusive na lista de urgentes ("acabou o café").

## Nome
**Listaqui**: "lista aqui". Escrito sempre assim: uma palavra, só o L maiúsculo. Nunca "ListAqui", "Lista Aqui" ou "LISTAQUI".

## Tom de voz
**Claro e objetivo.** Diz o que aconteceu e o que fazer, com palavras do dia a dia. Sem frases de efeito, sem slogans.

| Situação | Assim | Não assim |
|---|---|---|
| Botão de assumir | Eu compro | Reservar item |
| Botão de concluir | Comprei | Confirmar compra |
| Conflito | A Ana já ficou com esse item. | Erro 409: item indisponível. |
| Lista vazia (urgentes) | Nada urgente por aqui. | Nenhum registro encontrado. |
| Sem conexão | Sem conexão: mostrando a última versão. | Falha na rede. Tente novamente mais tarde. |

Sem exclamações em excesso, sem pedir desculpas, sem jargão técnico.

## Cores
Ideia: um bilhete preso na geladeira. Contraste medido contra o fundo papel.

| Token | Cor | Papel | Contraste |
|---|---|---|---|
| `--color-paper` | `#FBF7EF` | fundo | — |
| `--color-surface` | `#FFFFFF` | cartões e campos | — |
| `--color-ink` | `#1F2A2E` | texto principal | 13,7:1 |
| `--color-graphite` | `#5B6670` | texto secundário | 5,5:1 |
| `--color-tomato` | `#B83A26` | urgente, ação principal, foco | 5,4:1 (branco sobre ele: 5,7:1) |
| `--color-mustard` | `#F5C95A` | fundo do estado "vai comprar" | tinta sobre ele: 9,4:1 |
| `--color-mustard-text` | `#8A5A00` | texto do estado "vai comprar" | 5,6:1 |
| `--color-leaf` | `#2E6B3F` | comprado, sucesso | 6,0:1 |

O estado do item nunca é indicado só pela cor: "Ana vai comprar" vem escrito, e o comprado fica riscado.

## Avisos
Erro geral e confirmação são **ícone e texto, sem caixa**, no mesmo traço do alfinete do ícone:

| Tipo | Ícone | Texto | Exemplo |
|---|---|---|---|
| Erro | círculo tomate com "!" branco | tomate, negrito | Sem conexão com o servidor. |
| Confirmação | círculo folha com "✓" branco | folha, negrito | Link copiado. |

- O ícone garante que o estado não dependa só da cor; leitores de tela leem só o texto.
- Erro de campo fica abaixo do campo, em texto tomate, sem ícone (o campo já ganha a borda tomate).
- Falha de uma ação de confirmação (ex.: não deu para copiar) usa o estilo de erro, nunca o de confirmação.

## Tipografia
**Atkinson Hyperlegible** (licença OFL), pesos 400 e 700, hospedada no próprio app (`@fontsource`). Foi escolhida pela leitura rápida no celular, andando pelo mercado. Alternativa: a fonte do sistema (`system-ui`).

## Ícone
Um alfinete de mapa ("aqui") em tomate com um ✓ branco dentro. É um SVG simples, legível a 16 px e que funciona numa cor só. Arquivo: `frontend/public/static/favicon.svg`; componente: `frontend/src/components/Logo.tsx`.

## O que evitar
Gradientes, roxo, sombras pesadas, cards todos iguais, texto em caixa alta, avisos em caixa com borda grossa de um lado só (cara de painel genérico) e ilustrações genéricas de carrinho de supermercado.
