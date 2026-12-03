@c4-id:7d40d91f-0bed-f5f3-4479-83b4d838c2ee
Feature: Preferiti e carrello collegati

  As a cliente del negozio
  I want passare gli articoli dai preferiti al carrello e dal carrello ai preferiti
  So that non perdere ciò che mi interessa e comprare più in fretta

  @id(PRFR-E-CRRL-365ZZ2) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Aggiungere al carrello un articolo dei preferiti
    Given "Vaso Duna" è tra i preferiti e non è nel carrello
    When nella pagina Preferiti tocco "Aggiungi" su "Vaso Duna"
    Then il pulsante diventa "Aggiunto", come nelle card del catalogo
    And compare per 3 secondi "Aggiunto al carrello" con il collegamento "Vedi carrello"
    And "Vaso Duna" resta tra i preferiti
    And se l'articolo è già nel carrello il pulsante mostra già "Aggiunto"

  @id(PRFR-E-CRRL-2YUAWD) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Aggiungere tutti i preferiti al carrello
    Given ho tra i preferiti "Vaso Duna", "Lampada Lume" e "Cornice Atelier" e nel carrello c'è "Vaso Duna"
    When sopra l'elenco tocco "Aggiungi tutti al carrello"
    Then vengono aggiunti solo gli articoli mancanti, "Lampada Lume" e "Cornice Atelier"
    And compare per 3 secondi "2 articoli aggiunti al carrello" con il collegamento "Vedi carrello"
    And i tre articoli restano tra i preferiti

  @id(PRFR-E-CRRL-78PN9H) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Aggiungi tutti non compare se sono già tutti nel carrello
    Given tutti gli articoli dei preferiti sono già nel carrello
    When apro la pagina Preferiti
    Then il pulsante "Aggiungi tutti al carrello" non compare

  @id(PRFR-E-CRRL-5VKDD4) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Salvare nei preferiti una riga del carrello
    Given nel carrello c'è 2 volte "Vaso Duna" e non è tra i preferiti
    When nella riga tocco "Salva nei preferiti"
    Then la riga sparisce dal carrello e "Vaso Duna" è tra i preferiti
    And compare per 5 secondi "Spostato nei preferiti" con il pulsante "Annulla"
    And i conteggi nella testata si aggiornano subito

  @id(PRFR-E-CRRL-9CN2TP) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Annullare lo spostamento nei preferiti
    Given ho appena spostato nei preferiti la riga "Vaso Duna" che aveva quantità 2
    When entro 5 secondi tocco "Annulla"
    Then la riga "Vaso Duna" torna nel carrello con quantità 2
    And "Vaso Duna" non è più tra i preferiti aggiunti da quell'azione

  @id(PRFR-E-CRRL-2WMCS3) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Articolo già nei preferiti
    Given nel carrello c'è "Vaso Duna" ed è già tra i preferiti
    When guardo la riga
    Then il pulsante dice "Già nei preferiti" ed è disattivato
    And "Rimuovi" resta com'è

  @id(PRFR-E-CRRL-4JQ6CN) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Le cornici personalizzate non si salvano nei preferiti
    Given nel carrello c'è una cornice personalizzata
    When guardo la sua riga
    Then non c'è il pulsante "Salva nei preferiti"

  @id(PRFR-E-CRRL-62BSED) @functional @c4-component @wiki(entity-7d40d91f-0bed-f5f3-4479-83b4d838c2ee)
  Scenario: Cuore e Salva nei preferiti condividono lo stato e sono annunciati
    Given sono su una pagina qualsiasi
    When tocco il cuore di un articolo oppure "Salva nei preferiti"
    Then i preferiti si aggiornano allo stesso modo e il conteggio nella testata cambia subito
    And i messaggi sono annunciati agli screen reader
    And i pulsanti hanno etichette complete, per esempio "Aggiungi Vaso Duna al carrello"

  @id(PRFR-E-CRRL-9ME85P) @functional @c4-component @traces(PRFR-BSO-030)
  Scenario: Rimuovere un articolo direttamente dall'elenco dei preferiti
    Given "Vaso Duna" è tra i preferiti e sono nella pagina Preferiti
    When tocco "Rimuovi" su "Vaso Duna"
    Then "Rimuovi" sta sotto il pulsante "Aggiungi" di ogni articolo, con l'etichetta completa "Rimuovi Vaso Duna dai preferiti"
    And "Vaso Duna" sparisce subito dall'elenco e dai preferiti, senza chiedere conferma
    And il conteggio nella testata si aggiorna subito e il carrello non cambia
    And se era l'ultimo articolo compare il messaggio di nessun preferito
