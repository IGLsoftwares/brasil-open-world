# Brasil Racing World

Jogo 3D de carros para navegador, na **Cidade WiseTech**, uma cidade brasileira fictícia: corridas de rua, arrancadas, drift e personalização. A cidade é o cenário. HTML5, CSS3, JavaScript em módulos ES e
Three.js (WebGL 2). Roda em computador e celular.

**Versão 0.20.0.** O andamento das etapas de realismo está em [PROGRESSO.md](PROGRESSO.md). A seção "O que ainda não existe" diz o que falta do plano.

## Como executar

Precisa de Node.js 18 ou mais novo. Nada é baixado: Three.js, texturas, sons e modelos já vêm em `public/`.

```bash
npm start
```

Abra **http://localhost:5173**. No celular, use a mesma rede Wi-Fi e o endereço que aparece no terminal.
Abrir o `index.html` direto do disco não funciona, porque os navegadores bloqueiam módulos fora de um servidor.

```bash
npm run check
```

```bash
npm run test:physics
```

O primeiro confere a sintaxe de todos os módulos. O segundo mede aceleração, frenagem, curva e drift na física do jogo.

## Controles

Todas as teclas podem ser trocadas em **Configurações → Controles**.

| Dirigir | | Geral | |
|---|---|---|---|
| `W` `S` `A` `D` | acelerar, frear, virar | `E` | usar garagem, posto, oficina |
| `Espaço` | freio de mão | `F` | trocar de carro (o seu mais próximo) |
| `Shift` | nitro | `K` | tração e câmbio |
| `Q` / `R` | reduzir / subir marcha | `C` | trocar câmera |
| `X` | embreagem | `V` | olhar para trás |
| `G` + acelerador | launch control | `M` | mapa |
| `B` | modo Arcade / Racing / Drift / Arrancada | `J` ou `Tab` | celular |
| `,` `.` `/` | setas e pisca-alerta | `Esc` ou `P` | pausa |
| `L` `O` | faróis, farol alto | `Y` | telemetria |
| `H` `T` | buzina, rádio | | |
| `Backspace` | recolocar na pista | `F3` | painel de desempenho |

- **Launch control:** parado, segure `G` com o acelerador (ou toque `G` e acelere). O giro e a pressão do turbo sobem; solte o `G` para largar.
- **Modo Arrancada:** parado, toque `Espaço` para travar as rodas da frente, acelere para aquecer os pneus e toque `Espaço` de novo para soltar.
- **Celular e tablet:** botões na tela; a direção pode ser por joystick ou por botões ◀ ▶.
- **Controle:** gatilhos aceleram e freiam, `A` freio de mão, `B` nitro, `LB`/`RB` marchas, setas para câmera, launch, rádio e faróis.
- **Volante:** Configurações → Controles → *Configurar como volante*, com calibragem de volante, acelerador, freio e embreagem.

## O que existe

**Direção.** Física própria em `src/sim/`: curva de torque por motor, turbo com atraso, batida de pino, temperatura, câmbio automático,
manual e sequencial, embreagem, diferencial, pneus com temperatura, pressão e desgaste, ABS, controle de tração e de estabilidade,
aerodinâmica, aquaplanagem, terra e areia, e suspensão independente por roda (mola, amortecedor, barra estabilizadora e fim de curso). Quatro modos: **Arcade**, **Racing**, **Drift** (com pontuação)
e **Arrancada** (tração extra nas rodas motrizes, trocas rápidas, aquecimento de pneus). Batidas amassam a lataria no
ponto do impacto e estragam motor, direção e rodas.

**Tração e câmbio** (tecla `K`, pausa ou celular): em cada carro você escolhe 4x4, dianteira ou traseira, e câmbio automático, sequencial ou manual. Vale na física e fica
guardado no carro.

**54 veículos**: o carro principal é o **Nissan GT-R** branco, o único que começa na rua. Na garagem esperam o **VW Gol GTI quadrado** azul e prata, o **Ford Mustang GT** vermelho, o **Lamborghini Huracán** amarelo, o **Porsche 911 Carrera** prata, a **Ferrari 599 GTO** vermelha, o **VW Gol G4** vermelho, o **Concept 037**, o **Toyota Supra A80** roxo, o **Dodge Challenger R/T** verde e preto, o **Tesla Roadster** rosado, o **Porsche 911 GT3 RS** vermelho, o **McLaren P1** laranja, o **Bugatti Chiron Super Sport** azul, o **Bisão Arrancada** roxo, de arrancada, o **Mercedes-AMG GT3** verde, de corrida, o **Mercedes-AMG One** prata, o **Dodge Charger R/T 1970** preto, o **BMW M6** laranja, o **BMW X6 M** azul, o **Koenigsegg Jesko** branco, a **Ferrari 458 Spider** vermelha, o **VW Fusca 1500** azul, a **VW Kombi Corujinha** vermelha e branca, o **Chevrolet Celta** vermelho, o **Honda Civic Si** vermelho, o **GWM Ora 03 GT** vermelho, elétrico, o **Jaguar F-Type R** laranja, o **Chevrolet Camaro SS** amarelo, a **LaFerrari** vermelha e a **Ford F-150 Raptor** azul. Na loja estão também o **Lexus LFA**, o **Fiat Uno Turbo**, o **VW Jetta GLI**, a **Dodge Ram 3500**, o **Nissan Skyline GT-R R34**, o **Mazda RX-7**, o **Subaru BRZ** e o **BMW M4**; os outros 16 são de 10 marcas fictícias, do WiseTech Sedã 2.0 ao Vórtice Zero (1.479 cv), mais elétrico, caminhão e ônibus. Interior
com quadro de instrumentos que funciona. Pintura com sujeira e arranhões que aparecem com o uso.

**Oficina do Jorge** (sete abas; cada peça é uma linha que mostra o que está no carro e abre as opções ao tocar):
- Desempenho, em cinco grupos (motor, turbo e nitro, transmissão, freios e pneus, suspensão e peso): admissão, escapamento, comando, internos, turbo/biturbo/quadriturbo/supercharger, eixo do turbo, válvula de alívio, anti-lag, nitro, câmbio, diferencial, freios, suspensão, pneus…
- Visual: 7 kits prontos (rua, pista, GT, ataque, drift, rali, arrancada) e peças soltas: para-choques, saias, capô, para-lamas, aerofólios, aletas, teto, ponteiras, rodas (desenho, aro, cor), altura, insulfilm, faróis, lanternas, neon, placa. Rali: faróis auxiliares, para-barros, tomada de ar no teto e protetor de cárter.
- Pintura: 34 cores prontas ou a sua, 11 acabamentos (candy, flocos, camaleão, metal escovado…) e 15 desenhos em duas cores com posição, largura e material próprios.
- Acerto: 41 ajustes (remap, pressão por marcha, câmbio, diferencial, freios, suspensão, pneus e aerodinâmica), dinamômetro, seis acertos prontos e os seus.
- Motores: 25 motores para trocar em famílias (4 em linha, 6 em linha com 1JZ e 2JZ, V6, V8, V10, V12, W16, elétrico, rotativo) e montagem do zero, 19 etapas, com peças compradas na **AutoPeças Online** pelo celular do jogo.
- Reparo, lavagem e ficha.

São sete endereços: Setor de Postos e Oficinas (dois), Centro, Centro Norte, Vila Esperança, Distrito Industrial e dragódromo.

**Radares e Base da Polícia:** 17 radares nas avenidas, no Anel, na serra e na estrada do aeroporto (limites de 60, 80 e 110 km/h), com placa antes e aviso do limite ao lado do minimapa. No modo Carreira, passar acima do limite dá multa;
na Base da Polícia, na Av. Brasil Novo, ela sai com 40% de desconto. No modo Livre o radar só avisa, e em corrida ele não vale. Em Configurações → Mundo dá para deixar só o aviso ou desligar.

**Mundo.** Cidade de 10 × 10 quarteirões, à noite por padrão, com janelas acesas, letreiros, neon e postes; pouco trânsito e semáforos. A oeste: rotatória, Rodovia do Poente, prefeitura, hospital, praça e a Mansão da WiseTech, com estacionamento para 8 carros da coleção. Em volta: serra com túnel e mirante, deserto,
praia, ponte, autódromo, pista de pouso, porto e zona rural. Chuva e neblina. Em Configurações → Mundo dá para voltar ao ciclo de dia e noite ou jogar sempre de dia. Não há pedestres.

**18 provas:** circuito, sprint, arrancada de rua (até quatro carros lado a lado), contra o relógio, rali e drift, mais o **dragódromo** (201, 402 e 804 m, com semáforo, tempo de reação e
parciais) e o **endurance** (6 h e 12 h em 6 e 12 minutos, com combustível, desgaste e parada nos boxes), com adversários que dirigem carros de verdade na mesma física.
Os rivais demoram a reagir na largada, escolhem o lado para passar e às vezes erram a freada. Atrás de outro carro há vácuo. Com câmbio manual ou sequencial, o jogo diz se a troca foi cedo, tarde ou perfeita.

**Faróis e som:** farol baixo com linha de corte e farol alto, com brilho no asfalto molhado; cada tipo de motor tem voz própria (quatro em linha, boxer, seis contrapostos, V6, V8, V10, V12, diesel, elétrico);
freio, ABS, turbo, troca de marcha e o vento de postes e carros que passam.

**Câmera:** recua na arrancada, mergulha na freada, olha para a curva e abre a lente com a velocidade, com desfoque nas bordas. Tudo se ajusta ou desliga em Configurações → Câmera e Acessibilidade.

**Garagem:** na porta, a aba **Retirar carro** mostra a coleção e a aba **Guardar carro** lista os seus que estão na rua. Ao retirar um, aquele com que você chegou é guardado. Vale para a garagem da cidade e a da mansão.

**Concessionária, garagem e exposição:** giro em 360°, capô e portas que abrem, comparação de até três carros, test-drive e venda.

**Interface:** menu, GPS com rota, mapa grande, telemetria, painel do carro, celular, cinco rádios, português, inglês e espanhol, tamanho do
texto, legendas de sons, ajudas de direção, vibração.

**Gráficos:** carros com material realista (verniz, vidro, cromo, reflexo do ambiente) sobre uma cidade de cores lisas, sem salas nos prédios e com uma só textura no asfalto; instanciamento, janelas e letreiros
emissivos com brilho baixo, sombras de contato, mapeamento tonal com exposição que se adapta, marcas de pneu e grão de filme. Níveis Baixa, Média, Alta e Ultra; os efeitos de tela ficam só na Alta e na Ultra (na Média dá para ligar um a um). Espelho da rua e luz volumétrica existem, bem fracos e desligados de fábrica; *Força das luzes* regula o clarão da noite.

**Desempenho:** na primeira vez o jogo escolhe a qualidade pelo aparelho e, se o FPS cair, reduz por um tempo resolução, sombras, reflexos e trânsito. A cidade é dividida em setores:
o que está longe, fora da câmera ou tapado por prédios não é desenhado. Regiões, texturas e modelos pesados chegam depois do menu.
Carro distante vira uma malha só e, bem longe, uma silhueta de mil triângulos. A textura só fica em tamanho cheio perto da câmera e encolhe quando se vai embora. Carros do trânsito, partículas e marcas de pneu são reaproveitados. `F3` mostra FPS, tempos, memória e o que limita.

**Salvamento** no navegador (IndexedDB), automático a cada 90 s, com conversão de partidas das versões anteriores.

## Como foi testado

Testes automáticos com Playwright (Chromium) e Node:
- cada botão da oficina e dos demais painéis, em computador, celular em pé e deitado, e tablet;
- salvar, recarregar e continuar; partida da v0.3 convertida; compra sem dinheiro; batida e conserto;
- provas completadas por um piloto automático; todos os carros nos três modos;
- telas em inglês e espanhol.

**Não testado:** celular, controle e volante físicos (foram simulados), Safari e Firefox, e taxa de quadros real, porque o ambiente de
teste não tem placa de vídeo. Se travar, comece por **Configurações → Gráficos → Qualidade** e *Resolução interna*.

## O que ainda não existe

- Empregos, missões, perseguição policial e propriedades. A polícia tem base e viaturas paradas; elas não saem para a rua.
- Multiplayer online. O plano está em `docs/MULTIPLAYER.md`; não há servidor.
- Uno, Montana e L200: as medidas estão em `docs/DIMENSOES.md`; os modelos ainda não.
- Ônibus e caminhões no trânsito.
- WebGPU: o jogo usa WebGL 2; o painel só informa se o navegador tem WebGPU.

## Estrutura

```
src/
├── core/         Game (laço), GameFlow (telas e estados), Input, Settings, I18n e lang/textos.js
├── sim/          CarPhysics e EngineModel: física pura, roda também no Node
├── vehicles/     fichas, carrocerias, material de pintura, adesivos, instrumentos, danos
│   └── hero/     carros de alto realismo: superfície curva, rodas, peças e a ficha de cada modelo (gtr.js, gol.js, mustang.js, huracan.js, carrera.js, gt3rs.js, p1.js, chiron.js, dragster.js, amggt3.js, amgone.js, f599.js, c037.js); ImportedBody.js monta carros vindos de arquivo (public/models): Ferrari 599 e 458, Porsche 911 GT3 RS, Concept 037 e Tesla Roadster
├── economy/      carteira, posto, concessionária, oficina, loja de peças e multas
├── workshop/     bancada de montagem de motor
├── race/         provas, traçados e adversários
├── world/        cidade, regiões, prédios, céu e clima
├── render/       pós-processamento, reflexos, ar volumétrico, salão
├── interface/    menus, HUD, mapa, celular, oficina, base da polícia, toque
├── audio/        efeitos, motor sintetizado e rádio
├── traffic/ player/ physics/ save/
public/           texturas, sons, modelo, fontes e Three.js
scripts/          verificações
```

Traduções: uma linha por frase em `src/core/lang/textos.js`, no formato `português|inglês|espanhol`.

## Licenças

Veja [CREDITS.md](CREDITS.md). Os guias consultados estão em [docs/SKILLS.md](docs/SKILLS.md). Os modelos 3D do GT-R, do Gol, do Mustang, do Huracán e do 911 foram feitos em código para este projeto. O jogo não usa logotipos, sons nem modelos de
fabricantes ou de outros jogos. A exceção são os **nomes** "Nissan GT-R", "VW Gol GTI", "Ford Mustang GT", "Mercedes-AMG One", "Mercedes-AMG GT3", "Bugatti Chiron Super Sport", "McLaren P1", "Porsche 911 GT3 RS", "Lamborghini Huracán" e "Porsche 911 Carrera", pedidos pelo autor do projeto: são marcas das respectivas fabricantes, e usá-los num jogo distribuído ou
vendido depende de licença. Para trocar, edite `name`, `badge` e as marcas `nissan`, `volks`, `ford`, `lambo`, `mercedes`, `bugatti`, `mclaren` e `porsche` em `src/vehicles/VehicleSpecs.js`.

No console do navegador, `window.game` dá acesso ao estado do jogo para depuração.
