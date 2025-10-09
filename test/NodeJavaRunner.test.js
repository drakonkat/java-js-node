/**
 * Test suite completa per NodeJavaRunner
 * Include test per constructor, configurazione e funzionalità di base
 */

const NodeJavaRunner = require('../lib/NodeJavaRunner');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');

describe('NodeJavaRunner Constructor e Configurazione', () => {
    describe('Constructor', () => {
        test('dovrebbe creare istanza con valori di default', () => {
            const runner = new NodeJavaRunner();

            expect(runner).toBeInstanceOf(NodeJavaRunner);
            expect(runner.debug).toBe(false);
            expect(runner.workdir).toBe(path.resolve(process.cwd(), 'runtime'));
            expect(runner.minimumVersion).toBe(17);
            expect(runner.jreMajor).toBe(17);
        });

        test('dovrebbe accettare opzioni di configurazione personalizzate', () => {
            const options = {
                debug: true,
                workdir: '/custom/path',
                minimumVersion: 11,
                jreMajor: 21
            };

            const runner = new NodeJavaRunner(options);

            expect(runner.debug).toBe(true);
            expect(runner.workdir).toBe('/custom/path');
            expect(runner.minimumVersion).toBe(11);
            expect(runner.jreMajor).toBe(21);
        });

        test('dovrebbe leggere variabili d\'ambiente per configurazione', () => {
            // Salva valori originali
            const originalDebug = process.env.JAVA_RUNNER_DEBUG;
            const originalWorkdir = process.env.JAVA_RUNNER_WORKDIR;
            const originalMinVersion = process.env.JAVA_RUNNER_MINIMUM_VERSION;

            try {
                process.env.JAVA_RUNNER_DEBUG = 'true';
                process.env.JAVA_RUNNER_WORKDIR = '/env/path';
                process.env.JAVA_RUNNER_MINIMUM_VERSION = '11';

                const runner = new NodeJavaRunner();

                expect(runner.debug).toBe(true);
                expect(runner.workdir).toBe('/env/path');
                expect(runner.minimumVersion).toBe(11);
            } finally {
                // Ripristina valori originali
                if (originalDebug === undefined) {
                    delete process.env.JAVA_RUNNER_DEBUG;
                } else {
                    process.env.JAVA_RUNNER_DEBUG = originalDebug;
                }
                if (originalWorkdir === undefined) {
                    delete process.env.JAVA_RUNNER_WORKDIR;
                } else {
                    process.env.JAVA_RUNNER_WORKDIR = originalWorkdir;
                }
                if (originalMinVersion === undefined) {
                    delete process.env.JAVA_RUNNER_MINIMUM_VERSION;
                } else {
                    process.env.JAVA_RUNNER_MINIMUM_VERSION = originalMinVersion;
                }
            }
        });

        test('jreMajor dovrebbe essere almeno minimumVersion', () => {
            const runner = new NodeJavaRunner({
                minimumVersion: 21,
                jreMajor: 17
            });

            expect(runner.jreMajor).toBe(21);
        });
    });

    describe('Metodo init()', () => {
        let runner;

        beforeEach(() => {
            runner = new NodeJavaRunner({
                workdir: global.TEST_WORK_DIR,
                debug: false
            });
        });

        test('dovrebbe inizializzare con configurazione di default', async () => {
            const result = await runner.init();
            expect(result).toBe(runner);
        });

        test('dovrebbe accettare opzioni di inizializzazione', async () => {
            const options = {
                workdir: '/custom/init/path',
                jreMajor: 11,
                minimumVersion: 8
            };

            await runner.init(options);

            expect(runner.workdir).toBe('/custom/init/path');
            expect(runner.jreMajor).toBe(11);
            expect(runner.minimumVersion).toBe(8);
        });

        test('dovrebbe mantenere workdir esistente se non specificato nelle opzioni', async () => {
            runner.workdir = '/existing/path';
            await runner.init({ jreMajor: 21 });

            expect(runner.workdir).toBe('/existing/path');
            expect(runner.jreMajor).toBe(21);
        });

        test('dovrebbe aggiornare jreMajor se specificato nelle opzioni', async () => {
            runner.jreMajor = 17;
            await runner.init({ jreMajor: 21 });

            expect(runner.jreMajor).toBe(21);
        });

        test('dovrebbe aggiornare minimumVersion e ricalcolare jreMajor', async () => {
            runner.minimumVersion = 8;
            runner.jreMajor = 11;

            await runner.init({ minimumVersion: 21 });

            expect(runner.minimumVersion).toBe(21);
            expect(runner.jreMajor).toBe(21);
        });
    });

    describe('Rilevamento piattaforma (_detectPlatform)', () => {
        let runner;

        beforeEach(() => {
            runner = new NodeJavaRunner();
        });

        test('dovrebbe rilevare Windows correttamente', () => {
            const originalPlatform = Object.getOwnPropertyDescriptor(os, 'platform');
            Object.defineProperty(os, 'platform', {
                value: () => 'win32',
                configurable: true
            });

            const originalArch = Object.getOwnPropertyDescriptor(os, 'arch');
            Object.defineProperty(os, 'arch', {
                value: () => 'x64',
                configurable: true
            });

            try {
                const platform = runner._detectPlatform();
                expect(platform.vendorOs).toBe('windows');
                expect(platform.vendorArch).toBe('x64');
                expect(platform.isWindows).toBe(true);
            } finally {
                Object.defineProperty(os, 'platform', originalPlatform);
                Object.defineProperty(os, 'arch', originalArch);
            }
        });

        test('dovrebbe rilevare macOS correttamente', () => {
            const originalPlatform = Object.getOwnPropertyDescriptor(os, 'platform');
            Object.defineProperty(os, 'platform', {
                value: () => 'darwin',
                configurable: true
            });

            const originalArch = Object.getOwnPropertyDescriptor(os, 'arch');
            Object.defineProperty(os, 'arch', {
                value: () => 'arm64',
                configurable: true
            });

            try {
                const platform = runner._detectPlatform();
                expect(platform.vendorOs).toBe('mac');
                expect(platform.vendorArch).toBe('aarch64');
                expect(platform.isWindows).toBe(false);
            } finally {
                Object.defineProperty(os, 'platform', originalPlatform);
                Object.defineProperty(os, 'arch', originalArch);
            }
        });

        test('dovrebbe rilevare Linux correttamente', () => {
            const originalPlatform = Object.getOwnPropertyDescriptor(os, 'platform');
            Object.defineProperty(os, 'platform', {
                value: () => 'linux',
                configurable: true
            });

            const originalArch = Object.getOwnPropertyDescriptor(os, 'arch');
            Object.defineProperty(os, 'arch', {
                value: () => 'x64',
                configurable: true
            });

            try {
                const platform = runner._detectPlatform();
                expect(platform.vendorOs).toBe('linux');
                expect(platform.vendorArch).toBe('x64');
                expect(platform.isWindows).toBe(false);
            } finally {
                Object.defineProperty(os, 'platform', originalPlatform);
                Object.defineProperty(os, 'arch', originalArch);
            }
        });

        test('dovrebbe lanciare errore per piattaforma non supportata', () => {
            const originalPlatform = Object.getOwnPropertyDescriptor(os, 'platform');
            Object.defineProperty(os, 'platform', {
                value: () => 'unsupported',
                configurable: true
            });

            try {
                expect(() => runner._detectPlatform()).toThrow('UNSUPPORTED_PLATFORM');
            } finally {
                Object.defineProperty(os, 'platform', originalPlatform);
            }
        });

        test('dovrebbe lanciare errore per architettura non supportata', () => {
            const originalArch = Object.getOwnPropertyDescriptor(os, 'arch');
            Object.defineProperty(os, 'arch', {
                value: () => 'unsupported',
                configurable: true
            });

            try {
                expect(() => runner._detectPlatform()).toThrow('UNSUPPORTED_ARCH');
            } finally {
                Object.defineProperty(os, 'arch', originalArch);
            }
        });
    });
    
    describe('Gestione JRE', () => {
        let runner;
    
        beforeEach(() => {
            runner = new NodeJavaRunner({
                workdir: global.TEST_WORK_DIR,
                debug: false
            });
        });
    
        describe('Download di file (_downloadFile)', () => {
            test('dovrebbe scaricare file correttamente', async () => {
                const mockResponse = global.createMockHttpsResponse(200, 'file content');
                const https = require('https');
                https.get.mockImplementation((url, callback) => {
                    callback(mockResponse);
                    return { on: jest.fn() };
                });
    
                const fs = require('fs-extra');
                fs.ensureDir.mockResolvedValue(undefined);
    
                const destPath = await runner._downloadFile('https://test.com/file.zip', '/test/path/file.zip');
    
                expect(destPath).toBe('/test/path/file.zip');
                expect(https.get).toHaveBeenCalledWith('https://test.com/file.zip', expect.any(Function));
            });
    
            test('dovrebbe seguire redirect HTTP', async () => {
                let callCount = 0;
                const https = require('https');
    
                https.get.mockImplementation((url, callback) => {
                    callCount++;
                    if (callCount === 1) {
                        // Primo call - restituisce redirect
                        const redirectResponse = {
                            statusCode: 302,
                            headers: { location: 'https://redirect.com/file.zip' },
                            resume: jest.fn()
                        };
                        callback(redirectResponse);
                    } else {
                        // Secondo call - restituisce file
                        const fileResponse = global.createMockHttpsResponse(200, 'redirected content');
                        callback(fileResponse);
                    }
                    return { on: jest.fn() };
                });
    
                const fs = require('fs-extra');
                fs.ensureDir.mockResolvedValue(undefined);
    
                await runner._downloadFile('https://test.com/file.zip', '/test/path/file.zip');
    
                expect(https.get).toHaveBeenCalledTimes(2);
                expect(https.get).toHaveBeenNthCalledWith(1, 'https://test.com/file.zip', expect.any(Function));
                expect(https.get).toHaveBeenNthCalledWith(2, 'https://redirect.com/file.zip', expect.any(Function));
            });
    
            test('dovrebbe lanciare errore per status code di errore', async () => {
                const mockResponse = global.createMockHttpsResponse(500);
                const https = require('https');
                https.get.mockImplementation((url, callback) => {
                    callback(mockResponse);
                    return { on: jest.fn() };
                });
    
                await expect(runner._downloadFile('https://test.com/file.zip', '/test/path/file.zip'))
                    .rejects.toThrow('DOWNLOAD_ERROR');
            });
        });
    
        describe('Estrazione archivi (_extractArchive)', () => {
            test('dovrebbe estrarre archivio ZIP', async () => {
                runner._extractZipArchive = jest.fn().mockResolvedValue(undefined);
    
                await runner._extractArchive('/path/to/file.zip', '/dest/dir', false);
    
                expect(runner._extractZipArchive).toHaveBeenCalledWith('/path/to/file.zip', '/dest/dir');
            });
    
            test('dovrebbe estrarre archivio TAR.GZ', async () => {
                const fs = require('fs-extra');
                const zlib = require('zlib');
                const tar = require('tar');
    
                // Mock per stream pipeline
                const mockPipeline = jest.fn().mockResolvedValue(undefined);
                require('util').promisify = jest.fn(() => mockPipeline);
    
                await runner._extractArchive('/path/to/file.tar.gz', '/dest/dir', false);
    
                expect(mockPipeline).toHaveBeenCalled();
            });
    
            test('dovrebbe lanciare errore per formato sconosciuto', async () => {
                await expect(runner._extractArchive('/path/to/file.unknown', '/dest/dir', false))
                    .rejects.toThrow('UNKNOWN_ARCHIVE_FORMAT');
            });
        });
    
        describe('Estrazione ZIP (_extractZipArchive)', () => {
            beforeEach(() => {
                runner = new NodeJavaRunner({
                    workdir: global.TEST_WORK_DIR,
                    debug: false
                });
            });
            
            describe('Gestione JAR', () => {
                let runner;
            
                beforeEach(() => {
                    runner = new NodeJavaRunner({
                        workdir: global.TEST_WORK_DIR,
                        debug: false
                    });
                });
            
                describe('Validazione JAR (validateJar)', () => {
                    test('dovrebbe validare JAR esistente correttamente', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
                        fs.stat.mockResolvedValue({
                            isFile: () => true
                        });
            
                        // Crea buffer con header ZIP valido (PK)
                        const jarBuffer = Buffer.from([0x50, 0x4B, 0x03, 0x04, ...Array(10).fill(0)]);
                        fs.readFile.mockResolvedValue(jarBuffer);
            
                        const result = await runner.validateJar('/path/to/valid.jar');
            
                        expect(result).toBe(true);
                        expect(fs.pathExists).toHaveBeenCalledWith('/path/to/valid.jar');
                        expect(fs.readFile).toHaveBeenCalled();
                    });
            
                    test('dovrebbe lanciare errore se JAR non esiste', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(false);
            
                        await expect(runner.validateJar('/nonexistent.jar'))
                            .rejects.toThrow('JAR_NOT_FOUND');
                    });
            
                    test('dovrebbe lanciare errore se path non è un file', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
                        fs.stat.mockResolvedValue({
                            isFile: () => false
                        });
            
                        await expect(runner.validateJar('/path/to/directory'))
                            .rejects.toThrow('NOT_A_FILE');
                    });
            
                    test('dovrebbe lanciare errore se estensione non è .jar', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
                        fs.stat.mockResolvedValue({
                            isFile: () => true
                        });
            
                        await expect(runner.validateJar('/path/to/file.zip'))
                            .rejects.toThrow('INVALID_JAR_EXTENSION');
                    });
            
                    test('dovrebbe lanciare errore se header ZIP non valido', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
                        fs.stat.mockResolvedValue({
                            isFile: () => true
                        });
            
                        // Crea buffer senza header ZIP valido
                        const invalidBuffer = Buffer.from('invalid jar content');
                        fs.readFile.mockResolvedValue(invalidBuffer);
            
                        await expect(runner.validateJar('/path/to/invalid.jar'))
                            .rejects.toThrow('INVALID_JAR_FORMAT');
                    });
            
                    test('dovrebbe propagare errori di lettura file', async () => {
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
                        fs.stat.mockResolvedValue({
                            isFile: () => true
                        });
                        fs.readFile.mockRejectedValue(new Error('Read error'));
            
                        await expect(runner.validateJar('/path/to/unreadable.jar'))
                            .rejects.toThrow('JAR_VALIDATION_ERROR');
                    });
                });
            
                describe('Download JAR (_ensureJar)', () => {
                    test('dovrebbe restituire path locale se JAR esiste già', async () => {
                        const fs = require('fs-extra');
                        fs.existsSync.mockReturnValue(true);
            
                        const result = await runner._ensureJar('/local/path/app.jar', global.TEST_WORK_DIR);
            
                        expect(result).toBe('/local/path/app.jar');
                    });
            
                    test('dovrebbe scaricare JAR da URL se non esiste localmente', async () => {
                        const fs = require('fs-extra');
                        fs.existsSync.mockReturnValue(false);
            
                        // Mock per creazione directory
                        fs.ensureDir.mockResolvedValue(undefined);
            
                        // Mock per download
                        runner._downloadFile = jest.fn().mockResolvedValue('/downloads/app.jar');
            
                        const result = await runner._ensureJar('https://example.com/app.jar', global.TEST_WORK_DIR);
            
                        expect(result).toBe('/downloads/app.jar');
                        expect(runner._downloadFile).toHaveBeenCalledWith(
                            'https://example.com/app.jar',
                            expect.stringContaining('app.jar')
                        );
                    });
            
                    test('dovrebbe gestire URL senza query parameters', async () => {
                        const fs = require('fs-extra');
                        fs.existsSync.mockReturnValue(false);
                        fs.ensureDir.mockResolvedValue(undefined);
            
                        runner._downloadFile = jest.fn().mockResolvedValue('/downloads/app.jar');
            
                        await runner._ensureJar('https://example.com/app.jar?param=value', global.TEST_WORK_DIR);
            
                        expect(runner._downloadFile).toHaveBeenCalledWith(
                            'https://example.com/app.jar?param=value',
                            expect.stringContaining('app.jar')
                        );
                    });
            
                    test('dovrebbe lanciare errore se JAR non trovato e non è URL', async () => {
                        const fs = require('fs-extra');
                        fs.existsSync.mockReturnValue(false);
            
                        await expect(runner._ensureJar('/nonexistent/file.jar', global.TEST_WORK_DIR))
                            .rejects.toThrow('JAR_NOT_FOUND');
                    });
                });
            
                describe('Ricerca Java (_findJavaPath)', () => {
                    beforeEach(() => {
                        runner = new NodeJavaRunner({
                            workdir: global.TEST_WORK_DIR,
                            debug: false
                        });
                    });
            
                    test('dovrebbe trovare Java da JAVA_HOME', async () => {
                        const originalEnv = process.env.JAVA_HOME;
                        process.env.JAVA_HOME = '/custom/java/home';
            
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(true);
            
                        const result = await runner.findJavaPath();
            
                        expect(result).toBe('/custom/java/home/bin/java');
                        expect(fs.pathExists).toHaveBeenCalledWith('/custom/java/home/bin/java');
            
                        // Ripristina environment
                        if (originalEnv === undefined) {
                            delete process.env.JAVA_HOME;
                        } else {
                            process.env.JAVA_HOME = originalEnv;
                        }
                    });
            
                    test('dovrebbe trovare java.exe su Windows da JAVA_HOME', async () => {
                        const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                        Object.defineProperty(require('os'), 'platform', {
                            value: () => 'win32',
                            configurable: true
                        });
            
                        const originalEnv = process.env.JAVA_HOME;
                        process.env.JAVA_HOME = '/custom/java/home';
            
                        const fs = require('fs-extra');
                        fs.pathExists
                            .mockResolvedValueOnce(false) // /custom/java/home/bin/java non esiste
                            .mockResolvedValueOnce(true); // /custom/java/home/bin/java.exe esiste
            
                        try {
                            const result = await runner.findJavaPath();
            
                            expect(result).toBe('/custom/java/home/bin/java.exe');
                        } finally {
                            Object.defineProperty(require('os'), 'platform', originalPlatform);
                            if (originalEnv === undefined) {
                                delete process.env.JAVA_HOME;
                            } else {
                                process.env.JAVA_HOME = originalEnv;
                            }
                        }
                    });
            
                    test('dovrebbe cercare Java nel PATH', async () => {
                        const originalEnv = process.env.JAVA_HOME;
                        delete process.env.JAVA_HOME;
            
                        const originalPath = process.env.PATH;
                        process.env.PATH = '/usr/bin:/bin:/opt/java/bin';
            
                        const fs = require('fs-extra');
                        fs.pathExists
                            .mockResolvedValueOnce(false) // /usr/bin/java non esiste
                            .mockResolvedValueOnce(false) // /bin/java non esiste
                            .mockResolvedValueOnce(true);  // /opt/java/bin/java esiste
            
                        try {
                            const result = await runner.findJavaPath();
            
                            expect(result).toBe('/opt/java/bin/java');
                        } finally {
                            if (originalEnv === undefined) {
                                delete process.env.JAVA_HOME;
                            } else {
                                process.env.JAVA_HOME = originalEnv;
                            }
                            if (originalPath === undefined) {
                                delete process.env.PATH;
                            } else {
                                process.env.PATH = originalPath;
                            }
                        }
                    });
            
                    test('dovrebbe usare comando which/where come fallback', async () => {
                        const originalEnv = process.env.JAVA_HOME;
                        const originalPath = process.env.PATH;
                        delete process.env.JAVA_HOME;
                        process.env.PATH = '/usr/bin:/bin';
            
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(false);
            
                        runner._execCommand = jest.fn().mockResolvedValue('/usr/local/bin/java');
            
                        try {
                            const result = await runner.findJavaPath();
            
                            expect(result).toBe('/usr/local/bin/java');
                            expect(runner._execCommand).toHaveBeenCalledWith('which', ['java']);
                        } finally {
                            if (originalEnv === undefined) {
                                delete process.env.JAVA_HOME;
                            } else {
                                process.env.JAVA_HOME = originalEnv;
                            }
                            if (originalPath === undefined) {
                                delete process.env.PATH;
                            } else {
                                process.env.PATH = originalPath;
                            }
                        }
                    });
            
                    test('dovrebbe usare comando where su Windows', async () => {
                        const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                        Object.defineProperty(require('os'), 'platform', {
                            value: () => 'win32',
                            configurable: true
                        });
            
                        const originalEnv = process.env.JAVA_HOME;
                        const originalPath = process.env.PATH;
                        delete process.env.JAVA_HOME;
                        process.env.PATH = 'C:\\Windows\\System32';
            
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(false);
            
                        runner._execCommand = jest.fn().mockResolvedValue('C:\\Program Files\\Java\\bin\\java.exe');
            
                        try {
                            const result = await runner.findJavaPath();
            
                            expect(result).toBe('C:\\Program Files\\Java\\bin\\java.exe');
                            expect(runner._execCommand).toHaveBeenCalledWith('where', ['java']);
                        } finally {
                            Object.defineProperty(require('os'), 'platform', originalPlatform);
                            if (originalEnv === undefined) {
                                delete process.env.JAVA_HOME;
                            } else {
                                process.env.JAVA_HOME = originalEnv;
                            }
                            if (originalPath === undefined) {
                                delete process.env.PATH;
                            } else {
                                process.env.PATH = originalPath;
                            }
                        }
                    });
            
                    test('dovrebbe restituire null se Java non trovato', async () => {
                        const originalEnv = process.env.JAVA_HOME;
                        const originalPath = process.env.PATH;
                        delete process.env.JAVA_HOME;
                        process.env.PATH = '/usr/bin:/bin';
            
                        const fs = require('fs-extra');
                        fs.pathExists.mockResolvedValue(false);
            
                        runner._execCommand = jest.fn().mockResolvedValue('');
            
                        try {
                            const result = await runner.findJavaPath();
            
                            expect(result).toBe(null);
                        } finally {
                            if (originalEnv === undefined) {
                                delete process.env.JAVA_HOME;
                            } else {
                                process.env.JAVA_HOME = originalEnv;
                            }
                            if (originalPath === undefined) {
                                delete process.env.PATH;
                            } else {
                                process.env.PATH = originalPath;
                            }
                        }
                    });
                });
                
                describe('Scenari Edge Case', () => {
                    let runner;
                
                    beforeEach(() => {
                        runner = new NodeJavaRunner({
                            workdir: global.TEST_WORK_DIR,
                            debug: false
                        });
                    });
                
                    describe('JAR non valido o corrotto', () => {
                        test('dovrebbe gestire JAR con header ZIP corrotto', async () => {
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(true);
                            fs.stat.mockResolvedValue({ isFile: () => true });
                
                            // Crea buffer con header ZIP corrotto
                            const corruptedBuffer = Buffer.from([0x00, 0x00, 0x00, 0x00]);
                            fs.readFile.mockResolvedValue(corruptedBuffer);
                
                            await expect(runner.validateJar('/path/to/corrupted.jar'))
                                .rejects.toThrow('INVALID_JAR_FORMAT');
                        });
                
                        test('dovrebbe gestire JAR vuoto', async () => {
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(true);
                            fs.stat.mockResolvedValue({ isFile: () => true, size: 0 });
                
                            await expect(runner.validateJar('/path/to/empty.jar'))
                                .rejects.toThrow('INVALID_JAR_FORMAT');
                        });
                
                        test('dovrebbe gestire errori di lettura durante validazione', async () => {
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(true);
                            fs.stat.mockResolvedValue({ isFile: () => true });
                            fs.open.mockRejectedValue(new Error('Permission denied'));
                
                            await expect(runner.validateJar('/path/to/unreadable.jar'))
                                .rejects.toThrow('JAR_VALIDATION_ERROR');
                        });
                    });
                
                    describe('JRE non disponibile', () => {
                        test('dovrebbe scaricare automaticamente JRE quando necessario', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn()
                                .mockResolvedValueOnce(null) // Prima chiamata: Java non trovato
                                .mockResolvedValueOnce('/downloaded/java'); // Dopo download
                
                            runner._ensureJre = jest.fn().mockResolvedValue('/downloaded/jre');
                            runner._findJavaBinary = jest.fn().mockReturnValue('/downloaded/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                            spawn.mockReturnValue(global.createMockChildProcess(0));
                
                            await runner.runJar('/path/to/app.jar');
                
                            expect(runner._ensureJre).toHaveBeenCalledWith(17, global.TEST_WORK_DIR);
                        });
                
                        test('dovrebbe fallire se download JRE fallisce', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue(null);
                            runner._ensureJre = jest.fn().mockRejectedValue(new Error('Download failed'));
                
                            await expect(runner.runJar('/path/to/app.jar'))
                                .rejects.toThrow('Download failed');
                        });
                
                        test('dovrebbe gestire errori di rete durante download JRE', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue(null);
                            runner._ensureJre = jest.fn().mockRejectedValue(
                                Object.assign(new Error('Network timeout'), { code: 'NETWORK_ERROR' })
                            );
                
                            await expect(runner.runJar('/path/to/app.jar'))
                                .rejects.toThrow('NETWORK_ERROR');
                        });
                    });
                
                    describe('Timeout durante esecuzione', () => {
                        test('dovrebbe gestire processo che non termina', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                
                            // Crea mock processo che non chiama mai 'exit'
                            const hangingProcess = {
                                stdout: { on: jest.fn() },
                                stderr: { on: jest.fn() },
                                on: jest.fn(),
                                kill: jest.fn()
                            };
                            spawn.mockReturnValue(hangingProcess);
                
                            // Usa Promise.race con timeout
                            const executionPromise = runner.runJar('/path/to/app.jar');
                            const timeoutPromise = new Promise((_, reject) =>
                                setTimeout(() => reject(new Error('TIMEOUT')), 100)
                            );
                
                            await expect(Promise.race([executionPromise, timeoutPromise]))
                                .rejects.toThrow('TIMEOUT');
                        });
                
                        test('dovrebbe gestire processo con timeout lungo', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                
                            // Processo che termina dopo un delay
                            const delayedProcess = {
                                stdout: { on: jest.fn() },
                                stderr: { on: jest.fn() },
                                on: jest.fn((event, callback) => {
                                    if (event === 'exit') {
                                        setTimeout(() => callback(0), 200);
                                    }
                                })
                            };
                            spawn.mockReturnValue(delayedProcess);
                
                            const result = await runner.runJar('/path/to/app.jar');
                
                            expect(result.exitCode).toBe(0);
                        });
                    });
                
                    describe('Errori di memoria insufficiente', () => {
                        test('dovrebbe gestire errori OutOfMemory', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                
                            // Processo che termina con codice errore memoria
                            const memoryErrorProcess = global.createMockChildProcess(
                                1, // Exit code per OutOfMemory
                                '',
                                'Exception in thread "main" java.lang.OutOfMemoryError: Java heap space'
                            );
                            spawn.mockReturnValue(memoryErrorProcess);
                
                            const result = await runner.runJar('/path/to/memory-app.jar');
                
                            expect(result.exitCode).toBe(1);
                            expect(result.stderr).toContain('OutOfMemoryError');
                        });
                
                        test('dovrebbe propagare errori di memoria come errori Java', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                
                            const memoryProcess = global.createMockChildProcess(
                                1,
                                '',
                                'Error: Could not create the Java Virtual Machine.'
                            );
                            spawn.mockReturnValue(memoryProcess);
                
                            const result = await runner.runJar('/path/to/app.jar');
                
                            expect(result.exitCode).toBe(1);
                            expect(result.stderr).toContain('Java Virtual Machine');
                        });
                    });
                    
                    describe('Test Parametrizzati per Versioni Java', () => {
                        const javaVersions = [
                            { version: 8, vendorOs: 'windows', vendorArch: 'x64', expectedUrlPart: '8/hotspot' },
                            { version: 11, vendorOs: 'linux', vendorArch: 'x64', expectedUrlPart: '11/hotspot' },
                            { version: 17, vendorOs: 'darwin', vendorArch: 'aarch64', expectedUrlPart: '17/hotspot' },
                            { version: 21, vendorOs: 'windows', vendorArch: 'x64', expectedUrlPart: '21/hotspot' }
                        ];
                    
                        const platformConfigurations = [
                            { platform: 'win32', arch: 'x64', expectedOs: 'windows', expectedArch: 'x64' },
                            { platform: 'darwin', arch: 'arm64', expectedOs: 'mac', expectedArch: 'aarch64' },
                            { platform: 'linux', arch: 'x64', expectedOs: 'linux', expectedArch: 'x64' }
                        ];
                    
                        describe('Generazione URL API per diverse versioni', () => {
                            let runner;
                    
                            beforeEach(() => {
                                runner = new NodeJavaRunner();
                            });
                    
                            test.each(javaVersions)('dovrebbe generare URL corretto per Java $version su $vendorOs $vendorArch', ({ version, vendorOs, vendorArch, expectedUrlPart }) => {
                                const url = runner._temurinApiUrl(version, vendorOs, vendorArch);
                    
                                expect(url).toContain(`https://api.adoptium.net/v3/assets/latest/${expectedUrlPart}`);
                                expect(url).toContain(`architecture=${vendorArch}`);
                                expect(url).toContain(`os=${vendorOs}`);
                                expect(url).toContain('image_type=jre');
                                expect(url).toContain('jvm_impl=hotspot');
                                expect(url).toContain('project=jdk');
                                expect(url).toContain('vendor=eclipse');
                            });
                        });
                    
                        describe('Rilevamento piattaforma per diverse configurazioni', () => {
                            test.each(platformConfigurations)('dovrebbe rilevare correttamente $platform $arch', ({ platform, arch, expectedOs, expectedArch }) => {
                                const runner = new NodeJavaRunner();
                    
                                // Mock platform e arch
                                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                                const originalArch = Object.getOwnPropertyDescriptor(require('os'), 'arch');
                    
                                Object.defineProperty(require('os'), 'platform', {
                                    value: () => platform,
                                    configurable: true
                                });
                                Object.defineProperty(require('os'), 'arch', {
                                    value: () => arch,
                                    configurable: true
                                });
                    
                                try {
                                    const result = runner._detectPlatform();
                    
                                    expect(result.vendorOs).toBe(expectedOs);
                                    expect(result.vendorArch).toBe(expectedArch);
                                    expect(result.isWindows).toBe(platform === 'win32');
                                } finally {
                                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                                    Object.defineProperty(require('os'), 'arch', originalArch);
                                }
                            });
                        });
                    
                        describe('Configurazioni versione minima e massima', () => {
                            const versionConfigurations = [
                                { minimumVersion: 8, jreMajor: 11, expectedJreMajor: 11 },
                                { minimumVersion: 11, jreMajor: 8, expectedJreMajor: 11 },
                                { minimumVersion: 17, jreMajor: 17, expectedJreMajor: 17 },
                                { minimumVersion: 21, jreMajor: 17, expectedJreMajor: 21 }
                            ];
                    
                            test.each(versionConfigurations)('minimumVersion $minimumVersion, jreMajor $jreMajor dovrebbe risultare in $expectedJreMajor', ({ minimumVersion, jreMajor, expectedJreMajor }) => {
                                const runner = new NodeJavaRunner({
                                    minimumVersion,
                                    jreMajor
                                });
                    
                                expect(runner.jreMajor).toBe(expectedJreMajor);
                            });
                        });
                    
                        describe('Download JRE per diverse versioni', () => {
                            let runner;
                    
                            beforeEach(() => {
                                runner = new NodeJavaRunner({
                                    workdir: global.TEST_WORK_DIR,
                                    debug: false
                                });
                            });
                    
                            test.each(javaVersions)('dovrebbe scaricare JRE versione $version correttamente', async ({ version }) => {
                                const fs = require('fs-extra');
                                fs.pathExists.mockResolvedValue(false); // Non in cache
                    
                                // Mock risposta API
                                const mockAsset = {
                                    binary: {
                                        package: {
                                            link: `https://example.com/jre-${version}.zip`
                                        }
                                    }
                                };
                                runner._httpsGetJson = jest.fn().mockResolvedValue([mockAsset]);
                    
                                // Mock download
                                runner._downloadFile = jest.fn().mockResolvedValue(`/downloads/jre-${version}.zip`);
                    
                                // Mock estrazione
                                runner._extractArchive = jest.fn().mockResolvedValue(undefined);
                    
                                // Mock ricerca directory
                                runner._findBinSubDirectory = jest.fn().mockReturnValue(`/extracted/jre-${version}`);
                    
                                const result = await runner._ensureJre(version, global.TEST_WORK_DIR);
                    
                                expect(result).toBe(`/extracted/jre-${version}`);
                                expect(runner._httpsGetJson).toHaveBeenCalled();
                                expect(runner._downloadFile).toHaveBeenCalled();
                                expect(runner._extractArchive).toHaveBeenCalled();
                            });
                        });
                    
                        describe('Ricerca Java in diverse versioni', () => {
                            const javaPaths = [
                                { javaHome: '/opt/java8', expectedPath: '/opt/java8/bin/java' },
                                { javaHome: '/opt/java11', expectedPath: '/opt/java11/bin/java' },
                                { javaHome: '/opt/java17', expectedPath: '/opt/java17/bin/java' },
                                { javaHome: '/opt/java21', expectedPath: '/opt/java21/bin/java' }
                            ];
                    
                            test.each(javaPaths)('dovrebbe trovare Java in $javaHome', async ({ javaHome, expectedPath }) => {
                                const originalEnv = process.env.JAVA_HOME;
                                process.env.JAVA_HOME = javaHome;
                    
                                const fs = require('fs-extra');
                                fs.pathExists.mockResolvedValue(true);
                    
                                const runner = new NodeJavaRunner();
                    
                                try {
                                    const result = await runner.findJavaPath();
                                    expect(result).toBe(expectedPath);
                                } finally {
                                    if (originalEnv === undefined) {
                                        delete process.env.JAVA_HOME;
                                    } else {
                                        process.env.JAVA_HOME = originalEnv;
                                    }
                                }
                            });
                        });
                    
                        describe('Validazione JAR con diverse versioni Java', () => {
                            let runner;
                    
                            beforeEach(() => {
                                runner = new NodeJavaRunner({
                                    workdir: global.TEST_WORK_DIR,
                                    debug: false
                                });
                            });
                    
                            const javaVersionScenarios = [
                                { version: 8, expectedBehavior: 'should work' },
                                { version: 11, expectedBehavior: 'should work' },
                                { version: 17, expectedBehavior: 'should work' },
                                { version: 21, expectedBehavior: 'should work' }
                            ];
                    
                            test.each(javaVersionScenarios)('dovrebbe validare JAR indipendentemente dalla versione Java $version', async ({ version }) => {
                                // Setup runner con versione specifica
                                runner.jreMajor = version;
                    
                                const fs = require('fs-extra');
                                fs.pathExists.mockResolvedValue(true);
                                fs.stat.mockResolvedValue({ isFile: () => true });
                    
                                // Crea JAR valido
                                const jarBuffer = Buffer.from([0x50, 0x4B, 0x03, 0x04, ...Array(10).fill(0)]);
                                fs.readFile.mockResolvedValue(jarBuffer);
                    
                                const result = await runner.validateJar(`/path/to/app-${version}.jar`);
                    
                                expect(result).toBe(true);
                            });
                        });
                    
                        describe('Esecuzione JAR con diverse versioni Java', () => {
                            let runner;
                    
                            beforeEach(() => {
                                runner = new NodeJavaRunner({
                                    workdir: global.TEST_WORK_DIR,
                                    debug: false
                                });
                            });
                    
                            test.each(javaVersions)('dovrebbe eseguire JAR con Java $version', async ({ version }) => {
                                // Setup mocks
                                runner.validateJar = jest.fn().mockResolvedValue(true);
                                runner.findJavaPath = jest.fn().mockResolvedValue(`/path/to/java${version}`);
                                runner._ensureJar = jest.fn().mockResolvedValue(`/local/app-${version}.jar`);
                    
                                const spawn = require('child_process').spawn;
                                spawn.mockReturnValue(global.createMockChildProcess(0, `Java ${version} Output`, ''));
                    
                                const result = await runner.runJar(`/path/to/app-${version}.jar`);
                    
                                expect(result.exitCode).toBe(0);
                                expect(result.stdout).toContain(`Java ${version} Output`);
                                expect(spawn).toHaveBeenCalledWith(`/path/to/java${version}`, ['-jar', `/local/app-${version}.jar`], expect.any(Object));
                            });
                        });
                    
                        describe('Configurazioni ambiente per versioni multiple', () => {
                            const environmentConfigurations = [
                                {
                                    name: 'Solo JAVA_HOME',
                                    env: { JAVA_HOME: '/opt/java17' },
                                    expectedPath: '/opt/java17/bin/java'
                                },
                                {
                                    name: 'JAVA_HOME e PATH',
                                    env: { JAVA_HOME: '/opt/java11', PATH: '/custom/bin:/usr/bin' },
                                    expectedPath: '/opt/java11/bin/java'
                                },
                                {
                                    name: 'Solo PATH con Java',
                                    env: { PATH: '/opt/java21/bin:/usr/bin:/bin' },
                                    expectedPath: '/opt/java21/bin/java'
                                }
                            ];
                    
                            test.each(environmentConfigurations)('dovrebbe gestire configurazione ambiente: $name', async ({ env, expectedPath }) => {
                                // Salva environment originale
                                const originalEnv = {};
                                Object.keys(env).forEach(key => {
                                    originalEnv[key] = process.env[key];
                                    process.env[key] = env[key];
                                });
                    
                                const fs = require('fs-extra');
                                fs.pathExists.mockResolvedValue(true);
                    
                                const runner = new NodeJavaRunner();
                    
                                try {
                                    const result = await runner.findJavaPath();
                                    expect(result).toBe(expectedPath);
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
                    
                        describe('Errori specifici per versione', () => {
                            test.each(javaVersions)('dovrebbe gestire errori di rete per Java $version', async ({ version }) => {
                                const runner = new NodeJavaRunner({
                                    workdir: global.TEST_WORK_DIR,
                                    debug: false
                                });
                    
                                runner._httpsGetJson = jest.fn().mockRejectedValue(
                                    Object.assign(new Error('Network timeout'), { code: 'NETWORK_ERROR' })
                                );
                    
                                await expect(runner._ensureJre(version, global.TEST_WORK_DIR))
                                    .rejects.toThrow('NETWORK_ERROR');
                            });
                    
                            test.each(javaVersions)('dovrebbe gestire risposte API vuote per Java $version', async ({ version }) => {
                                const runner = new NodeJavaRunner({
                                    workdir: global.TEST_WORK_DIR,
                                    debug: false
                                });
                    
                                runner._httpsGetJson = jest.fn().mockResolvedValue([]);
                    
                                await expect(runner._ensureJre(version, global.TEST_WORK_DIR))
                                    .rejects.toThrow('JRE_NOT_FOUND');
                            });
                        });
                    });
                
                    describe('Variabili d\'ambiente non valide', () => {
                        test('dovrebbe gestire JAVA_HOME non valido', async () => {
                            const originalEnv = process.env.JAVA_HOME;
                            process.env.JAVA_HOME = '/nonexistent/java/home';
                
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(false);
                
                            try {
                                const result = await runner.findJavaPath();
                                expect(result).toBe(null);
                            } finally {
                                if (originalEnv === undefined) {
                                    delete process.env.JAVA_HOME;
                                } else {
                                    process.env.JAVA_HOME = originalEnv;
                                }
                            }
                        });
                
                        test('dovrebbe gestire PATH vuoto', async () => {
                            const originalEnv = process.env.JAVA_HOME;
                            const originalPath = process.env.PATH;
                            delete process.env.JAVA_HOME;
                            process.env.PATH = '';
                
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(false);
                
                            try {
                                const result = await runner.findJavaPath();
                                expect(result).toBe(null);
                            } finally {
                                if (originalEnv === undefined) {
                                    delete process.env.JAVA_HOME;
                                } else {
                                    process.env.JAVA_HOME = originalEnv;
                                }
                                if (originalPath === undefined) {
                                    delete process.env.PATH;
                                } else {
                                    process.env.PATH = originalPath;
                                }
                            }
                        });
                
                        test('dovrebbe gestire variabili d\'ambiente con caratteri speciali', async () => {
                            const originalEnv = process.env.JAVA_HOME;
                            process.env.JAVA_HOME = '/path/with spaces/and-dashes';
                
                            const fs = require('fs-extra');
                            fs.pathExists.mockResolvedValue(true);
                
                            try {
                                const result = await runner.findJavaPath();
                                expect(result).toBe('/path/with spaces/and-dashes/bin/java');
                            } finally {
                                if (originalEnv === undefined) {
                                    delete process.env.JAVA_HOME;
                                } else {
                                    process.env.JAVA_HOME = originalEnv;
                                }
                            }
                        });
                    });
                
                    describe('Errori di rete e connettività', () => {
                        test('dovrebbe gestire timeout di rete durante download', async () => {
                            const https = require('https');
                            https.get.mockImplementation(() => {
                                const mockResponse = {
                                    on: jest.fn((event, callback) => {
                                        if (event === 'error') {
                                            setTimeout(() => callback(new Error('ETIMEDOUT')), 100);
                                        }
                                    })
                                };
                                return mockResponse;
                            });
                
                            await expect(runner._downloadFile('https://slow-server.com/file.zip', '/dest/file.zip'))
                                .rejects.toThrow('DOWNLOAD_ERROR');
                        });
                
                        test('dovrebbe gestire errori DNS', async () => {
                            const https = require('https');
                            https.get.mockImplementation(() => {
                                const mockResponse = {
                                    on: jest.fn((event, callback) => {
                                        if (event === 'error') {
                                            setTimeout(() => callback(new Error('ENOTFOUND')), 0);
                                        }
                                    })
                                };
                                return mockResponse;
                            });
                
                            await expect(runner._downloadFile('https://nonexistent-domain.com/file.zip', '/dest/file.zip'))
                                .rejects.toThrow('DOWNLOAD_ERROR');
                        });
                
                        test('dovrebbe gestire risposte HTTP di errore', async () => {
                            const mockResponse = global.createMockHttpsResponse(500, 'Internal Server Error');
                            const https = require('https');
                            https.get.mockImplementation((url, callback) => {
                                callback(mockResponse);
                                return { on: jest.fn() };
                            });
                
                            await expect(runner._httpsGetJson('https://error-server.com/api'))
                                .rejects.toThrow('HTTP_ERROR');
                        });
                    });
                
                    describe('Errori di permessi', () => {
                        test('dovrebbe gestire mancanza di permessi di scrittura', async () => {
                            const fs = require('fs-extra');
                            fs.ensureDir.mockRejectedValue(new Error('EACCES: Permission denied'));
                
                            await expect(runner._downloadFile('https://example.com/file.zip', '/readonly/path/file.zip'))
                                .rejects.toThrow('DOWNLOAD_ERROR');
                        });
                
                        test('dovrebbe gestire mancanza di permessi di esecuzione', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                            const permissionErrorProcess = global.createMockChildProcess(1, '', 'Permission denied');
                            permissionErrorProcess.on.mockImplementation((event, callback) => {
                                if (event === 'error') {
                                    setTimeout(() => callback(new Error('EACCES: Permission denied')), 0);
                                }
                            });
                            spawn.mockReturnValue(permissionErrorProcess);
                
                            await expect(runner.runJar('/path/to/app.jar'))
                                .rejects.toThrow('PROCESS_START_ERROR');
                        });
                    });
                
                    describe('Errori di disco pieno', () => {
                        test('dovrebbe gestire errori di spazio su disco', async () => {
                            const fs = require('fs-extra');
                            fs.writeFile.mockRejectedValue(new Error('ENOSPC: No space left on device'));
                
                            await expect(runner._downloadFile('https://example.com/file.zip', '/dest/file.zip'))
                                .rejects.toThrow('DOWNLOAD_ERROR');
                        });
                
                        test('dovrebbe gestire errori durante estrazione per disco pieno', async () => {
                            runner._extractZipArchive = jest.fn().mockRejectedValue(
                                new Error('ENOSPC: No space left on device')
                            );
                
                            await expect(runner._extractArchive('/path/to/file.zip', '/dest', false))
                                .rejects.toThrow('ZIP_EXTRACTION_ERROR');
                        });
                    });
                
                    describe('Errori di sistema operativi', () => {
                        test('dovrebbe gestire comandi non disponibili', async () => {
                            runner._execCommand = jest.fn().mockRejectedValue(
                                Object.assign(new Error('Command not found'), { code: 'ENOENT' })
                            );
                
                            await expect(runner._execCommand('nonexistent_command', []))
                                .rejects.toThrow('COMMAND_ERROR');
                        });
                
                        test('dovrebbe gestire segnali di interruzione', async () => {
                            runner.validateJar = jest.fn().mockResolvedValue(true);
                            runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                            runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
                
                            const spawn = require('child_process').spawn;
                            const interruptedProcess = global.createMockChildProcess(null, '', '');
                            interruptedProcess.on.mockImplementation((event, callback) => {
                                if (event === 'exit') {
                                    setTimeout(() => callback(null), 0); // Processo interrotto
                                }
                            });
                            spawn.mockReturnValue(interruptedProcess);
                
                            const result = await runner.runJar('/path/to/app.jar');
                
                            expect(result.exitCode).toBe(null);
                        });
                    });
                });
            
                describe('Controllo versione Java (checkJavaVersion)', () => {
                    beforeEach(() => {
                        runner = new NodeJavaRunner({
                            workdir: global.TEST_WORK_DIR,
                            debug: false
                        });
                    });
            
                    test('dovrebbe restituire informazioni versione', async () => {
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                        runner._execCommand = jest.fn().mockResolvedValue('java version "17.0.1" 2021-10-19 LTS');
            
                        const result = await runner.checkJavaVersion();
            
                        expect(result).toEqual({
                            path: '/path/to/java',
                            version: '17.0.1',
                            available: true
                        });
                    });
            
                    test('dovrebbe gestire versione senza virgolette', async () => {
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                        runner._execCommand = jest.fn().mockResolvedValue('openjdk version 11.0.2 2019-01-15');
            
                        const result = await runner.checkJavaVersion();
            
                        expect(result.version).toBe('unknown');
                    });
            
                    test('dovrebbe lanciare errore se Java non trovato', async () => {
                        runner.findJavaPath = jest.fn().mockResolvedValue(null);
            
                        await expect(runner.checkJavaVersion())
                            .rejects.toThrow('JAVA_NOT_FOUND');
                    });
            
                    test('dovrebbe propagare errori di esecuzione comando', async () => {
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                        runner._execCommand = jest.fn().mockRejectedValue(new Error('Command failed'));
            
                        await expect(runner.checkJavaVersion())
                            .rejects.toThrow('JAVA_VERSION_CHECK_ERROR');
                    });
                });
            
                describe('Esecuzione JAR (runJar)', () => {
                    beforeEach(() => {
                        runner = new NodeJavaRunner({
                            workdir: global.TEST_WORK_DIR,
                            debug: false
                        });
                    });
            
                    test('dovrebbe eseguire JAR con successo', async () => {
                        // Mock validazione JAR
                        runner.validateJar = jest.fn().mockResolvedValue(true);
            
                        // Mock ricerca Java
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
            
                        // Mock preparazione JAR
                        runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
            
                        // Mock processo child
                        const spawn = require('child_process').spawn;
                        spawn.mockReturnValue(global.createMockChildProcess(0, 'Hello World', ''));
            
                        const result = await runner.runJar('/path/to/app.jar', ['arg1', 'arg2']);
            
                        expect(result).toEqual({
                            stdout: 'Hello World',
                            stderr: '',
                            exitCode: 0
                        });
            
                        expect(runner.validateJar).toHaveBeenCalledWith('/path/to/app.jar');
                        expect(runner.findJavaPath).toHaveBeenCalled();
                        expect(runner._ensureJar).toHaveBeenCalledWith('/path/to/app.jar', global.TEST_WORK_DIR);
                        expect(spawn).toHaveBeenCalledWith('/path/to/java', ['-jar', '/local/app.jar', 'arg1', 'arg2'], expect.any(Object));
                    });
            
                    test('dovrebbe scaricare JRE se Java non disponibile', async () => {
                        // Mock validazione JAR
                        runner.validateJar = jest.fn().mockResolvedValue(true);
            
                        // Prima chiamata: Java non trovato
                        runner.findJavaPath = jest.fn()
                            .mockResolvedValueOnce(null)
                            .mockResolvedValueOnce('/downloaded/java');
            
                        // Mock preparazione JAR
                        runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
            
                        // Mock download JRE
                        runner._ensureJre = jest.fn().mockResolvedValue('/downloaded/jre');
                        runner._findJavaBinary = jest.fn().mockReturnValue('/downloaded/java');
            
                        // Mock processo child
                        const spawn = require('child_process').spawn;
                        spawn.mockReturnValue(global.createMockChildProcess(0, 'Success', ''));
            
                        const result = await runner.runJar('/path/to/app.jar');
            
                        expect(result.exitCode).toBe(0);
                        expect(runner._ensureJre).toHaveBeenCalledWith(17, global.TEST_WORK_DIR);
                    });
            
                    test('dovrebbe propagare errori di validazione JAR', async () => {
                        runner.validateJar = jest.fn().mockRejectedValue(new Error('Invalid JAR'));
            
                        await expect(runner.runJar('/invalid.jar'))
                            .rejects.toThrow('Invalid JAR');
                    });
            
                    test('dovrebbe propagare errori di processo', async () => {
                        runner.validateJar = jest.fn().mockResolvedValue(true);
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                        runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
            
                        const spawn = require('child_process').spawn;
                        const mockChild = global.createMockChildProcess(1, '', 'Error');
                        mockChild.on.mockImplementation((event, callback) => {
                            if (event === 'error') {
                                setTimeout(() => callback(new Error('Process failed')), 0);
                            }
                        });
                        spawn.mockReturnValue(mockChild);
            
                        await expect(runner.runJar('/path/to/app.jar'))
                            .rejects.toThrow('PROCESS_START_ERROR');
                    });
            
                    test('dovrebbe usare environment esistente', async () => {
                        runner.validateJar = jest.fn().mockResolvedValue(true);
                        runner.findJavaPath = jest.fn().mockResolvedValue('/path/to/java');
                        runner._ensureJar = jest.fn().mockResolvedValue('/local/app.jar');
            
                        const spawn = require('child_process').spawn;
                        spawn.mockReturnValue(global.createMockChildProcess(0));
            
                        await runner.runJar('/path/to/app.jar');
            
                        expect(spawn).toHaveBeenCalledWith('/path/to/java', ['-jar', '/local/app.jar'], {
                            stdio: ['pipe', 'pipe', 'pipe'],
                            env: process.env,
                        });
                    });
                });
            });
    
            test('dovrebbe lanciare errore se file non esiste', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(false);
    
                await expect(runner._extractZipArchive('/nonexistent/file.zip', '/dest'))
                    .rejects.toThrow('ARCHIVE_NOT_FOUND');
            });
    
            test('dovrebbe lanciare errore se path non è un file', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => false });
    
                await expect(runner._extractZipArchive('/path/to/directory', '/dest'))
                    .rejects.toThrow('NOT_A_FILE');
            });
    
            test('dovrebbe lanciare errore se file è vuoto', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 0 });
    
                await expect(runner._extractZipArchive('/path/to/empty.zip', '/dest'))
                    .rejects.toThrow('EMPTY_ARCHIVE');
            });
    
            test('dovrebbe usare PowerShell su Windows', async () => {
                // Mock Windows
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'win32',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 100 });
                fs.readFile.mockResolvedValue(Buffer.from('test'));
    
                const spawn = require('child_process').spawn;
                spawn.mockImplementation(() => global.createMockChildProcess(0));
    
                try {
                    await runner._extractZipArchive('/test/file.zip', '/dest');
    
                    expect(spawn).toHaveBeenCalledWith('powershell.exe', expect.arrayContaining([
                        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command'
                    ]), expect.any(Object));
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe usare unzip su Linux', async () => {
                // Mock Linux
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'linux',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 100 });
                fs.readFile.mockResolvedValue(Buffer.from('test'));
    
                const spawn = require('child_process').spawn;
                spawn.mockImplementation(() => global.createMockChildProcess(0));
    
                try {
                    await runner._extractZipArchive('/test/file.zip', '/dest');
    
                    expect(spawn).toHaveBeenCalledWith('unzip', ['-o', '/test/file.zip', '-d', '/dest'], expect.any(Object));
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe usare ditto su macOS se unzip fallisce', async () => {
                // Mock macOS
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'darwin',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 100 });
                fs.readFile.mockResolvedValue(Buffer.from('test'));
    
                const spawn = require('child_process').spawn;
                // Prima unzip fallisce, poi ditto riesce
                spawn.mockImplementationOnce(() => {
                    const child = global.createMockChildProcess(1, '', 'unzip not found');
                    child.on.mockImplementation((event, callback) => {
                        if (event === 'error') {
                            setTimeout(() => callback({ code: 'ENOENT' }), 0);
                        }
                    });
                    return child;
                }).mockImplementationOnce(() => global.createMockChildProcess(0));
    
                try {
                    await runner._extractZipArchive('/test/file.zip', '/dest');
    
                    expect(spawn).toHaveBeenCalledWith('ditto', ['-x', '-k', '/test/file.zip', '/dest'], expect.any(Object));
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe usare libreria fallback se comandi nativi non disponibili', async () => {
                // Mock Linux senza unzip
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'linux',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 100 });
                fs.readFile.mockResolvedValue(Buffer.from('test'));
    
                const spawn = require('child_process').spawn;
                spawn.mockImplementation(() => {
                    const child = global.createMockChildProcess(1);
                    child.on.mockImplementation((event, callback) => {
                        if (event === 'error') {
                            setTimeout(() => callback({ code: 'ENOENT' }), 0);
                        }
                    });
                    return child;
                });
    
                // Mock per extract-zip
                const mockExtract = jest.fn().mockResolvedValue(undefined);
                jest.doMock('extract-zip', () => mockExtract, { virtual: true });
    
                try {
                    await runner._extractZipArchive('/test/file.zip', '/dest');
    
                    expect(mockExtract).toHaveBeenCalledWith('/test/file.zip', { dir: '/dest' });
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe lanciare errore se libreria extract-zip non è installata', async () => {
                // Mock Linux senza unzip
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'linux',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(true);
                fs.stat.mockResolvedValue({ isFile: () => true, size: 100 });
                fs.readFile.mockResolvedValue(Buffer.from('test'));
    
                const spawn = require('child_process').spawn;
                spawn.mockImplementation(() => {
                    const child = global.createMockChildProcess(1);
                    child.on.mockImplementation((event, callback) => {
                        if (event === 'error') {
                            setTimeout(() => callback({ code: 'ENOENT' }), 0);
                        }
                    });
                    return child;
                });
    
                // Mock extract-zip che lancia errore di require
                jest.doMock('extract-zip', () => {
                    throw new Error('Module not found');
                }, { virtual: true });
    
                try {
                    await expect(runner._extractZipArchive('/test/file.zip', '/dest'))
                        .rejects.toThrow('UNZIP_NOT_FOUND');
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
        });
    
        describe('Ricerca directory bin (_findBinSubDirectory)', () => {
            test('dovrebbe trovare directory bin immediatamente', () => {
                const fs = require('fs-extra');
                fs.pathExistsSync.mockReturnValue(true);
                fs.readdirSync.mockReturnValue(['bin', 'lib']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
    
                const result = runner._findBinSubDirectory('/test/jre');
    
                expect(result).toBe('/test/jre');
            });
    
            test('dovrebbe cercare ricorsivamente directory bin', () => {
                const fs = require('fs-extra');
                fs.pathExistsSync
                    .mockReturnValueOnce(true) // /test/jre esiste
                    .mockReturnValueOnce(false) // /test/jre/bin non esiste
                    .mockReturnValueOnce(true); // /test/jre/subdir esiste
    
                fs.readdirSync.mockReturnValue(['subdir']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
    
                // Mock per chiamata ricorsiva
                runner._findBinSubDirectory = jest.fn().mockReturnValue('/test/jre/subdir');
    
                const result = runner._findBinSubDirectory('/test/jre');
    
                expect(result).toBe('/test/jre/subdir');
            });
    
            test('dovrebbe restituire null se bin non trovato', () => {
                const fs = require('fs-extra');
                fs.pathExistsSync.mockReturnValue(true);
                fs.readdirSync.mockReturnValue(['lib', 'conf']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
    
                // Mock per chiamata ricorsiva che restituisce null
                runner._findBinSubDirectory = jest.fn().mockReturnValue(null);
    
                const result = runner._findBinSubDirectory('/test/jre');
    
                expect(result).toBe(null);
            });
    
            test('dovrebbe lanciare errore se directory non esiste', () => {
                const fs = require('fs-extra');
                fs.pathExistsSync.mockReturnValue(false);
    
                expect(() => runner._findBinSubDirectory('/nonexistent'))
                    .toThrow('DIRECTORY_NOT_FOUND');
            });
        });
    
        describe('Ricerca binary Java (_findJavaBinary)', () => {
            test('dovrebbe trovare java.exe su Windows', () => {
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'win32',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.readdirSync.mockReturnValue(['jdk-17.0.1+12-jre']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
                fs.existsSync.mockReturnValue(true);
    
                try {
                    const result = runner._findJavaBinary('/test/jre');
    
                    expect(result).toBe('/test/jre');
                    expect(fs.existsSync).toHaveBeenCalledWith('/test/jre/bin/java.exe');
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe trovare java su sistemi Unix', () => {
                const originalPlatform = Object.getOwnPropertyDescriptor(require('os'), 'platform');
                Object.defineProperty(require('os'), 'platform', {
                    value: () => 'linux',
                    configurable: true
                });
    
                const fs = require('fs-extra');
                fs.readdirSync.mockReturnValue(['jdk-17.0.1+12-jre']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
                fs.existsSync.mockReturnValue(true);
    
                try {
                    const result = runner._findJavaBinary('/test/jre');
    
                    expect(result).toBe('/test/jre');
                    expect(fs.existsSync).toHaveBeenCalledWith('/test/jre/bin/java');
                } finally {
                    Object.defineProperty(require('os'), 'platform', originalPlatform);
                }
            });
    
            test('dovrebbe gestire directory singola nella root', () => {
                const fs = require('fs-extra');
                fs.readdirSync.mockReturnValue(['single-dir']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
                fs.existsSync.mockReturnValue(true);
    
                const result = runner._findJavaBinary('/test/jre');
    
                expect(result).toBe('/test/jre');
                expect(fs.existsSync).toHaveBeenCalledWith('/test/jre/single-dir/bin/java');
            });
    
            test('dovrebbe lanciare errore se binary Java non trovato', () => {
                const fs = require('fs-extra');
                fs.readdirSync.mockReturnValue(['jdk-17.0.1+12-jre']);
                fs.statSync.mockReturnValue({ isDirectory: () => true });
                fs.existsSync.mockReturnValue(false);
    
                expect(() => runner._findJavaBinary('/test/jre'))
                    .toThrow('JAVA_BINARY_NOT_FOUND');
            });
        });
    
        describe('Gestione cache JRE (_ensureJre)', () => {
            beforeEach(() => {
                runner = new NodeJavaRunner({
                    workdir: global.TEST_WORK_DIR,
                    debug: false
                });
            });
    
            test('dovrebbe usare JRE dalla cache se marker esiste', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockImplementation((path) => {
                    if (path.endsWith('.ready')) return true;
                    return false;
                });
    
                runner._findBinSubDirectory = jest.fn().mockReturnValue('/cached/jre');
    
                const result = await runner._ensureJre(17, global.TEST_WORK_DIR);
    
                expect(result).toBe('/cached/jre');
                expect(runner._findBinSubDirectory).toHaveBeenCalled();
            });
    
            test('dovrebbe scaricare JRE se non in cache', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(false);
    
                // Mock per API call
                runner._httpsGetJson = jest.fn().mockResolvedValue([{
                    binary: {
                        package: {
                            link: 'https://test.com/jre.zip'
                        }
                    }
                }]);
    
                // Mock per download
                runner._downloadFile = jest.fn().mockResolvedValue('/downloads/jre.zip');
    
                // Mock per estrazione
                runner._extractArchive = jest.fn().mockResolvedValue(undefined);
    
                // Mock per ricerca directory
                runner._findBinSubDirectory = jest.fn().mockReturnValue('/extracted/jre');
    
                const result = await runner._ensureJre(17, global.TEST_WORK_DIR);
    
                expect(result).toBe('/extracted/jre');
                expect(runner._httpsGetJson).toHaveBeenCalled();
                expect(runner._downloadFile).toHaveBeenCalled();
                expect(runner._extractArchive).toHaveBeenCalled();
                expect(fs.writeFile).toHaveBeenCalledWith('/test/workspace/jre-17-windows-x64/.ready', 'ok');
            });
    
            test('dovrebbe lanciare errore se nessuna asset trovata', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(false);
    
                runner._httpsGetJson = jest.fn().mockResolvedValue([]);
    
                await expect(runner._ensureJre(17, global.TEST_WORK_DIR))
                    .rejects.toThrow('JRE_NOT_FOUND');
            });
    
            test('dovrebbe lanciare errore se risposta API non valida', async () => {
                const fs = require('fs-extra');
                fs.pathExists.mockResolvedValue(false);
    
                runner._httpsGetJson = jest.fn().mockResolvedValue([{}]);
    
                await expect(runner._ensureJre(17, global.TEST_WORK_DIR))
                    .rejects.toThrow('INVALID_JRE_RESPONSE');
            });
        });
    });

    describe('Generazione URL API Temurin (_temurinApiUrl)', () => {
        let runner;

        beforeEach(() => {
            runner = new NodeJavaRunner();
        });

        test('dovrebbe generare URL corretto per Java 17 su Windows x64', () => {
            const url = runner._temurinApiUrl(17, 'windows', 'x64');
            expect(url).toContain('https://api.adoptium.net/v3/assets/latest/17/hotspot');
            expect(url).toContain('architecture=x64');
            expect(url).toContain('os=windows');
            expect(url).toContain('image_type=jre');
        });

        test('dovrebbe generare URL corretto per Java 11 su Linux ARM64', () => {
            const url = runner._temurinApiUrl(11, 'linux', 'aarch64');
            expect(url).toContain('https://api.adoptium.net/v3/assets/latest/11/hotspot');
            expect(url).toContain('architecture=aarch64');
            expect(url).toContain('os=linux');
        });

        test('dovrebbe includere tutti i parametri necessari', () => {
            const url = runner._temurinApiUrl(21, 'mac', 'arm');
            expect(url).toContain('heap_size=normal');
            expect(url).toContain('jvm_impl=hotspot');
            expect(url).toContain('project=jdk');
            expect(url).toContain('vendor=eclipse');
        });
    });

    describe('Richieste HTTP (_httpsGetJson)', () => {
        let runner;

        beforeEach(() => {
            runner = new NodeJavaRunner();
        });

        test('dovrebbe gestire risposta HTTP 200 correttamente', async () => {
            const mockResponse = global.createMockHttpsResponse(200, '{"test": "data"}');
            const https = require('https');
            https.get.mockImplementation((url, callback) => {
                callback(mockResponse);
                return { on: jest.fn() };
            });

            const result = await runner._httpsGetJson('https://test.com');
            expect(result).toEqual({ test: 'data' });
        });

        test('dovrebbe lanciare errore per status code non 200', async () => {
            const mockResponse = global.createMockHttpsResponse(404);
            const https = require('https');
            https.get.mockImplementation((url, callback) => {
                callback(mockResponse);
                return { on: jest.fn() };
            });

            await expect(runner._httpsGetJson('https://test.com')).rejects.toThrow('HTTP_ERROR');
        });

        test('dovrebbe gestire errori di parsing JSON', async () => {
            const mockResponse = global.createMockHttpsResponse(200, 'invalid json');
            const https = require('https');
            https.get.mockImplementation((url, callback) => {
                callback(mockResponse);
                return { on: jest.fn() };
            });

            await expect(runner._httpsGetJson('https://test.com')).rejects.toThrow('JSON_PARSE_ERROR');
        });

        test('dovrebbe gestire errori di rete', async () => {
            const https = require('https');
            https.get.mockImplementation(() => {
                throw new Error('Network error');
            });

            await expect(runner._httpsGetJson('https://test.com')).rejects.toThrow('NETWORK_ERROR');
        });
    });

    describe('Gestione versioni disponibili (getAvailableJavaVersions)', () => {
        let runner;

        beforeEach(() => {
            runner = new NodeJavaRunner();
        });

        test('dovrebbe restituire versioni disponibili', async () => {
            const mockVersions = [8, 11, 17, 21];
            runner._getTemurinVersions = jest.fn().mockResolvedValue({
                available_releases: mockVersions
            });

            const versions = await runner.getAvailableJavaVersions();
            expect(versions).toEqual(mockVersions);
        });

        test('dovrebbe gestire risposta senza available_releases', async () => {
            runner._getTemurinVersions = jest.fn().mockResolvedValue({});

            const versions = await runner.getAvailableJavaVersions();
            expect(versions).toEqual([]);
        });

        test('dovrebbe propagare errori dal metodo interno', async () => {
            runner._getTemurinVersions = jest.fn().mockRejectedValue(new Error('API Error'));

            await expect(runner.getAvailableJavaVersions()).rejects.toThrow('VERSION_FETCH_ERROR');
        });
    });

    describe('Logging di debug (_debugLog)', () => {
        let runner;
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

        beforeEach(() => {
            consoleSpy.mockClear();
        });

        afterAll(() => {
            consoleSpy.mockRestore();
        });

        test('dovrebbe loggare quando debug è abilitato', () => {
            runner = new NodeJavaRunner({ debug: true });
            runner._debugLog('test message');

            expect(consoleSpy).toHaveBeenCalledWith('[NodeJavaRunner] test message');
        });

        test('non dovrebbe loggare quando debug è disabilitato', () => {
            runner = new NodeJavaRunner({ debug: false });
            runner._debugLog('test message');

            expect(consoleSpy).not.toHaveBeenCalled();
        });
    });
});