@c4-id:98f295c7-ba88-5b12-290b-815a8c0ac139
Feature: Compra il look

  As a cliente del negozio
  I want vedere gli oggetti abbinati in una stanza
  So that trovare ispirazione e arrivare agli articoli che mi piacciono

  @id(CMPR-IL-LOOK-JMT-010) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Vedere la scena prima del catalogo
    Given il negozio ha 6 articoli
    When apro la pagina Scopri
    Then vedo la scena "Angolo soggiorno" con 4 punti cliccabili
    And la scena compare sopra l'elenco degli articoli

  @id(CMPR-IL-LOOK-JMT-020) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Vedere il titolo sotto la scena e prima dell'ordinamento
    Given il negozio ha 6 articoli
    When apro la pagina Scopri
    Then vedo "Scopri" sotto la scena "Compra il look"
    And vedo "Scopri" prima del campo "Ordina per"
    And la ricerca sta nella testata fissa in alto, non più sotto il titolo

  @id(CMPR-IL-LOOK-JMT-030) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario Outline: Aprire un articolo dalla scena in due passaggi
    Given sono sulla pagina Scopri
    When tocco, clicco o premo Invio o Spazio sul punto di "<articolo>" sulla scena
    Then accanto al punto compare il nome "<articolo>" in un pulsante a pillola con la freccia "›" e il punto passa da "+" a "×"
    And la scheda non si è ancora aperta, e il solo passaggio del mouse non apre nulla
    When tocco il pulsante con il nome
    Then vedo la scheda con nome "<articolo>" e prezzo <prezzo> euro
    Examples:
    | articolo        | prezzo |
    | Cornice Atelier | 29     |
    | Lampada Lume    | 89     |
    | Vaso Duna       | 34     |
    | Portavaso Trama | 45     |

  @id(CMPR-IL-LOOK-JMT-040) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Tornare alla scena dalla scheda
    Given ho aperto la scheda di "Lampada Lume" dalla scena
    When torno indietro
    Then mi ritrovo sulla pagina Scopri con la scena visibile

  @id(CMPR-IL-LOOK-JMT-050) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: La scena non cambia il catalogo
    Given il negozio ha 6 articoli
    When apro la pagina Scopri
    Then sotto la scena vedo ancora 6 articoli

  @id(CMPR-IL-LOOK-7TS5TT) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Chiudere il nome con un secondo tocco sullo stesso punto
    Given sulla scena è aperto il nome di "Lampada Lume"
    When tocco di nuovo il punto di "Lampada Lume"
    Then il nome si chiude e il punto torna a "+"

  @id(CMPR-IL-LOOK-39SA6H) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Aprire un altro punto chiude il nome precedente
    Given sulla scena è aperto il nome di "Lampada Lume"
    When tocco il punto di "Vaso Duna"
    Then si apre il nome di "Vaso Duna" e quello di "Lampada Lume" si chiude
    And c'è un solo nome aperto alla volta

  @id(CMPR-IL-LOOK-3HDWAJ) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Toccare fuori dai punti chiude il nome
    Given sulla scena è aperto il nome di "Cornice Atelier"
    When tocco fuori dai punti e dal nome
    Then il nome si chiude

  @id(CMPR-IL-LOOK-43CDAP) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Esc chiude il nome e il focus torna sul punto
    Given sulla scena è aperto il nome di "Portavaso Trama"
    When premo Esc
    Then il nome si chiude
    And il focus torna sul punto di "Portavaso Trama"

  @id(CMPR-IL-LOOK-88BU4W) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Il nome compare dal lato con più spazio, senza coprire altro
    Given sulla scena è aperto il nome di un articolo
    When guardo dove compare
    Then compare sul lato del punto con più spazio
    And non esce dall'immagine e non copre gli altri punti
    And ha una leggera ombra per leggersi su parti chiare e scure, compare in 150 millisecondi e senza animazione se è attiva la preferenza "riduci movimento"

  @id(CMPR-IL-LOOK-9PKF8V) @functional @c4-container @wiki(entity-98f295c7-ba88-5b12-290b-815a8c0ac139)
  Scenario: Il punto è un pulsante accessibile e il nome si raggiunge con Tab
    Given sono sulla scena
    When guardo i punti con uno screen reader o con la tastiera
    Then ogni punto è un pulsante con etichetta che include il nome, per esempio "Mostra Lampada Lume", e dichiara se è aperto
    And con Tab, dopo il punto aperto, si raggiunge il pulsante con il nome
    And lo stato aperto si riconosce dal simbolo "×", non solo dal colore
    And i nomi vengono dai dati degli articoli e sono tradotti come il resto del sito
