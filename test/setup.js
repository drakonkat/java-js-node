/**
 * Jest setup file per NodeJavaRunner tests
 * Configura mock globali e utility per i test
 */

// Mock per i moduli di sistema che potrebbero non essere disponibili in ambiente CI
jest.mock('https', () => ({
    get: jest.fn()
}));

jest.mock('fs-extra', () => {
    const fs = jest.requireActual('fs-extra');
    return {
        ...fs,
        ensureDir: jest.fn().mockResolvedValue(undefined),
        pathExists: jest.fn().mockResolvedValue(false),
        stat: jest.fn(),
        readFile: jest.fn(),
        writeFile: jest.fn().mockResolvedValue(undefined),
        open: jest.fn(),
        read: jest.fn(),
        close: jest.fn(),
        createReadStream: jest.fn()
    };
});

jest.mock('fs', () => {
    const fs = jest.requireActual('fs');
    return {
        ...fs,
        createWriteStream: jest.fn(),
        createReadStream: jest.fn()
    };
});

jest.mock('child_process', () => ({
    spawn: jest.fn()
}));

// Utility per creare mock di risposte HTTP
global.createMockHttpsResponse = (statusCode = 200, data = '{}') => ({
    statusCode,
    headers: { location: null },
    setEncoding: jest.fn(),
    on: jest.fn((event, callback) => {
        if (event === 'data') {
            setTimeout(() => callback(data), 0);
        } else if (event === 'end') {
            setTimeout(callback, 0);
        }
    }),
    resume: jest.fn()
});

// Utility per creare mock di processi child
global.createMockChildProcess = (exitCode = 0, stdout = '', stderr = '') => ({
    stdout: {
        on: jest.fn((event, callback) => {
            if (event === 'data') {
                setTimeout(() => callback(stdout), 0);
            }
        })
    },
    stderr: {
        on: jest.fn((event, callback) => {
            if (event === 'data') {
                setTimeout(() => callback(stderr), 0);
            }
        })
    },
    on: jest.fn((event, callback) => {
        if (event === 'exit') {
            setTimeout(() => callback(exitCode), 0);
        } else if (event === 'error') {
            // Non chiamare per default
        }
    })
});

// Utility per creare JAR di test valido
global.createTestJar = async (jarPath) => {
    const fs = require('fs-extra');
    const path = require('path');

    // Crea directory se non esiste
    await fs.ensureDir(path.dirname(jarPath));

    // Crea un JAR valido con header PK (ZIP)
    const zipHeader = Buffer.from([0x50, 0x4B, 0x03, 0x04]);
    const jarContent = Buffer.concat([
        zipHeader,
        Buffer.from('test jar content')
    ]);

    await fs.writeFile(jarPath, jarContent);
};

// Utility per pulire directory di test
global.cleanupTestDir = async (testDir) => {
    const fs = require('fs-extra');
    try {
        await fs.remove(testDir);
    } catch (error) {
        console.warn(`Warning: Could not cleanup test directory ${testDir}:`, error.message);
    }
};

// Timeout esteso per test di download
jest.setTimeout(60000);

// Variabili globali per percorsi di test
global.TEST_WORK_DIR = '__test_workspace__';
global.TEST_JAR_PATH = `${global.TEST_WORK_DIR}/test.jar`;
global.TEST_JRE_DIR = `${global.TEST_WORK_DIR}/jre`;

// Setup prima di ogni test
beforeEach(async () => {
    // Pulisce la directory di lavoro di test
    await global.cleanupTestDir(global.TEST_WORK_DIR);

    // Crea directory di lavoro pulita
    const fs = require('fs-extra');
    await fs.ensureDir(global.TEST_WORK_DIR);

    // Reset di tutti i mock
    jest.clearAllMocks();
});

// Cleanup dopo ogni test
afterEach(async () => {
    // Pulisce la directory di lavoro di test
    await global.cleanupTestDir(global.TEST_WORK_DIR);
});

// Cleanup globale dopo tutti i test
afterAll(async () => {
    await global.cleanupTestDir(global.TEST_WORK_DIR);
});