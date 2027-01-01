# RAGE ROOM 3D

**[▶ Jogar agora — Rage Room 3D](https://igones777.github.io/rage-room-3d/)**

Acesse o jogo online pelo navegador, sem instalar o projeto. WebGL e aceleração gráfica são recomendados.

## Visão geral do projeto — Igones

Simulador de descompressão em primeira pessoa com Three.js e WebGL, controles de movimento, câmera e golpes interativos.


Simulador de descompressão em primeira pessoa, feito com Three.js e WebGL. O projeto é estático e inclui o Three.js localmente. Não há API, conta, CDN ou backend.

## Jogar

No Windows, com Node.js instalado, extraia o projeto e abra **iniciar.bat**. Acesse http://127.0.0.1:8080 caso o navegador não abra automaticamente. Mantenha a janela do servidor aberta.

Em outros sistemas, execute **node serve.mjs** na pasta e abra o mesmo endereço. Abrir index.html diretamente por file:// não funciona em todos os navegadores devido aos módulos JavaScript.

## Controles

- **Jogar** inicia a sessão. O navegador pode pedir captura do mouse.
- **W A S D** move. Mouse olha. Se a captura não estiver disponível, arraste sobre a cena ou use as setas.
- **Clique esquerdo** ou **Q** usa a mão esquerda.
- **Clique direito** ou **E** usa a mão direita.
- **F** executa os dois golpes juntos. Também é possível soltar Q e E juntos ou clicar com os dois botões.
- Segure e solte para aumentar a intensidade. **Espaço** executa um golpe rápido alternando as mãos.
- **Esc** pausa e libera o mouse. **R** reinicia a sessão.
- Em telas de toque, use o direcional e os botões na tela. Arraste a cena para olhar.

O contato depende da mira e da distância. O alvo apenas reage, não ataca. O contador registra golpes executados e a sequência registra contatos seguidos.

## Personalização

O menu permite editar cores, cabelo, barba, roupa, luvas e proporções do personagem. Em **Escolher alvo**, crie modelos procedurais próprios ou importe um GLB com materiais e texturas embutidos, de até 25 MB. O modelo é normalizado para aproximadamente 1,9 m e deve estar voltado para +Z. A primeira animação embutida é reproduzida quando houver.

As configurações ficam no armazenamento local do navegador. Arquivos GLB importados ficam no IndexedDB do mesmo navegador e origem. Limpar os dados do site apaga essas personalizações. Lula e Bolsonaro têm retratos licenciados projetados em rostos 3D procedurais. A geometria é aproximada e os rostos não são digitalizações 3D das pessoas. Atlas usa uma cabeça digitalizada de outro modelo, como personagem fictício.

Os golpes têm preparação, extensão e retorno, com intensidade variável e animações independentes por mão. O contato produz recuo físico da cabeça, dos braços e do tronco conforme o ponto atingido. Impactos no rosto deixam manchas leves de contusão, removidas ao reiniciar a sessão ou trocar de alvo. Não há poderes especiais.

## GitHub Pages

Publique o conteúdo desta pasta na raiz de uma branch, ou em uma pasta configurada para Pages. Em **Settings → Pages**, selecione a branch e a pasta correspondente. O arquivo .nojekyll já está incluído. Todos os caminhos do jogo são relativos, inclusive quando publicado em uma subpasta.

## Estrutura

- **index.html** e **style.css** — interface e HUD
- **src/main.js** — câmera, entrada, movimento, golpes e ciclo de renderização
- **src/room.js** — ambiente industrial, materiais e iluminação
- **src/models.js** — modelos, rosto, roupa e luvas
- **src/effects.js** — partículas, marcas de impacto e áudio sintetizado
- **src/ui.js** — menus e editores
- **src/storage.js** — preferências e importação GLB
- **vendor/** — Three.js e licença MIT
- **assets/head-scan/** — digitalização e texturas do alvo Atlas, com licença CC BY 3.0

## Créditos da digitalização

“Infinite, 3D Head Scan”, de Lee Perry-Smith / Infinite-Realities, baseado em trabalho da TripleGangers. Licença [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Arquivos obtidos do [repositório oficial do Three.js](https://github.com/mrdoob/three.js/tree/r188/examples/models/gltf/LeePerrySmith). O modelo foi recortado e redimensionado em tempo de execução. A licença original acompanha os arquivos. A digitalização é usada apenas no personagem fictício Atlas e não implica endosso.

## Créditos dos retratos

- Lula — Ricardo Stuckert / Palácio do Planalto. [Arquivo original](https://commons.wikimedia.org/wiki/File:Foto_oficial_de_Luiz_In%C3%A1cio_Lula_da_Silva_(rosto).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- Bolsonaro — Alan Santos / Palácio do Planalto. [Arquivo original](https://commons.wikimedia.org/wiki/File:Jair_Bolsonaro,_Presidente_da_Rep%C3%BAblica_Federativa_do_Brasil_(cropped).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

As fotos foram recortadas e reprojetadas em malhas procedurais. A inclusão não implica endosso dos fotógrafos ou das pessoas retratadas. A experiência é uma representação satírica fictícia.

## Desempenho

Em **Configurações**, escolha qualidade leve, média ou alta. O modo leve desativa sombras dinâmicas e reduz a resolução. WebGL 2 e aceleração gráfica são recomendados. O cenário, os efeitos e o áudio são gerados localmente.
