---
slug: "faixa-de-teste-16"
title: "Mais peças, um fio"
project: "Faixa de Teste 16"
brand: "Marca Fictícia de Teste"
year: 2026
side: "B"
order: 100
label: "Faixa de teste"
tagline: "Dezesseis peças para medir o quanto a página cresce."
rotuloCurto: "Faixa de teste"
categoria: "Teste"
role: "Redação (fixture de teste)"
partners: []
credits:
  - { role: "Redação", name: "Teste Um" }
  - { role: "Direção de arte", name: "Teste Dois" }
  - { role: "Imagens", name: "Recortes de peças publicadas no site" }
  - { role: "Vídeo", name: "Montagem de teste feita com ffmpeg" }
  - { role: "Revisão", name: "Teste Cinco" }
cinta:
  problema: "Um case com muitas peças vira um corredor de imagens."
  ideia: "Abrir as peças entre os blocos do texto, grandes e no fluxo."
  papel: "Montei esta faixa para os testes automáticos conferirem o encarte."
story:
  - heading: "Abertura"
    titulo: "Uma peça ao lado do texto."
    body: "Esta faixa existe só no build de teste. Ela junta doze peças de proporções diferentes para que os testes automáticos vejam cada módulo do encarte funcionando de verdade. Aqui, o primeiro bloco do fio divide a largura com uma única peça horizontal, que sangra pela direita enquanto o texto fica parado na coluna da esquerda. Nada nesta página vai ao ar, e nenhuma marca encomendou estas imagens."
  - heading: "Em sequência"
    titulo: "Uma sangrada e duas em fila."
    body: "O segundo bloco testa o grupo de três. A primeira peça é horizontal e tem peso grande, então ocupa a tela de borda a borda e abre devagar quando entra acima da barra. As duas seguintes, uma vertical e uma bem alta, formam uma fileira justificada no desktop. No celular, elas viram um trilho com encaixe, setas de quarenta e quatro pixels e um balanço preso ao dedo."
  - heading: "De lado"
    titulo: "A prancha larga desliza."
    body: "O terceiro bloco não tem peça ao lado do texto, porque a única imagem dele é larga demais para dividir espaço. Ela vira uma panorâmica: no desktop, assenta no meio da tela com um deslize curto; no celular, rola de lado com o dedo, numa altura fixa, com dica e fio de posição. O selo fica parado no canto enquanto a prancha passa por baixo dele."
  - heading: "Em par"
    titulo: "Uma grande, uma pequena, o mesmo pé."
    body: "O quarto bloco junta uma peça horizontal e um vídeo vertical numa dupla. As duas ficam alinhadas pelo pé no desktop, cada uma sangrando por um lado, e a pequena sobe um pouco mais rápido que a página enquanto o grupo atravessa a tela. O vídeo é um loop mudo de três segundos que só toca com metade dele à vista e para de vez quando alguém aperta Pausar."
  - heading: "Fecho"
    titulo: "O que sobra vai para a parede."
    body: "O último bloco fica só com o texto. As quatro peças que não couberam entre as grandes descem para a parede, em linhas justificadas, sempre abertas e sem recorte, cada uma na proporção natural. Primeiro saem as marcadas como detalhe, depois as de peso médio, sempre da última para a primeira. Embaixo da parede, uma linha lista os números e os nomes curtos, na ordem em que aparecem."
lines:
  - "A imagem anda, o texto espera."
  - "Nenhuma peça fica atrás de um clique."
  - "Cada formato acha o seu lugar."
# Os takes (TAK-01): 3 riscados e o que ficou, para o bloco aparecer dentro da banda.
takes:
  itens:
    - { texto: "Toda peça cabe numa coluna só.", nota: "corredor de imagens" }
    - { texto: "As peças ficam numa gaveta fechada." }
    - { texto: "Um carrossel resolve o excesso.", nota: "esconde demais" }
  ficou: "A imagem anda, o texto espera."
  criterio: "Foi a única versão em que nenhuma peça precisa de clique para aparecer."
semSeloIa: false
cover: "./assets/faixa-de-teste/teste-capa-16x9.webp"
coverAlt: "Recorte do key visual do Liquid Death com a frase A pior influência do Brasil, usado como imagem de teste."
coverCaption: "Peça principal da faixa de teste, em 16:9, de borda a borda."
gallery:
  # Palco (7 + a principal): a ordem e os blocos abaixo dão meia · texto + sangrada + fileira ·
  # texto + panorâmica · texto + dupla · texto. A banda entra depois do 3º bloco.
  - src: "./assets/faixa-de-teste/teste-a-16x9.webp"
    alt: "Recorte de prancha vermelha com a frase O céu é o limite, usado como imagem de teste."
    caption: "Primeira peça do fio, horizontal, ao lado do texto."
    bloco: 0
  - src: "./assets/faixa-de-teste/teste-b-16x9.webp"
    alt: "Recorte de prancha roxa com o nome Petlove Rent-a-pet e um celular, usado como imagem de teste."
    caption: "Sangrada de teste, com o selo de imagem com IA no canto de cima à direita."
    ai: true
    selo: "topo-dir"
    bloco: 1
  - src: "./assets/faixa-de-teste/teste-g-4x5.webp"
    alt: "Cartaz vertical com uma garrafa de Brazilian Ale sobre ilustração colorida, usado como imagem de teste."
    caption: "Cartaz vertical em 4:5, primeiro cartão do trilho."
    bloco: 1
  - src: "./assets/faixa-de-teste/teste-i-9x16.webp"
    alt: "Recorte vertical de uma estação de metrô com projeções nas paredes, usado como imagem de teste."
    caption: "Peça alta em 9:16, segundo cartão do trilho."
    ai: true
    bloco: 1
  - src: "./assets/faixa-de-teste/teste-j-2x1.webp"
    alt: "Recorte horizontal do rótulo amarelo e azul da Brazilian Ale, usado como imagem de teste."
    caption: "Prancha larga em 2:1, que desliza de lado no celular."
    simulated: true
    bloco: 2
  - src: "./assets/faixa-de-teste/teste-c-16x9.webp"
    alt: "Recorte da prancha da GEICO com um casal no carro e a lagartixa, usado como imagem de teste."
    caption: "Peça grande da dupla, em 16:9, marcada como simulada."
    simulated: true
    bloco: 3
  - src: "./assets/faixa-de-teste/teste-k-4x5-poster.webp"
    alt: "Filme curto de teste com o cartaz de brinde da Brazilian Ale, com controles e sem tocar sozinho."
    caption: "Filme de teste com controles nativos, a peça pequena da dupla."
    video:
      tipo: "filme"
      mp4: "/media/faixa-de-teste/teste-filme-4x5.mp4"
      webm: "/media/faixa-de-teste/teste-filme-4x5.webm"
    bloco: 3
  # Parede (4): primeiro saem os dois `detalhe` (do fim para o começo), depois as duas `media` do fim.
  - src: "./assets/faixa-de-teste/teste-d-16x9.webp"
    alt: "Recorte da prancha da Hotmart com um homem olhando por um telescópio, usado como imagem de teste."
    caption: "Quadro de referência em 16:9, marcado como detalhe."
    peso: "detalhe"
    titulo: "Quadro de referência"
  - src: "./assets/faixa-de-teste/teste-e-3x2.webp"
    alt: "Recorte de prancha com caixas de lanche infantil e brinquedos, usado como imagem de teste."
    caption: "Segundo detalhe. Recorte horizontal mais baixo que os outros."
    peso: "detalhe"
  - src: "./assets/faixa-de-teste/teste-f-1x1.webp"
    alt: "Recorte quadrado de prancha com piso xadrez e um assento sanitário, usado como imagem de teste."
    caption: "Peça quadrada, em 1:1, que desce para a parede."
    titulo: "Assento quadrado"
  - src: "./assets/faixa-de-teste/teste-h-4x5.webp"
    alt: "Cartaz vertical com a frase Entre o Tejo e o Guaíba, usado como imagem de teste."
    caption: "Cartaz vertical que desce para a parede: o último da lista."
  # Irmã de 16 peças (spec §8.3.4): quatro detalhes a mais, que descem todos para a parede.
  - src: "./assets/faixa-de-teste/teste-a-16x9.webp"
    alt: "Segundo recorte da prancha vermelha, repetido para encher a parede de teste."
    caption: "Treze: a prancha vermelha de novo, agora em miniatura."
    peso: "detalhe"
    titulo: "Prancha vermelha"
  - src: "./assets/faixa-de-teste/teste-f-1x1.webp"
    alt: "Segundo recorte quadrado do piso xadrez, repetido para encher a parede de teste."
    caption: "Quatorze: o quadrado repetido, na proporção natural."
    peso: "detalhe"
    titulo: "Quadrado repetido"
  - src: "./assets/faixa-de-teste/teste-g-4x5.webp"
    alt: "Segundo cartaz vertical da garrafa, repetido para encher a parede de teste."
    caption: "Quinze: o cartaz vertical da garrafa, miniatura da parede."
    peso: "detalhe"
    titulo: "Garrafa vertical"
  - src: "./assets/faixa-de-teste/teste-i-9x16.webp"
    alt: "Segundo recorte alto da estação de metrô, repetido para encher a parede de teste."
    caption: "Dezesseis: a estação alta, a última miniatura."
    peso: "detalhe"
    titulo: "Estação alta"
seoDescription: "Faixa de teste irmã do encarte: dezesseis peças, um filme com controles e a parede maior, só para os testes automáticos."
draft: false
---

Irmã da faixa-de-teste com 16 peças (spec §8.3.4): mede quanto a página cresce de 12 para 16
peças e troca o vídeo da dupla por um filme (video.tipo filme), para o teste do preload none. Só no build de teste.
