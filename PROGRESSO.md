# Progresso — Brasil Racing World

> O jogo se chamava Brasil Open World até a 0.14.0. O repositório, o endereço do site e o banco das partidas salvas continuam com o nome antigo de propósito: trocar quebraria os links e apagaria o progresso dos jogadores.

> **Leia este arquivo no começo de cada conversa nova.** Ele diz o que funciona, o que foi decidido e qual é o próximo passo.
> Atualize no fim de cada etapa.

**Versão:** 0.20.0 · **Última atualização:** 31/12/2026
**Situação:** 0.20.0 publicada, esperando o teste do autor. Os carros de arquivo do repositório 3D-Models (GT40, BMW M8, BMW M5, Supra e Challenger) aguardam o autor baixar os modelos. Montana e L200 saíram da fila a pedido do autor; o Uno voltou, também a pedido, no lugar do Pópi Turbo.

## Regras do trabalho (pedidas pelo autor)

1. Uma etapa por vez; na Etapa 7, um carro por vez. No fim de cada uma, dizer o que mudou e como testar, e esperar o teste.
2. Não remover nenhuma função existente: menu, garagem, configurações, telemetria.
3. Se algo quebrar: parar, dizer a causa e corrigir antes de seguir.
4. Se uma etapa ameaçar o desempenho, avisar **antes** de aplicar.
5. Reaproveitar materiais e iluminação. Se um modelo pesar, simplificar primeiro o que não se vê.
6. Não dizer que algo está pronto sem testar. Nada de botão sem função.
7. O jogo é de carros: corridas de rua, arrancadas, velocidade, personalização e direção. A cidade é cenário **bem simples**: cores lisas, sem salas nos prédios e quase sem textura. O detalhe vai para o carro e para a pista. Sem personagem e sem pedestres.
8. Todo ajuste de tela vale para celular, tablet, notebook e PC.
9. Luzes, reflexos, névoa e fumaça sempre fracos. O autor não quer brilho intenso, reflexo planar, luz volumétrica aparecendo nem fumaça de pneu cobrindo o carro.

## Etapas

| # | Etapa | Situação |
|---|---|---|
| 1 | Modelo do Nissan GT-R | pronta, em teste pelo autor |
| 2 | Materiais: verniz, vidros, plástico fosco, metal | parte feita na 0.6 (brilho do verniz, reflexo do túnel na pintura) |
| 3 | Iluminação: sol, sombras suaves, nuvens, reflexos | parte feita na 0.6 (sombras de contato, luz do túnel, reflexo embaixo do carro) |
| 4 | Cenário: rodovia elevada, guard-rail, placas, postes, névoa | parte feita na 0.6 (asfalto, faixas gastas, prédios); falta a rodovia elevada |
| 5 | Câmera e velocidade: atraso, tremida, desfoque nas bordas, motor | pronta na 0.9, em teste pelo autor |
| 6 | Pós-processamento: contraste, vinheta, cor | parte feita na 0.6 (mapeamento tonal, exposição, sombras frias, grão) |
| 7 | Garagem com 8 carros (GT-R, Gol quadrado, Lamborghini, Mustang, Porsche 911, Uno, Montana, L200 Triton) | GT-R, Gol, Mustang, Huracán, 911 e Ferrari 599 GTO (fora da lista original) prontos; dimensões em `docs/DIMENSOES.md` |

## Publicação

O código fica em `IGLsoftwares/brasil-open-world` (GitHub) e o projeto `brasil-open-world` da Vercel está ligado a ele: cada envio à `main` atualiza o site.
O `vercel.json` manda servir a raiz; sem ele a Vercel serviria só a pasta `public`.

## O que mudou na 0.20.0 — Porsche 911 GT3 RS e Ferrari 458 a partir de arquivo com licença

Pedido do autor: trocar os dois carros, que eram desenhados em código, por modelos de arquivo licenciado, no processo da Ferrari 599: medidas reais, rodas, porta e capô com pivô, interior, autor e licença registrados. Skills usadas: `create-game-assets`, `threejs-gltf-loading` e `performance-optimization`.

| Carro | Autor e licença | Perto | Médio | Longe | Arquivo |
|---|---|---|---|---|---|
| Ferrari 599 GTO (referência) | Black Snow, CC BY 4.0 | 77.464 | 17.360 | 5.128 | 468 KB |
| Porsche 911 GT3 RS | jasonUWU, CC BY 4.0 | 75.046 | 16.754 | 5.094 | 352 KB |
| Ferrari 458 Spider | vicent091036, CC BY 4.0 | 75.506 | 16.828 | 4.787 | 488 KB |

Triângulos com as quatro rodas. Os arquivos originais têm 142.732 (Porsche) e 271.666 (Ferrari, com cada face repetida no verso).

- **Do arquivo, sem redesenhar:** carroceria, cabine, volante que gira, rodas e ponteiras dos dois; asa e gaiola do Porsche. **Do jogo:** motor, pneus, freios, painel digital, emblema e peças da oficina. Logotipos, placas e inscrições saíram.
- **Abrem:** porta do motorista e tampa do motor, atrás nos dois. O capô da frente fica fechado, porque embaixo dele é porta-malas.
- **Porsche:** passou da geração 992 para a 991.2, que é a do arquivo. Ficha nova: 520 cv, 1.430 kg, 312 km/h, menos pressão aerodinâmica que a 992. Teto e capô de fibra de carbono e rodas douradas, como no arquivo; quem já tinha o carro mantém a cor.
- **Ferrari:** o arquivo se chama "458 Italia", mas a carroceria é a da Spider com o teto recolhido. O carro passou a se chamar Ferrari 458 Spider, com 1.535 kg e 320 km/h. Sem teto, a oficina não oferece teto, entrada de ar de teto, barra de luz nem aerofólio de teto.
- **Códigos internos** (`gt3rs` e `f458`) não mudaram: partida antiga abre com o carro novo e as mesmas peças.
- **Para quem mexer:** `ImportedBody.js` agora monta motor atrás (`lid`, `bonnet`, `wing`, `cage`), tira as ponteiras do arquivo quando o dono troca (`tips`) e lê índices de um byte (`nb`). Os três carros de arquivo anteriores não usam nada disso.
- **Deixado de fora:** outro arquivo de 911 GT3 RS (geração 992), também marcado como CC BY. Os nomes dos materiais indicam que a malha vem de um mod de outro jogo, de outro autor, e não deu para confirmar a licença.

**Conferido:** fichas dos outros 52 veículos e 3.750 malhas de 50 deles iguais às da 0.19.0, incluindo 599, Concept 037 e Roadster; peso igual nos dez lugares do mapa, no médio e no baixo; memória igual (202 MB). Nos dois carros: loja no PC e no celular, compra, direção, arrancada, corrida contra rival, salvar e voltar, oficina peça por peça, partida da 0.19.0 com o carro modificado, faróis e freio à noite, câmera de dentro. Telas clicadas por um robô, sem falha. O jogo baixa 0,8 MB a mais depois do menu (0,4 MB compactado). Não foi testado em aparelho real, só em navegador simulando as telas.

## O que mudou na 0.19.0 — Lexus LFA no lugar do Falke 9R e Porsche 911 GT3 RS no padrão da Ferrari 599

Pedidos do autor: trocar o Falke 9R por um Lexus LFA e deixar o GT3 RS no padrão da Ferrari 599, otimizando a cada mudança. Skills usadas: `create-game-assets`, `physics-tuning` e `performance-optimization`.

**Padrão por carro, tirado da 599** (triângulos com as rodas; perto é Alta e Ultra, médio é o que o celular mostra):

| Carro | Perto | Médio | Longe |
|---|---|---|---|
| Ferrari 599 GTO (referência) | 77.464 | 17.360 | 5.128 |
| Lexus LFA | 77.314 | 17.710 | 4.028 |
| Porsche 911 GT3 RS, antes | 80.812 | 21.968 | 4.524 |
| Porsche 911 GT3 RS, agora | 75.948 | 17.504 | 4.380 |

- **Lexus LFA:** desenhado em código, nas medidas reais (`docs/DIMENSOES.md`). V10 de 560 cv, tração traseira, 1.480 kg, 320 km/h na ficha; 402 m em 10,1 s na pista preparada. Usa o mesmo código interno do Falke 9R (`falke`): quem já tinha o Falke abre a partida com o LFA, com as mesmas peças e a mesma cor. O Falke Turismo continua no jogo.
- **Porsche 911 GT3 RS:** faróis, boca, narinas do capô, guelras e entradas de ar refeitos. Ficha, preço e direção não mudaram.
- **Peso do mapa:** igual ao da 0.18.0 nos dez lugares medidos, no médio e no baixo.

**Conferido:** partida salva na 0.18.0 com um Falke 9R modificado; loja no PC e no celular; compra, direção, arrancada, trânsito, salvar e voltar; oficina peça por peça nos dois carros; porta e capô abertos; telas clicadas por um robô, sem falha. Fichas dos outros 53 veículos e 3.750 malhas de 50 deles iguais às da 0.18.0. Não foi testado em aparelho real, só em navegador simulando as telas.

## O que mudou na 0.18.0 — Ora 03 GT, Jaguar F-Type R, Camaro SS, LaFerrari, F-150 Raptor e menos fumaça de pneu

Pedidos do autor: a segunda leva de carros novos e, no meio da etapa, "diminui a fumaça dos pneus, tá muito exagerado". Skills usadas: `create-game-assets`, `physics-tuning` e `performance-optimization`.

- **Cinco carros novos,** desenhados do zero em código, só com o nome da marca. Medidas e fontes em `docs/DIMENSOES.md`. Estão na garagem e à venda na loja, nenhum na rua; quem já tinha partida recebe os cinco, uma vez só. A garagem foi de 48 para 53 vagas.

| Carro | Potência | Tração | 0 a 100 | 402 m (pista de arrancada) | Máxima |
|---|---|---|---|---|---|
| GWM Ora 03 GT (elétrico) | 171 cv | dianteira | 8,0 s | 15,9 s | 158 km/h |
| Jaguar F-Type R | 551 cv | traseira | 4,4 s | 10,6 s | 294 km/h |
| Chevrolet Camaro SS | 461 cv | traseira | 4,7 s | 11,0 s | 286 km/h |
| LaFerrari | 963 cv | traseira | 3,0 s | 8,3 s | 347 km/h |
| Ford F-150 Raptor | 456 cv | 4x4 | 6,0 s | 13,1 s | 181 km/h |

  O 0 a 100 e a máxima são os da loja. Os 402 m foram corridos na pista preparada, que tem mais aderência que a rua.
- **Fumaça dos pneus** (`src/render/Effects.js`): no drift o carro sumia dentro dela. Agora sai menos fumaça, menor, mais transparente e por menos tempo. Medido no mesmo drift, na mesma pista: de 222 para 64 nuvens ao mesmo tempo, somando perto de 40 vezes menos área coberta. As marcas no asfalto e a poeira de terra e areia não mudaram. É também menos desenho para o celular.
- **Rivais:** os cinco entram no sorteio das corridas; a Raptor entra também nas provas de terra.
- **Peso do mapa:** igual ao da 0.17.0 nos dez lugares medidos, no médio e no baixo. O download passou de 9,0 para 9,1 MB, por causa dos cinco desenhos.

**Conferido:** loja, compra, direção, oficina peça por peça, salvar e voltar com os cinco carros; provas de avenida, GP e rali; arrancada; partidas da 0.16 e da 0.17; garagem cheia; telas no PC e no celular clicadas por um robô, sem falha nem tela presa; inglês e espanhol; fumaça antes e depois em drift, freada, volta e aquecimento de pneus. Fichas dos 49 carros antigos e 3.525 malhas de 47 deles iguais às da 0.17.0 (caminhão e ônibus não entram na comparação de malhas). Não foi testado em aparelho real, só em navegador simulando as telas.

**Limite conhecido, de antes:** à noite, a placa de todos os carros aparece escura, porque não tem luz própria. Não foi mexido.

## O que mudou na 0.17.0 — Fusca, Kombi, Celta, Civic Si, homenagem a Senna, concessionária nova e mapa mais leve

Pedidos do autor: oito carros novos (saem em duas levas), referências a Senna no autódromo, outdoors e postes com a WiseTech, o Luan Felipe, os carros e o Senna, concessionária de luxo com carros só do lado de dentro, otimização do mapa inteiro e uma revisão geral de bugs. Skills usadas: `create-game-assets`, `physics-tuning`, `level-design` e `performance-optimization`.

- **Quatro carros novos,** desenhados do zero em código, só com o nome da marca. Medidas e fontes em `docs/DIMENSOES.md`. Estão na garagem e à venda na loja; quem já tinha partida recebe os quatro, uma vez só. A garagem foi de 44 para 48 vagas.

| Carro | Potência | 0 a 100 | 402 m (pista de arrancada) | Máxima |
|---|---|---|---|---|
| VW Fusca 1500 | 52 cv | 17,8 s | 18,7 s | 127 km/h |
| VW Kombi Corujinha | 52 cv | 29,4 s | 20,7 s | 108 km/h |
| Chevrolet Celta 1.0 | 78 cv | 11,7 s | 16,6 s | 159 km/h |
| Honda Civic Si | 192 cv | 7,6 s | 14,1 s | 211 km/h |

- **Senna no autódromo** (`src/world/Tributes.js`): o "S do Senna" com zebra verde e amarela e placa, outdoors e pôsteres com nome, títulos (1988, 1990 e 1991) e datas. Sem foto, sem logotipo e sem frase atribuída a ele. Nome e imagem pertencem à família e ao Instituto Ayrton Senna: uso comercial do jogo pediria autorização.
- **Outdoors, pôsteres e flâmulas nos postes** com a marca da WiseTech (redesenhada em vetor, `wisetechLogo.js`), o Luan Felipe e os carros do jogo. Tudo no mesmo atlas de placas, sem material novo.
- **Concessionária** (`src/world/Dealer.js` por fora, `_store()` em `src/render/Showroom.js` por dentro): pórtico com letreiro, laje clara com linhas de luz, parede de madeira com a marca, pátio claro e palmeiras. Quatro carros expostos, todos dentro do salão. O salão onde se compra seguiu o mesmo estilo; antes era quase preto.
- **Mapa mais leve,** medido parado nos mesmos dez lugares (chamadas de desenho / mil triângulos):

| Lugar | Médio, antes | Médio, agora | Baixo, antes | Baixo, agora |
|---|---|---|---|---|
| Centro | 169/165 | 143/140 | 139/137 | 118/124 |
| Início do jogo | 175/180 | 146/151 | 138/148 | 116/124 |
| Anel viário | 159/125 | 140/112 | 98/87 | 89/79 |
| Autódromo, boxes | 128/109 | 127/105 | 90/81 | 90/78 |
| Autódromo, curvas novas | 77/75 | 83/74 | 53/53 | 57/52 |
| Rodovia | 99/86 | 96/82 | 63/62 | 65/59 |

  O ganho está na cidade (cerca de 15%). No autódromo e na rodovia o peso ficou igual: o que se cortou pagou as placas novas. O atlas de placas cresceu, e a memória de vídeo numa partida nova no nível baixo foi de 12,4 para 14,1 MB.
- **Como:** pisos, gramado e telhados lisos do mesmo bloco viraram uma malha só; postes, balizadores e semáforos têm versão simples de longe; marcas de pneu somem na neblina.

**Bugs corrigidos na revisão:**

- Árvores dentro de casas e da arquibancada, e um poste na pista dos boxes.
- O asfalto da rua aparecia por cima de pátios e calçadas vistos de longe ou do alto.
- Partidas antigas mantinham carro exposto no lugar velho da concessionária; agora ele muda junto com o mapa.

**Conferido:** telas do menu, pausa, celular, mapa, loja, garagem, posto e oficina clicadas por um robô, no PC e no celular, sem falha nem tela presa; provas de avenida, GP e rali; arrancada; física; partida nova, da 0.15 e garagem cheia; inglês e espanhol; concessionária de dia, no fim da tarde, à noite e na chuva. Fichas dos 45 carros antigos e 3.225 malhas de 43 deles iguais às da 0.16.0 (caminhão e ônibus não entram na comparação de malhas). Não foi testado em aparelho real, só em navegador simulando as telas.

**Limite conhecido:** o Fusca e a Kombi têm 52 cv. Na areia do rali, fora da trilha e em subida, andam devagar.

## O que mudou na 0.16.0 — BMW M6, BMW X6 M, Koenigsegg Jesko e Ferrari 458 Italia

Pedido: "Adiciona mais carros bmw m6 bmw x6 koenigsegg e ferrari 458 sem mexer nos carros que já estão no jogo". Skills usadas: `create-game-assets`, `physics-tuning` e `performance-optimization`.

- **Quatro carros novos,** desenhados do zero em código, só com o nome da marca, sem logotipo. Medidas e fontes em `docs/DIMENSOES.md`. Portas, capô (ou tampa do motor), cabine, oficina e três níveis de detalhe, como os outros.
- **Onde estão:** guardados na garagem e à venda na loja. Nenhum fica parado na rua. Quem já tinha partida recebe os quatro, uma vez só. A garagem foi de 40 para 44 vagas, para o jogador não perder espaço.
- **Desempenho medido no jogo:**

| Carro | Potência | 0 a 100 | 402 m | Máxima |
|---|---|---|---|---|
| BMW M6 | 560 cv | 4,6 s | 10,6 s | 301 km/h |
| BMW X6 M | 625 cv, 4x4 | 3,7 s | 11,0 s | 287 km/h |
| Koenigsegg Jesko | 1.600 cv | 3,0 s | 7,3 s | 421 km/h |
| Ferrari 458 Italia | 570 cv | 3,4 s | 10,0 s | 320 km/h |

- **Código comum:** `HeroBody.js` e `HeroKit.js` ganharam quatro opções de ficha (`railK`, `deck.bay`, `deck.hug`, `flareTop`). Sem elas, o carro sai como antes.
- **Efeito nas corridas:** os rivais são os carros de força parecida, então os novos podem aparecer contra você. Com o GT-R no GP, entra o M6.
- **Limite conhecido, de antes:** o para-lama alargado "2" sai recortado na dianteira do Huracán e do McLaren P1. Não foi mexido, por causa da regra do pedido; `flareTop` resolve se o autor quiser.

**Carros antigos sem mudança, comprovado:** as fichas dos 41 (física, tabela de peças e desempenho) e 2.925 malhas de 39 carros, em três níveis de detalhe e com as peças da oficina, são iguais às da 0.15.1. Caminhão e ônibus ficaram fora da comparação de malhas; o arquivo que os desenha não mudou.

**Conferido:** comprar, dirigir, salvar e voltar com cada um; todos os botões da aba Visual (525 cliques) sem erro; provas de avenida com os quatro, GP com Jesko e 458, rali com o X6 M; arrancada de 402 m; os novos como rivais; partida nova, da 0.15.0 e muito antiga; garagem cheia; loja e garagem no PC e no celular deitado e em pé; inglês e espanhol; física sem suspeitos.

**Peso:** igual ao da 0.15.1 no médio nos nove lugares medidos, e não subiu no baixo. O desenho de um carro novo só é montado quando ele aparece. O código dos quatro soma 45 KB.

## O que mudou na 0.15.1 — só o carro inicial na rua, guardar e retirar

Pedido: "deixa só o meu carro inicial mesmo spawnado. Eu só vou querer os demais quando eu for na garagem tirar eles" e "coloca aquela opção de guardar carro, retirar carro". Skills usadas: `game-ui-ux`, `save-systems` e `performance-optimization`.

- **Rua:** a partida nova começa só com o GT-R. Saíram os carros parados da cidade, da fazenda, do autódromo, do dragódromo e da mansão. Os outros 17 do jogador (`GIFTS` e o Gol G4) começam guardados.
- **Ficaram, trancados, por serem cenário de lojas:** os seis da exposição da concessionária e as três viaturas da Base da Polícia. O trânsito não mudou.
- **Garagem (cidade e mansão):** aba **Retirar carro** (coleção, ficha e botão) e aba **Guardar carro** (o atual e os que estão na rua, com a distância, e "Guardar todos"). A loja virou a terceira aba. São 40 vagas.
- **Ao retirar ou comprar um carro,** aquele com que o jogador chegou é guardado sozinho (`swapCar`, em `Game.js`), para não voltar a encher a rua.
- **Carro do trânsito** que o jogador usou e largou some quando fica longe, e não volta ao carregar a partida.
- **Partida antiga** (`_clearStreet`): na primeira abertura, uma vez só, os carros do jogador que estavam na rua vão para a garagem com peças e pintura; fica o que ele dirigia.
- **Corrida pelo celular com caminhão ou ônibus:** o jogo tira da garagem o carro principal.

**Conferido:** partida nova Livre e Carreira; guardar, retirar, fechar sem escolher, encher e esvaziar a mansão pelos botões, no PC e no celular deitado e em pé; partida da 0.15.0 com 19 carros (19 depois, peças mantidas, sem repetir na segunda abertura); partida muito antiga; carro que não é do jogador na porta; garagem cheia; compra, venda, test-drive e corrida; robô de cliques em todas as telas (nenhuma presa); provas de avenida, GP e rali; salvar e continuar; inglês e espanhol; física.

**Peso,** 0.15.0 → 0.15.1, sem trânsito (chamadas de desenho / mil triângulos):

| Lugar | Baixo | Médio |
|---|---|---|
| Início, na porta da garagem | 159/196 → 142/158 | 198/228 → 175/180 |
| Centro | 143/142 → 142/138 | 176/181 → 169/165 |
| Portão da mansão | 70/67 → 68/64 | 80/87 → 78/79 |
| Anel, orla, rodovia, autódromo, dragódromo | igual | igual |

Veículos no mundo: 52 → 14. Memória de vídeo no início: 61 → 59 MB (médio) e 18 → 17 MB (baixo). O jogo baixa cerca de 9 MB, ou 5 MB compactado.

## O que mudou na 0.15.0 — bairro a oeste e Mansão da WiseTech

Pedido: "estender um pouco mais o mapa, colocar rodovia, colocar a prefeitura, hospital, praça, a rotatória", mais a "mansão da WiseTech" no desenho da foto, com estacionamento "para spawnar os carros lá". Skills usadas: `level-design`, `procedural-gen` e `performance-optimization`.

**Onde fica:** a oeste do Anel, em um terreno que estava vazio. O limite do mapa (1.300 m) não mudou.

- **Ruas:** rotatória com obelisco, Rodovia do Poente (volta pelo oeste e desce até a orla), avenida da praça e rua da mansão. Todas entram no GPS e no mapa.
- **Prédios:** Prefeitura, Hospital com heliponto e marquise, Praça Central com coreto, e oito casas simples.
- **Mansão da WiseTech:** muro, portão aberto, caminho central com rotatória, casa comprida de telha no fundo, pergolados, garagem à esquerda e poucas árvores. As referências "Guris da WiseTech" e "Guris da FBN" ficam **só ali**, como o autor pediu.
- **Estacionamento da mansão:** oito vagas. O ponto de garagem abre a mesma coleção da cidade, com "Encher as vagas", "Deixar em uma vaga" e "Guardar todos". Carro retirado ali nasce ali. Os carros nas vagas ficam salvos na partida.
- **Sem trânsito** no bairro novo.

**Otimização.** O bairro usa duas malhas próprias mais as do chão, e nenhuma textura nova. Os postes do mapa inteiro passaram a ser agrupados em setores de 320 m (antes 190), e as faixas pintadas das regiões somem depois de 260 m. Chamadas de desenho / mil triângulos, 0.14.6 → 0.15.0, sem trânsito:

| Lugar | Baixo | Médio |
|---|---|---|
| Centro | 147/131 → 143/142 | 180/168 → 176/181 |
| Anel, lado oeste | 100/67 → 108/91 | 153/100 → 159/125 |
| Autódromo | 100/84 → 95/85 | 137/108 → 128/109 |
| Dragódromo | 91/62 → 85/65 | 124/82 → 109/83 |
| Portão da mansão (antes vazio) | 53/48 → 70/67 | 62/57 → 80/87 |

**Conferido:** rota do GPS dirigida até a mansão, o hospital, a prefeitura e a rodovia sem nenhuma batida; vagas enchidas, esvaziadas, salvas e reabertas; partida antiga; PC e celular nas duas posições; os rivais de três provas antigas (avenida, autódromo, rali) fazem exatamente os mesmos tempos. Não foi testado em aparelhos reais.

**Código:** `src/world/West.js` (medidas, ruas, luzes, pontos), `src/world/WestMeshes.js` (desenho) e `LOT` (vagas). As placas do jogo ocupam todos os espaços do atlas: a próxima placa nova pede aumentar o atlas em `TextureFactory.signAtlas`. `L.glows` são luzes de fachada sem poste.

## O que mudou na 0.14.6 — Deserto das Dunas

Pedido: "uma melhoria básica, não precisa deixar muito grande". O tamanho do deserto e o traçado da Rota das Dunas não mudaram.

- **Luz:** postes baixos de luz quente a cada 45 m, alternando o lado. Antes a rota inteira era escura.
- **Caminho:** estacas listradas de vermelho no lado de fora das curvas e um pórtico na largada do Rali das Dunas.
- **Paisagem:** oásis com água rasa e palmeiras, um arco de pedra por cima da pista, quatro blocos de rocha no horizonte e três barracas perto da entrada.
- **Limpeza:** saíram as 28 árvores de campo que nasciam no meio da areia.
- **Peso:** de 1 a 11 chamadas de desenho a mais, medidas em cinco lugares. As pedras novas usam a mesma malha das antigas.

**Conferido:** os rivais do rali fazem os mesmos tempos e saem da pista o mesmo tanto que antes (dois sorteios); rali até o fim com o jogador; fotos de dia e de noite. O código fica em `desert()`, em `src/world/Regions.js`.

## O que mudou na 0.14.5 — autódromo

Pedido: "deixar mais iluminado, colocar uma reta e algumas curvas a mais". Skills usadas: `level-design` (ritmo entre retas e curvas, luz como guia), `game-ai` e `performance-optimization`.

**Traçado** (`src/world/Regions.js`): 3.704 m, contra 2.527 m. A reta dos boxes passou de cerca de 430 para 575 m. Retas novas: a do norte (335 m), a do leste (270 m) e a do meio (175 m). Curvas novas: um grampo com arquibancada, dois esses e uma ferradura. Boxes, largada, acesso, posto e pátio de drift estão onde estavam. O traçado foi desenhado com retas e arcos de raio fixo (menor raio da parte nova: cerca de 35 m), por isso as curvas são regulares.

**Luz:** postes em toda a volta, a 8 m da beira para não virarem armadilha, e torres de luz fraca nas freadas, na reta dos boxes e nos cantos do pátio de drift. Antes 91% da pista não recebia luz nenhuma de poste; agora é 0%. A média continua abaixo da do dragódromo (1,06 contra 1,73).

**Também:** placas de 150, 100 e 50 m antes das seis freadas que vêm depois de reta; arquibancadas na reta do norte, no grampo e na reta final.

**Provas:**
- GP WiseTech com duas voltas em vez de três: a volta é 47% maior, e assim a prova dura o mesmo (por volta de 4 minutos) e o prêmio não muda. O recorde do traçado antigo sai da lista, porque não dá para comparar; ele fica guardado no salvamento como `gpAntigo`.
- Endurance: o aviso de combustível e a parada dos rivais agora consideram o tamanho da volta. Com a pista maior, os rivais passavam da entrada dos boxes sem combustível para mais uma volta.

**Desempenho:** haste e braço dos postes viraram uma malha só. Chamadas de desenho, qualidade média, antes → agora: Centro 182 → 171, avenida 154 → 143, dragódromo 141 → 134, Anel 184 → 183; no autódromo sobe, porque ele não tinha luz: reta dos boxes 96 → 109, grampo 79 → 103, pátio de drift 140 → 146.

**Conferido:** rivais sozinhos na pista, três sorteios: fora do asfalto 0,2, 1,2 e 1,2 s por km (na antiga, 1,0, 1,2 e 1,2). GP até o fim com Huracán (238 s), GT-R (259 s) e Uno Turbo (304 s); Endurance 6 Horas com parada do jogador e uma parada de cada um dos sete rivais; Circuito do Centro, Rali das Dunas e Arena de Drift até o fim. Não testado em aparelhos reais.

## O que mudou na 0.14.4 — controles

**Na tela do celular e do tablet** (`src/interface/TouchControls.js`):
- Acelerador e freio têm formato de pedal e curso: tocar pisa fundo, como antes; descer o dedo alivia (o pedal mostra quanto está pisado).
- Um dedo faz tudo sem sair da tela: para o lado troca acelerador e freio; do acelerador para cima usa o nitro com o pé embaixo; do freio para cima puxa o freio de mão.
- Marcha: botões maiores, com a marcha atual entre eles; o de subir acende na hora certa de trocar.
- Launch: o botão diz o que fazer (Launch, Acelere, Solte, Espere) e fica aceso enquanto o carro está armado.
- Todos os botões têm 44 px ou mais, até em tela de 568 × 320. Antes, buzina e faróis ficavam com 38 px.

**No teclado** (`Input._foot`): a tecla entra em 45% e chega ao fundo em 0,14 s; um toque rápido vira meio pedal. Parado, no grid, no launch e no modo Arrancada continua instantâneo. Dá para voltar ao jeito antigo em Configurações › Controles › Pedais no teclado.

**Nos dois:**
- Redução pedida cedo demais, no meio da freada, fica guardada por até 0,8 s (até três) e entra quando o giro permite, em vez de ser recusada.
- Quem freia até parar com câmbio automático fica parado 0,35 s antes de a ré entrar.
- Launch control: aviso na tela com o que falta fazer e, depois da saída, o tempo real de 0 a 100 km/h.
- Freio de mão: som da alavanca e vibração curta. A força não mudou: ela já dosava pelo tempo do toque (o GT-R sai de lado 4°, 12° e 38° com 0,12, 0,25 e 0,6 s).

**Conferido:** `test:physics` com todos os carros igual à 0.14.3; mesmos tempos no dragódromo (GT-R 10,450 s; Uno Turbo 15,046 s); GP e Circuito do Centro até o fim; oito tamanhos de tela sem botão sobreposto nem cobrindo o painel.

## O que mudou na 0.14.3 — "Aurora" virou WiseTech

O autor pediu o nome **Autódromo da WiseTech** e liberou a troca dos outros nomes "Aurora".

| Antes | Agora |
|---|---|
| Nova Aurora (a cidade) | Cidade WiseTech |
| Autódromo e Dragódromo Nova Aurora | Autódromo e Dragódromo da WiseTech |
| Aurora Motors, Posto Aurora, Aurora Modas, Banco Aurora, Arena Aurora | WiseTech Motors, Posto WiseTech, WiseTech Modas, Banco WiseTech, Arena WiseTech |
| Avenida Aurora, Praia da Aurora, Porto de Nova Aurora | Avenida WiseTech, Praia WiseTech, Porto WiseTech |
| Aurora FM, TransAurora | WiseTech FM, WiseTech Logística |
| Aurora Sedã 2.0 e Aurora Presidente V6 | WiseTech Sedã 2.0 e WiseTech Presidente V6 |

A faixa azul da placa dos carros traz "BRASIL". Os textos estão nas três línguas. Os ids internos (`aurora`, `presidente` e outros) não mudaram, então as partidas salvas abrem normalmente, e o extrato antigo aparece com os nomes novos.
**Corrigido junto:** os postes das placas de entrada (autódromo, dragódromo, serra, deserto, aeroporto) cobriam a primeira e a última letra.

## O que mudou na 0.14.2 — assinatura do autor no jogo

Referências ao desenvolvedor, Luan, em parceria com a WiseTech. Só os nomes, sem logotipo.

- **Pista de arrancada:** outdoor depois da arquibancada, de frente para quem acelera; faixa na torre, de frente para o pátio; placa embaixo do letreiro de entrada.
- **Oficinas:** dois pôsteres na fachada das sete oficinas, entre as portas de aço, e dentro, na parede do fundo, com uma placa embaixo do letreiro.
- **Tela inicial e Créditos:** uma linha com os nomes.

Os desenhos ficam em `src/world/signArt.js` e moram na mesma textura das placas (que cresceu de 1024×2048 para 1024×2560), sem material novo. Custo medido: 2 chamadas a mais na pista de arrancada, nenhuma nas oficinas da cidade. Sobraram seis espaços para placas novas (`EXTRA` em `TextureFactory.js`; um já usado).

## O que mudou na 0.14.1 — nome novo e tela inicial organizada

**Nome:** o jogo passou a se chamar **Brasil Racing World** (tela inicial, carregamento, título da página, README).

**Tela inicial**, em três níveis em vez de seis botões iguais:

- **Continuar**, grande e amarelo, com o resumo da partida salva (modo, carro e dinheiro). Sem partida salva, o botão grande é **Novo jogo** e "Continuar" não aparece.
- **Novo jogo, Corrida rápida e Exposição de carros**, com ícone e uma linha de explicação.
- **Configurações e Créditos**, menores, lado a lado.

O fundo começa no carro principal parado na avenida, sempre fora dos botões: à direita na tela deitada, em cima na tela em pé (`_menuCar` e `_menuCamera` em `Game.js`). Todos os botões têm 44 px ou mais de altura; antes, no celular deitado, tinham 34 px e em tela pequena "Créditos" ficava escondido. Os comandos (`data-act`) são os mesmos de antes.
**Peso:** o cenário do menu ficou com menos chamadas no Alto (374 → 232) e quase igual no celular (112 → 109). O tempo para abrir a partida não aumentou.
**Texto corrigido:** o diálogo "Novo jogo" falava em três carros; a garagem começa com mais.

## O que mudou na 0.14 — nove carros de verdade e minimapa menor

Pedido do autor: trocar oito carros da lista por modelos reais e incluir o Dodge Charger 1970, sem mexer no que já está feito. No caminho, pediu para diminuir o círculo do mapa.

| Saiu | Entrou | id | Preço antes → agora |
|---|---|---|---|
| Pópi 1.0 | VW Gol G4 1.0 | `popi` | 62.000 (igual) |
| Pópi Turbo R | Fiat Uno Turbo i.e. | `popit` | 148.000 → 98.000 |
| Praiana | VW Jetta GLI | `praiana` | 74.000 → 189.000 |
| Serra 4x4 | Dodge Ram 3500 | `serra` | 215.000 → 485.000 |
| Faísca GT | Nissan Skyline GT-R R34 | `faisca` | 520.000 → 720.000 |
| Kaze Rotor 7 | Mazda RX-7 (FD) | `rotor` | 278.000 → 345.000 |
| Kaze Rally S | Subaru BRZ | `rally` | 235.000 → 259.000 |
| Kaze K15 | BMW M4 Competition (G82) | `kazek` | 189.000 → 890.000 |
| nenhum | Dodge Charger R/T 1970 | `charger` | 640.000 |

**Os ids antigos ficaram de propósito:** quem já tinha um desses carros abre a partida com o novo no lugar, com as mesmas peças e a mesma cor. O Kaze RS é outro carro e continua no jogo.

**Desenho.** Os nove são feitos em código (`src/vehicles/hero/<nome>.js`), com porta, capô, motor e interior, nos três níveis de detalhe. O que os carros de rua têm em comum (faróis, lanternas, frisos, limpadores) fica em `hero/Street.js`; a caçamba da Ram, em `hero/Bed.js`. Medidas e fontes em `docs/DIMENSOES.md`. Levam o nome real, sem logotipo.
**Charger:** quem já tem partida salva recebe um na garagem, uma vez só.
**Junto com a troca:** a picape da base da polícia agora é a Ram; o Jetta foi para o grupo Sedãs; a prova de terra usa Ram, Gol G4 e Uno entre os rivais.

**Minimapa** 22% menor em todos os aparelhos (PC 190 → 148 px, celular 108 → 86, tablet 158 → 124, celular pequeno 86 → 70). O tamanho é a variável `--mm` em `styles.css`; a placa do limite, o relógio e a placa do bairro se ajeitam por ela. A área mostrada e o tamanho dos símbolos na tela não mudaram.

**O que não mudou.** Os outros 30 carros têm malhas idênticas às da 0.13.0 (2.250 montagens comparadas). Cidade, pistas, postes e regras não foram tocados.

**Peso** (chamadas / mil triângulos, com trânsito, 0.13.0 → 0.14.0):

| Lugar | Baixo | Médio | Alto |
|---|---|---|---|
| Início | 172/166 → 173/179 | 218/197 → 218/209 | 494/662 → 495/722 |
| Centro | 161/132 → 161/132 | 232/165 → 232/165 | 468/432 → 469/441 |
| Oeste | 161/123 → 161/121 | 220/148 → 220/148 | 420/384 → 420/383 |

O aumento aparece só com um dos carros novos bem perto. Para não engasgar, a versão média dos que circulam é montada nas folgas, antes de aparecerem (`prepareMid` em `TrafficManager.js`).

**Conferido:** fotos dos nove carros nos três níveis, de dia e de noite; portas e capôs abertos; 1.740 montagens com peças sem erro; 1.180 cliques na aba Visual; compra, direção, salvar e voltar; partida da 0.13.0 com os oito carros antigos; prova de terra, de rua e arrancada; menus, inglês e espanhol; HUD em oito telas.

**Limites conhecidos:** o RX-7 roda com os faróis escamoteáveis fechados e a luz sai das lentes dos cantos; a Ram tem rodado traseiro simples e faz 0 a 100 em 7,8 s (a ficha brasileira diz 11 s); a bitola do Charger e a altura do Uno são estimadas. Nada foi testado em aparelho real, só em navegador simulado.

## O que mudou na 0.13 — oficina organizada, postes e posto da arrancada

Pedido do autor: organizar as opções da oficina, colocar postes onde falta e um posto perto da pista de arrancada, sem mexer no que funciona.

**Oficina.** Cada peça é uma linha com o nome e o que está no carro; as opções abrem ao tocar, uma peça por vez.
- Abas na ordem de uso: Desempenho, Motores (era Motor), Acerto, Visual, Pintura, Reparo, Ficha.
- Desempenho em cinco grupos: Motor, Turbo e nitro, Transmissão, Freios e pneus, Suspensão e peso. A loja do celular segue com os três grupos dela.
- Pintura em cinco grupos: Cor, Desenho, Rodas e freios, Interior e neon, Placa e nome.
- Um ponto amarelo marca a aba e o grupo onde há algo em prévia, ainda não comprado.
- Nenhuma opção saiu: todos os botões e campos da 0.12.9 continuam, conferidos um a um em seis carros. A tela de Motor tinha 2.458 px de altura e agora tem 970.
- Código em `src/interface/PartList.js`.

**Postes.** 231 novos (1.424 → 1.655), em `src/world/StreetLamps.js`, com a mesma força dos antigos.
- As dez ligações entre a cidade e o Anel não tinham nenhum e estavam 97 a 100% escuras: agora 0%.
- O meio dos cruzamentos, o lado de fora das ruas da borda, a Alameda dos Boxes e a Estrada do Deserto.
- Escuros de propósito, fora do pedido: circuito do autódromo (iluminado na 0.14.5), dunas (iluminadas na 0.14.6), serra e pista de pouso.

**Posto do Dragódromo.** Na Estrada do Dragódromo, colado ao pátio da arrancada: duas ilhas de bombas, cobertura, loja e totem. Aparece no mapa, no GPS, e o guincho leva até ele.

**O que não mudou.** Prédios, árvores, placas, radares, vagas e postes antigos ficaram idênticos (comparados item a item com a 0.12.9). O piso do posto entra em `PADS` com `late: true`, para não mudar o sorteio de árvores, capim e marcas de pneu.

**Peso** (chamadas / mil triângulos, 0.12.9 → 0.13.0, sem trânsito):

| Lugar | Baixo | Médio | Alto |
|---|---|---|---|
| Início | 172/164 → 172/166 | 216/191 → 216/194 | 493/659 → 493/663 |
| Centro | 161/130 → 161/132 | 229/160 → 232/165 | 455/402 → 455/408 |
| Anel | 101/57 → 101/59 | 147/81 → 148/84 | 301/261 → 303/265 |
| Dragódromo | 75/44 → 82/47 | 83/50 → 90/53 | 188/192 → 199/197 |

## O que mudou na 0.12 — oficina, garagem e carros novos

Pedido do autor em 30/12/2026: mais tunagem, motores e câmbios; concessionária na garagem; McLaren P1, Porsche 911 GT3 RS, Bugatti Super Sport e um carro de arrancada; peças de rali e mais body kits; pista de arrancada maior, mais clara e com estacionamento; tirar adesivos e moto. **Tudo sem mexer no que já está pronto.** Cada parte sai em uma versão, na ordem abaixo.

| Versão | Parte | Situação |
| --- | --- | --- |
| 0.12.0 | Motores, câmbios, quadriturbo, loja na garagem, pinturas; saem adesivos e moto | pronta, em teste pelo autor |
| 0.12.1 | Body kits, para-choques, saias, escapamentos, aerofólios e rali | pronta, em teste pelo autor |
| 0.12.2 | Pista de arrancada: alongar, iluminar, estacionamento, prova de 804 m | pronta, em teste pelo autor |
| 0.12.3 | Porsche 911 GT3 RS | pronta, em teste pelo autor |
| 0.12.4 | McLaren P1 | pronta, em teste pelo autor |
| 0.12.5 | Bugatti Chiron Super Sport | pronta, em teste pelo autor |
| 0.12.6 | Bisão Arrancada, o carro de arrancada | pronta, em teste pelo autor |
| 0.12.7 | Mercedes-AMG GT3 | pronta, em teste pelo autor |
| 0.12.8 | Mercedes-AMG One e acertos no P1 e no Chiron | pronta, em teste pelo autor |
| 0.12.9 | Aberturas do capô inteiras nos gráficos médios | pronta, em teste pelo autor |
| 0.15 em diante | Carros de arquivo (GT40, BMW M8, BMW M5, Supra e Challenger) | aguardam o autor baixar os modelos |

### 0.12.9

**Correção:** nos gráficos médios, a pintura atravessava as aberturas do capô do AMG GT3, do AMG One, do 911 GT3 RS e do P1. A abertura era apoiada na forma exata do carro, e a chapa desse nível de detalhe é mais simples; agora ela se apoia na chapa do próprio nível (`coarse` em `hero/Aero.js`). O nível alto não mudou.
**Conferido:** 771 montagens da oficina nos quatro carros sem erro de desenho; 600 malhas de outros oito carros iguais às da versão anterior; fotos dos quatro capôs no nível médio.

### 0.12.8

**Mercedes-AMG One** (`hero/amgone.js`), hipercarro híbrido de motor central, desenhado do zero em curvas.
**O que tem de próprio:** boca larga com lâmina atravessada, faróis finos, saídas de ar no capô e sobre as rodas, cintura estreita, entrada de ar grande antes da roda traseira, tomada de ar no teto, barbatana do teto à cauda, asa de dois estágios, três losangos de luz de cada lado, escape grande no centro com dois menores embaixo e difusor.
**Como anda:** V6 1.6 turbo e quatro motores elétricos somando 1.063 cv, tração nas quatro, 7 marchas, giro até 11 mil. Máxima de 346 km/h na física do jogo. O 0 a 100 dá 2,4 s; o real faz em 2,9 s.
**Onde está:** guardado na garagem (partida nova e partida antiga, uma vez só) e na concessionária, em Superesportivos.

**Correção em carros já publicados (P1 e Chiron):** a borda pintada do arco da roda da frente passava por cima do capô e a ponta do painel interno saía para fora, na base do para-brisa. A forma dos carros não mudou. A correção vale só para as fichas com `archTop` e `dashIn`.

**Conferido:** 192 montagens da oficina sem erro de desenho; robô da aba Visual; loja, garagem, oficina e menu principal sem travar; comprar, dirigir, salvar e voltar; provas de 402 m (9,41 s) e 804 m (14,48 s); física (0 suspeitos); celular deitado. 675 malhas de nove carros iguais às da versão anterior.
**Não testado:** aparelhos reais.

### 0.12.7

**Mercedes-AMG GT3** (`hero/amggt3.js`), carro de corrida da categoria GT3, desenhado do zero em curvas.
**O que tem de próprio:** grade de quinze barras verticais que avança no alto, abertura central no capô (que abre junto com ele), guelras sobre as quatro rodas, saída de ar grande atrás da roda da frente, duas aletas em cada canto, lâmina de fibra embaixo, gaiola de fábrica, tomada de ar no teto, traseira vazada, difusor e asa pendurada em dois braços.
**Como anda:** V8 6.2 aspirado de 550 cv, tração traseira, sequencial de 6 marchas, 1.285 kg. 0 a 100 em 3,2 s, 0 a 200 em 9,2 s, máxima de 279 km/h. É dos que mais grudam: a pressão da asa cresce com a velocidade.
**Onde está:** guardado na garagem (partida nova e partida antiga, uma vez só) e na concessionária, em Superesportivos. Marca nova na loja: Mercedes-AMG, sem logotipo.

**Conferido:** 195 montagens da oficina sem erro de desenho; robô da aba Visual; loja, garagem, oficina e menu principal sem travar; comprar, dirigir, salvar e voltar; provas de 402 m (9,63 s) e 804 m (15,57 s); física (0 suspeitos); celular deitado. Carros já prontos com as mesmas malhas da versão anterior.
**Não testado:** aparelhos reais.

### 0.12.6

**Bisão Arrancada** (`hero/dragster.js`), carro de arrancada com marca do próprio jogo, sem modelo real por trás. Segue o estilo da categoria Pro Mod: cupê de portas, teto baixo, compressor saindo do capô, oito descargas nos para-lamas, roda dianteira fina, slick traseiro de quase 90 cm de altura, chapa de apoio e barras antiempino.
**Como anda:** V8 8.6 com compressor, 3.000 cv, tração traseira, 5 marchas, 1.225 kg. No dragódromo: 201 m em 3,84 s, 402 m em 5,99 s a 363 km/h e 804 m em 9,70 s a 411 km/h. É o mais rápido do jogo em linha reta e, de propósito, o pior de curva entre os fortes (`side` na ficha).
**Paraquedas de verdade** (`Chute.js`): freando forte acima de 160 km/h ele abre, segura o carro e solta sozinho abaixo de 45 km/h ou ao acelerar. De 298 km/h a zero: 155 m com ele, 182 m sem.
**Novo no desenho dos carros, sem efeito nos outros:** caixa de roda traseira com tamanho próprio (`rearArch`), roda traseira recuada, gaiola de fábrica e descarga própria.
**Onde está:** guardado na garagem (partida nova e partida antiga, uma vez só) e na concessionária, em Muscle.

**Conferido:** 195 montagens da oficina sem erro de desenho; robô da aba Visual; loja, garagem, oficina, menu principal e pausa sem travar; comprar, dirigir, salvar e voltar; provas de 402 e 804 m; física (0 suspeitos); celular deitado. Dezessete carros já prontos com as mesmas malhas da versão anterior.
**Não testado:** aparelhos reais.

### 0.12.5

**Bugatti Chiron Super Sport** (`hero/chiron.js`), desenhado do zero em curvas. O pedido dizia "Bugatti Super Sport"; foi feito o Chiron Super Sport, o de cauda longa.
**O que tem de próprio:** grade em ferradura, farol de quatro blocos, nove furos em cima de cada para-lama, linha em C de alumínio que contorna janela e porta e vira a entrada do motor, espinha central do capô à tampa, fio de luz de ponta a ponta atrás, dois escapes empilhados de cada lado, difusor e asa em dois braços.
**Como anda:** W16 8.0 com quatro turbos, 1.600 cv, tração integral, 7 marchas. 0 a 100 em 2,3 s (real: 2,4), 0 a 200 em 5,2 s (real: 5,8), máxima de 435 km/h (real: 440). O som usa a voz de W16 que já existia na oficina.
**Onde está:** guardado na garagem (partida nova e partida antiga, uma vez só) e na concessionária, em Superesportivos. Marca nova na loja: Bugatti.

**Conferido:** 192 montagens da oficina sem erro de desenho; robô da aba Visual; loja, garagem e oficina sem travar; comprar, dirigir, salvar e voltar; provas de 402 e 804 m; física (0 suspeitos); celular deitado. Carros já prontos com as mesmas malhas da versão anterior.
**Não testado:** aparelhos reais.

### 0.12.4

**McLaren P1** (`hero/p1.js`), desenhado do zero em curvas com as medidas reais.
**O que tem de próprio:** cabine em gota com teto preto e tomada de ar em cima, duas saídas de ar grandes no capô, farol em gota com a curva de luz, entradas de ar embaixo do farol cortadas por uma lâmina da cor do carro, porta escavada que vira a entrada do motor, traseira toda em tela contornada por um fio de luz, escape único no meio, difusor alto e asa em dois braços.
**Como anda:** V8 3.8 biturbo e motor elétrico somados, 916 cv, tração traseira, 7 marchas. 0 a 100 em 3,1 s (real: 2,8), 0 a 200 em 7,1 s (real: 6,8), 402 m em 8,58 s no modo Arrancada, máxima de 345 km/h (real: 350, limitada). A força do motor elétrico está somada à do V8; não há bateria para carregar nem modo só elétrico.
**Onde está:** guardado na garagem (partida nova e partida antiga, uma vez só) e na concessionária, em Superesportivos. Marca nova na loja: McLaren.

**Conferido:** 192 montagens da oficina sem erro de desenho; robô da aba Visual (131 cliques); loja, garagem e oficina sem travar; comprar, dirigir, salvar e voltar; provas de 402 e 804 m; física (0 suspeitos); celular deitado. Cinco carros já prontos com as mesmas 375 malhas da versão anterior.
**Não testado:** aparelhos reais.

### 0.12.3

**Porsche 911 GT3 RS** (`hero/gt3rs.js`), feito em código com as medidas reais da geração 992. Parte das curvas do 911 Carrera, que continua igual, com para-lamas mais largos e a carroceria mais baixa.
**O que tem de próprio:** boca única do radiador, entradas de freio, duas saídas de ar no capô, guelras em cima das quatro rodas, saída atrás da roda da frente, entrada nas ancas, aletas no teto, asa de dois elementos presa por cima e mais alta que o teto, escape central, difusor com aletas e rodas de porca central com a traseira maior.
**Como anda:** 4.0 aspirado de 525 cv até 9.000 rpm, tração traseira, 7 marchas. 0 a 100 em 3,3 s (real: 3,2), 402 m em 10,36 s no modo Arrancada, máxima de 290 km/h (real: 296). A pressão da asa é a segunda maior do jogo, então ele gruda mais quanto mais rápido vai.
**Onde está:** guardado na garagem, para partida nova e para quem já tem partida salva (chega uma vez só), e na concessionária, em Superesportivos.
**Peças reaproveitáveis:** `hero/Aero.js` guarda asa presa por cima, saídas de ar, guelras, aletas e difusor para os próximos carros.

**Conferido:** 192 montagens da oficina sem erro de desenho; robô da aba Visual (131 cliques); loja, garagem e oficina sem travar; comprar, dirigir, salvar e voltar; provas de 402 e 804 m; física (0 suspeitos); celular deitado. GT-R, 911 Carrera e Huracán com as mesmas 225 malhas da versão anterior. Peso do desenho da cidade igual nos sete pontos medidos, em Média e em Baixa.
**Não testado:** aparelhos reais.

### 0.12.2

**Pista mais longa.** Da linha de largada até a parede de pneus eram 994 m; agora são 1.420 m: 830 m de asfalto preparado, 510 m de frenagem e 80 m de areia. Largada, arquibancadas, torre, semáforo e oficina ficaram onde estavam. Retorno mais comprido, com uma segunda passagem no fim.
**O mapa acabava antes.** O terreno ia até 1.300 m a leste. Só na altura do dragódromo ele agora segue até 1.700 m (`EAST` em `world/Regions.js`), com mapa e minimapa acompanhando. O resto da borda é o mesmo.
**Luz.** Eram 9 postes de um lado só. Agora são 47 dos dois lados, intercalados, e 8 torres de refletores na largada, na chegada dos 402 m e na dos 804 m. Tudo entra no mapa de luz já pronto (canal que sobrava na textura), sem luz nova em tempo real e sem brilho no ar.
**Estacionamento.** Pátio asfaltado colado ao dos carros, 152 vagas pintadas em 4 fileiras, 5 postes, placa e 8 carros parados, que dá para pegar. Quem já tem partida salva recebe os carros uma vez.
**Prova nova: Dragódromo 804 m** (meia milha), com parciais de 18, 201, 402 e 804 m e segundo par de painéis de tempo. São 18 provas.

| Carro, modo Arrancada | 201 m | 402 m | 804 m |
| --- | --- | --- | --- |
| Nissan GT-R | 6,728 s | 10,450 s | 16,558 s, 256 km/h |
| Pópi Turbo R | 8,801 s | 13,573 s | 21,515 s, 196 km/h |
| Vórtice Zero | 4,701 s | 7,272 s | 11,511 s, 368 km/h |

**Conferido:** tempos de 201 e 402 m do GT-R e do Pópi iguais aos da versão anterior, no milésimo; pé embaixo até o fim da pista (para nos pneus); bordas do terreno novo; mapa no PC e no celular; partida salva; menus; física (0 suspeitos). Peso do desenho igual ao da 0.12.0 nos sete pontos medidos, em Média e em Baixa.
**Não testado:** aparelhos reais.

### 0.12.1

**Aba Visual em seções:** Kits prontos, Carroceria, Asa e escape, Rali, Rodas, Luzes e vidros. Só aparece o que serve no carro.
**Peças novas:** 5 para-choques dianteiros, 4 traseiros, 5 saias laterais, 3 alargadores de para-lama, 6 aerofólios e 5 ponteiras de escapamento. As antigas continuam iguais, com os mesmos números na partida salva. Desenho em `vehicles/BodyKit.js`, dados em `vehicles/KitData.js`.
**Kits prontos (7):** Rua, Pista, GT, Ataque, Drift, Rali e Arrancada. O kit entra inteiro na prévia; dá para tirar qualquer peça antes de pagar. Um kit que quase não serve no carro não aparece.
**As peças mexem no carro:** para-choque, saia e asa somam pressão do ar e tiram velocidade final (GT-R: 311 km/h original, 296 com o kit Ataque).
**Rali:** faróis auxiliares (alcance maior no farol alto), para-barros (menos sujeira), tomada de ar no teto (motor mais frio no calor), protetor de cárter (menos dano por baixo, 8 kg), pneu de cascalho, câmbio de rali de 6 marchas e freio de mão hidráulico. Na terra, 0 a 100 do Popi T: 12,2 s com pneu de rua, 8,9 s com o de cascalho.
**Corrigido:** triângulo preto na caçamba da picape com para-lama largo; para-choque quebrado no Zero; faixa preta em cima do carro no celular em pé ao escolher uma peça (já estava na 0.12.0).

**Conferido:** 2.400 malhas (todos os carros com as peças antigas) comparadas com a 0.12.0, iguais fora as duas correções acima; 5.600 montagens com as peças novas sem ponto quebrado; compra de kit na carreira com o valor certo, sem dinheiro, salvar e reabrir; robô que aperta todas as opções da aba Visual em 9 carros, no PC e no celular; física; provas de rali e Centro; inglês e espanhol.
**Não testado:** aparelhos reais.

### 0.12.0

**Motores.** A troca de motor virou famílias: 4 em linha, 6 em linha (1JZ e 2JZ), V6, V8, V10, V12, W16, elétrico e rotativo, 25 ao todo. Elétrico troca o tanque por bateria e esconde as peças de combustão. A bancada ganhou os blocos W16, 1JZ e 2JZ. O W16 tem voz própria.
**Pressão.** Turbo, biturbo, supercharger e agora quadriturbo.
**Câmbios.** Arrancada de 3 marchas, manual de 5 e 6, corrida de 7, dupla embreagem de 7, automático de 8 e 10.
**Garagem.** A concessionária abre de dentro da garagem pessoal: o carro comprado fica guardado nela, o vendido sai dela.
**Pintura.** 15 desenhos calculados pela posição na lataria, sem textura: não cortam nem serrilham em carro nenhum. Cada um tem cor, posição, largura e material (igual, fosco, brilhante, fibra). Cinco acabamentos novos e 34 cores prontas. Os rivais das corridas usam os mesmos desenhos.
**Adesivos e plotagem saíram** a pedido do autor, para o futuro. O defeito: o desenho trocava de lado conforme a curva da lataria e aparecia cortado. O código está guardado atrás de `DECALS = false` em `vehicles/Tuning.js`, e os adesivos de partidas antigas continuam salvos, sem aparecer.
**Moto saiu** da loja, das ruas, do trânsito e das vagas. Quem tinha uma recebe o valor de volta ao abrir a partida (`dropRetired` em `economy/Dealership.js`).

**Conferido:** os 34 veículos sem peça e com as peças antigas têm a mesma ficha da 0.11 (zero diferenças); troca por todas as famílias de motor e volta ao original; W16 quadriturbo montado na bancada (2.245 cv), instalado e salvo; loja da garagem no PC e no celular; partida antiga com adesivos e com moto (dirigindo, na rua e na garagem); robô que aperta todos os botões; provas do Anel, Centro, serra, 201 m e 402 m; inglês e espanhol.
**Não testado:** aparelhos reais.

## O que mudou na 0.11 — oficinas, polícia e radares

Pedido do autor em 29/12/2026: mais oficinas pela cidade, uma no dragódromo, uma base da polícia e radares de velocidade.

**Oficinas (agora sete).** Entraram cinco: Centro, Centro Norte (na divisa com o Jardim das Palmeiras), Vila Esperança, Distrito Industrial e dragódromo. Todas abrem a mesma Oficina do Jorge, com as mesmas funções. Cada quarteirão da cidade que recebeu uma oficina perdeu os prédios que tinha.

**Base da Polícia.** Na Av. Brasil Novo, a mesma da garagem inicial, um quarteirão a oeste: prédio com faixa azul, torre de rádio, pátio sem mureta e três viaturas (o Aurora e o Serra do jogo com pintura própria; nenhum carro vindo de arquivo foi pintado). As viaturas não podem ser dirigidas e não saem da base. No balcão o jogador vê e paga as multas.

**Radares (17).** Limite de 60 nas ruas, 80 na Av. do Porto, Beira-Mar, Serra Azul, estrada da serra e do aeroporto, e 110 no Anel. Placa de limite antes de cada um, nos dois sentidos.
- Perdoa até 7 km/h acima. O mesmo radar só volta a valer 45 s depois.
- Multa: R$ 90 (até 20% acima), R$ 160 (até 50%) e R$ 320 (mais que isso). Na base, 40% de desconto. Com mais de cinco em aberto, a mais antiga é cobrada sozinha pelo valor cheio.
- Só multa no modo Carreira. No Livre, na corrida rápida e no test-drive apenas avisa. Em corrida não vale. Autódromo e dragódromo não têm radar.
- Aviso do limite no canto do minimapa quando há um radar à frente; fica vermelho e cresce acima do limite. Radares aparecem no minimapa e no mapa grande.
- Configurações → Mundo → Radares de velocidade: Com multa, Só avisam, Sem.

**Onde está no código.** `world/CityServices.js` (lugares, só dados), `world/SpeedCameraMeshes.js` (placas e lampejo), `traffic/SpeedTrap.js` (detecção), `economy/Fines.js` (multas) e `interface/PoliceUI.js` (balcão). Para mudar um radar de lugar ou o limite, edite a lista `RADARS`.

**O resto da cidade não mudou.** Uma comparação automática com a 0.10.4 confere cada prédio, árvore, placa, vaga e colisor: fora dos cinco quarteirões usados, zero diferenças. O estilo de cada prédio depende da posição na lista, por isso esses quarteirões guardam os lugares antigos (`SERVICE_BLOCKS`).

**Corrigido junto:** o letreiro roxo das oficinas ficava no mesmo plano da porta do meio e aparecia cortado (defeito antigo).

**Desempenho, contra a 0.10.4** (mesmos pontos, qualidade Média, sem placa de vídeo):

| Lugar | Chamadas de desenho | Mil triângulos |
| --- | --- | --- |
| Início | 218 → 214 | 196 → 189 |
| Base da Polícia | 173 → 191 | 136 → 156 |
| Centro, em frente à oficina nova | 182 → 229 | 153 → 160 |
| Anel | 144 → 147 | 80 → 81 |
| Dragódromo | 81 → 83 | 46 → 48 |

O aumento no Centro vem da vista que se abriu: os prédios que tapavam as ruas de trás saíram. O tempo por quadro não subiu em nenhum ponto. Os detalhes de postos e oficinas viraram um lote por lugar; antes eram um só, desenhado no mapa inteiro.

**Testado:** os 17 radares nos dois sentidos, acima e abaixo do limite (68 passagens); chegar dirigindo a cada lugar novo; pagar uma e todas; salvar e carregar; partida antiga com o carro onde hoje é a base (vai para a rua); PC, celular e tablet simulados; inglês e espanhol; corridas do Anel, da serra, da avenida e 402 m.

**Não testado:** aparelhos reais.

## O que mudou na 0.10 — carros do repositório 3D-Models

O autor pediu todos os carros da lista de `Vivekkk-1/3D-Models`, sem mexer no que já estava pronto. Cada carro entra sozinho, testado e publicado antes do próximo.

**De onde vem cada um.** Três arquivos do repositório podem entrar no jogo com crédito: a Ferrari 599 (Black Snow), o Concept 037 (Unity Fan) e o Tesla Roadster (metarex.4d). Até a 0.10.3 este arquivo dizia que eram só dois: a conferência do Tesla mostrou autor e licença claros.
BMW M8, M5 e X6M, Bolide, Challenger e Supra trazem nas peças internas nomes próprios de um jogo comercial. GT40 e Lancia 037 não têm o autor original identificado. Por isso esses arquivos não foram copiados para o jogo.
O Supra e o Challenger que já estão no jogo foram desenhados em código, seguindo tamanho, proporções e visual do modelo de lá.
**Pedido do autor em 29/12/2026:** não redesenhar mais; ele quer o próprio carro do arquivo, como foi feito com a Ferrari. Os oito carros que não podem ser copiados aguardam a decisão dele.

**Decisão do autor em 29/12/2026: buscar outros arquivos dos mesmos carros.** Pesquisa feita nas fichas públicas do Sketchfab (autor, licença, descrição, perfil e foto). Os arquivos em si ainda não foram abertos: só o autor do jogo pode baixar, com a conta dele. Antes de converter, conferir os nomes das peças.

| Carro | Modelo recomendado | Licença | O que o autor diz |
| --- | --- | --- | --- |
| Ford GT40 MK II | [JEROLDINA](https://sketchfab.com/3d-models/ford-gt40-mk-ii-0be4262997c24714b377ea7144d251e4) | CC BY | mostra as imagens no ArtStation próprio; 3,15 milhões de triângulos |
| Toyota Supra A80 | [Mike Farrant](https://sketchfab.com/3d-models/toyota-supra-mk4-lowpoly-36e53ad2f8f04e819baf5519dcb1bf7a) | CC BY | artista de jogos, com ArtStation; 28 mil triângulos |
| BMW M8 | [SergioRafaelH](https://sketchfab.com/3d-models/bmw-m8-2018-e59dfecc00b349a0a4c55f448fc1164c) | CC BY | feito com desenhos técnicos no 3ds Max; 44 mil triângulos |
| BMW M5 Competition | [mdobby26](https://sketchfab.com/3d-models/2020-bmw-m5-competition-6ef16e31bb474d53a4cbac6ec6c10a2f) | CC BY | modelado no Blender; 82 mil triângulos |
| Dodge Challenger Hellcat | [preslav.petkov0606](https://sketchfab.com/3d-models/dodge-challenger-srt-hellcat-2015-94208b77d32a4934afd88f52615fd4b8) | CC BY | feito no Blender; 2,68 milhões de triângulos |
| Dodge Challenger Demon (largo) | [zxargon](https://sketchfab.com/3d-models/dodge-challenger-srt-demon-75e087ff92494e2bb24081fc9eb674a7) | CC BY | diz que faz modelos de carros reais; 117 mil triângulos |

Sem opção boa, e por isso fora do jogo: **Lancia 037** (só [um bem simples](https://sketchfab.com/3d-models/lancia-037-low-poly-080cf083aca6473e95c4ba410ae022e5), marcado "noai" pelo autor), **BMW X6M** (só [um bem simples](https://sketchfab.com/3d-models/low-poly-bmw-x6m-competition-dbc45a151624413aac9a378b570ddd02), 6,7 mil triângulos) e **Bugatti Bolide** (só [um incompleto](https://sketchfab.com/3d-models/2025-bugatti-bolide-production-1ec80c546fac4dbdbab454b6aac758be), em licença "Free Standard", que não deixa o arquivo ficar disponível para baixar, como fica num repositório público).

Origem dos arquivos do repositório: o Lancia tem os mesmos 80.615 triângulos de outra publicação marcada "forzahorizon5"; o GT40 usa o mesmo padrão de nomes de peças. Modelos pagos de lojas costumam proibir que o arquivo possa ser extraído, então também não servem para repositório público.

Conferência dos que já estão no jogo: a malha do Tesla (608.850 triângulos) aparece primeiro na conta metarex.4d e a da Ferrari (794 mil) primeiro na conta Black Snow; nenhuma das duas traz nomes de jogo nas peças. A página da Ferrari não tem descrição, então a autoria vem só da conta e da licença.

O README do repositório não traz números; as medidas foram tiradas dos próprios modelos. De marca real entra só o nome, nunca o logotipo.

| Carro | Situação |
|---|---|
| Concept 037 | pronto (0.10.0) |
| Toyota Supra A80 | pronto (0.10.2) |
| Dodge Challenger R/T | pronto (0.10.3) |
| Tesla Roadster | pronto (0.10.4), do próprio arquivo |
| BMW M8, BMW M5 | aguardam o autor baixar o modelo recomendado acima |
| BMW X6M, Bugatti Bolide, Lancia 037 | fora do jogo, por decisão do autor em 29/12/2026 (sem arquivo bom) |
| Ford GT40 | aguarda o autor baixar o modelo recomendado acima |

**Como chegam ao jogador.** Guardados em "Sua garagem" (`STORED_GIFTS`, em `Dealership.js`), inclusive em partidas antigas, uma única vez e com aviso. Não ocupam rua, então a cidade custa o mesmo que antes.
A garagem passou de 16 para 26 vagas: as 16 do jogador continuam livres.

**Tesla Roadster (0.10.4)**
- É o próprio arquivo do repositório, convertido como a Ferrari: carroceria, vidros, bancos, painel, volante e rodas. De 608 mil triângulos ficaram 50 mil de perto, 12 mil no médio e 2,5 mil de longe; o arquivo tem 0,5 MB (0,24 MB na rede).
- Saíram os logotipos. O capô e a porta foram recortados para abrir. O arquivo não tem mostradores, então a tela do painel é do jogo. Pneus, discos e pinças também são do jogo.
- Rodas: `D.mesh` em `HeroWheel.js` usa o aro do arquivo; `wheel.rear` em `hero/roadster.js` deixa a roda de trás maior que a da frente (só no visual; a física usa um raio só).
- Elétrico, 4x4, uma marcha. 0 a 100 km/h em 2,15 s, 402 m em 8,92 s (9,16 s na prova de arrancada), 401 km/h. Potência e peso são estimados.
- A opção de teto não aparece na oficina, porque o teto é de vidro.
- Os 35 carros anteriores não mudaram (comparação das malhas e fichas), e a cidade custa o mesmo.
- Enquanto o arquivo do carro baixa, aparece por alguns segundos um formato simples no lugar, como já acontecia com a Ferrari e o Concept 037.
- Pendência antiga vista nos testes: duas frases da aba Transmissão da oficina ainda não têm tradução em inglês e espanhol.

**Dodge Challenger R/T (0.10.3)**
- Mesmo tamanho e mesmo visual do modelo do repositório: 5,03 × 1,92 × 1,47 m, verde com capô, teto, tampa e faixa lateral pretos, quatro faróis redondos na faixa preta, tomada de ar no capô, lanternas de ponta a ponta com dois contornos vermelhos.
- Ficaram de fora as barras de batida e o aerofólio alto, que são peças do arquivo e não do carro; no lugar, o defletor baixo de fábrica. A oficina continua vendendo barra e aerofólios.
- Rodas pretas de cinco raios, em pé. Sem logotipo da Dodge: só o nome escrito atrás.
- V8 6.4 de 492 cv, automático de oito marchas, tração traseira, 1.950 kg: 0 a 100 km/h em 5,1 s, 276 km/h. As duas cores trocam na oficina.
- Peças novas do construtor, todas opcionais: `topK` (capô, teto e tampa em outra cor), `archLip`, `hood.fit` (o cofre segue a borda curva do capô), `inW` e `barrel`. Quem não usa fica igual.
- Impressão digital: os 34 carros antigos não mudaram.

**Toyota Supra A80 (0.10.2)**, a pedido do autor: "faz o supra igual ao link", com "as rodas normais"
- Mesmo tamanho e mesmo visual do modelo do repositório: 4,50 × 1,85 × 1,24 m, para-choque aberto com intercooler, lâmina e abas pretas, janela escura no capô, quatro lanternas redondas por lado, aerofólio curto com terceira luz, cor roxa.
- Rodas em pé, dentro do para-lama (no modelo de lá elas são inclinadas para fora). Sem logotipo da Toyota.
- Seis em linha biturbo de 330 cv, manual de seis marchas, tração traseira: 0 a 100 km/h em 5,2 s, 254 km/h.
- Porta e capô abrem, motor em linha à vista, três níveis de detalhe, 260 opções da oficina conferidas (as quatro que não mudam nada são as que exigem turbo quando há supercharger, como nos outros carros).
- Duas peças novas para os próximos carros: `hero/Form.js` (a carroceria nasce de curvas de medida) e `hero/Detail.js` (aberturas, lentes, lâmina, maçaneta).
- Impressão digital: os 33 carros antigos não mudaram.

**Lamborghini Huracán refeita (0.10.1)**, a pedido do autor ("mais parecida com uma Huracán de verdade")
- Cunha única do bico ao teto; aresta viva no bico com a boca preta de lado a lado embaixo e as duas lâminas da cor do carro.
- Farol em trapézio deitado, capô com recorte em volta do emblema, espelho de cantos vivos na cor do carro.
- Porta em dois planos, entrada de ar baixa no fim da soleira e vão preto do motor atrás do vidro lateral.
- Traseira com faixa preta, lanterna fina que vira para a lateral, para-choque em trapézio, escapes nos cantos, tampa do motor preta em lâminas.
- Comprimento e largura agora batem com o carro real (antes sobravam 29 e 27 mm). Física, porta, tampa do motor e as 260 opções da oficina: iguais, conferidas.
- Impressão digital: só a Huracán mudou; os outros 32 carros são os mesmos.
- Referência visual: quatro fotos do Wikimedia Commons, só consultadas, nenhuma no projeto. O site recusou o restante por política de robôs, então não se baixa mais nada de lá.

**Concept 037 (0.10.0)**
- V12 biturbo de 800 cv, tração traseira, 0 a 100 km/h em 3,5 s, 341 km/h. Potência e desempenho são invenção do jogo: o carro só existe como desenho.
- Três níveis de detalhe, porta e capô que abrem, interior e motor do jogo, 260 opções da oficina conferidas uma a uma.
- Carro com menos de 1,20 m de altura leva o motorista reclinado (`headroom`): antes a cabeça furaria o teto.
- Impressão digital dos 32 carros antigos comparada com a 0.9.3: nenhum mudou.

## O que mudou na 0.9.4 — curvas e modos de direção

O autor testou e disse que o carro não fazia curva direito em nenhum modo, e que os modos pareciam iguais. A medição confirmou: a 100 km/h, pé embaixo, a Huracán não virava 90° nem em 4 segundos.

**Metros percorridos até virar 90°, com o acelerador no fundo, entrando a 100 km/h** (medido dentro do jogo, no pátio do autódromo):

| Carro | Arcade | Racing | Arrancada | Drift |
|---|---|---|---|---|
| Huracán, 0.9.3 | não virava em 4 s | não virava | não virava | não virava |
| Huracán, 0.9.4 | 46 m | 78 m | 75 m | 111 m |
| Gol, 0.9.3 | 85 m | não virava | 79 m | não virava |
| Gol, 0.9.4 | 48 m | 74 m | 53 m | 69 m |

**O que cada modo faz agora** (`MODES`, em `CarPhysics.js`, com cada campo explicado no comentário)
- **Arcade:** gruda, aponta na hora e alivia o motor sozinho na curva fechada.
- **Racing:** a asa aperta o carro contra o chão conforme a velocidade sobe, e abre como freio aerodinâmico nas freadas. Frear antes e aliviar na entrada ajuda a apontar.
- **Drift:** a traseira solta em qualquer tração, inclusive dianteira e 4x4, com contraesterço ajudado. Em linha reta traciona normal.
- **Arrancada:** a largada é a mesma; o volante é mais pesado, mas agora o carro vira.

**Também**
- Um toque curto na tecla corrige de leve; segurar vira de verdade.
- Trocar de modo (`B`) mostra uma dica do que ele faz, em três idiomas.
- Curva fechada e lenta não conta mais como drift.

**O que não mudou:** ficha técnica dos 32 veículos (mesma tabela de 0 a 100, 402 m, máxima e frenagem) e aceleração em linha reta. A ficha usa um modo interno, `ficha`, com os números da 0.9.3. No Racing, a freada em velocidade alta ficou um pouco mais curta, por causa da asa.

**Como foi testado:** o mesmo piloto automático correu nas duas versões. Subida da Serra e Descida do Mirante, com o Gol, não terminavam na 0.9.3 e agora terminam. No Circuito do Centro e no Rali ele parou de enroscar.

## O que mudou na 0.9.3 — Ferrari 599 GTO

Primeiro carro da lista do autor. V12 na frente, 670 cv, tração traseira, sequencial de 6 marchas. 0 a 100 em 3,6 s, 402 m em 9,7 s na pista de arrancada, 330 km/h.

- **Origem:** modelo de Black Snow no Sketchfab, CC BY 4.0, com crédito em `CREDITS.md` e no menu Créditos. Saíram os logotipos e o aerofólio; o emblema é um "F" próprio.
- **Peso controlado:** o arquivo de 48 MB virou `public/models/f599.json`, de 0,5 MB (221 KB pela rede), em três níveis de detalhe. O carro completo tem 55 mil triângulos de perto (GT-R 62 mil, Mustang 58 mil), 17,6 mil no nível médio e 5 mil longe.
- **Tudo funciona:** portas, capô com o V12, volante que gira, mostrador, faróis, lanternas, setas, danos e as peças visuais da oficina. Núcleo do turbo e anti-lag só entram com turbo instalado, e a oficina avisa.
- **Onde está:** na vaga à frente do 911, já sua. Partidas antigas recebem uma vez só, com o GPS apontando. Na concessionária, em Superesportivos.
- **Chegada em segundo plano:** o arquivo é baixado depois do menu. Até chegar, o carro aparece com uma carroceria provisória.
- **`ImportedBody.js`** monta qualquer carro vindo de arquivo; `MODEL_FILES`, em `VehicleModel.js`, é a lista do que baixar.

**Custo na cidade** (0.9.2 → 0.9.3): igual em desenhos, triângulos e texturas, na Baixa e na Média.

## O que mudou na 0.9.2 — cidade simples e leve

O autor testou a 0.9.1 no aparelho dele e, mesmo no Médio, o jogo estava pesado. Pediu para tirar as salas dos prédios e a maioria das texturas.

**Saiu do cenário**
- Salas atrás das janelas, sacadas, toldos, aparelhos de ar, platibandas e caixas-d'água. Ficou a parede lisa com a grade de janelas (algumas acesas à noite), a vitrine e o letreiro (`facadeShader.js`, `Buildings.js`).
- Texturas de parede, calçada, grama, terra, areia, rocha, telha, casca e folha. Tudo é cor lisa (`flat` em `worldLight.js`). A pasta `public/textures` foi de 2,7 MB para 0,5 MB: asfalto, pista e o interior da oficina e da garagem.
- Copas de árvore e coqueiros têm menos triângulos e nenhuma textura.

**Ficou**
- Carros sem nenhum corte, asfalto e pista com textura (lida duas vezes por ponto, eram muitas), faixas, marcas de pneu, poças só com chuva, faróis, postes, neon, semáforos, posto, regiões e todas as corridas.

**Média sem efeitos de tela.** Brilho, sombra de contato, desfoque, grão e filtro de cor ficam desligados na Média em Automático. Quem quiser liga um a um em Configurações → Gráficos. Na Alta e na Ultra continuam ligados.
**Teto de pontos por qualidade** (`pixels` em `Settings.js`): tela de resolução muito alta não multiplica mais o trabalho. Baixa 0,85 milhão, Média 1,6, Alta 3,8, Ultra 9.
**Sombra mais leve** (`shadowLite.js`): 4 leituras por ponto e nenhuma à noite.

**Números** (cidade à noite, mesmo trajeto, 0.9.1 → 0.9.2; navegador sem placa de vídeo, um teste por vez)

| | Baixa | Média |
|---|---|---|
| Tempo de imagem por quadro | 92 → 48 ms | 195 → 77 ms |
| Desenhos por quadro | 167 → 160 | 220 → 189 |
| Triângulos por quadro | 146 → 124 mil | 195 → 157 mil |
| Texturas na memória de vídeo | 34 → 13 | 54 → 16 |

O tempo vale para comparar as versões entre si; não é o FPS de um aparelho de verdade.

**Defeitos corrigidos**
- Quem abria a garagem ou a oficina nos primeiros segundos via piso e parede pretos até a textura chegar. Agora ela é baixada na hora e uma cor neutra segura o lugar.
- Lixeiras e hidrantes mudavam de quantidade com a qualidade, mas a batida ficava a da primeira. Agora a quantidade é a mesma em toda qualidade.

**Não medido:** FPS em aparelho de verdade, Safari e Firefox.

## O que mudou na 0.9.1 — otimização e luzes fracas

**Visual** (pedido do autor)
- Reflexo planar e luz volumétrica desligados de fábrica em todas as qualidades. Quem ligar recebe uma versão bem mais fraca ("Espelho suave").
- Brilho da noite reduzido: faróis, lanternas, postes, neon, letreiros, postos e exposição automática. O farol não estoura mais em parede próxima. Opção nova em Configurações → Gráficos: **Força das luzes** (Suave, Média, Forte).
- Quem já jogava recebe o visual novo uma vez (`LOOK` em `Settings.js`); depois a escolha do jogador vale.

**1. Níveis de detalhe (LOD)** (`VehicleModel.js`, `Trees.js`, `SkidMarks.js`)
- Carro distante: uma malha só, com as rodas juntas (1 desenho; eram 4 ou 5). Bem longe, silhueta com cerca de 1.000 triângulos (eram 4 a 6 mil), feita por `clusterGeo` a partir da própria carroceria; serve para qualquer carro novo.
- Peças do nível perto só nascem quando aparecem. Coqueiro simples ao longe. Marcas de pneu com metade da malha no celular, nos mesmos lugares.

**2. Descarte pelo campo da câmera** (`WorldCull.js`)
- Testa a caixa de cada bloco contra os seis planos da câmera, mais justo que a esfera do Three.js, e também os carros. O semáforo do dragódromo deixou de ser desenhado o tempo todo.
- Prova: imagem com e sem o descarte comparada ponto a ponto em quatro lugares, 0,000 % de diferença.

**3. Texturas conforme a necessidade** (`render/assets.js`)
- Todas começam pequenas; a versão cheia é baixada quando a câmera chega a 90 m e sai da memória 12 s depois de ficar longe (mais de 280 m). Uma troca por vez, sem parar o jogo.
- No PC em Média: 36 MB no centro, 3,5 MB fora da cidade, 34 MB ao voltar.

**4. Reaproveitamento** (`VehicleManager.js`, `TrafficManager.js`, `Effects.js`)
- Carro do trânsito que sai de cena volta com outra cor, sem amassado, sem dano e com as luzes no estado inicial. Partículas, marcas e listas internas também são reaproveitadas.
- Modelos do trânsito e versões de longe dos carros parados ficam prontos em segundo plano: rápido no menu, só nas folgas durante a direção.

**Números** (cidade à noite, mesmo trajeto, versão 0.9 → 0.9.1; navegador sem placa de vídeo)

| | Celular (Baixa) | PC (Média) |
|---|---|---|
| Memória de texturas | 70 → 25 MB | 176 → 97 MB |
| Desenhos por quadro | 200 → 172 | 476 → 239 |
| Triângulos por quadro | 232 → 178 mil | 567 → 232 mil |
| Quadros com mais de 8 ms de conta | 79 → 35 logo ao entrar; 76 → 16 com tudo pronto | 8 → 5 |

**Defeito antigo corrigido:** em telas com até 800 px de largura (muitos celulares deitados), o carro ficava escondido atrás do painel na concessionária, na garagem e na oficina. Conferido em 11 tamanhos de tela.

**Não medido:** FPS em aparelho de verdade, Safari e Firefox.

## O que mudou na 0.9 — experiência automotiva

**Faróis e lanternas** (`render/headlightBeam.js`, `render/LampGlow.js`, `vehicles/lamps.js`)
- Farol baixo com linha de corte que sobe para o acostamento, e farol alto (tecla `O`) com o dobro do alcance. Halógeno, xenônio ou LED conforme o carro.
- No asfalto molhado o facho aparece no chão (`CarGround`, tipo 2); antes, na qualidade Média, ligar o farol quase não mudava a pista.
- A luz do painel clareia de leve a cabine à noite.

**Câmera e velocidade** (`CameraController.js`, `PostProcessing.js`)
- Recuo na arrancada, mergulho na freada, tranco na troca, olhar para a curva, lente que abre e desfoque nas bordas. Controles em Configurações → Câmera; "Reduzir movimentos" em Acessibilidade.

**Som** (`audio/engine-worklet.js`, `audio/PassBy.js`)
- Motor refeito com duas bancadas de cilindros e escape: vozes novas de V6, V10 e seis contrapostos. Chiado de freio, ABS, ar de caminhão, acelerada na redução, vento de poste e de carro que cruza.

**Corridas** (`race/RaceManager.js`, `sim/Slipstream.js`)
- Provas novas: **Arrancada da Avenida** (402 m, quatro carros lado a lado) e **Circuito das Avenidas** (2 voltas, 6 rivais). São 17 no total.
- Vácuo (34 % menos arrasto colado no carro da frente), distância em segundos para quem está na frente e atrás, aviso de troca perfeita, cedo ou tarde.
- Rivais com tempo de reação, escolha de lado e erros. O ritmo deles é o mesmo da 0.8.3.

**Defeitos antigos corrigidos**
- Troca manual de marcha não fazia som nem tranco: o aviso era apagado antes de ser lido.
- Lascas claras nas fachadas na qualidade Média: o céu refletido desenhava janela por janela em parede áspera.
- `smoothstep` com bordas invertidas em 13 arquivos de shader: funcionava por sorte e podia sair errado em alguma placa.
- Partida que não abre (danificada ou de versão mais nova) era sobrescrita pelo salvamento automático. Agora fica guardada e o jogo tenta a cópia de segurança.
- Celular em pé: aviso não cobre mais as distâncias da corrida; opções dos menus com 44 px de altura.

**Custo.** Igual ao da 0.8.3 nas qualidades Baixa, Média e Alta, parado e a 120 km/h (diferença dentro da margem do teste, sem placa de vídeo). Saíram dois sons de passos sem uso.

## O que mudou na 0.8.3

- **Mureta branca do Anel Rodoviário retirada** (pedido do autor). Era da primeira versão e fechava as entradas do aeroporto, da serra, do deserto e do autódromo.
- Varredura de obstáculos em todas as pistas e ruas (passo de 0,5 m). Saíram do asfalto: postes de luz no meio das entradas do autódromo e da serra; pés das placas
  Bem-vindo, Aeroporto, Autódromo e Fazenda; hidrantes e lixeiras das calçadas leste e oeste.
- Continuam: guarda-corpo da ponte, guard-rail do barranco da serra, muro dos boxes e muros do dragódromo.

## Regras permanentes do autor

- Otimizar sempre, sem quebrar nada do que já foi feito.
- Usar as skills de https://github.com/gamedev-skills/awesome-gamedev-agent-skills para melhorar o jogo inteiro, todas as que servem. O que foi aplicado de cada uma está em `docs/SKILLS.md`.

## O que mudou na 0.8.2

- **Porsche 911 Carrera** (`src/vehicles/hero/carrera.js`): seis cilindros contrapostos atrás do eixo, tração traseira, 8 marchas. 0 a 100 em 4,0 s, 289 km/h.
  Fica do outro lado da rua do GT-R (x = -50, z = -5,2), no grupo Esportivos da concessionária e na corrida rápida.
- Emblema da frente deitado sobre o capô no 911 e no Huracán (`badgeTilt`); antes ficava meio enterrado.
- Corridas: adversário que raspava na mureta a 4 km/h ficava preso até o fim, em cerca de uma largada em quatro na prova da orla. Agora volta ao traçado em 2,5 s.

## O que mudou na 0.8.1

- **Ford Mustang GT 5.0** (`src/vehicles/hero/mustang.js`): V8, tração traseira, manual de 6 marchas. 0 a 100 em 5,0 s.
- **Lamborghini Huracán** (`src/vehicles/hero/huracan.js`): V10 central, tração integral, 7 marchas. 0 a 100 em 2,8 s. Quem abre é a tampa de trás (`midEngine: true` na ficha).
- Os dois ficam nas vagas ao lado do Gol (x = -70 e -80), entram sozinhos em partidas antigas (`GIFTS` em `Dealership.js`) e não podem ser vendidos.
  Também estão na concessionária, nos grupos Muscle e Superesportivos, e na corrida rápida.
- Emblemas próprios do jogo no lugar dos logotipos das fabricantes. Os sons são os perfis `v8` e `sport`, feitos em código; falta um perfil só do V10.
- Concessionária: cada carro abre na cor de fábrica até o jogador escolher outra (antes todos abriam brancos).
- Corrigida a faixa escura na porta dos carros na vitrine: à noite a cidade congela o mapa de sombra e a vitrine usava a sombra velha (`Showroom.render`).
- Roteiro de teste seguiu os guias do repositório indicado pelo autor (criação de modelos, desempenho, física e teste no navegador).

## O que mudou na 0.8

**Só carros**
- Saíram o personagem a pé, os pedestres e a torcida. O jogo começa ao volante e `F` troca para o seu carro mais próximo. Dentro dos carros ficou um piloto simples.
- Partidas salvas a pé abrem dentro do carro mais próximo.

**Tração e câmbio por carro** (`Vehicle.setDrivetrain`, `Menus.drivetrain`, tecla `K`)
- 4x4, dianteira ou traseira; automático, sequencial ou manual. Muda a física na hora e fica salvo no carro.

**Menu que travava**
- Causa: a cidade continuava sendo desenhada inteira atrás do menu. Agora a última imagem fica parada e só o menu trabalha (`Game._still`).
- Um robô apertou cerca de 460 botões em todas as telas: nenhuma presa, nenhum erro.

**Cidade como cenário**
- Noite por padrão (Configurações, Mundo, Ambientação: Noite, Dia e noite, Dia). Letreiros, contornos de neon, halos nos postes e riscos de luz no asfalto em `src/world/CityLights.js`,
  tudo sem luz calculada em tempo real.
- Trânsito mínimo: 4, 8, 14 ou 22 carros, conforme a opção, e menos ainda no perfil Baixa. Carro distante pensa menos vezes por segundo.
- Mapa menor: saíram a Mata do Ipê (e a prova Trilha da Mata) e o terminal, a torre e os aviões do aeroporto. Ficou a pista de pouso, onde acontece a arrancada.
- Nunca houve destruição de prédios: só a lataria dos carros amassa, e isso continua.

**Desempenho**
- `WorldCull.js`: cidade em setores, com descarte por distância, por câmera e pelo que os prédios tapam. Árvores, prédios e carros têm versões simples para longe.
- `Device.js` escolhe a qualidade pelo aparelho; `Performance.js` ajusta resolução, sombras, reflexos e trânsito em tempo real; `PerfPanel.js` é o painel da tecla `F3`.
- Carregamento progressivo: menu primeiro; regiões, texturas grandes e modelo dos supercarros depois (`Game._loadRest`). `index.html` pede todos os módulos de uma vez
  (`npm run preload` refaz a lista; `npm run check` confere).
- Triângulos por quadro no centro, na avenida e na orla, comparados com a 0.7: Baixa cerca de 33% menos, Média de 40 a 54% menos, Alta de 40 a 48% menos.
- Abertura até o menu, no ambiente de teste sem placa de vídeo, perfil Baixa: de 5,9 s para 2,2 s.
- **Não medido:** FPS, temperatura e memória em aparelhos reais.

## O que mudou na 0.7

**Volkswagen Gol GTI quadrado** (`src/vehicles/hero/gol.js`), pedido pelo autor
- Modelado em código com as medidas reais: 3,85 m, frente com faróis retangulares, setas no canto, faróis de longo alcance e neblina, dois tons azul e prata com friso
  azul, "GTi" na lateral, lanternas fumê, placa com moldura preta, aerofólio na tampa, rodas com furos em gota, escape duplo de um lado, antena e limpadores.
- Capô e portas abrem, com motor 2.0 no cofre. Aceita todas as peças, pinturas, adesivos, danos e a câmera interna.
- Física: 120 cv, tração dianteira, câmbio manual de cinco marchas, sem ABS, controle de tração ou de estabilidade. 0 a 100 em 9,1 s, máxima de 183 km/h.
- Espera na vaga atrás do GT-R no jogo novo. Partidas antigas o recebem uma única vez, ao continuar. Como foi presente, esse Gol não pode ser vendido. Também está
  na concessionária (Populares, R$ 89.000), na Corrida rápida e na exposição. Não aparece no trânsito, por causa do peso do modelo.

**Conserto: "Cor secundária" da oficina não fazia nada nos carros**
- Só o ônibus usava essa cor. Agora ela pinta a faixa de baixo e os para-choques do Gol, e o **teto em duas cores** (Visual, Teto, "Cor secundária") nos demais carros. Onde
  não há segunda cor, a oficina avisa em vez de mostrar um controle sem efeito.

**Verificado:** o GT-R saiu idêntico ao da 0.6 (geometria comparada nos três níveis de detalhe) e a ficha dos outros 26 veículos não mudou.

## O que mudou na 0.6

**Painel de velocidade**
- Conta-giros redondo no canto superior direito, com velocidade, marcha, turbo, nitro, combustível, temperatura e avisos. Não fica mais no meio da tela.
- Tamanho e posição próprios para celular em pé e deitado, tablet, notebook e PC.

**Suspensão simulada em todos os veículos** (`src/sim/CarPhysics.js`)
- Cada roda sobe e desce sozinha, com mola, amortecedor de compressão e de retorno, barra estabilizadora e fim de curso.
- A carroceria mergulha na freada, levanta na arrancada e inclina na curva. Lombada, guia, terra e buraco aparecem no carro.

**Oficina**
- Câmera refeita: cada aba mostra a parte do carro em que você está mexendo, há novas vistas (rodas, motor, aerofólio, escapamento, interior, por baixo, de cima) e o carro não
  some mais atrás do painel.
- Elevador, porta, faróis e som do motor na barra da oficina. O capô abre e mostra o motor, que muda com as peças.
- As peças passam por uma prévia: você vê no carro, vê o que muda nos números e instala tudo de uma vez ou desfaz.
- Sete peças de desempenho novas: eixo do turbo, válvula de alívio, anti-lag, volante do motor, largura dos pneus, ângulo de esterço e assoalho plano.
- Seis itens visuais novos: aletas dianteiras, acabamento do aerofólio, faixa no pneu, gaiola pintada, cor dos faróis e cor das lanternas. Mais aerofólios, rodas, ponteiras
  e seis pinturas de corrida.
- Aba Acerto com 41 ajustes (eram 24): pressão do turbo por marcha, relação de cada marcha, diferencial, convergência, amortecedores… Mostra se o carro sai de frente ou de traseira,
  tem seis acertos prontos e guarda os seus.

**Imagem**
- Mapeamento tonal com exposição que se adapta, sombras frias e grão de filme.
- Sombras de contato embaixo do carro e nos cantos, reflexo do carro no asfalto, rastro das lanternas na pista, luz rebatida nas paredes do túnel e túnel refletido na pintura.
- A fumaça dos pneus estourava em branco no perfil Baixa (celular). Corrigido.

**Cidade**
- Asfalto com granulação, remendos, trincas, faixas gastas e marcas de pneu. As marcas que você deixa ficam na pista.
- Fachadas com textura própria, sujeira de chuva e profundidade nas janelas.

## O que mudou na 0.5

**Etapa 1 — GT-R**
- Carroceria em superfície curva contínua, com 4,71 m × 1,90 m: capô longo, cabine recuada, traseira larga.
- Aberturas recortadas de verdade: grade, faróis com projetores, quatro lanternas redondas, saída de ar, difusor com aletas, placa.
- Quatro saídas de escape em dois pares, aerofólio com brake light, retrovisores e maçanetas embutidas.
- Rodas de sete raios duplos, pneu com quatro sulcos e blocos, disco perfurado e pinça.
- Três níveis de detalhe. Aceita as peças da oficina, danos, adesivos, cor, porta aberta e câmera interna.
- É o carro principal: espera ao lado do jogador no jogo novo e é o padrão da Corrida rápida, da concessionária e da exposição. Partidas antigas o
  recebem uma única vez, ao continuar. O Pópi e o Kaze RS seguem no jogo. O carro principal não pode ser vendido.

**Direção e provas**
- Launch control refeito: o turbo enche parado e a saída tem tração de verdade (tabela abaixo).
- Modo **Arrancada**, dragódromo (402 m e 201 m) e endurance (6 h e 12 h).
- Correções de câmera, toque, controle e textos.

**Consertos achados no caminho**
- As portas de todos os carros abriam para dentro da cabine; agora abrem para fora.
- Pintura branca estourava de luz na loja e na garagem; o refletor agora se ajusta à cor.

## Números medidos (física do jogo, modo Arcade, 0 a 100 km/h com launch)

| Carro | 0.4 | 0.5 |
|---|---|---|
| Nissan GT-R | não existia | 2,90 s (sem launch, 3,20 s) |
| Kaze RS | 3,42 s | 2,80 s |
| Kaze Rally S | 5,62 s | 4,48 s |
| Kaze K15 | 5,77 s | 5,07 s |
| Falke 9R | 2,77 s | 2,30 s |

GT-R: 570 cv, 754 Nm, tração integral, 1.752 kg, 312 km/h de máxima, 402 m em 10,34 s no dragódromo (modo Arrancada, pneus quentes).

**Peso do modelo (triângulos):** em Alta/Ultra, de perto, 42.112 na carroceria e 8.872 por roda, só até 26 m da câmera. Em Baixa/Média (celular),
13.124 e 2.088. Para comparar, o Kaze RS tem 22.712 e 2.856 em Alta. O Gol, com carroceria, vidros e interior, tem 41.868 em Alta e 10.968 em Baixa/Média, contra
46.072 e 13.144 do GT-R na mesma conta: 9% e 17% a menos.

## Decisões

- **Carros realistas ficam em `src/vehicles/hero/`.** `Surface.js` (superfície e recortes), `HeroBody.js` (montagem), `HeroWheel.js`
  (rodas), `HeroKit.js` (peças da oficina) e um arquivo de medidas por carro (`gtr.js`, `gol.js`). Os carros da Etapa 7 usam a mesma base.
- **Carro vindo de arquivo:** ficha em `hero/id.js` com `file`, arquivo em `public/models/` e montagem por `ImportedBody.js`. Só entra com licença clara e crédito.
- **Como ligar um carro novo:** ficha em `VehicleSpecs.js` com `hero: 'id'`, medidas em `hero/id.js` e registro em `HEROES`, no `VehicleModel.js`.
- **Mesma interface dos carros antigos**, para portas, interior, oficina e danos funcionarem sem código duplicado.
- **Nome real, sem logotipo.** Os emblemas são próprios: um "R" no GT-R e um "G" no Gol. O nome fica em `name`, `badge` e nas marcas `nissan` e `volks` de `VehicleSpecs.js`. Distribuir ou
  vender o jogo com nomes de marcas reais depende de licença.
- **Textos:** o português é a chave; inglês e espanhol ficam em `src/core/lang/textos.js`.
- **Salvamento:** formato continua na versão 3; o campo `flags` é opcional. Partidas da 0.5 e da 0.6 abrem na 0.8.
- **Carros de presente:** a lista `GIFTS`, em `Dealership.js`, diz quais carros entram em partidas antigas, uma vez cada.
- **Dimensões reais** ficam em `docs/DIMENSOES.md`, com as fontes. Os modelos são desenhados em código: modelos prontos da internet pedem licença.
- **Superesportivos do modelo "Car Concept"** (Saetta, Vórtice, Zero, Raio) não aceitam teto, altura nem gaiola: a malha é única.

## Pendências conhecidas

- Duas frases da aba Transmissão da oficina ainda não têm tradução em inglês e espanhol.
- **Não existe "painel de desenvolvedor" neste projeto.** Há telemetria (`Y`) e contador de FPS (Configurações). Confirmar com o autor se ele quer que
  seja criado ou se está em outra cópia do jogo.
- Taxa de quadros, celular, controle e volante reais ainda não foram testados: o ambiente de teste não tem placa de vídeo nem aparelhos.
- Safari e Firefox não testados.

## Como testar

```bash
npm start
```

```bash
npm run check
```

```bash
npm run test:physics
```

Depois, no navegador:

1. **Novo jogo ou Continuar:** o Gol está na vaga atrás do GT-R (em partida antiga, o GPS leva até ele).
2. **Dirija** no modo Racing: ele é leve, sai de frente se entrar rápido demais e não tem ajuda eletrônica.
3. **Oficina do Jorge:** abra capô e porta, instale turbo e aerofólio, troque a Cor secundária e o teto em duas cores.
4. **Corrida rápida → VW Gol GTI Quadrado → Largar.**
5. **Configurações → Gráficos:** *Sombras de contato* e *Granulado de filme* ligam e desligam.

O artefato jogável (privado) usa os mesmos arquivos; só o `index.html` muda, porque carrega o Three.js de uma CDN.

## Próximo passo

1. Seguir a tabela da seção "O que mudou na 0.12", uma parte por versão, testada e publicada antes da próxima.
2. Carros da lista de https://github.com/Vivekkk-1/3D-Models, um por vez e sem mexer no que já está pronto: Concept Car 037, Supra A80, Challenger R/T e Tesla Roadster prontos. Faltam GT40, M8 e M5 (modelos escolhidos na seção da 0.10, falta o autor baixar). Lancia 037, X6M e Bolide ficam de fora, por decisão do autor.
   - Decisão pendente para esses seis (e para trocar ou não o Supra e o Challenger): versão redesenhada fiel, ou um arquivo com autor e licença claros do mesmo carro. Não copiar malha tirada de jogo comercial para o repositório público.
   - Os arquivos têm de 200 a 800 mil triângulos: precisam ser muito simplificados antes de entrar.
3. Ideia para depois, se o autor quiser: perseguição policial (as viaturas saindo da base).
