# Guias usados no projeto

Repositório indicado pelo autor: https://github.com/gamedev-skills/awesome-gamedev-agent-skills (Apache 2.0, 83 guias). Servem de consulta: nenhum código de lá foi copiado para o jogo.

## Servem para este jogo e foram aplicados

| Guia | O que mudou no jogo |
|---|---|
| `game-feel` | recuo na arrancada, mergulho na freada, tranco na troca, tremida que cresce com o quadrado do impacto, opção "Reduzir movimentos" |
| `camera-systems` | mesma posição a 30, 60 e 144 quadros; olhar para a curva; lente que abre com a velocidade; zona morta redonda no analógico |
| `audio-design` | vozes próprias de V6, V10 e seis contrapostos; limitador no fim da mistura; volumes na escala do ouvido; som de freio, ABS e vento de passagem |
| `game-ai` | rivais com tempo de reação, escolha de lado que não fica trocando, erros humanos, ritmo mantido |
| `level-design` | duas provas novas nas avenidas; quatro carros lado a lado na arrancada de rua; varredura de obstáculos (0.8.3); na 0.11, cada lugar novo foi alcançado dirigindo antes de ser dado como pronto; na 0.14.5, traçado do autódromo em ritmo de reta e curva, com luz e placas de freada guiando; na 0.15, o bairro a oeste: rotatória e obelisco como marcos, cada lugar alcançado seguindo a rota do GPS |
| `physics-tuning` | vácuo atrás de outro carro; troca manual avaliada pelo giro ideal do próprio motor; curva medida por modo (raio, força lateral, ângulo da traseira) antes e depois de cada ajuste |
| `game-visuals`, `shader-programming`, `threejs-materials-lighting` | facho de farol com linha de corte, luz no asfalto molhado, brilho das lanternas, luz de painel na cabine; `smoothstep` com bordas invertidas corrigido em todos os shaders |
| `performance-optimization` | o facho sai antes da conta cara para quem está fora dele; motor sintetizado sem `exp`/`sin` no laço. Na 0.9.1: medir antes, silhueta para carro distante, descarte pela caixa, texturas por distância, reaproveitamento de carros e partículas. Na 0.9.2: medir o custo de cada parte da imagem e cortar a mais cara (fachadas, chão, efeitos de tela), material mais barato no cenário, teto de pontos por qualidade. Na 0.9.3: carro vindo de arquivo entra no mesmo orçamento de triângulos dos outros |
| `game-ui-ux` | contraste 4,5:1 medido em todas as telas, alvos de toque de 44 px, foco visível, texto que cresce em telas grandes; na 0.11, o aviso do radar muda de tamanho além da cor; na 0.13, oficina em listas que abrem uma peça por vez, com foco de teclado e controle; na 0.14, minimapa menor com os símbolos no mesmo tamanho; na 0.14.1, tela inicial com um botão principal, modos com ícone e ajustes menores |
| `input-systems` | todas as ações no teclado, controle, volante e toque, com teclas trocáveis; comando dado cedo demais fica guardado (redução de marcha); pedais com curso na tela e no teclado |
| `save-systems` | cópia de segurança por sessão; partida que não abre é guardada à parte em vez de ser sobrescrita; na 0.15.1, partida antiga migra uma vez só, sem perder nem repetir carro; na 0.16.0, na 0.17.0 e na 0.18.0, os carros novos entram na garagem de quem já jogava, uma vez só; na 0.17.0, carro exposto que saiu da concessionária some também das partidas antigas |
| `threejs-scene-setup`, `game-loop` | tempo por quadro limitado; volta certa depois de perder a placa de vídeo |
| `web-game-playtest`, `create-game-assets`, `game-docs` | roteiro de testes, modelos dos carros (nove novos na 0.14, quatro na 0.16, quatro na 0.17, cinco na 0.18, um na 0.19 e dois de arquivo com licença na 0.20, com três níveis de detalhe) e estes documentos |

`threejs-gltf-loading` serviu para a Ferrari: o arquivo de 48 MB é convertido fora do jogo para um formato próprio de 0,5 MB, sem carregar o leitor de glTF no navegador. Na 0.20 o mesmo caminho trouxe o Porsche 911 GT3 RS e a Ferrari 458, com os índices da malha guardados em um byte cada.
`procedural-gen` e `ai-behavior-trees-utility-ai` tratam de coisas que o jogo já resolve de outro jeito.

## Não servem

Os guias de outros motores (Unity, Godot, Unreal, Roblox, Phaser, Pixi, Ebitengine e outros) e de outros gêneros (cartas, plataforma, história visual).
