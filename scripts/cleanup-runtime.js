#!/usr/bin/env node

/**
 * Script di pulizia automatica per la cartella 'runtime'
 * Elimina ricorsivamente tutti i file Java scaricati e cartelle JRE
 *
 * Uso:
 *   node scripts/cleanup-runtime.js                    # Modalità interattiva
 *   node scripts/cleanup-runtime.js --yes              # Salta conferma
 *   node scripts/cleanup-runtime.js --dry-run          # Modalità dry-run
 *   node scripts/cleanup-runtime.js --force            # Forza eliminazione
 *   node scripts/cleanup-runtime.js --help             # Mostra aiuto
 */

const fs = require('fs-extra');
const path = require('path');

/**
 * Configurazione di default
 */
const DEFAULT_RUNTIME_DIR = path.resolve(process.cwd(), 'runtime');
const FORCE_DELETE_RETRIES = 3;
const FORCE_DELETE_DELAY = 1000; // ms

/**
 * Classe principale per la gestione della pulizia runtime
 */
class RuntimeCleaner {
    constructor(options = {}) {
        this.runtimeDir = options.runtimeDir || process.env.JAVA_RUNNER_WORKDIR || DEFAULT_RUNTIME_DIR;
        this.dryRun = options.dryRun || false;
        this.force = options.force || false;
        this.skipConfirmation = options.skipConfirmation || false;
        this.verbose = options.verbose || false;
        this.stats = {
            filesDeleted: 0,
            dirsDeleted: 0,
            errors: []
        };
    }

    /**
     * Logga messaggi se verbose è abilitato
     */
    log(message) {
        if (this.verbose) {
            console.log(`[RuntimeCleaner] ${message}`);
        }
    }

    /**
     * Logga messaggi di errore
     */
    error(message) {
        console.error(`[RuntimeCleaner ERROR] ${message}`);
    }

    /**
     * Verifica se la cartella runtime esiste
     */
    async checkRuntimeExists() {
        const exists = await fs.pathExists(this.runtimeDir);
        if (!exists) {
            this.log(`Cartella runtime non trovata: ${this.runtimeDir}`);
            return false;
        }

        const stats = await fs.stat(this.runtimeDir);
        if (!stats.isDirectory()) {
            this.log(`Il path specificato non è una cartella: ${this.runtimeDir}`);
            return false;
        }

        return true;
    }

    /**
     * Analizza il contenuto della cartella runtime
     */
    async analyzeRuntime() {
        const analysis = {
            totalSize: 0,
            fileCount: 0,
            dirCount: 0,
            jreDirs: [],
            jarFiles: [],
            otherFiles: []
        };

        try {
            const items = await fs.readdir(this.runtimeDir);

            for (const item of items) {
                const itemPath = path.join(this.runtimeDir, item);
                const stats = await fs.stat(itemPath);

                if (stats.isDirectory()) {
                    analysis.dirCount++;
                    if (item.startsWith('jre-')) {
                        analysis.jreDirs.push({
                            name: item,
                            path: itemPath,
                            size: await this.getDirectorySize(itemPath)
                        });
                    } else {
                        analysis.totalSize += await this.getDirectorySize(itemPath);
                    }
                } else {
                    analysis.fileCount++;
                    analysis.totalSize += stats.size;

                    if (item.endsWith('.jar')) {
                        analysis.jarFiles.push({
                            name: item,
                            path: itemPath,
                            size: stats.size
                        });
                    } else {
                        analysis.otherFiles.push({
                            name: item,
                            path: itemPath,
                            size: stats.size
                        });
                    }
                }
            }
        } catch (error) {
            this.error(`Errore durante l'analisi: ${error.message}`);
            analysis.error = error.message;
        }

        return analysis;
    }

    /**
     * Calcola la dimensione totale di una cartella
     */
    async getDirectorySize(dirPath) {
        let totalSize = 0;

        try {
            const items = await fs.readdir(dirPath);

            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                const stats = await fs.stat(itemPath);

                if (stats.isDirectory()) {
                    totalSize += await this.getDirectorySize(itemPath);
                } else {
                    totalSize += stats.size;
                }
            }
        } catch (error) {
            // Ignora errori di calcolo dimensione
        }

        return totalSize;
    }

    /**
     * Formatta bytes in formato leggibile
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';

        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * Mostra analisi dettagliata
     */
    showAnalysis(analysis) {
        console.log('\n📊 ANALISI CARTELLA RUNTIME');
        console.log('=' .repeat(50));
        console.log(`📁 Posizione: ${this.runtimeDir}`);
        console.log(`📏 Dimensione totale: ${this.formatBytes(analysis.totalSize)}`);
        console.log(`📁 Cartelle: ${analysis.dirCount}`);
        console.log(`📄 File: ${analysis.fileCount}`);

        if (analysis.jreDirs.length > 0) {
            console.log(`\n🗂️  JRE INSTALLATE (${analysis.jreDirs.length}):`);
            analysis.jreDirs.forEach(jre => {
                console.log(`   • ${jre.name} - ${this.formatBytes(jre.size)}`);
            });
        }

        if (analysis.jarFiles.length > 0) {
            console.log(`\n📦 FILE JAR (${analysis.jarFiles.length}):`);
            analysis.jarFiles.forEach(jar => {
                console.log(`   • ${jar.name} - ${this.formatBytes(jar.size)}`);
            });
        }

        if (analysis.otherFiles.length > 0) {
            console.log(`\n📋 ALTRI FILE (${analysis.otherFiles.length}):`);
            analysis.otherFiles.forEach(file => {
                console.log(`   • ${file.name} - ${this.formatBytes(file.size)}`);
            });
        }

        console.log('=' .repeat(50));
    }

    /**
     * Richiede conferma dall'utente
     */
    async requestConfirmation(analysis) {
        if (this.skipConfirmation) {
            return true;
        }

        const totalSize = this.formatBytes(analysis.totalSize);
        console.log(`\n⚠️  ATTENZIONE: Verranno eliminati ${totalSize} di dati!`);

        // Usa readline per input interattivo
        const readline = require('readline');
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        return new Promise((resolve) => {
            rl.question('\nSei sicuro di voler continuare? (s/N): ', (answer) => {
                rl.close();
                resolve(answer.toLowerCase() === 's' || answer.toLowerCase() === 'yes');
            });
        });
    }

    /**
     * Elimina un singolo elemento con gestione errori avanzata
     */
    async deleteItem(itemPath, itemName, retries = FORCE_DELETE_RETRIES) {
        for (let attempt = 1; attempt <= retries; attempt++) {
            try {
                const stats = await fs.stat(itemPath);

                if (stats.isDirectory()) {
                    await fs.remove(itemPath);
                    this.stats.dirsDeleted++;
                    this.log(`✅ Cartella eliminata: ${itemName}`);
                    return true;
                } else {
                    await fs.unlink(itemPath);
                    this.stats.filesDeleted++;
                    this.log(`✅ File eliminato: ${itemName}`);
                    return true;
                }
            } catch (error) {
                if (attempt === retries) {
                    this.stats.errors.push({
                        path: itemPath,
                        name: itemName,
                        error: error.message,
                        lastAttempt: true
                    });
                    this.error(`❌ Errore eliminazione ${itemName}: ${error.message}`);
                    return false;
                }

                if (error.code === 'EBUSY' || error.code === 'EPERM' || error.code === 'ENOTEMPTY') {
                    this.log(`🔄 Tentativo ${attempt}/${retries} per ${itemName}...`);
                    await new Promise(resolve => setTimeout(resolve, FORCE_DELETE_DELAY));
                    continue;
                }

                this.stats.errors.push({
                    path: itemPath,
                    name: itemName,
                    error: error.message,
                    attempt: attempt
                });
                this.error(`❌ Errore tentativo ${attempt} per ${itemName}: ${error.message}`);
                return false;
            }
        }
    }

    /**
     * Esegue la pulizia della cartella runtime
     */
    async cleanup() {
        if (this.dryRun) {
            console.log('🔍 MODALITÀ DRY-RUN - Nessuna eliminazione verrà eseguita');
        }

        // Verifica esistenza cartella
        const exists = await this.checkRuntimeExists();
        if (!exists) {
            console.log('ℹ️  La cartella runtime non esiste, niente da pulire.');
            return true;
        }

        // Analisi preliminare
        console.log('🔍 Analizzando cartella runtime...');
        const analysis = await this.analyzeRuntime();

        if (analysis.error) {
            this.error(`Errore durante l'analisi: ${analysis.error}`);
            return false;
        }

        // Mostra analisi
        this.showAnalysis(analysis);

        // Se vuota, esci
        if (analysis.totalSize === 0) {
            console.log('ℹ️  La cartella runtime è già vuota.');
            return true;
        }

        // Richiedi conferma (se non in dry-run)
        if (!this.dryRun) {
            const confirmed = await this.requestConfirmation(analysis);
            if (!confirmed) {
                console.log('❌ Operazione annullata dall\'utente.');
                return false;
            }
        }

        // Esegui pulizia
        if (!this.dryRun) {
            console.log('\n🗑️  Iniziando pulizia...');
        }

        try {
            const items = await fs.readdir(this.runtimeDir);

            for (const item of items) {
                const itemPath = path.join(this.runtimeDir, item);

                if (this.dryRun) {
                    const stats = await fs.stat(itemPath);
                    const size = stats.isDirectory()
                        ? await this.getDirectorySize(itemPath)
                        : stats.size;
                    console.log(`🔍 Sarebbe eliminato: ${item} (${this.formatBytes(size)})`);
                    continue;
                }

                await this.deleteItem(itemPath, item);
            }

            // Se non dry-run, elimina la cartella stessa se vuota
            if (!this.dryRun) {
                try {
                    const remainingItems = await fs.readdir(this.runtimeDir);
                    if (remainingItems.length === 0) {
                        await fs.rmdir(this.runtimeDir);
                        this.log('✅ Cartella runtime eliminata completamente');
                    }
                } catch (error) {
                    // Ignora errori se la cartella non è vuota
                }
            }

        } catch (error) {
            this.error(`Errore durante la pulizia: ${error.message}`);
            this.stats.errors.push({
                path: this.runtimeDir,
                name: 'runtime',
                error: error.message,
                lastAttempt: true
            });
            return false;
        }

        return true;
    }

    /**
     * Mostra riepilogo finale
     */
    showSummary() {
        console.log('\n📋 RIEPILOGO OPERAZIONE');
        console.log('=' .repeat(50));

        if (this.dryRun) {
            console.log('🔍 Modalità Dry-Run attiva');
        } else {
            console.log(`✅ File eliminati: ${this.stats.filesDeleted}`);
            console.log(`✅ Cartelle eliminate: ${this.stats.dirsDeleted}`);
        }

        if (this.stats.errors.length > 0) {
            console.log(`❌ Errori: ${this.stats.errors.length}`);
            this.stats.errors.forEach(error => {
                console.log(`   • ${error.name}: ${error.error}`);
            });
        } else {
            console.log('✅ Nessun errore durante l\'operazione');
        }

        console.log('=' .repeat(50));
    }
}

/**
 * Parser degli argomenti da linea di comando
 */
function parseArgs() {
    const args = process.argv.slice(2);
    const options = {};

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        switch (arg) {
            case '--dry-run':
                options.dryRun = true;
                break;
            case '--force':
                options.force = true;
                break;
            case '--yes':
            case '-y':
                options.skipConfirmation = true;
                break;
            case '--verbose':
            case '-v':
                options.verbose = true;
                break;
            case '--help':
            case '-h':
                showHelp();
                process.exit(0);
                break;
            case '--runtime-dir':
                if (i + 1 < args.length) {
                    options.runtimeDir = path.resolve(args[++i]);
                }
                break;
            default:
                if (arg.startsWith('--runtime-dir=')) {
                    options.runtimeDir = path.resolve(arg.split('=')[1]);
                } else {
                    console.error(`Argomento sconosciuto: ${arg}`);
                    showHelp();
                    process.exit(1);
                }
        }
    }

    return options;
}

/**
 * Mostra l'help del comando
 */
function showHelp() {
    console.log(`
🗑️  Runtime Cleaner - Script di pulizia cartella Java runtime

USO:
    node scripts/cleanup-runtime.js [OPZIONI]

OPZIONI:
    --dry-run                    Mostra cosa verrebbe eliminato senza agire
    --force                      Forza l'eliminazione anche in caso di errori
    --yes, -y                    Salta la richiesta di conferma
    --verbose, -v               Mostra messaggi dettagliati
    --runtime-dir=PATH          Specifica percorso cartella runtime personalizzata
    --help, -h                  Mostra questo aiuto

ESEMPI:
    node scripts/cleanup-runtime.js
    node scripts/cleanup-runtime.js --dry-run
    node scripts/cleanup-runtime.js --yes --verbose
    node scripts/cleanup-runtime.js --runtime-dir=./custom-runtime

AMBIENTE:
    JAVA_RUNNER_WORKDIR         Variabile ambiente per specificare cartella runtime
`);
}

/**
 * Funzione principale
 */
async function main() {
    try {
        const options = parseArgs();
        const cleaner = new RuntimeCleaner(options);

        console.log('🚀 Runtime Cleaner avviato...');

        const success = await cleaner.cleanup();
        cleaner.showSummary();

        if (success && !cleaner.dryRun) {
            console.log('✅ Pulizia completata con successo!');
        } else if (cleaner.dryRun) {
            console.log('🔍 Analisi dry-run completata!');
        } else {
            console.log('❌ Pulizia completata con errori.');
            process.exit(1);
        }

    } catch (error) {
        console.error(`💥 Errore fatale: ${error.message}`);
        process.exit(1);
    }
}

/**
 * Esporta la classe per uso programmatico
 */
module.exports = { RuntimeCleaner };

// Esegui solo se chiamato direttamente
if (require.main === module) {
    main();
}