@c4-id:b73eb991-9966-db35-cc3d-4d91af013e6e @c4-related(c01292a7-a13a-2c8a-5335-9de968150c57)
Feature: Testata della pagina iniziale

  As a cliente del negozio
  I want trovare subito logo, ricerca, preferiti e carrello in una testata ordinata che resta in alto
  So that cercare e raggiungere gli articoli senza perdere i comandi principali mentre scorro

  @id(TSTT-2RHMB5) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: La barra superiore ha il messaggio al centro e lingua e tema a destra
    Given sono sulla pagina iniziale
    When guardo la prima riga
    Then vedo la barra superiore con il messaggio "Primo acquisto: -10% con" e il codice centrati
    And a destra vedo il pulsante della lingua e quello giorno/notte

  @id(TSTT-5YBZQW) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: La testata resta fissa in alto e la barra superiore scorre via
    Given sono su una pagina qualsiasi del sito
    When scorro la pagina verso il basso
    Then la barra superiore con il messaggio sullo sconto scorre via
    And la testata della seconda riga resta fissa in alto

  @id(TSTT-4JJJG3) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Il logo E Shop a sinistra porta alla home
    Given sono su una pagina qualsiasi del sito
    When guardo la testata
    Then a sinistra vedo il logo "E" con la scritta "Shop"
    And toccandolo vado alla home
    And logo, ricerca, preferiti e carrello hanno in ogni pagina la stessa disposizione, allineata ai margini del contenuto sotto

  @id(TSTT-5BGBBG) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: La ricerca sta al centro della testata, in ogni pagina, e porta al catalogo
    Given sono su una pagina qualsiasi del sito: Scopri, scheda articolo, personalizzazione, carrello, preferiti o pagamento
    When guardo la testata
    Then la barra di ricerca sta al centro e occupa tutto lo spazio libero tra il logo e i pulsanti a destra
    And dalle pagine interne, scrivendo una ricerca e premendo Invio, arrivo al catalogo con i risultati di quella ricerca
    And nella pagina iniziale i risultati si aggiornano mentre scrivo

  @id(TSTT-25XBT9) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Preferiti è un pulsante tondo con cuore e pallino del numero
    Given sono su una pagina qualsiasi del sito
    When guardo la testata sul bordo destro
    Then vedo "Preferiti" come pulsante tondo con l'icona di un cuore
    And il pallino con il numero compare solo se i preferiti sono più di 0

  @id(TSTT-5PU7GW) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Carrello è un pulsante a pillola con icona, testo e pallino del numero
    Given sono su una pagina qualsiasi del sito
    When guardo la testata sul bordo destro
    Then vedo "Carrello" come pulsante a pillola con icona, testo e un pallino con il numero degli articoli

  @id(TSTT-8VJC9V) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Tutti i controlli della testata sono veri pulsanti o link con nome e area di 44 pixel
    Given sono su una pagina del sito
    When guardo i controlli della barra superiore e della testata
    Then ognuno è un pulsante o un link con un nome per chi non vede
    And l'area che si può toccare è alta e larga almeno 44 pixel, anche per lingua e tema

  @id(TSTT-27HF7V) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: I nuovi testi sono tradotti in tutte le lingue del sito
    Given ho scelto Inglese o Spagnolo
    When guardo la barra superiore, la testata e la scena
    Then ogni nuovo testo è nella lingua scelta

  @id(TSTT-9WNNH7) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Ogni pagina ha un solo pulsante di ritorno, sopra il titolo, con la destinazione nel testo
    Given sono su una pagina interna: scheda articolo, personalizzazione, carrello, preferiti o pagamento
    When guardo la parte alta della pagina
    Then vedo un solo pulsante di ritorno, in stile secondario, sopra il titolo e nella stessa posizione in tutte le pagine
    And il testo dice dove porta: "← Torna al catalogo" (scheda articolo, personalizzazione, carrello e preferiti), "← Torna ai preferiti" (scheda aperta dai preferiti), "← Torna al carrello" (pagamento)
    And nel pagamento non c'è un secondo pulsante di ritorno
    And tornando al catalogo dalla scheda il filtro scelto resta selezionato

  @id(TSTT-5KTDDD) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: Ogni pagina ha un solo titolo principale
    Given sono su una pagina qualsiasi del sito: scheda articolo, personalizzazione, carrello, pagamento o preferiti
    When guardo il titolo della pagina
    Then c'è un solo titolo principale
    And lo stesso testo non è ripetuto in un secondo titolo dentro la pagina

  @id(TSTT-4AK6BP) @functional @c4-container @wiki(entity-b73eb991-9966-db35-cc3d-4d91af013e6e)
  Scenario: In fondo alla pagina iniziale c'è l'avviso sullo scopo del sito
    Given sono sulla pagina iniziale
    When scorro fino in fondo
    Then leggo, al termine della pagina: "Il sito è stato realizzato a scopo formativo e di creazione di un portfolio personale. Ogni articolo è stato creato tramite generazione di immagini con Gemini. Nessun acquisto reale può essere effettuato."
    And il testo usa lo stesso font del resto del sito
    And lo stesso testo, tradotto, compare in inglese e in spagnolo quando scelgo quelle lingue
    And la frase non compare nelle altre pagine, dove il piè di pagina mostra solo il collegamento "Resi e recesso"
