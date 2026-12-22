# Guida alla Pubblicazione su Firebase Hosting

Tutti i file di configurazione (`firebase.json`, `.firebaserc`, `.github/workflows/firebase-hosting.yml`, script `npm run deploy`) sono predisposti.

---

### Risoluzione dell'errore su GitHub Actions (`Deploy to Firebase Hosting`)

Nel workflow GitHub, gli step di installazione (`npm ci`) e build (`npm run build`) vanno a buon fine; il fallimento nello step finale **Deploy to Firebase Hosting** avviene quando manca o non è valido il secret del Service Account su GitHub oppure quando il sito Firebase Hosting non è ancora stato attivato sul progetto.

Per collegare correttamente GitHub a Firebase Hosting:

#### Opzione A — Automatica da terminale (Consigliata)
Nella cartella locale del repository esegui:
```bash
npx firebase login
npx firebase init hosting:github
```
Quando richiesto:
1. Seleziona il tuo progetto Firebase reale (es. `edureligioni` o l'ID assegnato da Firebase).
2. Indica `dist` come cartella pubblica e conferma la riscrittura SPA (`index.html`).
3. Conferma il collegamento a `riefolog-cyber/calendario-religioni`: Firebase CLI creerà automaticamente il Service Account e salverà il secret nei GitHub Actions Secrets.

#### Opzione B — Inserimento manuale del Secret su GitHub
1. Apri la **Console Firebase** > **Impostazioni progetto** > **Account di servizio** > **Genera nuova chiave privata** (scarica il file `.json`).
2. Verifica nella sezione **Hosting** della Console Firebase di aver cliccato **Inizia** almeno una volta per attivare il servizio.
3. Su GitHub vai in **Settings** > **Secrets and variables** > **Actions** > **New repository secret**:
   - **Name**: `FIREBASE_SERVICE_ACCOUNT_EDURELIGIONI`
   - **Secret**: incolla l'intero contenuto del file `.json` scaricato.
   *(Il workflow legge automaticamente il `project_id` direttamente dal JSON del Service Account).*
4. Rilancia il workflow dalla scheda **Actions** di GitHub (**Re-run all jobs**).

---

### Metodo Alternativo: Pubblicazione diretta da Terminale

Se preferisci pubblicare manualmente senza passare da GitHub Actions:
```bash
npx firebase login
npx firebase use --add
npm run deploy
```

---

### Nota sulle funzionalità AI in Hosting Statico vs Server
- **Su Firebase Hosting (statico)**: l'app pubblica l'intero calendario 2026, le schede didattiche integrate offline, gli appunti salvati in locale, la modalità LIM, la stampa e la **Sfida Quiz** interattiva.
- **Con backend Node/Express (`npm start`)**: oltre a tutte le funzioni sopra, sono attivi gli endpoint `/api/*` con generazione dinamica Gemini e cache SQLite lato server (usando la chiave configurata in **Settings > Secrets**).
