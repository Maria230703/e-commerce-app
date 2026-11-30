@c4-id:3cefbedd-3090-8275-b84d-9096dd792b31
Feature: Resi e recesso (simulati)

  As a cliente del negozio
  I want sapere come si rende un articolo e richiedere il reso entro 14 giorni
  So that comprare con serenità, sapendo che il reso è chiaro e gratuito, in un prototipo senza resi reali

  @id(RESI-E-RCSS-4AZRKU) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: La pagina Resi e recesso spiega le regole
    Given sono nella pagina "Resi e recesso"
    When la leggo
    Then trovo il termine di 14 giorni dalla data dell'ordine confermato, con la nota che nel prototipo la consegna è simulata mentre la legge conta dalla consegna
    And trovo come richiedere il reso, con il pulsante "Richiedi un reso"
    And trovo che le cornici personalizzate non si rendono, con il motivo "Le cornici personalizzate non possono essere rese perché realizzate su misura (art. 59 del Codice del consumo)."
    And trovo che le spese di restituzione sono a carico del negozio, con etichetta di reso gratuita simulata
    And trovo che il rimborso arriva entro 14 giorni dalla comunicazione, in modo simulato
    And vedo l'avviso "Prototipo di tirocinio: nessun reso reale"

  @id(RESI-E-RCSS-4N49KU) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Il collegamento Resi e recesso sta in fondo a tutte le pagine
    Given sono su una pagina qualsiasi del sito
    When scorro in fondo
    Then vedo il collegamento "Resi e recesso" nel piè di pagina, nello stile del sito
    And l'avviso sullo scopo formativo resta solo nella pagina iniziale

  @id(RESI-E-RCSS-98NW3A) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Il collegamento sta anche nel pagamento e nella conferma d'ordine
    Given sono nella pagina del pagamento
    When guardo sopra il pulsante "Conferma ordine"
    Then vedo il collegamento "Resi e recesso"
    And lo stesso collegamento compare nella conferma d'ordine, insieme a "Richiedi un reso"

  @id(RESI-E-RCSS-8BKJZ7) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Le schede degli articoli annunciano il reso gratuito
    Given sono sulla scheda di un articolo del catalogo
    When guardo sotto il prezzo
    Then leggo "Reso gratuito entro 14 giorni" con il collegamento alla pagina "Resi e recesso"

  @id(RESI-E-RCSS-8WN4V9) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Le cornici personalizzate sono segnalate come non rendibili
    Given sono nel configuratore della cornice o ho una cornice personalizzata nel carrello
    When guardo la pagina
    Then leggo "Le cornici personalizzate non sono rendibili"

  @id(RESI-E-RCSS-2EQ783) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: La pagina Richiedi un reso ha un solo titolo ed è raggiungibile da più punti
    Given sono nel sito
    When cerco dove richiedere un reso
    Then la pagina "Richiedi un reso" ha un solo titolo principale
    And la raggiungo dal piè di pagina, dall'informativa "Resi e recesso" e dalla conferma d'ordine
    And dalla conferma d'ordine il numero d'ordine è già scritto e l'email va comunque inserita

  @id(RESI-E-RCSS-8M69QQ) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Passo 1: trovare l'ordine
    Given sono al passo "Trova l'ordine"
    When scrivo "Numero d'ordine" ed "Email" e cerco
    Then i dati viaggiano nel corpo di una richiesta POST e mai nell'indirizzo
    And l'email vale anche se scritta in maiuscolo o con spazi attorno
    And se non c'è corrispondenza leggo "Non troviamo un ordine con questi dati." senza sapere quale dei due è sbagliato
    And dopo la ricerca leggo "Ordine N° … · Stato: …" con lo stato aggiornato

  @id(RESI-E-RCSS-72DMB3) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Passo 2: scegliere gli articoli e il motivo
    Given ho trovato il mio ordine
    When guardo le righe dell'ordine
    Then ogni riga mostra la quantità acquistata e, se rendibile, una casella di selezione e la quantità da 1 alla residua
    And le righe non rendibili restano visibili e disattivate con il motivo "Cornice personalizzata: non rendibile" oppure "Già reso"
    And devo scegliere un motivo tra "Non corrisponde a ciò che mi aspettavo", "Difettoso o danneggiato", "Ho cambiato idea" e "Altro"
    And posso scrivere una nota facoltativa di massimo 300 caratteri

  @id(RESI-E-RCSS-55KASH) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Passo 3: riepilogo e conferma del reso
    Given ho scelto articoli, quantità e motivo
    When guardo il riepilogo
    Then vedo articoli e quantità, il rimborso stimato con due decimali e la virgola, "Spedizione di reso: gratuita (etichetta simulata)" e l'avviso del prototipo
    And toccando "Conferma reso" il pulsante diventa "Invio in corso…" e si disattiva finché il server risponde

  @id(RESI-E-RCSS-847Q83) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Passo 4: conferma con il codice del reso
    Given il server ha accettato il reso
    When vedo la conferma
    Then leggo il codice del reso generato dal server nel formato RES-AAAAMMGG-NNN e lo stato "Richiesto"
    And leggo le istruzioni simulate "Imballa gli articoli, applica l'etichetta e consegna il pacco"
    And leggo "Nel prototipo non viene inviata nessuna email: conserva il codice"
    And trovo il pulsante "Torna al catalogo"

  @id(RESI-E-RCSS-9V365F) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: Gli errori sono collegati ai campi e annunciati
    Given compilo il modulo in modo sbagliato
    When invio
    Then leggo "Seleziona almeno un articolo.", "Scegli un motivo.", "Il termine di 14 giorni per il reso è scaduto." oppure "Questo ordine non risulta ancora pagato: non è possibile richiedere un reso."
    And ogni errore è collegato al suo campo con aria-describedby e annunciato con role="alert"

  @id(RESI-E-RCSS-4JZN3W) @functional @c4-component @wiki(entity-3cefbedd-3090-8275-b84d-9096dd792b31)
  Scenario: L'indicatore dei passi dice a che punto sono e il focus segue
    Given sono nel modulo di reso
    When cambio passo
    Then l'indicatore mostra il passo corrente in grassetto con aria-current="step"
    And il focus va al titolo del nuovo passo
