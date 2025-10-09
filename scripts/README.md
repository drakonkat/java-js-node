# Script di Pulizia Runtime

Questa cartella contiene script automatici per la gestione e pulizia della cartella `runtime` utilizzata dal sistema NodeJavaRunner.

## Script Disponibili

### `cleanup-runtime.js`

Script principale per la pulizia della cartella runtime contenente JRE scaricati e file temporanei.

#### Funzionalità

- ✅ **Verifica esistenza** della cartella runtime prima dell'eliminazione
- ✅ **Eliminazione ricorsiva** di tutto il contenuto
- ✅ **Gestione errori avanzata** per file in uso e permessi insufficienti
- ✅ **Feedback dettagliato** con analisi e riepilogo operazioni
- ✅ **Modalità dry-run** per vedere cosa verrebbe eliminato
- ✅ **Conferma interattiva** prima dell'eliminazione
- ✅ **Opzione force** per eliminazione forzata
- ✅ **Supporto variabili ambiente** per configurazione

#### Utilizzo

```bash
# Modalità interattiva (richiede conferma)
node scripts/cleanup-runtime.js

# Salta conferma
node scripts/cleanup-runtime.js --yes

# Modalità dry-run (mostra cosa verrebbe eliminato)
node scripts/cleanup-runtime.js --dry-run

# Modalità verbosa
node scripts/cleanup-runtime.js --verbose

# Forza eliminazione
node scripts/cleanup-runtime.js --force

# Specifica cartella runtime personalizzata
node scripts/cleanup-runtime.js --runtime-dir=./custom-runtime

# Aiuto
node scripts/cleanup-runtime.js --help
```

#### Comandi NPM

```bash
# Pulizia interattiva
npm run cleanup-runtime

# Dry-run tramite npm
npm run cleanup-runtime-dry
```

#### Variabili Ambiente

- `JAVA_RUNNER_WORKDIR` - Specifica cartella runtime personalizzata
- `JEST_RUNTIME_CLEANUP_VERBOSE` - Abilita logging verboso per hook Jest
- `JEST_RUNTIME_CLEANUP_DRY_RUN` - Abilita dry-run per hook Jest
- `JEST_RUNTIME_CLEANUP_FORCE` - Forza eliminazione per hook Jest
- `JEST_RUNTIME_CLEANUP_DISABLE` - Disabilita completamente il cleanup hook

#### Esempio Output

```
🚀 Runtime Cleaner avviato...
🔍 Analizzando cartella runtime...

📊 ANALISI CARTELLA RUNTIME
==================================================
📁 Posizione: /path/to/project/runtime
📏 Dimensione totale: 156.78 MB
📁 Cartelle: 3
📄 File: 2

🗂️  JRE INSTALLATE (2):
   • jre-11-linux-x64 - 89.45 MB
   • jre-17-linux-x64 - 67.33 MB

📦 FILE JAR (1):
   • app.jar - 1.2 MB
==================================================

⚠️  ATTENZIONE: Verranno eliminati 156.78 MB di dati!

Sei sicuro di voler continuare? (s/N): s

🗑️  Iniziando pulizia...
✅ File eliminati: 2
✅ Cartelle eliminate: 3
✅ Nessun errore durante l'operazione
==================================================
✅ Pulizia completata con successo!
```

## Hook Jest

### `test/hooks/runtime-cleanup-hook.js`

Hook automatico per Jest che esegue la pulizia della cartella runtime dopo tutti i test.

#### Funzionalità

- 🔄 **Esecuzione automatica** dopo tutti i test
- ⚙️ **Configurabile** tramite variabili ambiente
- 🚫 **Disabilitazione automatica** in modalità watch
- 📝 **Logging opzionale** per debug
- 🛡️ **Gestione errori sicura** (non fa fallire i test)

#### Configurazione

Il hook è automaticamente registrato nelle configurazioni Jest esistenti:
- `package.json` - configurazione principale
- `test/jest.config.js` - configurazioni multiple

#### Variabili Ambiente per Hook

- `JEST_RUNTIME_CLEANUP_DISABLE=true` - Disabilita completamente
- `JEST_RUNTIME_CLEANUP_VERBOSE=true` - Abilita logging dettagliato
- `JEST_RUNTIME_CLEANUP_DRY_RUN=true` - Modalità dry-run
- `JEST_RUNTIME_CLEANUP_FORCE=true` - Forza eliminazione
- `JEST_RUNTIME_CLEANUP_AFTER_EACH=true` - Pulizia dopo ogni test

#### Esempio Configurazione

```javascript
// In .env o environment
JEST_RUNTIME_CLEANUP_VERBOSE=true
JEST_RUNTIME_CLEANUP_DRY_RUN=true
```

## Integrazione CI/CD

Per l'uso in ambiente CI/CD, si consiglia di:

1. **Disabilitare l'hook** se non necessario:
   ```bash
   JEST_RUNTIME_CLEANUP_DISABLE=true npm test
   ```

2. **Usare dry-run** per verificare:
   ```bash
   JEST_RUNTIME_CLEANUP_DRY_RUN=true npm test
   ```

3. **Pulizia manuale** prima del build:
   ```bash
   npm run cleanup-runtime -- --yes
   ```

## Risoluzione Problemi

### File in uso su Windows
Se ricevi errori di file in uso, usa l'opzione `--force` che implementa retry con delay.

### Permessi insufficienti
Lo script gestisce automaticamente i permessi, ma su sistemi restrittivi potrebbe essere necessario eseguirlo con privilegi elevati.

### Hook non funziona
Verifica che:
1. Il file `test/hooks/runtime-cleanup-hook.js` esista
2. Sia referenziato correttamente nei file di configurazione Jest
3. Le variabili ambiente non siano in conflitto

## Sicurezza

- 🔒 **Conferma obbligatoria** per default (disabilitabile con `--yes`)
- 🛡️ **Modalità dry-run** per test sicuri
- ⚠️ **Avvisi chiari** sulla quantità di dati da eliminare
- 🔄 **Retry automatico** per errori temporanei
- 🚫 **Non elimina mai** cartelle esterne a `runtime`