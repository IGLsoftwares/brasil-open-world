/**
 * wisetechLogo — a marca da WiseTech em vetor, desenhada a partir da imagem que a própria WiseTech (Luan Felipe) enviou
 * para usar no jogo. Entra nos outdoors, pôsteres e flâmulas do atlas de placas (signArt.js).
 * Unidade: a marca tem 1000 de largura; símbolo de 0 a 432 e nome de 471 a 645 de altura.
 */
const WORD = 'M235 486 240 475 246 471 251 471 258 472 262 475 266 480 267 487 266 494 262 498 257 501 250 502 244 500 239 497ZM875 478 898 477 901 479 902 531 903 535 913 527 921 522 933 519 942 518 952 519 962 522 972 528 979 535 987 550 990 566 989 641 967 642 963 640 962 576 960 563 956 554 951 548 943 545 934 543 924 545 918 547 911 554 905 563 902 574 901 641 879 642 875 641 874 495ZM0 485 3 483 26 483 30 485 66 598 68 596 71 588 102 484 127 483 131 485 164 594 166 597 173 582 203 485 208 483 230 484 231 487 225 506 181 640 157 641 153 640 116 525 113 530 80 640 76 642 52 641 34 590ZM573 642 550 642 547 639 547 512 543 509 502 508 500 486 501 484 617 483 622 485 623 506 621 509 579 509 576 512 575 638 575 641ZM459 520 470 525 481 534 493 550 500 570 500 588 497 589 411 588 408 591 409 599 413 607 421 614 428 618 438 621 448 620 458 617 471 605 493 604 496 605 496 609 489 622 480 631 469 638 445 644 425 642 414 638 404 632 393 621 387 613 383 603 380 589 381 574 384 561 389 547 395 540 402 532 413 525 425 520 437 519ZM622 584 623 569 627 554 635 542 641 535 655 525 665 521 678 519 692 519 704 522 725 534 737 552 742 578 751 551 763 535 775 526 793 519 817 519 835 525 846 533 855 542 860 550 864 561 863 563 861 564 837 563 831 554 823 548 814 544 806 543 790 546 784 551 777 560 772 574 773 592 775 600 780 608 792 616 803 619 814 619 828 612 838 599 861 598 864 600 860 612 853 623 844 632 830 640 815 644 799 644 788 642 775 636 765 628 752 613 747 601 742 583 742 586 738 589 654 589 650 590 649 593 651 600 656 608 665 616 675 620 687 620 697 618 704 613 713 604 736 605 738 607 736 614 730 623 723 630 713 637 703 641 690 644 678 644 666 642 650 634 637 623 625 603ZM300 524 318 519 339 520 357 526 369 538 374 552 372 556 348 556 341 544 328 540 320 541 315 543 310 547 308 553 309 560 314 565 324 568 353 574 366 582 374 592 377 607 375 620 369 630 357 639 336 644 325 645 309 642 292 634 282 622 278 609 278 606 280 605 303 605 310 618 316 621 325 623 335 622 343 620 348 615 351 610 349 602 343 596 305 587 294 581 288 574 283 562 283 545 291 530ZM263 641 241 641 239 639 238 525 239 523 241 522 262 522 266 524 266 637ZM409 566 413 568 468 568 471 568 472 565 469 556 461 548 450 543 440 541 430 543 420 549 412 559ZM714 566 710 556 703 549 694 544 683 542 672 543 661 548 653 557 650 565 651 567 654 568 710 568Z';
let mark = null, word = null;

/** Símbolo: fita em forma de W com as pontas arredondadas, dois vãos e o triângulo do meio. */
function markPath() {
  const p = new Path2D(), M = 501, poly = (pts, flip) => { // pts: [x, y, raio do canto]; flip: espelha no eixo do símbolo
    const q = pts.map(([x, y, r]) => [flip ? 2 * M - x : x, y, r]), n = q.length, a = q[0], z = q[n - 1]; p.moveTo((a[0] + z[0]) / 2, (a[1] + z[1]) / 2);
    for (let i = 0; i < n; i++) { const [x, y, r] = q[i], [u, v] = q[(i + 1) % n]; if (r) p.arcTo(x, y, u, v, r); else p.lineTo(x, y); } p.closePath();
  };
  const L = [[246, 1, 58], [501, 256, 0]], half = [[-81, 1, 58], ...L], foot = [[501, 332, 0], [375.5, 457.5, 62]], R = (l) => l.map(([x, y, r]) => [2 * M - x, y, r]).reverse();
  poly([...half, ...R(half).slice(1), ...R(foot).slice(0, 1), ...foot]);
  for (const f of [false, true]) poly([[222.5, 51, 2], [464.7, 293.3, 4], [374.7, 383.3, 13], [42.5, 51, 9.5]], f);
  poly([[356, 1, 6.4], [646, 1, 6.4], [501, 146, 6.4]]);
  return p;
}
/** Desenha a marca com a largura w; part: 'tudo' | 'simbolo' | 'nome'. Devolve a altura usada. */
export function wisetech(g, x, y, w, color = '#f3f4f5', part = 'tudo') {
  mark ??= markPath(); word ??= new Path2D(WORD); const k = w / 1000; g.save(); g.translate(x, y - (part === 'nome' ? 471 * k : 0)); g.scale(k, k); g.fillStyle = color;
  if (part !== 'nome') g.fill(mark, 'evenodd'); if (part !== 'simbolo') g.fill(word, 'evenodd'); g.restore(); return (part === 'tudo' ? 645 : part === 'nome' ? 174 : 432) * k;
}
/** Fundo da marca: quase preto, com uma rede discreta de pontos e linhas. */
export function wisetechBack(g, w, h) {
  g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h); const P = []; for (let i = 0; i < 26; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233 + 4) * 12543.123; P.push([(a - Math.floor(a)) * w, (b - Math.floor(b)) * h]); }
  g.strokeStyle = 'rgba(190,205,220,0.17)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < Math.min(w, h) * 0.42) { g.moveTo(...P[i]); g.lineTo(...P[j]); } g.stroke();
  g.fillStyle = 'rgba(205,218,230,0.4)'; for (const [x, y] of P) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
}
