/**
 * Configurazione Jest avanzata per NodeJavaRunner
 * Fornisce configurazioni specifiche per diversi tipi di test
 */

const baseConfig = {
    testEnvironment: 'node',
    roots: ['<rootDir>'],
    testMatch: [
        '**/__tests__/**/*.js',
        '**/?(*.)+(spec|test).js',
        '**/test/**/*.test.js'
    ],
    collectCoverageFrom: [
        'lib/**/*.js',
        'index.js',
        '!test/**',
        '!coverage/**',
        '!node_modules/**'
    ],
    coverageDirectory: 'coverage',
    coverageReporters: [
        'text',
        'lcov',
        'html',
        'json-summary'
    ],
    setupFilesAfterEnv: [
      '<rootDir>/test/setup.js',
      '<rootDir>/test/hooks/runtime-cleanup-hook.js'
    ],
    testTimeout: 30000,
    forceExit: true,
    clearMocks: true,
    resetMocks: true,
    restoreMocks: true
};

/**
 * Configurazione per test unitari
 */
const unitTestConfig = {
    ...baseConfig,
    displayName: 'Unit Tests',
    testMatch: ['**/test/**/*.test.js', '!**/test/integration.test.js'],
    testTimeout: 10000,
    collectCoverageFrom: [
        'lib/**/*.js',
        '!test/**'
    ]
};

/**
 * Configurazione per test di integrazione
 */
const integrationTestConfig = {
    ...baseConfig,
    displayName: 'Integration Tests',
    testMatch: ['**/test/integration.test.js'],
    testTimeout: 60000, // Timeout più lungo per test di integrazione
    setupFilesAfterEnv: [
        '<rootDir>/test/setup.js',
        '<rootDir>/test/integration-setup.js',
        '<rootDir>/test/hooks/runtime-cleanup-hook.js'
    ]
};

/**
 * Configurazione per test di performance
 */
const performanceTestConfig = {
    ...baseConfig,
    displayName: 'Performance Tests',
    testMatch: ['**/*perf*.test.js', '**/*benchmark*.test.js'],
    testTimeout: 120000, // Timeout molto lungo per test di performance
    reporter: [
        'default',
        ['jest-junit', {
            outputDirectory: 'test-results',
            outputName: 'performance-results.xml'
        }]
    ]
};

/**
 * Configurazione per test con coverage completa
 */
const coverageTestConfig = {
    ...baseConfig,
    displayName: 'Coverage Tests',
    collectCoverage: true,
    coverageThreshold: {
        global: {
            branches: 80,
            functions: 80,
            lines: 80,
            statements: 80
        },
        './lib/': {
            branches: 85,
            functions: 85,
            lines: 85,
            statements: 85
        }
    },
    coverageReporters: [
        'text',
        'lcov',
        'html',
        'json-summary',
        'cobertura'
    ]
};

/**
 * Configurazione per CI/CD
 */
const ciTestConfig = {
    ...baseConfig,
    displayName: 'CI Tests',
    testTimeout: 45000,
    collectCoverage: true,
    coverageReporters: [
        'lcov',
        'cobertura',
        'json-summary'
    ],
    reporters: [
        'default',
        ['jest-junit', {
            outputDirectory: 'test-results',
            outputName: 'junit.xml',
            classNameTemplate: '{classname}',
            titleTemplate: '{title}',
            ancestorSeparator: ' › ',
            usePathForSuiteName: true
        }]
    ],
    testFailureExitCode: 1,
    detectOpenHandles: true,
    forceExit: true
};

/**
 * Configurazione per sviluppo locale
 */
const devTestConfig = {
    ...baseConfig,
    displayName: 'Development Tests',
    testTimeout: 15000,
    collectCoverage: false, // Disabilita coverage per sviluppo più veloce
    verbose: true,
    notify: true,
    notifyMode: 'success-change'
};

/**
 * Seleziona configurazione basata su environment variable
 */
function getConfig() {
    const testType = process.env.TEST_TYPE || 'base';

    switch (testType) {
        case 'unit':
            return unitTestConfig;
        case 'integration':
            return integrationTestConfig;
        case 'performance':
            return performanceTestConfig;
        case 'coverage':
            return coverageTestConfig;
        case 'ci':
            return ciTestConfig;
        case 'dev':
            return devTestConfig;
        default:
            return baseConfig;
    }
}

module.exports = getConfig();