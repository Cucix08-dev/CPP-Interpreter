# CPP-Interprete

Un interprete ed editor C++ interattivo basato sul web, progettato per scrivere, testare ed eseguire codice C++ direttamente dal browser senza necessità di installazioni locali o compilatori esterni.

## Caratteristiche principali

- **Esecuzione diretta nel browser:** Scrivi ed esegui codice C++ al volo tramite un'interfaccia web leggera e reattiva.
- **Zero dipendenze lato client:** Costruito interamente con tecnologie web standard (HTML, CSS e JavaScript), facile da ospitare su qualsiasi server statico o GitHub Pages.
- **Interfaccia intuitiva:** Struttura pulita pensata per studenti, sviluppatori o chiunque voglia sperimentare rapidamente con la sintassi C++.

## Struttura del progetto

```text
CPP-Interprete/
├── css/            # Fogli di stile per l'interfaccia grafica
├── js/             # Logica dell'interprete e gestione dell'esecuzione
├── index.html      # Pagina principale dell'applicazione
├── 404.html        # Pagina di errore personalizzata
└── LICENSE         # Licenza MIT
```

## Installazione e utilizzo locale

Essendo un progetto puramente web, non richiede processi di compilazione o build:

1. **Clona il repository:**
   ```bash
   git clone https://github.com
   ```

2. **Apri la cartella del progetto:**
   ```bash
   cd CPP-Interprete
   ```

3. **Avvia l'applicazione:**
   Apri il file `index.html` direttamente nel tuo browser preferito, oppure avvia un server locale (ad esempio con l'estensione *Live Server* di VS Code o Python):
   ```bash
   python -m http.server 8000
   ```
   Quindi visita `http://localhost:8000`.

## Come contribuire

I contributi sono sempre benvenuti! Se desideri migliorare il progetto:

1. Fai un **Fork** del repository.
2. Crea un nuovo branch per la tua modifica (`git checkout -b feature/nuova-funzionalita`).
3. Esegui il commit delle modifiche (`git commit -m 'Aggiunta nuova funzionalità'`).
4. Fai il push sul branch (`git push origin feature/nuova-funzionalita`).
5. Apri una **Pull Request**.

## Licenza

Questo progetto è distribuito sotto la **Licenza MIT**. Consulta il file [LICENSE](LICENSE) per maggiori dettagli.
