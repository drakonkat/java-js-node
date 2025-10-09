# Suite di Test NodeJavaRunner

Questa directory contiene una suite completa di test per NodeJavaRunner, organizzata in modo modulare per garantire copertura completa e manutenibilità.

## Struttura dei Test

### 📁 `test/`
```
test/
├── setup.js                    # Configurazione globale Jest e utility
├── README.md                   # Questa documentazione
├── NodeJavaRunner.test.js      # Test principali per NodeJavaRunner
├── integration.test.js         # Test di integrazione end-to-end
├── mocks.test.js              # Mock avanzati e assertion personalizzate
└── utils/
    ├── test-helpers.js        # Utility e helper per test
    └── assertions.js          # Assertion personalizzate aggiuntive
```

## File di Test

### `setup.js`
- **Scopo**: Configurazione globale per tutti i test
- **Contiene**:
  - Mock per moduli di sistema (`fs-extra`, `https`, `child_process`)
  - Utility globali per creazione mock
  - Setup e cleanup automatico
  - Variabili globali per percorsi di test

### `NodeJavaRunner.test.js`
- **Scopo**: Test completi per la classe NodeJavaRunner
- **Organizzazione**:
  - Constructor e configurazione iniziale
  - Rilevamento piattaforma (`_detectPlatform`)
  - Gestione JRE (download, estrazione, validazione)
  - Gestione JAR (download, validazione)
  - Scenari edge case
  - Test parametrizzati per versioni Java

### `integration.test.js`
- **Scopo**: Test di integrazione end-to-end
- **Contiene**:
  - Esempi concreti con Java 17
  - Test di interazione Node.js ↔ Java
  - Flussi completi di esecuzione
  - Test di performance e stress

### `mocks.test.js`
- **Scopo**: Mock avanzati e assertion specifiche
- **Contiene**:
  - Factory per creazione mock complessi
  - Assertion personalizzate
  - Mock per API, filesystem, processi
  - Test data providers

## Tipi di Test

### 1. Test Unitari
Test isolati per singoli metodi e funzionalità:
- Constructor e configurazione
- Validazione JAR
- Rilevamento piattaforma
- Gestione errori

### 2. Test di Integrazione
Test che verificano interazione tra componenti:
- Flusso completo esecuzione JAR
- Download e installazione JRE
- Interazione processi child

### 3. Test Parametrizzati
Test che utilizzano `jest.each()` per coprire:
- Versioni Java multiple (8, 11, 17, 21)
- Diverse piattaforme (Windows, macOS, Linux)
- Configurazioni ambiente differenti

### 4. Test Edge Case
Test per scenari limite e condizioni di errore:
- JAR corrotti o non validi
- JRE non disponibile
- Timeout e processi hanging
- Errori di memoria e permessi
- Problemi di rete

## Utility e Helper

### Mock Globali
```javascript
// Disponibili in tutti i test
global.createMockHttpsResponse(statusCode, data)
global.createMockChildProcess(exitCode, stdout, stderr)
global.createTestJar(jarPath)
global.cleanupTestDir(testDir)
```

### Assertion Personalizzate
```javascript
expect(javaVersion).toBeValidJavaVersion()
expect(platform).toBeValidPlatform()
expect(jrePath).toHaveValidJreStructure()
```

### Test Data Providers
```javascript
const { testDataProviders } = require('./mocks.test.js');

const javaVersions = testDataProviders.javaVersions();
const platforms = testDataProviders.platforms();
const errorTypes = testDataProviders.errorTypes();
```

## Configurazione Jest

Il progetto utilizza una configurazione Jest avanzata:

```json
{
  "testEnvironment": "node",
  "testMatch": ["**/test/**/*.test.js"],
  "testTimeout": 30000,
  "setupFilesAfterEnv": ["<rootDir>/test/setup.js"],
  "collectCoverageFrom": ["lib/**/*.js", "index.js"]
}
```

## Esecuzione Test

### Tutti i test
```bash
npm test
```

### Test specifici
```bash
# Solo test principali
npm test NodeJavaRunner.test.js

# Solo test di integrazione
npm test integration.test.js

# Solo mock e assertion
npm test mocks.test.js
```

### Coverage
```bash
npm test -- --coverage
```

## Best Practices

### 1. Organizzazione
- Un file per tipo di test (unit, integration, mocks)
- Describe block logici e descrittivi
- Setup e cleanup appropriati

### 2. Mock
- Mock isolati per ogni test
- Cleanup automatico dopo ogni test
- Mock realistici che simulano comportamenti reali

### 3. Assertion
- Assertion specifiche e descrittive
- Verifica comportamenti attesi
- Gestione errori appropriata

### 4. Manutenibilità
- Test indipendenti tra loro
- Setup chiaro e documentato
- Commenti esplicativi per scenari complessi

## Debug e Sviluppo

### Debug Test
```javascript
// Abilita debug logging
const runner = new NodeJavaRunner({ debug: true });

// Log dettagliato
console.log('Test output:', result);
```

### Test con Environment Reale
Alcuni test verificano anche l'ambiente Java reale se disponibile:
- Rilevamento automatico Java installato
- Test con JRE locale se presente
- Fallback a mock se ambiente non disponibile

## Estensioni Future

La struttura modulare permette facili estensioni:

1. **Nuovi tipi di test**
   - Performance test
   - Load test
   - Security test

2. **Nuove versioni Java**
   - Aggiungere versioni al data provider
   - Test automatici per nuove versioni

3. **Nuove piattaforme**
   - Estendere mock piattaforma
   - Test specifici per nuovi OS

## Troubleshooting

### Test Falliti
1. Verifica setup globale in `setup.js`
2. Controlla mock specifici per il test
3. Verifica cleanup tra test

### Performance
1. Test timeout impostato a 30 secondi
2. Cleanup automatico dopo ogni test
3. Mock ottimizzati per velocità

### Debug
1. Abilita debug mode nei test specifici
2. Usa console.log per output dettagliato
3. Verifica environment variables