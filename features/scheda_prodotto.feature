@c4-id:dd29197b-b9a5-8ffc-6e16-66ad6720d572
Feature: Scheda prodotto

  As a cliente del negozio
  I want vedere i dettagli di un articolo
  So that decidere se mi interessa

  @id(SCHD-PRDT-MQI-010) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario Outline: Aprire la scheda di un articolo
    Given sono sulla pagina Scopri
    When tocco l'articolo "<articolo>"
    Then vedo la scheda con nome "<articolo>", prezzo <prezzo> euro e descrizione "<descrizione>"
    And il nome compare una sola volta, come unico titolo della pagina, in cima alla colonna di destra della scheda
    Examples:
    | articolo        | prezzo | descrizione                                                     |
    | Lampada Lume    | 89     | Paralume in lino e base in metallo. Luce calda e diffusa.       |
    | Specchio Orbita | 119    | Specchio tondo con bordo sottile in metallo.                    |
    | Portavaso Trama | 45     | Intreccio in rattan naturale con fondo impermeabile.            |
    | Vaso Duna       | 34     | Ceramica smaltata a mano con finitura opaca.                    |
    | Candela Vaniglia| 22     | Cera vegetale in vasetto di vetro riutilizzabile.               |
    | Cornice Atelier | 29     | Profilo in plastica con vetro antiriflesso.                        |

  @id(SCHD-PRDT-MQI-020) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Tornare al catalogo
    Given sto guardando la scheda di "Lampada Lume"
    When tocco "← Torna al catalogo"
    Then mi ritrovo sulla pagina Scopri

  @id(SCHD-PRDT-MQI-030) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Tornare al catalogo mantenendo il filtro
    Given ho scelto la categoria "Cornici"
    And sto guardando la scheda di "Cornice Atelier"
    When tocco "← Torna al catalogo"
    Then vedo la pagina Scopri con la categoria "Cornici" selezionata e 1 articolo

  @id(SCHD-PRDT-MQI-040) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario Outline: Leggere le informazioni di un articolo
    Given sono sulla scheda di "<articolo>"
    When guardo le informazioni dell'articolo
    Then vedo "<voce>": "<valore>"
    Examples:
    | articolo         | voce        | valore                                                            |
    | Lampada Lume     | Dimensioni  | altezza 45 cm, diametro paralume 28 cm, diametro base 16 cm       |
    | Lampada Lume     | Materiali   | lino, metallo, porta lampadina in acciaio inox                    |
    | Lampada Lume     | Provenienza | Made in Italy                                                     |
    | Specchio Orbita  | Dimensioni  | diametro 100 cm                                                   |
    | Specchio Orbita  | Materiali   | metallo, vetro, retro in truciolato                               |
    | Specchio Orbita  | Provenienza | Made in Italy                                                     |
    | Cornice Atelier  | Dimensioni  | 40 x 60 cm                                                        |
    | Cornice Atelier  | Materiali   | plastica, vetro antiriflesso, retro in sughero, ganci in acciaio  |
    | Cornice Atelier  | Provenienza | Made in Italy                                                     |
    | Candela Vaniglia | Dimensioni  | altezza 10 cm, diametro 8,5 cm, peso della cera 275 g             |
    | Candela Vaniglia | Materiali   | cera vegetale, vasetto in vetro                                   |
    | Candela Vaniglia | Provenienza | Made in Italy                                                     |
    | Portavaso Trama  | Dimensioni  | diametro esterno 34 cm, diametro interno 27 cm, altezza 33 cm     |
    | Portavaso Trama  | Materiali   | rattan naturale, fondo impermeabile                               |
    | Portavaso Trama  | Provenienza | Made in Italy                                                     |
    | Vaso Duna        | Dimensioni  | altezza 30 cm, diametro pancia 22 cm, imboccatura 13 cm, base 11 cm |
    | Vaso Duna        | Materiali   | ceramica smaltata                                                 |
    | Vaso Duna        | Colore      | bianco latte e arancione                                          |
    | Vaso Duna        | Provenienza | Made in Italy                                                     |

  @id(SCHD-PRDT-9HUQ3S) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Su schermi larghi la scheda ha due colonne: galleria a sinistra, dettagli a destra
    Given sono sulla scheda di "Lampada Lume" con una finestra larga almeno 900 pixel
    When guardo la scheda
    Then la galleria (immagine grande, frecce e miniature) occupa circa il 55% della larghezza, a sinistra
    And a destra vedo il titolo, il prezzo in evidenza, "Aggiungi" e il cuoricino, poi le informazioni
    And con una finestra più stretta la scheda ha una sola colonna, con immagine grande e miniature al centro

  @id(SCHD-PRDT-8SKTU5) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Le informazioni stanno in fondo, sotto Aggiungi
    Given sono sulla scheda di "Vaso Duna"
    When guardo la scheda
    Then vedo le informazioni dell'articolo (descrizione, materiali, dimensioni, colore dove c'è, provenienza) sotto "Aggiungi" e il cuoricino
    And sono in fondo alla colonna di destra, o in fondo alla scheda su schermi stretti

  @id(SCHD-PRDT-5WKGS6) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Prezzo in evidenza, poi Aggiungi e il cuoricino, subito sotto il titolo
    Given sono sulla scheda di "Lampada Lume"
    When guardo la scheda
    Then vedo il prezzo ben in evidenza subito sotto il titolo
    And subito sotto il prezzo vedo il pulsante "Aggiungi" (o "Aggiunto") e il cuoricino, prima delle informazioni

  @id(SCHD-PRDT-8HWQJN) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Il pulsante di ritorno sta sopra il titolo e dice dove porta
    Given sono sulla scheda di "Vaso Duna"
    When guardo la scheda
    Then vedo il pulsante "← Torna al catalogo" sopra le due colonne, nella stessa posizione delle altre pagine
    And è l'unico pulsante di ritorno della pagina, in stile secondario

  @id(SCHD-PRDT-47NAJ7) @functional @c4-container @wiki(entity-dd29197b-b9a5-8ffc-6e16-66ad6720d572)
  Scenario: Titolo, prezzo e Aggiungi si vedono senza scorrere
    Given la finestra del browser misura 1440 per 900 pixel
    When apro la scheda di un articolo
    Then vedo titolo, prezzo e "Aggiungi" senza dover scorrere la pagina
