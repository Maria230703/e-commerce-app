@c4-id:bd43ab9c-56da-6742-9ed3-b1f2db1b2019
Feature: Passi dell'acquisto

  As a cliente del negozio
  I want capire a che punto sono nel carrello e nel pagamento
  So that completare l'acquisto senza perdermi e sapere cosa manca

  @id(PSS-ACQS-985JD4) @functional @c4-component @wiki(entity-bd43ab9c-56da-6742-9ed3-b1f2db1b2019)
  Scenario: I passi dell'acquisto mostrano a che punto sono
    Given sono sulla pagina del carrello, del pagamento o dopo la conferma dell'ordine
    When guardo la parte alta della pagina
    Then vedo "Carrello → Dati e pagamento → Conferma"
    And il passo corrente è in grassetto e segnato come passo corrente per gli screen reader, non solo dal colore
    And nel carrello il passo corrente è "Carrello", nel pagamento "Dati e pagamento", dopo la conferma "Conferma"

  @id(PSS-ACQS-9GX4Y7) @functional @c4-component @wiki(entity-bd43ab9c-56da-6742-9ed3-b1f2db1b2019)
  Scenario: Un passo già completato si può toccare solo se si torna senza perdere dati
    Given sono nella pagina del pagamento
    When non ho ancora inserito nessun dato né scelto un metodo di pagamento
    Then il passo "Carrello" è un collegamento che porta al carrello
    And appena inserisco un dato o scelgo un metodo, "Carrello" smette di essere un collegamento
    And dopo la conferma dell'ordine nessun passo è un collegamento
