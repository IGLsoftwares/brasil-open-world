# Arquitetura planejada do multiplayer (Fase 6)

Este documento descreve **como** o modo online será construído. Nada disso está implementado ainda —
o jogo não simula jogadores falsos. O modo offline continuará funcionando sem servidor.

## Princípios

1. **Servidor autoritativo (Node.js):** o servidor decide posição válida, dinheiro, compras, propriedades e progresso.
   O cliente envia *intenções* (entradas e pedidos), nunca valores finais.
2. **Mesmo código de regras nos dois lados:** `src/world/CityLayout.js`, `src/core/MathUtils.js`, `src/economy/Services.js`
   e a física de `Vehicle` não dependem do DOM; o servidor os importa para validar.
3. **Offline primeiro:** a camada de rede será um adaptador. `Wallet`, `VehicleManager` e `SaveSystem` passam a chamar um
   `Backend` com duas implementações: `LocalBackend` (atual, IndexedDB) e `RemoteBackend` (WebSocket).

## Componentes

| Componente | Responsabilidade |
|---|---|
| Gateway WebSocket (`ws`) | conexões, autenticação por token, limite de taxa |
| Serviço de contas | cadastro/login, identidade do jogador, sessões (JWT curto + refresh) |
| Salas (instâncias) | até N jogadores por instância da Cidade WiseTech; matchmaking por região |
| Simulação | laço a 20–30 Hz por sala: aplica entradas, física simplificada, interesse por área |
| Persistência | PostgreSQL (contas, economia, veículos, propriedades) + Redis (estado quente das salas) |

## Protocolo (rascunho)

Mensagens binárias compactas (ex.: MessagePack) com número de sequência:

- `C→S input {seq, t, axes, buttons}` — entradas do jogador a cada tick.
- `S→C snapshot {tick, entities[]}` — estado das entidades no raio de interesse (delta-comprimido).
- `C→S request {id, kind:'refuel'|'buy'|'repaint'…, args}` → `S→C result {id, ok, state}`.

## Sincronização

- **Jogador local:** predição no cliente + reconciliação com o snapshot do servidor (reaplica entradas pendentes).
- **Outros jogadores e veículos:** interpolação com ~100 ms de atraso; extrapolação curta em perda de pacotes.
- **Veículos:** o motorista prediz; o servidor valida velocidade máxima, aceleração e colisões grosseiras.

## Proteção contra manipulação

- Saldo, inventário e posse de veículos existem apenas no servidor.
- Validação de velocidade/teleporte por tick, limites de taxa por tipo de pedido, assinatura de sessão.
- Saves locais continuam válidos apenas para o modo offline (nunca são enviados como verdade ao servidor).
