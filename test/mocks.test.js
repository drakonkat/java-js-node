/**
 * Mock avanzati e assertion specifiche per test isolati
 * Fornisce utility per test più sofisticati e mock personalizzati
 */

const NodeJavaRunner = require('../lib/NodeJavaRunner');

// Assertion personalizzate
expect.extend({
    toBeValidJavaVersion(received) {
        const validVersions = [8, 11, 17, 21];
        const pass = validVersions.includes(received);

        if (pass) {
            return {
                message: () => `expected ${received} not to be a valid Java version`,
                pass: true,
            };
        } else {
            return {
                message: () => `expected ${received} to be a valid Java version (8, 11, 17, 21)`,
                pass: false,
            };
        }
    },

    toBeValidPlatform(received) {
        const validPlatforms = ['windows', 'mac', 'linux'];
        const pass = validPlatforms.includes(received.vendorOs);

        if (pass) {
            return {
                message: () => `expected ${received.vendorOs} not to be a valid platform`,
                pass: true,
            };
        } else {
            return {
                message: () => `expected ${received.vendorOs} to be a valid platform (windows, mac, linux)`,
                pass: false,
            };
        }
    },

    toHaveValidJreStructure(received) {
        const hasBin = received && typeof received === 'string' &&
                      (received.includes('/bin') || received.includes('\\bin'));

        if (hasBin) {
            return {
                message: () => `expected ${received} not to have valid JRE structure`,
                pass: true,
            };
        } else {
            return {
                message: () => `expected ${received} to have valid JRE structure with /bin directory`,
                pass: false,
            };
        }
    }
});

// Mock factory per diversi scenari
class MockFactory {
    static createJreAsset(version = 17, platform = 'windows', arch = 'x64') {
        return {
            binary: {
                package: {
                    link: `https://example.com/jre-${version}-${platform}-${arch}.zip`,
                    size: 50000000,
                    checksum: 'abc123...'
                }
            },
            version: {
                major: version,
                minor: 0,
                security: 1
            }
        };
    }

    static createJreDirectoryStructure(basePath = '/test/jre') {
        return {
            [basePath]: 'jre-root',
            [`${basePath}/bin`]: 'binaries',
            [`${basePath}/bin/java`]: 'java-binary',
            [`${basePath}/bin/java.exe`]: 'java-binary-windows',
            [`${basePath}/lib`]: 'libraries',
            [`${basePath}/conf`]: 'configuration'
        };
    }

    static createJarFileStructure(jarPath = '/test/app.jar') {
        return {
            [jarPath]: Buffer.from([
                0x50, 0x4B, 0x03, 0x04, // ZIP header
                ...Array(100).fill(0)   // JAR content
            ]),
            [`${jarPath}.manifest`]: 'Manifest-Version: 1.0\nMain-Class: com.example.App\n'
        };
    }

    static createNetworkError(type = 'timeout') {
        const errors = {
            timeout: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }),
            notfound: Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }),
            refused: Object.assign(new Error('ECONNREFUSED'), { code: 'ECONNREFUSED' }),
            cert: Object.assign(new Error('CERT_HAS_EXPIRED'), { code: 'CERT_HAS_EXPIRED' })
        };
        return errors[type] || errors.timeout;
    }

    static createProcessError(type = 'exit') {
        const errors = {
            exit: { exitCode: 1, stderr: 'Process exited with code 1' },
            signal: { signal: 'SIGTERM', stderr: 'Process was terminated' },
            memory: { exitCode: 1, stderr: 'OutOfMemoryError: Java heap space' },
            permission: { exitCode: 1, stderr: 'Permission denied' }
        };
        return errors[type] || errors.exit;
    }
}

// Mock per API Temurin
const createTemurinApiMock = () => ({
    getVersions: jest.fn().mockResolvedValue({
        available_releases: [8, 11, 17, 21],
        available_lts_releases: [8, 11, 17, 21]
    }),

    getAsset: jest.fn().mockImplementation((version, os, arch) =>
        Promise.resolve([MockFactory.createJreAsset(version, os, arch)])
    ),

    getAssetNetworkError: jest.fn().mockRejectedValue(
        MockFactory.createNetworkError('timeout')
    ),

    getAssetEmpty: jest.fn().mockResolvedValue([])
});

// Mock per file system
const createFileSystemMock = () => ({
    exists: jest.fn().mockResolvedValue(true),
    notExists: jest.fn().mockResolvedValue(false),
    isFile: jest.fn().mockReturnValue(true),
    isDirectory: jest.fn().mockReturnValue(true),
    readFile: jest.fn().mockResolvedValue(Buffer.from('file content')),
    readFileError: jest.fn().mockRejectedValue(new Error('Read error')),
    writeFile: jest.fn().mockResolvedValue(undefined),
    writeFileError: jest.fn().mockRejectedValue(new Error('Write error')),
    ensureDir: jest.fn().mockResolvedValue(undefined),
    ensureDirError: jest.fn().mockRejectedValue(new Error('Permission denied')),
    stat: jest.fn().mockResolvedValue({
        isFile: () => true,
        size: 1024
    })
});

// Mock per processi child
const createChildProcessMock = () => ({
    success: (stdout = 'Success', stderr = '') =>
        global.createMockChildProcess(0, stdout, stderr),

    error: (exitCode = 1, stderr = 'Error occurred') =>
        global.createMockChildProcess(exitCode, '', stderr),

    hanging: () => ({
        stdout: { on: jest.fn() },
        stderr: { on: jest.fn() },
        on: jest.fn((event, callback) => {
            // Non chiama mai callback per simulare processo appeso
        })
    }),

    withInput: () => ({
        stdin: {
            write: jest.fn(),
            end: jest.fn()
        },
        stdout: {
            on: jest.fn((event, callback) => {
                if (event === 'data') {
                    setTimeout(() => callback('Input received\n'), 10);
                }
            })
        },
        stderr: { on: jest.fn() },
        on: jest.fn((event, callback) => {
            if (event === 'exit') {
                setTimeout(() => callback(0), 50);
            }
        })
    })
});

// Mock per HTTPS requests
const createHttpsMock = () => ({
    success: (data = '{"status": "success"}') => {
        const mockResponse = global.createMockHttpsResponse(200, data);
        require('https').get.mockImplementation((url, callback) => {
            callback(mockResponse);
            return { on: jest.fn() };
        });
    },

    error: (statusCode = 500, error = 'Internal Server Error') => {
        const mockResponse = global.createMockHttpsResponse(statusCode, error);
        require('https').get.mockImplementation((url, callback) => {
            callback(mockResponse);
            return { on: jest.fn() };
        });
    },

    redirect: (redirectUrl = 'https://redirect.com/api') => {
        let callCount = 0;
        require('https').get.mockImplementation((url, callback) => {
            callCount++;
            if (callCount === 1) {
                const redirectResponse = {
                    statusCode: 302,
                    headers: { location: redirectUrl },
                    resume: jest.fn()
                };
                callback(redirectResponse);
            } else {
                const successResponse = global.createMockHttpsResponse(200, '{"redirected": true}');
                callback(successResponse);
            }
            return { on: jest.fn() };
        });
    },

    networkError: (errorType = 'timeout') => {
        require('https').get.mockImplementation(() => {
            const mockResponse = {
                on: jest.fn((event, callback) => {
                    if (event === 'error') {
                        setTimeout(() => callback(MockFactory.createNetworkError(errorType)), 0);
                    }
                })
            };
            return mockResponse;
        });
    }
});

// Test utilities
class TestUtils {
    static async createTemporaryDirectory() {
        const tempDir = `${global.TEST_WORK_DIR}/temp-${Date.now()}`;
        const fs = require('fs-extra');
        await fs.ensureDir(tempDir);
        return tempDir;
    }

    static async createTestJreStructure(basePath) {
        const fs = require('fs-extra');
        const structure = MockFactory.createJreDirectoryStructure(basePath);

        for (const [path, content] of Object.entries(structure)) {
            if (typeof content === 'string') {
                await fs.ensureDir(require('path').dirname(path));
                await fs.writeFile(path, content);
            }
        }

        return structure;
    }

    static async createTestJar(jarPath, options = {}) {
        const fs = require('fs-extra');
        const path = require('path');

        await fs.ensureDir(path.dirname(jarPath));

        let content = Buffer.from([0x50, 0x4B, 0x03, 0x04]); // ZIP header

        if (options.valid !== false) {
            // Crea JAR valido
            content = Buffer.concat([
                content,
                Buffer.from('test jar content'),
                Buffer.alloc(options.size || 100)
            ]);
        } else {
            // Crea JAR non valido
            content = Buffer.from('corrupted content');
        }

        await fs.writeFile(jarPath, content);
        return jarPath;
    }

    static setupEnvironment(variables) {
        const originalEnv = {};

        Object.keys(variables).forEach(key => {
            originalEnv[key] = process.env[key];
            process.env[key] = variables[key];
        });

        return {
            restore: () => {
                Object.keys(originalEnv).forEach(key => {
                    if (originalEnv[key] === undefined) {
                        delete process.env[key];
                    } else {
                        process.env[key] = originalEnv[key];
                    }
                });
            }
        };
    }

    static mockPlatform(platform, arch) {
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

        return {
            restore: () => {
                Object.defineProperty(os, 'platform', originalPlatform);
                Object.defineProperty(os, 'arch', originalArch);
            }
        };
    }
}

// Test data providers
const testDataProviders = {
    javaVersions: () => [
        { version: 8, name: 'Java 8' },
        { version: 11, name: 'Java 11' },
        { version: 17, name: 'Java 17' },
        { version: 21, name: 'Java 21' }
    ],

    platforms: () => [
        { platform: 'win32', arch: 'x64', vendorOs: 'windows', vendorArch: 'x64' },
        { platform: 'darwin', arch: 'arm64', vendorOs: 'mac', vendorArch: 'aarch64' },
        { platform: 'linux', arch: 'x64', vendorOs: 'linux', vendorArch: 'x64' }
    ],

    errorTypes: () => [
        { type: 'network', error: MockFactory.createNetworkError('timeout') },
        { type: 'filesystem', error: new Error('Filesystem error') },
        { type: 'permission', error: new Error('Permission denied') },
        { type: 'notfound', error: new Error('File not found') }
    ],

    jarConfigurations: () => [
        { name: 'Valid JAR', valid: true, size: 1024 },
        { name: 'Empty JAR', valid: true, size: 0 },
        { name: 'Corrupted JAR', valid: false, size: 100 },
        { name: 'Large JAR', valid: true, size: 1024 * 1024 }
    ]
};

describe('Mock e Assertion Specifiche', () => {
    describe('Assertion personalizzate', () => {
        test('dovrebbe validare versioni Java correttamente', () => {
            expect(17).toBeValidJavaVersion();
            expect(21).toBeValidJavaVersion();
            expect(8).toBeValidJavaVersion();
            expect(11).toBeValidJavaVersion();

            expect(9).not.toBeValidJavaVersion();
            expect(15).not.toBeValidJavaVersion();
        });

        test('dovrebbe validare piattaforme correttamente', () => {
            expect({ vendorOs: 'windows' }).toBeValidPlatform();
            expect({ vendorOs: 'mac' }).toBeValidPlatform();
            expect({ vendorOs: 'linux' }).toBeValidPlatform();

            expect({ vendorOs: 'invalid' }).not.toBeValidPlatform();
        });

        test('dovrebbe validare struttura JRE correttamente', () => {
            expect('/path/to/jre/bin').toHaveValidJreStructure();
            expect('C:\\jre\\bin').toHaveValidJreStructure();

            expect('/path/to/jre').not.toHaveValidJreStructure();
            expect('/path/to/lib').not.toHaveValidJreStructure();
        });
    });

    describe('Mock Factory', () => {
        test('dovrebbe creare asset JRE validi', () => {
            const asset = MockFactory.createJreAsset(17, 'windows', 'x64');

            expect(asset.binary.package.link).toContain('jre-17-windows-x64');
            expect(asset.version.major).toBe(17);
        });

        test('dovrebbe creare strutture directory JRE', () => {
            const structure = MockFactory.createJreDirectoryStructure('/test/jre');

            expect(structure['/test/jre/bin']).toBe('binaries');
            expect(structure['/test/jre/bin/java']).toBe('java-binary');
            expect(structure['/test/jre/lib']).toBe('libraries');
        });

        test('dovrebbe creare errori di rete', () => {
            const timeoutError = MockFactory.createNetworkError('timeout');
            expect(timeoutError.code).toBe('ETIMEDOUT');

            const notFoundError = MockFactory.createNetworkError('notfound');
            expect(notFoundError.code).toBe('ENOTFOUND');
        });
    });

    describe('Mock API Temurin', () => {
        test('dovrebbe simulare risposte API corrette', async () => {
            const apiMock = createTemurinApiMock();

            const versions = await apiMock.getVersions();
            expect(versions.available_releases).toContain(17);
            expect(versions.available_releases).toContain(21);

            const asset = await apiMock.getAsset(17, 'windows', 'x64');
            expect(asset[0].binary.package.link).toContain('jre-17');
        });

        test('dovrebbe simulare errori di rete', async () => {
            const apiMock = createTemurinApiMock();

            await expect(apiMock.getAssetNetworkError()).rejects.toThrow('ETIMEDOUT');
        });
    });

    describe('Mock File System', () => {
        test('dovrebbe simulare operazioni file corrette', async () => {
            const fsMock = createFileSystemMock();

            const exists = await fsMock.exists('/test/file');
            expect(exists).toBe(true);

            const content = await fsMock.readFile('/test/file');
            expect(content).toBeInstanceOf(Buffer);
        });

        test('dovrebbe simulare errori file system', async () => {
            const fsMock = createFileSystemMock();

            await expect(fsMock.readFileError()).rejects.toThrow('Read error');
            await expect(fsMock.writeFileError()).rejects.toThrow('Write error');
        });
    });

    describe('Mock Processi Child', () => {
        test('dovrebbe simulare processi di successo', async () => {
            const processMock = createChildProcessMock();
            const mockProcess = processMock.success('Hello World', '');

            expect(mockProcess).toBeDefined();

            // Simula eventi processo
            let stdoutData = '';
            mockProcess.stdout.on('data', (data) => {
                stdoutData += data.toString();
            });

            // Trigger eventi
            setTimeout(() => {
                mockProcess.stdout.on.mock.calls.find(call => call[0] === 'data')[1]('Hello');
            }, 0);

            // Verifica risultato
            expect(stdoutData).toBe('Hello');
        });

        test('dovrebbe simulare processi con errori', () => {
            const processMock = createChildProcessMock();
            const mockProcess = processMock.error(1, 'Process failed');

            expect(mockProcess).toBeDefined();
        });
    });

    describe('Test Utilities', () => {
        test('dovrebbe creare directory temporanee', async () => {
            const tempDir = await TestUtils.createTemporaryDirectory();

            expect(tempDir).toContain('temp-');
            expect(tempDir).toContain(global.TEST_WORK_DIR);
        });

        test('dovrebbe creare strutture JRE di test', async () => {
            const basePath = `${global.TEST_WORK_DIR}/test-jre`;
            const structure = await TestUtils.createTestJreStructure(basePath);

            expect(structure).toBeDefined();
        });

        test('dovrebbe gestire environment variables', () => {
            const envSetup = TestUtils.setupEnvironment({
                TEST_VAR: 'test_value',
                ANOTHER_VAR: 'another_value'
            });

            expect(process.env.TEST_VAR).toBe('test_value');
            expect(process.env.ANOTHER_VAR).toBe('another_value');

            envSetup.restore();

            expect(process.env.TEST_VAR).toBeUndefined();
            expect(process.env.ANOTHER_VAR).toBeUndefined();
        });

        test('dovrebbe mock piattaforme', () => {
            const platformMock = TestUtils.mockPlatform('win32', 'x64');

            expect(require('os').platform()).toBe('win32');
            expect(require('os').arch()).toBe('x64');

            platformMock.restore();

            // Nota: il restore potrebbe non funzionare perfettamente in questo contesto di test
        });
    });

    describe('Test Data Providers', () => {
        test('dovrebbe fornire versioni Java', () => {
            const versions = testDataProviders.javaVersions();

            expect(versions).toHaveLength(4);
            expect(versions.map(v => v.version)).toEqual([8, 11, 17, 21]);
        });

        test('dovrebbe fornire piattaforme', () => {
            const platforms = testDataProviders.platforms();

            expect(platforms).toHaveLength(3);
            expect(platforms.map(p => p.vendorOs)).toEqual(['windows', 'mac', 'linux']);
        });

        test('dovrebbe fornire tipi di errore', () => {
            const errors = testDataProviders.errorTypes();

            expect(errors).toHaveLength(4);
            expect(errors.map(e => e.type)).toEqual(['network', 'filesystem', 'permission', 'notfound']);
        });
    });
});

module.exports = {
    MockFactory,
    createTemurinApiMock,
    createFileSystemMock,
    createChildProcessMock,
    createHttpsMock,
    TestUtils,
    testDataProviders
};