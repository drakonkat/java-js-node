/**
 * Utility e helper avanzati per test NodeJavaRunner
 * Fornisce funzioni di supporto per scenari di test complessi
 */

const fs = require('fs-extra');
const path = require('path');

/**
 * Classe per gestire scenari di test complessi
 */
class TestScenarioManager {
    constructor(baseDir = global.TEST_WORK_DIR) {
        this.baseDir = baseDir;
        this.scenarios = new Map();
    }

    /**
     * Crea scenario JRE completo
     */
    async createJreScenario(version, platform = 'windows', arch = 'x64') {
        const scenarioId = `jre-${version}-${platform}-${arch}`;
        const jreDir = path.join(this.baseDir, scenarioId);

        const structure = {
            [jreDir]: 'jre-root',
            [`${jreDir}/.ready`]: 'ok',
            [`${jreDir}/bin`]: 'binaries',
            [`${jreDir}/bin/java`]: 'java-binary',
            [`${jreDir}/bin/java.exe`]: 'java-binary-windows',
            [`${jreDir}/lib`]: 'libraries',
            [`${jreDir}/conf`]: 'configuration'
        };

        // Crea struttura directory
        for (const [filePath, content] of Object.entries(structure)) {
            await fs.ensureDir(path.dirname(filePath));
            if (typeof content === 'string') {
                await fs.writeFile(filePath, content);
            }
        }

        this.scenarios.set(scenarioId, {
            type: 'jre',
            version,
            platform,
            arch,
            path: jreDir,
            structure
        });

        return { scenarioId, jreDir };
    }

    /**
     * Crea scenario JAR completo
     */
    async createJarScenario(name, options = {}) {
        const scenarioId = `jar-${name}`;
        const jarDir = path.join(this.baseDir, scenarioId);
        const jarPath = path.join(jarDir, `${name}.jar`);

        // Crea directory
        await fs.ensureDir(jarDir);

        // Crea JAR
        const jarContent = options.valid !== false ?
            Buffer.from([0x50, 0x4B, 0x03, 0x04, ...Array(options.size || 100).fill(0)]) :
            Buffer.from('corrupted');

        await fs.writeFile(jarPath, jarContent);

        // Crea manifest se richiesto
        if (options.manifest) {
            await fs.writeFile(path.join(jarDir, 'META-INF', 'MANIFEST.MF'), options.manifest);
        }

        this.scenarios.set(scenarioId, {
            type: 'jar',
            name,
            path: jarPath,
            directory: jarDir,
            valid: options.valid !== false,
            size: options.size || 100
        });

        return { scenarioId, jarPath, jarDir };
    }

    /**
     * Crea scenario ambiente completo
     */
    createEnvironmentScenario(envVars) {
        const scenarioId = `env-${Date.now()}`;
        const originalEnv = {};

        // Salva valori originali
        Object.keys(envVars).forEach(key => {
            originalEnv[key] = process.env[key];
            process.env[key] = envVars[key];
        });

        this.scenarios.set(scenarioId, {
            type: 'environment',
            variables: envVars,
            originalValues: originalEnv,
            restore: () => {
                Object.keys(originalEnv).forEach(key => {
                    if (originalEnv[key] === undefined) {
                        delete process.env[key];
                    } else {
                        process.env[key] = originalEnv[key];
                    }
                });
            }
        });

        return scenarioId;
    }

    /**
     * Crea scenario piattaforma completo
     */
    createPlatformScenario(platform, arch) {
        const scenarioId = `platform-${platform}-${arch}`;
        const os = require('os');

        const originalPlatform = Object.getOwnPropertyDescriptor(os, 'platform');
        const originalArch = Object.getOwnPropertyDescriptor(os, 'arch');

        Object.defineProperty(os, 'platform', {
            value: () => platform,
            configurable: true
        });
        Object.defineProperty(os, 'arch', {
            value: () => arch,
            configurable: true
        });

        this.scenarios.set(scenarioId, {
            type: 'platform',
            platform,
            arch,
            restore: () => {
                Object.defineProperty(os, 'platform', originalPlatform);
                Object.defineProperty(os, 'arch', originalArch);
            }
        });

        return scenarioId;
    }

    /**
     * Pulisce scenario specifico
     */
    async cleanupScenario(scenarioId) {
        const scenario = this.scenarios.get(scenarioId);
        if (!scenario) return;

        if (scenario.restore) {
            scenario.restore();
        }

        if (scenario.path && await fs.pathExists(scenario.path)) {
            await fs.remove(scenario.path);
        }

        this.scenarios.delete(scenarioId);
    }

    /**
     * Pulisce tutti gli scenari
     */
    async cleanupAll() {
        for (const scenarioId of this.scenarios.keys()) {
            await this.cleanupScenario(scenarioId);
        }
    }
}

/**
 * Classe per gestire mock di rete complessi
 */
class NetworkMockManager {
    constructor() {
        this.requests = [];
        this.responses = new Map();
    }

    /**
     * Configura risposta per URL specifica
     */
    setResponse(url, response) {
        this.responses.set(url, response);
    }

    /**
     * Configura risposta per pattern URL
     */
    setResponsePattern(pattern, response) {
        this.patternResponses = this.patternResponses || [];
        this.patternResponses.push({ pattern, response });
    }

    /**
     * Crea mock per https.get
     */
    createHttpsMock() {
        const https = require('https');

        const originalGet = https.get;
        https.get = jest.fn((url, callback) => {
            this.requests.push({ url, timestamp: Date.now() });

            // Trova risposta esatta
            let response = this.responses.get(url);

            // Trova risposta per pattern se non trovata esatta
            if (!response && this.patternResponses) {
                for (const { pattern, response: patternResponse } of this.patternResponses) {
                    if (url.match(pattern)) {
                        response = patternResponse;
                        break;
                    }
                }
            }

            if (response) {
                if (typeof response === 'function') {
                    response = response(url);
                }

                callback(response);
            } else {
                // Default response
                callback(global.createMockHttpsResponse(200, '{}'));
            }

            return { on: jest.fn() };
        });

        return {
            restore: () => {
                https.get = originalGet;
            },
            getRequests: () => this.requests,
            clearRequests: () => { this.requests = []; }
        };
    }
}

/**
 * Classe per gestire processi child mock
 */
class ProcessMockManager {
    constructor() {
        this.processes = [];
    }

    /**
     * Crea processo mock con comportamento specifico
     */
    createProcess(options = {}) {
        const processId = `process-${this.processes.length}`;
        const mockProcess = {
            id: processId,
            stdout: {
                on: jest.fn((event, callback) => {
                    if (event === 'data' && options.stdout) {
                        options.stdout.forEach((data, index) => {
                            setTimeout(() => callback(data), index * 10);
                        });
                    }
                })
            },
            stderr: {
                on: jest.fn((event, callback) => {
                    if (event === 'data' && options.stderr) {
                        options.stderr.forEach((data, index) => {
                            setTimeout(() => callback(data), index * 10);
                        });
                    }
                })
            },
            on: jest.fn((event, callback) => {
                if (event === 'exit') {
                    setTimeout(() => callback(options.exitCode || 0), options.exitDelay || 0);
                } else if (event === 'error') {
                    if (options.error) {
                        setTimeout(() => callback(options.error), 0);
                    }
                }
            }),
            kill: jest.fn(),
            stdin: options.stdin ? {
                write: jest.fn(),
                end: jest.fn()
            } : undefined
        };

        this.processes.push(mockProcess);
        return mockProcess;
    }

    /**
     * Crea processo di successo
     */
    createSuccessProcess(stdout = 'Success', exitCode = 0) {
        return this.createProcess({
            stdout: [stdout],
            exitCode
        });
    }

    /**
     * Crea processo di errore
     */
    createErrorProcess(stderr = 'Error', exitCode = 1) {
        return this.createProcess({
            stderr: [stderr],
            exitCode
        });
    }

    /**
     * Crea processo hanging
     */
    createHangingProcess() {
        return this.createProcess({
            // Non chiama mai callback di exit
        });
    }
}

/**
 * Classe per validazione risultati test
 */
class TestResultValidator {
    /**
     * Valida risultato esecuzione JAR
     */
    static validateJarExecution(result, expectations = {}) {
        expect(result).toBeDefined();
        expect(typeof result.exitCode).toBe('number');

        if (expectations.exitCode !== undefined) {
            expect(result.exitCode).toBe(expectations.exitCode);
        }

        if (expectations.stdout) {
            expect(result.stdout).toContain(expectations.stdout);
        }

        if (expectations.stderr) {
            expect(result.stderr).toContain(expectations.stderr);
        }

        if (expectations.success !== false) {
            expect(result.exitCode).toBe(0);
        }
    }

    /**
     * Valida struttura JRE
     */
    static async validateJreStructure(jrePath, version) {
        const fs = require('fs-extra');

        expect(await fs.pathExists(jrePath)).toBe(true);

        const binPath = path.join(jrePath, 'bin');
        expect(await fs.pathExists(binPath)).toBe(true);

        const javaBinary = path.join(binPath, process.platform === 'win32' ? 'java.exe' : 'java');
        expect(await fs.pathExists(javaBinary)).toBe(true);

        const readyMarker = path.join(jrePath, '.ready');
        expect(await fs.pathExists(readyMarker)).toBe(true);
    }

    /**
     * Valida JAR file
     */
    static async validateJarFile(jarPath, expectations = {}) {
        const fs = require('fs-extra');

        expect(await fs.pathExists(jarPath)).toBe(true);

        const stats = await fs.stat(jarPath);
        expect(stats.isFile()).toBe(true);

        if (expectations.size) {
            expect(stats.size).toBe(expectations.size);
        }

        if (expectations.valid !== false) {
            // Verifica header ZIP
            const buffer = await fs.readFile(jarPath);
            expect(buffer[0]).toBe(0x50); // 'P'
            expect(buffer[1]).toBe(0x4B); // 'K'
        }
    }
}

/**
 * Classe per performance testing
 */
class PerformanceTester {
    /**
     * Misura tempo esecuzione
     */
    static async measureExecutionTime(fn) {
        const start = process.hrtime.bigint();
        const result = await fn();
        const end = process.hrtime.bigint();

        return {
            result,
            duration: Number(end - start) / 1000000, // millisecondi
            start,
            end
        };
    }

    /**
     * Test di stress con esecuzioni multiple
     */
    static async stressTest(fn, iterations = 100) {
        const results = [];
        const times = [];

        for (let i = 0; i < iterations; i++) {
            const { result, duration } = await this.measureExecutionTime(fn);
            results.push(result);
            times.push(duration);
        }

        return {
            results,
            times,
            averageTime: times.reduce((a, b) => a + b, 0) / times.length,
            minTime: Math.min(...times),
            maxTime: Math.max(...times),
            successRate: results.filter(r => r !== undefined).length / results.length
        };
    }
}

/**
 * Utility per creazione dati di test
 */
const TestDataFactory = {
    /**
     * Crea dati JAR di test
     */
    createJarData(options = {}) {
        const defaultOptions = {
            mainClass: 'com.example.TestApp',
            version: '1.0.0',
            size: 1024,
            valid: true
        };

        const opts = { ...defaultOptions, ...options };

        return {
            manifest: `Manifest-Version: 1.0
Main-Class: ${opts.mainClass}
Implementation-Version: ${opts.version}
Created-By: TestFactory
`,
            content: opts.valid ?
                Buffer.concat([
                    Buffer.from([0x50, 0x4B, 0x03, 0x04]), // ZIP header
                    Buffer.alloc(opts.size - 4)
                ]) :
                Buffer.from('corrupted'),
            options: opts
        };
    },

    /**
     * Crea dati JRE di test
     */
    createJreData(version, platform, arch) {
        return {
            version,
            platform,
            arch,
            downloadUrl: `https://example.com/jre-${version}-${platform}-${arch}.zip`,
            size: 50000000,
            checksum: 'abc123def456',
            structure: {
                bin: ['java', 'javac'],
                lib: ['rt.jar', 'tools.jar'],
                conf: ['logging.properties']
            }
        };
    },

    /**
     * Crea scenari di errore
     */
    createErrorScenarios() {
        return {
            network: {
                timeout: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }),
                notfound: Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }),
                refused: Object.assign(new Error('ECONNREFUSED'), { code: 'ECONNREFUSED' })
            },
            filesystem: {
                permission: Object.assign(new Error('EACCES'), { code: 'EACCES' }),
                notfound: Object.assign(new Error('ENOENT'), { code: 'ENOENT' }),
                space: Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' })
            },
            process: {
                memory: { exitCode: 1, stderr: 'OutOfMemoryError' },
                signal: { signal: 'SIGTERM' },
                hanging: { timeout: true }
            }
        };
    }
};

module.exports = {
    TestScenarioManager,
    NetworkMockManager,
    ProcessMockManager,
    TestResultValidator,
    PerformanceTester,
    TestDataFactory
};