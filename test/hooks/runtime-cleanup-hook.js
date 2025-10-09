/**
 * Jest Hook per pulizia automatica della cartella runtime
 * Esegue la pulizia dopo tutti i test per rimuovere JRE scaricati e file temporanei
 *
 * Uso:
 *   Aggiungere alla configurazione Jest:
 *   setupFilesAfterEnv: [
 *     '<rootDir>/test/setup.js',
 *     '<rootDir>/test/hooks/runtime-cleanup-hook.js'
 *   ]
 */

const { RuntimeCleaner } = require('../../scripts/cleanup-runtime');

/**
 * Hook principale per la pulizia runtime
 */
class JestRuntimeCleanupHook {
    constructor(options = {}) {
        this.enabled = options.enabled !== false; // Abilitato di default
        this.runtimeDir = options.runtimeDir || process.env.JAVA_RUNNER_WORKDIR;
        this.verbose = options.verbose || process.env.JEST_RUNTIME_CLEANUP_VERBOSE === 'true';
        this.dryRun = options.dryRun || process.env.JEST_RUNTIME_CLEANUP_DRY_RUN === 'true';
        this.force = options.force || process.env.JEST_RUNTIME_CLEANUP_FORCE === 'true';

        // Disabilita in modalità watch per non interferire con il sviluppo
        if (process.env.JEST_WATCH === 'true' || process.env.JEST_WATCH_ALL === 'true') {
            this.enabled = false;
            if (this.verbose) {
                console.log('[RuntimeCleanup] Disabilitato in modalità watch');
            }
        }

        // Disabilita se esplicitamente richiesto
        if (process.env.JEST_RUNTIME_CLEANUP_DISABLE === 'true') {
            this.enabled = false;
            if (this.verbose) {
                console.log('[RuntimeCleanup] Disabilitato da environment variable');
            }
        }

        this.log('Hook inizializzato');
    }

    /**
     * Logger condizionale
     */
    log(message) {
        if (this.verbose) {
            console.log(`[JestRuntimeCleanup] ${message}`);
        }
    }

    /**
     * Crea istanza del cleaner con opzioni appropriate
     */
    createCleaner() {
        return new RuntimeCleaner({
            runtimeDir: this.runtimeDir,
            dryRun: this.dryRun,
            force: this.force,
            skipConfirmation: true, // Sempre true per hook automatico
            verbose: this.verbose
        });
    }

    /**
     * Esegue la pulizia della cartella runtime
     */
    async cleanup() {
        if (!this.enabled) {
            this.log('Pulizia disabilitata, skipping');
            return;
        }

        try {
            this.log('Iniziando pulizia cartella runtime...');
            const cleaner = this.createCleaner();
            const success = await cleaner.cleanup();

            if (success) {
                this.log('Pulizia completata con successo');
            } else {
                console.warn('[JestRuntimeCleanup] Pulizia completata con errori');
            }
        } catch (error) {
            console.error(`[JestRuntimeCleanup] Errore durante pulizia: ${error.message}`);
            // Non fallire i test per errori di pulizia
        }
    }

    /**
     * Registra gli hook Jest
     */
    register() {
        if (!this.enabled) {
            return;
        }

        // Cleanup dopo ogni suite di test
        afterEach(async () => {
            // Cleanup selettivo dopo ogni test (solo se richiesto)
            if (process.env.JEST_RUNTIME_CLEANUP_AFTER_EACH === 'true') {
                await this.cleanup();
            }
        });

        // Cleanup completo dopo tutti i test
        afterAll(async () => {
            await this.cleanup();
        }, 60000); // Timeout esteso per operazioni di pulizia

        this.log('Hook registrato con successo');
    }
}

/**
 * Crea e registra automaticamente l'hook se il file viene caricato direttamente
 */
function setupRuntimeCleanupHook(options = {}) {
    const hook = new JestRuntimeCleanupHook(options);
    hook.register();
    return hook;
}

/**
 * Esporta la classe per uso programmatico
 */
module.exports = {
    JestRuntimeCleanupHook,
    setupRuntimeCleanupHook
};

// Auto-registrazione se caricato come setup file
if (require.main !== module) {
    setupRuntimeCleanupHook();
}