# Node Java Runner

[![npm version](https://badge.fury.io/js/node-java-runner.svg)](https://badge.fury.io/js/node-java-runner)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)](https://nodejs.org/)

Un modulo Node.js avanzato per eseguire file JAR Java da percorsi locali o URL con funzionalità avanzate di auto-download JRE, caching intelligente e validazione automatica.

## 🚀 Caratteristiche

- ✅ **Esecuzione JAR flessibile**: Supporta percorsi locali e URL remoti
- ✅ **Auto-download JRE**: Scarica automaticamente l'ambiente Java Runtime se non presente
- ✅ **Multi-piattaforma**: Windows, macOS e Linux
- ✅ **Versioni Java multiple**: Supporta Java 8, 11, 17, 21 e altre versioni
- ✅ **Caching intelligente**: Riutilizza JRE scaricati per esecuzioni successive
- ✅ **Validazione JAR**: Verifica automatica dell'integrità dei file JAR
- ✅ **Logging di debug**: Monitoraggio dettagliato delle operazioni
- ✅ **Gestione errori avanzata**: Errori specifici e informativi
- ✅ **Configurazione flessibile**: Variabili d'ambiente e opzioni personalizzate

## 📦 Installazione

```bash
npm install node-java-runner
```

### Requisiti di sistema

- **Node.js**: >= 14.0.0
- **Sistema operativo**: Windows, macOS, o Linux
- **Architettura**: x64, ARM64, o ARM
- **Spazio disco**: ~100MB per JRE scaricato

## 🎯 Utilizzo rapido

```javascript
const { runJar } = require('node-java-runner');

// Esegui un JAR locale
const result = await runJar('./test/helloworld-1.0.0-SNAPSHOT.jar');
console.log('Exit code:', result.exitCode);
console.log('Output:', result.stdout);
```

## 📖 Utilizzo avanzato

### Configurazione personalizzata

```javascript
const { create } = require('node-java-runner');

// Crea un'istanza con opzioni personalizzate
const runner = create({
    workdir: './custom-runtime',    // Directory di lavoro personalizzata
    jreMajor: 17,                   // Versione Java specifica
    javaPath: '/custom/java/path',  // Percorso Java personalizzato
    debug: true                     // Abilita logging di debug
});
```

### Esecuzione con argomenti

```javascript
// Esegui JAR con argomenti
const result = await runner.runJar('./my-app.jar', ['--port', '8080', '--env', 'production']);
```

### Validazione JAR

```javascript
// Verifica se un file è un JAR valido
const isValid = await runner.validateJar('./app.jar');
if (isValid) {
    console.log('✅ JAR valido');
}
```

### Controllo versione Java

```javascript
// Controlla l'installazione Java
const javaInfo = await runner.checkJavaVersion();
console.log(`Java ${javaInfo.version} trovato in: ${javaInfo.path}`);
```

## 🔧 API Reference

### Metodi statici (per utilizzo rapido)

#### `runJar(jarPath, args = [])`

Esegue un file JAR con gli argomenti specificati.

**Parametri:**
- `jarPath` (string): Percorso del file JAR (locale o URL)
- `args` (string[]): Array di argomenti da passare al JAR

**Restituisce:** `Promise<Object>`
```javascript
{
    stdout: string,    // Output standard
    stderr: string,    // Errori standard
    exitCode: number   // Codice di uscita del processo
}
```

**Esempio:**
```javascript
const result = await runJar('./my-app.jar', ['--config', 'prod.json']);
```

#### `validateJar(jarPath)`

Valida se un file è un JAR valido.

**Parametri:**
- `jarPath` (string): Percorso del file JAR

**Restituisce:** `Promise<boolean>`

**Esempio:**
```javascript
const isValid = await validateJar('./application.jar');
```

#### `findJavaPath()`

Trova il percorso dell'eseguibile Java nel sistema.

**Restituisce:** `Promise<string|null>`

**Esempio:**
```javascript
const javaPath = await findJavaPath();
if (javaPath) {
    console.log('Java trovato in:', javaPath);
}
```

#### `checkJavaVersion()`

Controlla la versione Java installata.

**Restituisce:** `Promise<Object>`
```javascript
{
    path: string,      // Percorso dell'eseguibile Java
    version: string,   // Versione Java
    available: boolean // Disponibilità
}
```

**Esempio:**
```javascript
const info = await checkJavaVersion();
console.log(`Java ${info.version} in ${info.path}`);
```

### Classe NodeJavaRunner

#### `constructor(options = {})`

Crea una nuova istanza di NodeJavaRunner.

**Opzioni:**
- `workdir` (string): Directory di lavoro per download e cache (default: `./runtime`)
- `jreMajor` (number): Versione principale Java da utilizzare (default: 17)
- `javaPath` (string): Percorso personalizzato dell'eseguibile Java
- `debug` (boolean): Abilita logging di debug (default: false)

#### `runJar(jarPath, args = [])`

Esegue un file JAR con gli argomenti specificati.

#### `validateJar(jarPath)`

Valida un file JAR.

#### `findJavaPath()`

Trova il percorso Java nel sistema.

#### `checkJavaVersion()`

Controlla la versione Java.

## ⚙️ Configurazione

### Variabili d'ambiente

Il modulo supporta le seguenti variabili d'ambiente per la configurazione:

| Variabile | Descrizione | Default |
|-----------|-------------|---------|
| `JAVA_RUNNER_WORKDIR` | Directory di lavoro personalizzata | `./runtime` |
| `JAVA_RUNNER_JRE_MAJOR` | Versione principale Java | `17` |
| `JAVA_RUNNER_DEBUG` | Abilita logging di debug | `false` |
| `JAVA_HOME` | Directory di installazione Java personalizzata | - |

### Esempio di configurazione tramite environment

```bash
# Configurazione tramite variabili d'ambiente
export JAVA_RUNNER_DEBUG=true
export JAVA_RUNNER_WORKDIR=/tmp/java-runner
export JAVA_RUNNER_JRE_MAJOR=11
export JAVA_HOME=/opt/jdk-17

node my-app.js
```

## 🔍 Troubleshooting

### Java non trovato

**Problema:** Il sistema non riesce a trovare Java.

**Soluzioni:**
1. Installa Java manualmente:
   ```bash
   # Ubuntu/Debian
   sudo apt-get install openjdk-17-jre

   # CentOS/RHEL
   sudo yum install java-17-openjdk

   # macOS
   brew install openjdk@17

   # Windows (usando Chocolatey)
   choco install openjdk17
   ```

2. Imposta `JAVA_HOME`:
   ```bash
   export JAVA_HOME=/path/to/java
   ```

3. Usa configurazione personalizzata:
   ```javascript
   const runner = create({
       javaPath: '/custom/java/path'
   });
   ```

### JAR non valido

**Problema:** Il file specificato non è un JAR valido.

**Soluzioni:**
1. Verifica che il file abbia estensione `.jar`
2. Controlla che il file non sia corrotto
3. Usa la validazione prima dell'esecuzione:
   ```javascript
   const isValid = await validateJar('./app.jar');
   if (!isValid) {
       throw new Error('JAR non valido');
   }
   ```

### Spazio insufficiente

**Problema:** Download JRE fallito per mancanza di spazio.

**Soluzioni:**
1. Libera spazio su disco
2. Usa una directory di lavoro personalizzata con più spazio:
   ```javascript
   const runner = create({
       workdir: '/path/with/more/space'
   });
   ```

### Permessi insufficienti

**Problema:** Impossibile scaricare o estrarre JRE.

**Soluzioni:**
1. Controlla i permessi della directory di lavoro
2. Usa una directory scrivibile:
   ```javascript
   const runner = create({
       workdir: process.env.HOME + '/java-runner'
   });
   ```

## 🚀 Esempi avanzati

### Caso d'uso: Server web con JAR remoto

```javascript
const { runJar } = require('node-java-runner');

async function startRemoteServer() {
    try {
        // Scarica ed esegui JAR da URL
        const result = await runJar('https://example.com/app.jar', ['--server', '--port', '3000']);

        if (result.exitCode === 0) {
            console.log('Server avviato con successo');
            console.log(result.stdout);
        } else {
            console.error('Errore nell\'avvio del server:', result.stderr);
        }
    } catch (error) {
        console.error('Errore:', error.message);
    }
}
```

### Caso d'uso: Pipeline CI/CD

```javascript
const { create, validateJar } = require('node-java-runner');

async function deployApplication() {
    const runner = create({
        debug: true,
        jreMajor: 17,
        workdir: './build/runtime'
    });

    // 1. Valida il JAR buildato
    const jarPath = './target/app-1.0.0.jar';
    const isValid = await validateJar(jarPath);

    if (!isValid) {
        throw new Error('JAR buildato non valido');
    }

    // 2. Esegui test di integrazione
    console.log('Esecuzione test di integrazione...');
    const testResult = await runner.runJar(jarPath, ['--test', '--integration']);

    if (testResult.exitCode !== 0) {
        throw new Error('Test di integrazione falliti');
    }

    // 3. Deploy in produzione
    console.log('Deploy in produzione...');
    await runner.runJar(jarPath, ['--deploy', '--env', 'prod']);

    console.log('Deploy completato con successo!');
}
```

### Caso d'uso: Gestione errori avanzata

```javascript
const { runJar, JavaRunnerError } = require('node-java-runner');

async function safeJarExecution() {
    try {
        const result = await runJar('./app.jar');

        if (result.exitCode === 0) {
            console.log('Esecuzione completata');
        } else {
            console.warn(`JAR terminato con codice ${result.exitCode}`);
        }

    } catch (error) {
        if (error instanceof JavaRunnerError) {
            switch (error.code) {
                case 'JAVA_NOT_FOUND':
                    console.error('Java non installato. Installa Java o controlla JAVA_HOME');
                    break;
                case 'JAR_NOT_FOUND':
                    console.error('File JAR non trovato:', error.message);
                    break;
                case 'INVALID_JAR_FORMAT':
                    console.error('Il file specificato non è un JAR valido');
                    break;
                default:
                    console.error('Errore sconosciuto:', error.message);
            }
        } else {
            console.error('Errore imprevisto:', error.message);
        }
    }
}
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Come contribuire

1. Fork il progetto
2. Crea un branch per la tua feature (`git checkout -b feature/AmazingFeature`)
3. Commit delle tue modifiche (`git commit -m 'Add some AmazingFeature'`)
4. Push del branch (`git push origin feature/AmazingFeature`)
5. Apri una Pull Request

### Linee guida per il sviluppo

- Mantieni la compatibilità con Node.js >= 14.0.0
- Aggiungi test per nuove funzionalità
- Aggiorna la documentazione per modifiche API
- Segui le convenzioni di codice esistenti
- Assicurati che tutti i test passino

## 📝 License

Questo progetto è distribuito sotto licenza **ISC**.

```
ISC License

Copyright (c) NodeJavaRunner Team

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

---

## 📞 Supporto

Se incontri problemi o hai domande:

1. Controlla la sezione [Troubleshooting](#-troubleshooting)
2. Consulta gli esempi in `example-usage.js`
3. Apri una issue su GitHub con dettagli sul problema

**Made with ❤️ by NodeJavaRunner Team**