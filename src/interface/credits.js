/** Créditos e licenças dos recursos de terceiros usados no jogo (mesma lista do CREDITS.md). */
const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export const CREDITS = [
  { t: 'Modelo 3D', l: [`Carroceria, interior e rodas "Car Concept", base dos modelos Saetta 830, Vórtice V12, Vórtice Zero e Eletra Raio: Eric Chadwick, 2024, Darmstadt Graphics Group GmbH, ${a('https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept', 'glTF Sample Assets')}, licença ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Malha simplificada, proporções alteradas e logotipos removidos.`,
    `Ferrari 599 GTO: Black Snow, ${a('https://sketchfab.com/3d-models/ferrari-599-gto-14b4f6d9f84d4e30be52a2158685d3ff', 'Sketchfab')}, licença ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Malha muito simplificada, logotipos e aerofólio removidos, motor e rodas refeitos.`,
    `Concept 037: Unity Fan, ${a('https://sketchfab.com/3d-models/free-concept-car-037-public-domain-cc0-646a3a31b0224379b6e767abc34d58dd', 'Sketchfab')}, domínio público (CC0) segundo o autor. Malha muito simplificada, interior, motor e rodas do jogo.`] },
  { t: 'Texturas', l: [`Asfalto, pista, piso, reboco e porta de aço: ${a('https://polyhaven.com', 'Poly Haven')}, domínio público (CC0).`] },
  { t: 'Sons', l: [
    `Motores em rotação: domasx2, ${a('https://opengameart.org', 'OpenGameArt')} (CC0).`, 'Motor pesado: nayckron, OpenGameArt (CC BY 3.0). Recortado em laço.', 'Pneus cantando: qubodup, OpenGameArt (CC BY 3.0). Recortado em laço.',
    'Batida: qubodup (CC0). Partida: looneybits (CC0). Chuva: kresiek-the-furry (CC0). Sirene: aquinn (CC0).', 'Portas, vidro, latas, ar comprimido, trovão e rodovia: rubberduck (CC0). Ferramentas: bmaczero (CC0).', 'Demais sons de motor, turbo, buzina, vento, mar e as músicas do rádio são gerados pelo próprio jogo.'] },
  { t: 'Programas e fonte', l: [`${a('https://threejs.org', 'Three.js')} r170 (licença MIT).`, `Fonte ${a('https://github.com/jpt/barlow', 'Barlow')}, The Barlow Project Authors (SIL Open Font License 1.1).`] },
  { t: 'Marcas', l: ['Lojas, ruas, a cidade de Nova Aurora e a maioria das marcas dos carros são fictícias. Os carros com nome real, como Nissan GT-R, Ford Mustang e Toyota Supra, citam marcas das respectivas empresas só para dizer qual é o carro. Este jogo não tem ligação com elas nem usa os logotipos delas.'] },
];
