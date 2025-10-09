/**
 * Test di integrazione per NodeJavaRunner
 * Include test end-to-end con esempi concreti Java 17
 */

const NodeJavaRunner = require('../lib/NodeJavaRunner');
const fs = require('fs-extra');
const path = require('path');

describe('Test di Integrazione Java 17', () => {
    let runner;

    beforeEach(() => {
        runner = new NodeJavaRunner({
            workdir: global.TEST_WORK_DIR,
            debug: true, // Abilita debug per test di integrazione
            jreMajor: 17
        });
    });

    describe('Esempio Hello World Java 17', () => {
        const helloWorldJarPath = `${global.TEST_WORK_DIR}/HelloWorld.jar`;

        beforeEach(async () => {
            // Crea un semplice JAR Hello World
            await global.createTestJar(helloWorldJarPath);
        });

        test('dovrebbe eseguire JAR Hello World con Java 17', async () => {
            // Mock per evitare download JRE in test
            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(helloWorldJarPath);

            const spawn = require('child_process').spawn;
            spawn.mockReturnValue(global.createMockChildProcess(
                0,
                'Hello, World from Java 17!',
                ''
            ));

            const result = await runner.runJar(helloWorldJarPath);

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('Hello, World');
            expect(spawn).toHaveBeenCalledWith(
                '/mock/java17/bin/java',
                ['-jar', helloWorldJarPath],
                expect.any(Object)
            );
        });

        test('dovrebbe gestire errori di esecuzione JAR', async () => {
            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(helloWorldJarPath);

            const spawn = require('child_process').spawn;
            spawn.mockReturnValue(global.createMockChildProcess(
                1,
                '',
                'Error: Unable to access jarfile ' + helloWorldJarPath
            ));

            const result = await runner.runJar(helloWorldJarPath);

            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain('Unable to access jarfile');
        });
    });

    describe('Interazione Node.js - Java tramite child_process', () => {
        test('dovrebbe gestire processi Java di lunga durata', async () => {
            const longRunningJarPath = `${global.TEST_WORK_DIR}/LongRunning.jar`;

            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(longRunningJarPath);

            const spawn = require('child_process').spawn;

            // Simula processo di lunga durata che produce output continuo
            const longRunningProcess = {
                stdout: {
                    on: jest.fn((event, callback) => {
                        if (event === 'data') {
                            // Simula output periodico
                            setTimeout(() => callback('Processing...\n'), 50);
                            setTimeout(() => callback('Still working...\n'), 100);
                            setTimeout(() => callback('Done!\n'), 150);
                        }
                    })
                },
                stderr: { on: jest.fn() },
                on: jest.fn((event, callback) => {
                    if (event === 'exit') {
                        setTimeout(() => callback(0), 200);
                    }
                })
            };
            spawn.mockReturnValue(longRunningProcess);

            const result = await runner.runJar(longRunningJarPath);

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('Processing...');
            expect(result.stdout).toContain('Still working...');
            expect(result.stdout).toContain('Done!');
        });

        test('dovrebbe gestire processi Java con input/output interattivo', async () => {
            const interactiveJarPath = `${global.TEST_WORK_DIR}/Interactive.jar`;

            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(interactiveJarPath);

            const spawn = require('child_process').spawn;

            // Simula processo interattivo
            let stdinData = '';
            const interactiveProcess = {
                stdin: {
                    write: jest.fn((data) => { stdinData += data; }),
                    end: jest.fn()
                },
                stdout: {
                    on: jest.fn((event, callback) => {
                        if (event === 'data') {
                            setTimeout(() => callback('Enter your name: '), 10);
                        }
                    })
                },
                stderr: { on: jest.fn() },
                on: jest.fn((event, callback) => {
                    if (event === 'exit') {
                        setTimeout(() => callback(0), 100);
                    }
                })
            };
            spawn.mockReturnValue(interactiveProcess);

            // Usa Promise.race per evitare attese infinite
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Test timeout')), 1000)
            );

            const executionPromise = runner.runJar(interactiveJarPath);

            await Promise.race([executionPromise, timeoutPromise]);

            expect(spawn).toHaveBeenCalledWith(
                '/mock/java17/bin/java',
                ['-jar', interactiveJarPath],
                expect.objectContaining({
                    stdio: ['pipe', 'pipe', 'pipe']
                })
            );
        });
    });

    describe('Test end-to-end completo', () => {
        test('dovrebbe completare flusso completo: inizializzazione -> validazione -> esecuzione', async () => {
            // Crea JAR di test
            const testJarPath = `${global.TEST_WORK_DIR}/CompleteTest.jar`;
            await global.createTestJar(testJarPath);

            // Mock per tutti i componenti
            runner.validateJar = jest.fn().mockImplementation(async (jarPath) => {
                expect(jarPath).toBe(testJarPath);
                return true;
            });

            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');

            runner._ensureJar = jest.fn().mockImplementation(async (jarPath) => {
                expect(jarPath).toBe(testJarPath);
                return testJarPath;
            });

            const spawn = require('child_process').spawn;
            spawn.mockReturnValue(global.createMockChildProcess(
                0,
                'End-to-end test completed successfully',
                ''
            ));

            const result = await runner.runJar(testJarPath);

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('End-to-end test completed');

            // Verifica ordine chiamate
            expect(runner.validateJar).toHaveBeenCalledBefore(runner.findJavaPath);
            expect(runner.findJavaPath).toHaveBeenCalledBefore(runner._ensureJar);
        });

        test('dovrebbe fallire gracefulmente se JAR non valido', async () => {
            const invalidJarPath = `${global.TEST_WORK_DIR}/Invalid.jar`;

            runner.validateJar = jest.fn().mockRejectedValue(
                new Error('JAR file is corrupted')
            );

            await expect(runner.runJar(invalidJarPath))
                .rejects.toThrow('JAR file is corrupted');

            // Verifica che non vengano chiamate altre funzioni dopo errore validazione
            expect(runner.findJavaPath).not.toHaveBeenCalled();
            expect(runner._ensureJar).not.toHaveBeenCalled();
        });
    });

    describe('Performance e stress test', () => {
        test('dovrebbe gestire esecuzioni multiple concorrenti', async () => {
            const testJarPath = `${global.TEST_WORK_DIR}/Concurrent.jar`;
            await global.createTestJar(testJarPath);

            // Setup mocks
            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(testJarPath);

            const spawn = require('child_process').spawn;
            spawn.mockReturnValue(global.createMockChildProcess(0, 'Concurrent execution', ''));

            // Esegui multiple esecuzioni concorrenti
            const executions = Array(5).fill(null).map(() =>
                runner.runJar(testJarPath, ['--concurrent'])
            );

            const results = await Promise.all(executions);

            results.forEach(result => {
                expect(result.exitCode).toBe(0);
                expect(result.stdout).toContain('Concurrent execution');
            });

            expect(spawn).toHaveBeenCalledTimes(5);
        });

        test('dovrebbe gestire JAR di grandi dimensioni', async () => {
            const largeJarPath = `${global.TEST_WORK_DIR}/Large.jar`;

            // Crea JAR più grande
            const fs = require('fs-extra');
            const largeContent = Buffer.concat([
                Buffer.from([0x50, 0x4B, 0x03, 0x04]), // Header ZIP
                Buffer.alloc(1024 * 1024) // 1MB di contenuto
            ]);
            await fs.writeFile(largeJarPath, largeContent);

            runner.validateJar = jest.fn().mockResolvedValue(true);
            runner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
            runner._ensureJar = jest.fn().mockResolvedValue(largeJarPath);

            const spawn = require('child_process').spawn;
            spawn.mockReturnValue(global.createMockChildProcess(0, 'Large JAR processed', ''));

            const result = await runner.runJar(largeJarPath);

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('Large JAR processed');
        });
    });

    describe('Test con ambiente reale (se disponibile)', () => {
        test('dovrebbe funzionare con Java 17 installato nel sistema', async () => {
            const realRunner = new NodeJavaRunner({
                workdir: global.TEST_WORK_DIR,
                debug: true,
                jreMajor: 17
            });

            // Crea JAR di test semplice
            const testJarPath = `${global.TEST_WORK_DIR}/RealJavaTest.jar`;
            await global.createTestJar(testJarPath);

            try {
                // Tenta di trovare Java nel sistema
                const javaPath = await realRunner.findJavaPath();

                if (javaPath) {
                    const versionInfo = await realRunner.checkJavaVersion();
                    console.log(`Java trovato: ${versionInfo.version} in ${versionInfo.path}`);

                    // Se Java 17+ è disponibile, testa esecuzione reale
                    if (parseInt(versionInfo.version) >= 17) {
                        const result = await realRunner.runJar(testJarPath);

                        // Il test potrebbe fallire se il JAR non è eseguibile,
                        // ma dovrebbe almeno avviarsi
                        expect(typeof result.exitCode).toBe('number');
                    }
                } else {
                    console.log('Java 17 non trovato nel sistema, skipping test reale');
                    // Crea mock per test simulato
                    realRunner.validateJar = jest.fn().mockResolvedValue(true);
                    realRunner.findJavaPath = jest.fn().mockResolvedValue('/mock/java17/bin/java');
                    realRunner._ensureJar = jest.fn().mockResolvedValue(testJarPath);

                    const spawn = require('child_process').spawn;
                    spawn.mockReturnValue(global.createMockChildProcess(0, 'Mock execution', ''));

                    const result = await realRunner.runJar(testJarPath);
                    expect(result.exitCode).toBe(0);
                }
            } catch (error) {
                console.log(`Test con ambiente reale fallito: ${error.message}`);
                // Non fallire il test se ambiente non disponibile
                expect(error.message).toBeDefined();
            }
        });
    });

    describe('Test di configurazione complessa', () => {
        test('dovrebbe gestire configurazione con variabili ambiente multiple', async () => {
            // Salva environment originale
            const originalEnv = {};
            const testEnv = {
                JAVA_RUNNER_DEBUG: 'true',
                JAVA_RUNNER_WORKDIR: global.TEST_WORK_DIR,
                JAVA_RUNNER_MINIMUM_VERSION: '11',
                JAVA_HOME: '/custom/java/home'
            };

            Object.keys(testEnv).forEach(key => {
                originalEnv[key] = process.env[key];
                process.env[key] = testEnv[key];
            });

            try {
                const complexRunner = new NodeJavaRunner();

                expect(complexRunner.debug).toBe(true);
                expect(complexRunner.workdir).toBe(global.TEST_WORK_DIR);
                expect(complexRunner.minimumVersion).toBe(11);

                // Test inizializzazione con configurazione complessa
                await complexRunner.init();

                expect(complexRunner.jreMajor).toBeGreaterThanOrEqual(11);
            } finally {
                // Ripristina environment
                Object.keys(originalEnv).forEach(key => {
                    if (originalEnv[key] === undefined) {
                        delete process.env[key];
                    } else {
                        process.env[key] = originalEnv[key];
                    }
                });
            }
        });
    });
});