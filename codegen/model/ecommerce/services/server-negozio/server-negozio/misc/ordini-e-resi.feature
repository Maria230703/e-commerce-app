@c4-id:50faddec-e1ab-6f69-4ca9-df027e199ed9
Feature: Ordini e resi nel server

  As a negozio
  I want registrare i resi sugli ordini e ripetere sul server tutte le verifiche
  So that che il reso sia corretto anche se il browser viene aggirato

  @id(SRVR-NGZ-ORDN-E-RESI-7XTUR7) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Il server trova l'ordine con numero ed email
    Given esiste un ordine con numero ed email
    When il server riceve la ricerca in una richiesta POST
    Then confronta l'email senza distinguere maiuscole e spazi
    And se numero o email non corrispondono risponde sempre con lo stesso errore generico
    And non restituisce l'indirizzo di spedizione né altri dati personali

  @id(SRVR-NGZ-ORDN-E-RESI-6QV4E2) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Il termine di 14 giorni dalla data dell'ordine
    Given la data corrente è passata come parametro alla verifica
    When controllo un ordine confermato
    Then il reso è possibile fino a 14 giorni dalla data dell'ordine, estremi compresi
    And dopo 14 giorni il server risponde "Il termine di 14 giorni per il reso è scaduto."

  @id(SRVR-NGZ-ORDN-E-RESI-968VR3) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Righe rendibili e non rendibili
    Given un ordine con articoli del catalogo e una cornice personalizzata
    When il server valuta le righe
    Then gli articoli del catalogo sono rendibili fino alla quantità residua
    And la cornice personalizzata non è rendibile
    And una riga già resa per intero risulta "Già reso"

  @id(SRVR-NGZ-ORDN-E-RESI-9Y7VH8) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Quantità residua
    Given una riga acquistata in 3 pezzi di cui 2 già inclusi in un reso
    When chiedo il reso di 2 pezzi
    Then il server rifiuta la richiesta oltre la quantità residua di 1

  @id(SRVR-NGZ-ORDN-E-RESI-8KEDKK) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Rimborso stimato in centesimi
    Given un ordine con sconto coupon e spedizione pagata
    When calcolo il rimborso di alcune righe
    Then è la somma dei prezzi pagati per gli articoli resi, al netto della quota di sconto in proporzione al loro valore
    And la spedizione si rimborsa solo se tutte le righe dell'ordine vengono rese
    And il calcolo è in centesimi

  @id(SRVR-NGZ-ORDN-E-RESI-3GB9Q7) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Stato dell'ordine dopo il reso
    Given un ordine con righe rendibili
    When il reso richiede per intero tutte le righe rendibili
    Then lo stato dell'ordine diventa "Reso richiesto"
    And se resta qualcosa da rendere lo stato diventa "Reso parziale richiesto"
    And gli altri stati restano com'erano

  @id(SRVR-NGZ-ORDN-E-RESI-9JB59N) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Codice del reso
    Given il server accetta un reso
    When genera il codice
    Then ha il formato RES-AAAAMMGG-NNN, con la data del giorno e un numero progressivo di tre cifre
    And lo stato del reso è "Richiesto"

  @id(SRVR-NGZ-ORDN-E-RESI-2XU4Y9) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Il reso viene salvato nell'ordine, senza dati personali in più
    Given il server accetta un reso
    When salva
    Then nel file degli ordini l'ordine contiene l'elenco dei resi con codice, data, righe e quantità, motivo, nota, rimborso stimato e stato
    And non vengono aggiunti dati personali rispetto a quelli già presenti

  @id(SRVR-NGZ-ORDN-E-RESI-599GUW) @functional @c4-component @wiki(entity-50faddec-e1ab-6f69-4ca9-df027e199ed9)
  Scenario: Le verifiche si ripetono lato server
    Given una richiesta di reso che aggira il browser
    When arriva al server
    Then il server verifica termine, idoneità delle righe, quantità, motivo, nota di massimo 300 caratteri e stato di pagamento
    And un ordine con bonifico in attesa risponde "Questo ordine non risulta ancora pagato: non è possibile richiedere un reso."
