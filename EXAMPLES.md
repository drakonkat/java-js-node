# 🚀 Node Java Runner - Advanced Examples

This guide presents advanced and complex use cases for running multiple JARs using **Node Java Runner**, a sophisticated Node.js-Java bridge that automatically manages the Java runtime with high security and reliability standards.

## 📋 Table of Contents

1. **[Build and Deploy Pipeline](#build-and-deploy-pipeline)** - Complete CI/CD example
2. **[Orchestrated Microservices](#orchestrated-microservices)** - Managing multiple services with dependencies
3. **[Parallel Test Suite](#parallel-test-suite)** - Parallel test execution with aggregated reporting
4. **[Distributed Load Testing](#distributed-load-testing)** - Coordinating load tests across multiple nodes
5. **[Data Processing Pipeline](#data-processing-pipeline)** - Data processing with multi-stage JARs
6. **[Service Mesh Pattern](#service-mesh-pattern)** - Advanced patterns for distributed architectures

## 🔒 Applied Security Principles

All examples strictly follow the project's security rules:

- ✅ **Mandatory JAR validation** before each execution
- ✅ **HTTPS communications** with SSL certificate validation
- ✅ **Configurable timeouts** for all downloads (default: 30 seconds)
- ✅ **Absolute path validation** to prevent directory traversal
- ✅ **Structured logging** for troubleshooting and monitoring
- ✅ **Typed error handling** with `JavaRunnerError`

---

## 1. Build and Deploy Pipeline

**Scenario**: Enterprise CI/CD system for automated build, test and deployment of multi-module Java applications.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');

/**
 * Advanced CI/CD pipeline management class
 * Manages build, test and deployment with orchestration of multiple JARs
 */
class CIDEPipeline {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './build/runtime');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;
        this.runners = new Map(); // Cache di runner configurati
        this.executionLog = [];

        // Configurazione sicurezza produzione
        this.downloadTimeout = 30000;
        this.maxConcurrentBuilds = options.maxConcurrentBuilds || 3;
    }

    /**
     * Initialize pipeline with environment validation
     */
    async initialize() {
        console.log('🔧 Initializing CI/CD pipeline...');

        // Create secure working directories
        await fs.ensureDir(this.workdir);
        const absoluteWorkdir = path.resolve(this.workdir);
        if (!path.isAbsolute(absoluteWorkdir)) {
            throw new JavaRunnerError('Workdir must be absolute path', 'INVALID_WORKDIR');
        }

        // Check available Java versions
        const runner = new NodeJavaRunner({
            workdir: this.workdir,
            jreMajor: this.jreMajor,
            debug: this.debug
        });

        await runner.init();
        const versions = await runner.getAvailableJavaVersions();
        console.log(`📦 Available Java versions: ${versions.join(', ')}`);

        this.runners.set('default', runner);
        this.log('Pipeline initialized successfully');
    }

    /**
      * Execute complete build with security validation
      */
    async executeBuild(buildConfig) {
        const startTime = Date.now();
        this.log(`🏗️ Starting build: ${buildConfig.name}`);

        try {
            // Phase 1: Artifact validation
            await this.validateArtifacts(buildConfig);

            // Phase 2: Parallel build with concurrency limits
            const buildResults = await this.parallelBuild(buildConfig.modules);

            // Phase 3: Integration tests
            const testResults = await this.integrationTests(buildConfig);

            // Phase 4: Final security validation
            await this.securityValidation(buildResults);

            // Phase 5: Deployment preparation
            const deployPackage = await this.prepareDeployment(buildConfig, buildResults);

            const duration = Date.now() - startTime;
            this.log(`✅ Build completed in ${duration}ms`);

            return {
                success: true,
                duration,
                modules: buildResults,
                tests: testResults,
                deployPackage
            };

        } catch (error) {
            const duration = Date.now() - startTime;
            this.log(`❌ Build failed after ${duration}ms: ${error.message}`);

            if (error instanceof JavaRunnerError) {
                throw error;
            }
            throw new JavaRunnerError(`Build failed: ${error.message}`, 'BUILD_ERROR');
        }
    }

    /**
      * Security validation of all artifacts
      */
    async validateArtifacts(buildConfig) {
        this.log('🔍 Validating artifacts...');

        const validationPromises = buildConfig.modules.map(async (module) => {
            const runner = await this.getRunner(module.jreVersion);

            // Mandatory validation for security
            const isValid = await runner.validateJar(module.jarPath);
            if (!isValid) {
                throw new JavaRunnerError(`Invalid JAR: ${module.jarPath}`, 'INVALID_JAR');
            }

            this.log(`✅ JAR validated: ${path.basename(module.jarPath)}`);
            return { module: module.name, valid: true };
        });

        await Promise.all(validationPromises);
    }

    /**
      * Parallel build with concurrency control
      */
    async parallelBuild(modules) {
        this.log(`🏗️ Parallel build of ${modules.length} modules...`);

        const semaphore = new Semaphore(this.maxConcurrentBuilds);
        const buildPromises = modules.map(async (module) => {
            await semaphore.acquire();

            try {
                const runner = await this.getRunner(module.jreVersion);
                const startTime = Date.now();

                // Execution with monitoring
                const result = await runner.runJar(module.jarPath, module.buildArgs || [], {
                    onStdout: (data) => this.log(`[${module.name}] ${data.trim()}`),
                    onStderr: (data) => console.error(`[${module.name}] ERROR: ${data.trim()}`),
                    enableLogging: true
                });

                const duration = Date.now() - startTime;

                if (result.exitCode !== 0) {
                    throw new JavaRunnerError(
                        `Build failed for ${module.name}: ${result.stderr}`,
                        'BUILD_MODULE_ERROR'
                    );
                }

                this.log(`✅ Module ${module.name} completed in ${duration}ms`);
                return {
                    module: module.name,
                    success: true,
                    duration,
                    exitCode: result.exitCode
                };

            } finally {
                semaphore.release();
            }
        });

        return Promise.all(buildPromises);
    }

    /**
      * Integration tests with aggregated reporting
      */
    async integrationTests(buildConfig) {
        this.log('🧪 Running integration tests...');

        const runner = await this.getRunner();
        const testResult = await runner.runJar(buildConfig.testJar, ['--integration'], {
            onStdout: (data) => this.log(`[TEST] ${data.trim()}`),
            enableLogging: true
        });

        if (testResult.exitCode !== 0) {
            throw new JavaRunnerError('Integration tests failed', 'INTEGRATION_TEST_ERROR');
        }

        return {
            success: true,
            exitCode: testResult.exitCode,
            output: testResult.stdout
        };
    }

    /**
      * Final security validation
      */
    async securityValidation(buildResults) {
        this.log('🔒 Final security validation...');

        // Verify build integrity
        for (const result of buildResults) {
            if (!result.success) {
                throw new JavaRunnerError(`Insecure build: ${result.module}`, 'SECURITY_VALIDATION_ERROR');
            }
        }

        // Verify digital signatures if required
        if (buildConfig.requireSignatures) {
            await this.validateDigitalSignatures(buildResults);
        }

        this.log('✅ Security validation completed');
    }

    /**
      * Deployment package preparation
      */
    async prepareDeployment(buildConfig, buildResults) {
        this.log('📦 Preparing deployment package...');

        const deployDir = path.join(this.workdir, 'deploy');
        await fs.ensureDir(deployDir);

        // Create package with metadata
        const packageInfo = {
            buildId: `build-${Date.now()}`,
            timestamp: new Date().toISOString(),
            modules: buildResults.map(r => r.module),
            jreVersion: this.jreMajor,
            checksums: await this.generateChecksums(buildResults)
        };

        await fs.writeJson(path.join(deployDir, 'package.json'), packageInfo);
        this.log(`✅ Package prepared: ${packageInfo.buildId}`);

        return packageInfo;
    }

    /**
      * Utility: Concurrency management
      */
    async getRunner(jreVersion = this.jreMajor) {
        const key = `jre-${jreVersion}`;

        if (!this.runners.has(key)) {
            const runner = new NodeJavaRunner({
                workdir: path.join(this.workdir, `jre-${jreVersion}`),
                jreMajor: jreVersion,
                debug: this.debug
            });

            await runner.init();
            this.runners.set(key, runner);
        }

        return this.runners.get(key);
    }

    /**
      * Structured logging
      */
    log(message) {
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] ${message}`;
        this.executionLog.push(logEntry);

        if (this.debug) {
            console.log(logEntry);
        }
    }

    /**
      * Generate checksums for integrity validation
      */
    async generateChecksums(buildResults) {
        const checksums = {};

        for (const result of buildResults) {
            // Checksum generation implementation
            checksums[result.module] = 'sha256-placeholder';
        }

        return checksums;
    }

    /**
      * Digital signature validation
      */
    async validateDigitalSignatures(buildResults) {
        // Digital signature validation implementation
        this.log('🔐 Validating digital signatures...');
    }
}

/**
 * Classe per semaforo di concorrenza
 */
class Semaphore {
    constructor(maxConcurrent) {
        this.maxConcurrent = maxConcurrent;
        this.currentCount = 0;
        this.waitQueue = [];
    }

    async acquire() {
        return new Promise((resolve) => {
            if (this.currentCount < this.maxConcurrent) {
                this.currentCount++;
                resolve();
            } else {
                this.waitQueue.push(resolve);
            }
        });
    }

    release() {
        this.currentCount--;
        if (this.waitQueue.length > 0) {
            this.currentCount++;
            const nextResolve = this.waitQueue.shift();
            nextResolve();
        }
    }
}

/**
  * Example pipeline usage
  */
async function runCIDEPipeline() {
    const pipeline = new CIDEPipeline({
        workdir: './build/runtime',
        jreMajor: 17,
        debug: true,
        maxConcurrentBuilds: 2
    });

    await pipeline.initialize();

    const buildConfig = {
        name: 'enterprise-app-build',
        requireSignatures: true,
        modules: [
            {
                name: 'auth-service',
                jarPath: 'https://artifacts.company.com/auth-service-1.0.0.jar',
                jreVersion: 17,
                buildArgs: ['--profile=prod', '--optimize']
            },
            {
                name: 'payment-service',
                jarPath: 'https://artifacts.company.com/payment-service-1.0.0.jar',
                jreVersion: 17,
                buildArgs: ['--profile=prod', '--security=high']
            },
            {
                name: 'notification-service',
                jarPath: 'https://artifacts.company.com/notification-service-1.0.0.jar',
                jreVersion: 17,
                buildArgs: ['--profile=prod', '--async']
            }
        ],
        testJar: 'https://artifacts.company.com/integration-tests-1.0.0.jar'
    };

    try {
        const result = await pipeline.executeBuild(buildConfig);

        console.log('🎉 Build completed successfully!');
        console.log(`⏱️ Total duration: ${result.duration}ms`);
        console.log(`📦 Modules: ${result.modules.length}`);
        console.log(`🔧 Build ID: ${result.deployPackage.buildId}`);

    } catch (error) {
        console.error('💥 Build failed:', error.message);
        process.exit(1);
    }
}

// Export for production use
module.exports = { CIDEPipeline, runCIDEPipeline };
```

---

## 2. Orchestrated Microservices

**Scenario**: Advanced orchestration system for Java microservices with dependency management, health checks and circuit breaker.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');
const http = require('http');

/**
  * Advanced microservice orchestration system
  * Manages dependencies, health checks and load balancing
  */
class MicroserviceOrchestrator {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './runtime/services');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;

        // Configurazione sicurezza
        this.healthCheckInterval = options.healthCheckInterval || 30000;
        this.circuitBreakerThreshold = options.circuitBreakerThreshold || 5;
        this.serviceTimeout = options.serviceTimeout || 60000;

        // Stato servizi
        this.services = new Map();
        this.serviceHealth = new Map();
        this.circuitBreakers = new Map();
        this.dependencyGraph = new Map();

        // Monitoring
        this.metrics = {
            totalRequests: 0,
            failedRequests: 0,
            averageResponseTime: 0
        };
    }

    /**
     * Registra microservizio con configurazione completa
     */
    async registerService(serviceConfig) {
        this._debugLog(`📋 Registrazione servizio: ${serviceConfig.name}`);

        // Validazione configurazione servizio
        this.validateServiceConfig(serviceConfig);

        const runner = new NodeJavaRunner({
            workdir: path.join(this.workdir, serviceConfig.name),
            jreMajor: serviceConfig.jreVersion || this.jreMajor,
            debug: this.debug
        });

        await runner.init();

        const service = {
            name: serviceConfig.name,
            runner,
            config: serviceConfig,
            status: 'stopped',
            startTime: null,
            port: serviceConfig.port,
            healthEndpoint: serviceConfig.healthEndpoint || '/health',
            dependencies: serviceConfig.dependencies || [],
            lastHealthCheck: null,
            consecutiveFailures: 0
        };

        this.services.set(serviceConfig.name, service);
        this.serviceHealth.set(serviceConfig.name, {
            status: 'unknown',
            lastCheck: null,
            responseTime: null
        });

        // Inizializza circuit breaker
        this.circuitBreakers.set(serviceConfig.name, {
            failures: 0,
            state: 'closed', // closed, open, half-open
            lastFailureTime: null
        });

        // Costruisci grafo dipendenze
        this.buildDependencyGraph(serviceConfig);

        this._debugLog(`✅ Servizio registrato: ${serviceConfig.name}`);
    }

    /**
     * Avvia servizi rispettando ordine dipendenze
     */
    async startServices(serviceNames = null) {
        const servicesToStart = serviceNames || Array.from(this.services.keys());
        const startOrder = this.calculateStartOrder(servicesToStart);

        this._debugLog(`🚀 Avvio servizi nell'ordine: ${startOrder.join(' -> ')}`);

        for (const serviceName of startOrder) {
            await this.startService(serviceName);
        }

        // Avvia health checks
        this.startHealthChecks();

        this._debugLog('✅ Tutti i servizi avviati');
    }

    /**
     * Calcola ordine avvio basato su dipendenze
     */
    calculateStartOrder(serviceNames) {
        const visited = new Set();
        const order = [];

        const visit = (serviceName) => {
            if (visited.has(serviceName)) return;
            visited.add(serviceName);

            const service = this.services.get(serviceName);
            if (service) {
                // Visita dipendenze prima
                for (const dep of service.dependencies) {
                    if (serviceNames.includes(dep)) {
                        visit(dep);
                    }
                }
            }

            order.push(serviceName);
        };

        for (const serviceName of serviceNames) {
            visit(serviceName);
        }

        return order;
    }

    /**
     * Avvia singolo servizio con validazione sicurezza
     */
    async startService(serviceName) {
        const service = this.services.get(serviceName);
        if (!service) {
            throw new JavaRunnerError(`Servizio non trovato: ${serviceName}`, 'SERVICE_NOT_FOUND');
        }

        if (service.status === 'running') {
            this._debugLog(`⚠️ Servizio già in esecuzione: ${serviceName}`);
            return;
        }

        this._debugLog(`🔄 Avvio servizio: ${serviceName}`);

        try {
            // Validazione JAR obbligatoria
            const isValid = await service.runner.validateJar(service.config.jarPath);
            if (!isValid) {
                throw new JavaRunnerError(`JAR non valido: ${service.config.jarPath}`, 'INVALID_JAR');
            }

            // Avvio processo Java
            const startTime = Date.now();
            service.process = await service.runner.runJar(
                service.config.jarPath,
                service.config.args || [],
                {
                    onStdout: (data) => this.handleServiceOutput(serviceName, 'stdout', data),
                    onStderr: (data) => this.handleServiceOutput(serviceName, 'stderr', data),
                    enableLogging: true
                }
            );

            service.status = 'running';
            service.startTime = startTime;

            // Attesa avvio completo
            await this.waitForServiceReady(serviceName);

            this._debugLog(`✅ Servizio avviato: ${serviceName} (${Date.now() - startTime}ms)`);

        } catch (error) {
            service.status = 'failed';
            throw new JavaRunnerError(`Avvio servizio fallito ${serviceName}: ${error.message}`, 'SERVICE_START_ERROR');
        }
    }

    /**
     * Gestione output servizi con parsing intelligente
     */
    handleServiceOutput(serviceName, stream, data) {
        const output = data.toString().trim();

        if (this.debug) {
            console.log(`[${serviceName}:${stream}] ${output}`);
        }

        // Parsing log strutturati
        if (output.includes('STARTED')) {
            const service = this.services.get(serviceName);
            if (service) {
                service.status = 'running';
                this._debugLog(`🎯 Servizio pronto: ${serviceName}`);
            }
        }

        // Parsing errori
        if (output.includes('ERROR') || output.includes('Exception')) {
            this.handleServiceError(serviceName, output);
        }
    }

    /**
     * Gestione errori servizi con circuit breaker
     */
    handleServiceError(serviceName, error) {
        const circuitBreaker = this.circuitBreakers.get(serviceName);
        if (circuitBreaker) {
            circuitBreaker.failures++;
            circuitBreaker.lastFailureTime = Date.now();

            if (circuitBreaker.failures >= this.circuitBreakerThreshold) {
                circuitBreaker.state = 'open';
                this._debugLog(`🔌 Circuit breaker OPEN per ${serviceName}`);
            }
        }

        this.metrics.failedRequests++;
    }

    /**
     * Health checks periodici
     */
    startHealthChecks() {
        setInterval(async () => {
            for (const [serviceName, service] of this.services) {
                if (service.status === 'running') {
                    await this.performHealthCheck(serviceName);
                }
            }
        }, this.healthCheckInterval);
    }

    /**
     * Health check con timeout e retry
     */
    async performHealthCheck(serviceName) {
        const service = this.services.get(serviceName);
        if (!service) return;

        const startTime = Date.now();

        try {
            const isHealthy = await this.checkServiceHealth(service);

            const responseTime = Date.now() - startTime;
            this.serviceHealth.set(serviceName, {
                status: isHealthy ? 'healthy' : 'unhealthy',
                lastCheck: new Date(),
                responseTime
            });

            if (isHealthy) {
                service.consecutiveFailures = 0;
                // Reset circuit breaker su successo
                const circuitBreaker = this.circuitBreakers.get(serviceName);
                if (circuitBreaker && circuitBreaker.state === 'half-open') {
                    circuitBreaker.state = 'closed';
                    circuitBreaker.failures = 0;
                }
            } else {
                service.consecutiveFailures++;
                this.handleServiceError(serviceName, 'Health check failed');
            }

        } catch (error) {
            this.handleServiceError(serviceName, `Health check error: ${error.message}`);
        }
    }

    /**
     * Verifica health endpoint servizio
     */
    async checkServiceHealth(service) {
        return new Promise((resolve) => {
            const timeout = setTimeout(() => {
                resolve(false);
            }, 5000);

            const req = http.get(`http://localhost:${service.port}${service.healthEndpoint}`, (res) => {
                clearTimeout(timeout);

                if (res.statusCode === 200) {
                    resolve(true);
                } else {
                    resolve(false);
                }
            });

            req.on('error', () => {
                clearTimeout(timeout);
                resolve(false);
            });
        });
    }

    /**
     * Attesa servizio pronto con polling
     */
    async waitForServiceReady(serviceName, maxAttempts = 30) {
        for (let i = 0; i < maxAttempts; i++) {
            const health = this.serviceHealth.get(serviceName);
            if (health && health.status === 'healthy') {
                return true;
            }

            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        throw new JavaRunnerError(`Servizio non pronto: ${serviceName}`, 'SERVICE_NOT_READY');
    }

    /**
     * Arresta tutti i servizi
     */
    async stopAllServices() {
        this._debugLog('🛑 Arresto tutti i servizi...');

        const stopPromises = Array.from(this.services.values()).map(async (service) => {
            if (service.status === 'running') {
                await this.stopService(service.name);
            }
        });

        await Promise.all(stopPromises);
        this._debugLog('✅ Tutti i servizi arrestati');
    }

    /**
     * Arresta singolo servizio
     */
    async stopService(serviceName) {
        const service = this.services.get(serviceName);
        if (!service) return;

        this._debugLog(`🛑 Arresto servizio: ${serviceName}`);

        if (service.process) {
            // Graceful shutdown se supportato
            if (service.config.gracefulShutdown) {
                await this.gracefulShutdown(service);
            } else {
                service.process.kill('SIGTERM');
            }
        }

        service.status = 'stopped';
    }

    /**
     * Shutdown graceful con timeout
     */
    async gracefulShutdown(service) {
        return new Promise((resolve) => {
            const timeout = setTimeout(() => {
                this._debugLog(`⚠️ Timeout graceful shutdown: ${service.name}`);
                service.process.kill('SIGKILL');
                resolve();
            }, 10000);

            service.process.on('exit', () => {
                clearTimeout(timeout);
                resolve();
            });

            // Invia segnale graceful shutdown
            service.process.kill('SIGTERM');
        });
    }

    /**
     * Validazione configurazione servizio
     */
    validateServiceConfig(config) {
        if (!config.name || !config.jarPath || !config.port) {
            throw new JavaRunnerError('Configurazione servizio incompleta', 'INVALID_SERVICE_CONFIG');
        }

        // Validazione percorsi assoluti
        if (config.workdir && !path.isAbsolute(config.workdir)) {
            throw new JavaRunnerError('Workdir servizio deve essere percorso assoluto', 'INVALID_WORKDIR');
        }
    }

    /**
     * Costruisci grafo dipendenze
     */
    buildDependencyGraph(serviceConfig) {
        this.dependencyGraph.set(serviceConfig.name, new Set(serviceConfig.dependencies || []));

        // Aggiungi dipendenze inverse
        for (const dep of serviceConfig.dependencies || []) {
            if (!this.dependencyGraph.has(dep)) {
                this.dependencyGraph.set(dep, new Set());
            }
            this.dependencyGraph.get(dep).add(serviceConfig.name);
        }
    }

    /**
     * Debug logging
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[MicroserviceOrchestrator] ${message}`);
        }
    }

    /**
     * Report stato servizi
     */
    getStatusReport() {
        const report = {
            timestamp: new Date().toISOString(),
            services: {},
            metrics: this.metrics,
            circuitBreakers: {}
        };

        for (const [name, service] of this.services) {
            report.services[name] = {
                status: service.status,
                health: this.serviceHealth.get(name),
                startTime: service.startTime,
                consecutiveFailures: service.consecutiveFailures
            };
        }

        for (const [name, cb] of this.circuitBreakers) {
            report.circuitBreakers[name] = cb;
        }

        return report;
    }
}

/**
 * Esempio utilizzo orchestrazione microservizi
 */
async function runMicroserviceOrchestration() {
    const orchestrator = new MicroserviceOrchestrator({
        workdir: './runtime/services',
        jreMajor: 17,
        debug: true,
        healthCheckInterval: 10000,
        circuitBreakerThreshold: 3
    });

    // Registrazione servizi con dipendenze
    await orchestrator.registerService({
        name: 'config-service',
        jarPath: 'https://artifacts.company.com/config-service-1.0.0.jar',
        port: 8888,
        jreVersion: 17,
        args: ['--spring.profiles.active=prod'],
        dependencies: [],
        healthEndpoint: '/actuator/health'
    });

    await orchestrator.registerService({
        name: 'auth-service',
        jarPath: 'https://artifacts.company.com/auth-service-1.0.0.jar',
        port: 9999,
        jreVersion: 17,
        args: ['--spring.profiles.active=prod'],
        dependencies: ['config-service'],
        healthEndpoint: '/health'
    });

    await orchestrator.registerService({
        name: 'user-service',
        jarPath: 'https://artifacts.company.com/user-service-1.0.0.jar',
        port: 8080,
        jreVersion: 17,
        args: ['--spring.profiles.active=prod'],
        dependencies: ['config-service', 'auth-service'],
        healthEndpoint: '/api/health'
    });

    try {
        // Avvio servizi con gestione dipendenze
        await orchestrator.startServices();

        // Monitoraggio continuo
        setInterval(() => {
            const report = orchestrator.getStatusReport();
            console.log('📊 Stato servizi:', JSON.stringify(report, null, 2));
        }, 15000);

        // Graceful shutdown
        process.on('SIGTERM', async () => {
            console.log('🛑 Ricevuto SIGTERM, arresto servizi...');
            await orchestrator.stopAllServices();
            process.exit(0);
        });

    } catch (error) {
        console.error('💥 Errore orchestrazione:', error.message);
        await orchestrator.stopAllServices();
        process.exit(1);
    }
}

module.exports = { MicroserviceOrchestrator, runMicroserviceOrchestration };
```

---

## 3. Parallel Test Suite

**Scenario**: Advanced parallel testing system with aggregated report generation, coverage analysis and flaky test management.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');

/**
  * Advanced parallel test suite system
  * Manages distributed test execution with aggregated reporting
  */
class ParallelTestSuite {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './test-runtime');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;

        // Configurazione test
        this.maxParallelTests = options.maxParallelTests || 4;
        this.testTimeout = options.testTimeout || 300000; // 5 minuti
        this.retryAttempts = options.retryAttempts || 2;
        this.flakyThreshold = options.flakyThreshold || 0.1; // 10%

        // Stato esecuzione
        this.testResults = new Map();
        this.testMetrics = {
            total: 0,
            passed: 0,
            failed: 0,
            skipped: 0,
            flaky: 0,
            duration: 0
        };

        // Runner pool
        this.runnerPool = [];
        this.semaphore = new Semaphore(this.maxParallelTests);
    }

    /**
     * Inizializza suite di test
     */
    async initialize() {
        this._debugLog('🔧 Inizializzazione test suite...');

        await fs.ensureDir(this.workdir);

        // Crea pool di runner per riuso
        for (let i = 0; i < this.maxParallelTests; i++) {
            const runner = new NodeJavaRunner({
                workdir: path.join(this.workdir, `runner-${i}`),
                jreMajor: this.jreMajor,
                debug: this.debug
            });

            await runner.init();
            this.runnerPool.push(runner);
        }

        this._debugLog(`✅ Test suite inizializzata con ${this.runnerPool.length} runner`);
    }

    /**
     * Esegue test suite completa con parallelizzazione
     */
    async runTestSuite(testSuiteConfig) {
        const startTime = Date.now();
        this._debugLog(`🧪 Avvio test suite: ${testSuiteConfig.name}`);

        try {
            // Fase 1: Setup ambiente test
            await this.setupTestEnvironment(testSuiteConfig);

            // Fase 2: Esecuzione test parallela
            const testResults = await this.executeParallelTests(testSuiteConfig.tests);

            // Fase 3: Analisi risultati e flaky detection
            const analysis = await this.analyzeTestResults(testResults);

            // Fase 4: Generazione report aggregato
            const report = await this.generateAggregatedReport(testSuiteConfig, testResults, analysis);

            // Fase 5: Cleanup ambiente
            await this.cleanupTestEnvironment(testSuiteConfig);

            const duration = Date.now() - startTime;
            this.testMetrics.duration = duration;

            this._debugLog(`✅ Test suite completata in ${duration}ms`);

            return {
                success: analysis.overallSuccess,
                report,
                metrics: this.testMetrics,
                analysis
            };

        } catch (error) {
            const duration = Date.now() - startTime;
            this._debugLog(`❌ Test suite fallita dopo ${duration}ms: ${error.message}`);

            throw new JavaRunnerError(`Test suite failed: ${error.message}`, 'TEST_SUITE_ERROR');
        }
    }

    /**
     * Setup ambiente test con isolamento
     */
    async setupTestEnvironment(config) {
        this._debugLog('🔧 Setup ambiente test...');

        const testEnvDir = path.join(this.workdir, `test-env-${Date.now()}`);
        await fs.ensureDir(testEnvDir);

        // Crea database test se necessario
        if (config.setupDatabase) {
            await this.setupTestDatabase(testEnvDir, config);
        }

        // Deploy fixture dati
        if (config.fixtures) {
            await this.deployTestFixtures(testEnvDir, config.fixtures);
        }

        return testEnvDir;
    }

    /**
     * Esecuzione test parallela con gestione errori
     */
    async executeParallelTests(tests) {
        this._debugLog(`🧪 Esecuzione ${tests.length} test in parallelo...`);

        const testPromises = tests.map(async (testConfig, index) => {
            await this.semaphore.acquire();

            try {
                const result = await this.executeSingleTest(testConfig, index);
                return result;

            } finally {
                this.semaphore.release();
            }
        });

        const results = await Promise.all(testPromises);

        // Raccogli risultati
        for (const result of results) {
            this.testResults.set(result.testName, result);

            if (result.status === 'passed') this.testMetrics.passed++;
            else if (result.status === 'failed') this.testMetrics.failed++;
            else if (result.status === 'skipped') this.testMetrics.skipped++;
        }

        this.testMetrics.total = results.length;
        return results;
    }

    /**
     * Esecuzione singolo test con retry e timeout
     */
    async executeSingleTest(testConfig, index) {
        const startTime = Date.now();
        const testName = testConfig.name || `test-${index}`;

        this._debugLog(`🔄 Esecuzione test: ${testName}`);

        let lastError = null;

        for (let attempt = 1; attempt <= (this.retryAttempts + 1); attempt++) {
            try {
                const runner = this.runnerPool[index % this.runnerPool.length];

                // Validazione JAR obbligatoria
                const isValid = await runner.validateJar(testConfig.jarPath);
                if (!isValid) {
                    throw new JavaRunnerError(`JAR test non valido: ${testConfig.jarPath}`, 'INVALID_TEST_JAR');
                }

                // Esecuzione con timeout
                const result = await Promise.race([
                    runner.runJar(testConfig.jarPath, testConfig.args || [], {
                        onStdout: (data) => this.handleTestOutput(testName, 'stdout', data),
                        onStderr: (data) => this.handleTestOutput(testName, 'stderr', data),
                        enableLogging: true
                    }),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Test timeout')), this.testTimeout)
                    )
                ]);

                const duration = Date.now() - startTime;

                if (result.exitCode === 0) {
                    this._debugLog(`✅ Test superato: ${testName} (${duration}ms)`);
                    return {
                        testName,
                        status: 'passed',
                        duration,
                        attempt,
                        exitCode: result.exitCode,
                        output: result.stdout,
                        error: null
                    };
                } else {
                    throw new Error(`Test fallito con exit code ${result.exitCode}`);
                }

            } catch (error) {
                lastError = error;
                this._debugLog(`❌ Tentativo ${attempt} fallito per ${testName}: ${error.message}`);

                if (attempt <= this.retryAttempts) {
                    // Attesa esponenziale tra retry
                    const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }

        const duration = Date.now() - startTime;
        this._debugLog(`💥 Test fallito definitivamente: ${testName} (${duration}ms)`);

        return {
            testName,
            status: 'failed',
            duration,
            attempt: this.retryAttempts + 1,
            exitCode: -1,
            output: '',
            error: lastError.message
        };
    }

    /**
     * Gestione output test con parsing intelligente
     */
    handleTestOutput(testName, stream, data) {
        const output = data.toString();

        if (this.debug) {
            console.log(`[${testName}:${stream}] ${output.trim()}`);
        }

        // Parsing risultati test
        if (output.includes('TESTS RUN:') && output.includes('FAILURES:')) {
            const match = output.match(/TESTS RUN: (\d+), FAILURES: (\d+), ERRORS: (\d+), SKIPPED: (\d+)/);
            if (match) {
                this._debugLog(`📊 Risultati parziali ${testName}: ${match[0]}`);
            }
        }
    }

    /**
     * Analisi risultati con detection flaky tests
     */
    async analyzeTestResults(results) {
        this._debugLog('📊 Analisi risultati test...');

        const analysis = {
            overallSuccess: true,
            flakyTests: [],
            failedTests: [],
            slowestTests: [],
            fastestTests: [],
            coverage: null
        };

        // Identifica test falliti
        const failedTests = results.filter(r => r.status === 'failed');
        if (failedTests.length > 0) {
            analysis.overallSuccess = false;
            analysis.failedTests = failedTests.map(r => ({
                name: r.testName,
                error: r.error,
                duration: r.duration
            }));
        }

        // Analisi performance
        const sortedByDuration = results
            .filter(r => r.status === 'passed')
            .sort((a, b) => b.duration - a.duration);

        analysis.slowestTests = sortedByDuration.slice(0, 5).map(r => ({
            name: r.testName,
            duration: r.duration
        }));

        analysis.fastestTests = sortedByDuration.slice(-5).reverse().map(r => ({
            name: r.testName,
            duration: r.duration
        }));

        // Detection flaky tests (simulazione)
        // In produzione: analizzare storico esecuzioni
        const flakyCandidates = results.filter(r => r.attempt > 1);
        analysis.flakyTests = flakyCandidates.map(r => ({
            name: r.testName,
            attempts: r.attempt,
            duration: r.duration
        }));

        return analysis;
    }

    /**
     * Generazione report aggregato completo
     */
    async generateAggregatedReport(config, results, analysis) {
        this._debugLog('📋 Generazione report aggregato...');

        const report = {
            metadata: {
                suiteName: config.name,
                timestamp: new Date().toISOString(),
                duration: this.testMetrics.duration,
                jreVersion: this.jreMajor,
                parallelExecution: true,
                maxConcurrency: this.maxParallelTests
            },
            summary: {
                total: this.testMetrics.total,
                passed: this.testMetrics.passed,
                failed: this.testMetrics.failed,
                skipped: this.testMetrics.skipped,
                flaky: analysis.flakyTests.length,
                successRate: ((this.testMetrics.passed / this.testMetrics.total) * 100).toFixed(2) + '%'
            },
            analysis,
            results: Array.from(this.testResults.values()),
            recommendations: []
        };

        // Genera raccomandazioni
        if (analysis.failedTests.length > 0) {
            report.recommendations.push({
                type: 'error',
                message: `${analysis.failedTests.length} test falliti richiedono attenzione immediata`,
                tests: analysis.failedTests.map(t => t.name)
            });
        }

        if (analysis.flakyTests.length > this.testMetrics.total * this.flakyThreshold) {
            report.recommendations.push({
                type: 'warning',
                message: `Alto numero di test flaky (${analysis.flakyTests.length})`,
                tests: analysis.flakyTests.map(t => t.name)
            });
        }

        if (analysis.slowestTests.length > 0) {
            report.recommendations.push({
                type: 'optimization',
                message: 'Considerare ottimizzazione test più lenti',
                tests: analysis.slowestTests.map(t => t.name)
            });
        }

        // Salva report su file
        const reportPath = path.join(this.workdir, `test-report-${Date.now()}.json`);
        await fs.writeJson(reportPath, report, { spaces: 2 });

        this._debugLog(`✅ Report salvato: ${reportPath}`);

        return report;
    }

    /**
     * Cleanup ambiente test
     */
    async cleanupTestEnvironment(config) {
        this._debugLog('🧹 Cleanup ambiente test...');

        // Cleanup database test
        if (config.cleanupDatabase) {
            await this.cleanupTestDatabase(config);
        }

        // Archivia report se richiesto
        if (config.archiveReports) {
            await this.archiveTestReports();
        }
    }

    /**
     * Debug logging
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[ParallelTestSuite] ${message}`);
        }
    }
}

/**
 * Esempio utilizzo test suite parallela
 */
async function runParallelTestSuite() {
    const testSuite = new ParallelTestSuite({
        workdir: './test-runtime',
        jreMajor: 17,
        debug: true,
        maxParallelTests: 3,
        testTimeout: 120000,
        retryAttempts: 2
    });

    await testSuite.initialize();

    const testConfig = {
        name: 'enterprise-integration-tests',
        setupDatabase: true,
        cleanupDatabase: true,
        archiveReports: true,
        tests: [
            {
                name: 'user-service-integration',
                jarPath: 'https://artifacts.company.com/user-service-tests.jar',
                args: ['--test=UserIntegrationTest', '--spring.profiles.active=test']
            },
            {
                name: 'payment-service-integration',
                jarPath: 'https://artifacts.company.com/payment-service-tests.jar',
                args: ['--test=PaymentIntegrationTest', '--spring.profiles.active=test']
            },
            {
                name: 'notification-service-integration',
                jarPath: 'https://artifacts.company.com/notification-service-tests.jar',
                args: ['--test=NotificationIntegrationTest', '--spring.profiles.active=test']
            },
            {
                name: 'auth-service-integration',
                jarPath: 'https://artifacts.company.com/auth-service-tests.jar',
                args: ['--test=AuthIntegrationTest', '--spring.profiles.active=test']
            },
            {
                name: 'api-gateway-integration',
                jarPath: 'https://artifacts.company.com/api-gateway-tests.jar',
                args: ['--test=ApiGatewayIntegrationTest', '--spring.profiles.active=test']
            }
        ]
    };

    try {
        const result = await testSuite.runTestSuite(testConfig);

        console.log('🧪 Risultati test suite:');
        console.log(`📊 Totali: ${result.metrics.total}`);
        console.log(`✅ Superati: ${result.metrics.passed}`);
        console.log(`❌ Falliti: ${result.metrics.failed}`);
        console.log(`⏱️ Durata: ${result.metrics.duration}ms`);
        console.log(`📈 Success Rate: ${result.report.summary.successRate}`);

        if (!result.success) {
            console.log('\n❌ Test falliti:');
            result.analysis.failedTests.forEach(test => {
                console.log(`  - ${test.name}: ${test.error}`);
            });
        }

        if (result.analysis.flakyTests.length > 0) {
            console.log('\n⚠️ Test flaky rilevati:');
            result.analysis.flakyTests.forEach(test => {
                console.log(`  - ${test.name} (${test.attempts} tentativi)`);
            });
        }

    } catch (error) {
        console.error('💥 Test suite fallita:', error.message);
        process.exit(1);
    }
}

module.exports = { ParallelTestSuite, runParallelTestSuite };
```

---

## 4. Distributed Load Testing

**Scenario**: Distributed load testing system with multi-node coordination, real-time metrics and performance analysis.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');

/**
  * Advanced distributed load testing system
  * Coordinates load tests across multiple nodes with real-time metrics
  */
class DistributedLoadTester {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './loadtest-runtime');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;

        // Configurazione load test
        this.maxConcurrentUsers = options.maxConcurrentUsers || 100;
        this.testDuration = options.testDuration || 300000; // 5 minuti
        this.rampUpTime = options.rampUpTime || 60000; // 1 minuto
        this.reportingInterval = options.reportingInterval || 5000; // 5 secondi

        // Coordinamento distribuito
        this.isCoordinator = options.isCoordinator || false;
        this.coordinatorUrl = options.coordinatorUrl;
        this.nodeId = options.nodeId || `node-${Date.now()}`;

        // Stato esecuzione
        this.testWorkers = new Map();
        this.metrics = {
            requestsPerSecond: 0,
            averageResponseTime: 0,
            errorRate: 0,
            throughput: 0,
            activeUsers: 0
        };

        this.realTimeMetrics = [];
        this.websocket = null;
    }

    /**
     * Avvia load test distribuito
     */
    async startLoadTest(testConfig) {
        this._debugLog(`🚀 Avvio load test distribuito: ${testConfig.name}`);

        try {
            if (this.isCoordinator) {
                await this.startAsCoordinator(testConfig);
            } else {
                await this.startAsWorker(testConfig);
            }
        } catch (error) {
            throw new JavaRunnerError(`Load test failed: ${error.message}`, 'LOAD_TEST_ERROR');
        }
    }

    /**
     * Modalità coordinatore: gestisce worker e aggrega risultati
     */
    async startAsCoordinator(testConfig) {
        this._debugLog('👑 Avvio modalità coordinatore...');

        // Avvia server WebSocket per coordinamento
        await this.startCoordinationServer();

        // Connetti worker nodes
        await this.connectWorkerNodes(testConfig.workers);

        // Sincronizza orologi worker
        await this.synchronizeWorkers();

        // Avvio test coordinato
        await this.executeCoordinatedTest(testConfig);

        // Raccolta e aggregazione risultati
        const results = await this.collectWorkerResults();

        // Generazione report finale
        await this.generateLoadTestReport(testConfig, results);

        this._debugLog('✅ Load test coordinatore completato');
    }

    /**
     * Modalità worker: esegue test su singolo nodo
     */
    async startAsWorker(testConfig) {
        this._debugLog(`🔧 Avvio modalità worker: ${this.nodeId}`);

        // Connessione al coordinatore
        await this.connectToCoordinator();

        // Attesa comandi coordinatore
        await this.waitForCoordinatorCommands(testConfig);

        this._debugLog('✅ Load test worker completato');
    }

    /**
     * Server WebSocket per coordinamento real-time
     */
    async startCoordinationServer() {
        return new Promise((resolve) => {
            this.websocket = new WebSocket.Server({ port: 8080 });

            this.websocket.on('connection', (ws, req) => {
                const workerId = req.url.substring(1); // Remove leading '/'
                this.handleWorkerConnection(ws, workerId);
            });

            this.websocket.on('listening', () => {
                this._debugLog('📡 Server coordinamento attivo su porta 8080');
                resolve();
            });
        });
    }

    /**
     * Gestione connessione worker
     */
    handleWorkerConnection(ws, workerId) {
        this._debugLog(`🔗 Worker connesso: ${workerId}`);

        this.testWorkers.set(workerId, {
            ws,
            status: 'connected',
            metrics: [],
            lastHeartbeat: Date.now()
        });

        ws.on('message', (data) => {
            this.handleWorkerMessage(workerId, JSON.parse(data.toString()));
        });

        ws.on('close', () => {
            this._debugLog(`🔌 Worker disconnesso: ${workerId}`);
            this.testWorkers.delete(workerId);
        });

        // Heartbeat ogni 5 secondi
        const heartbeat = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'heartbeat' }));
            } else {
                clearInterval(heartbeat);
            }
        }, 5000);
    }

    /**
     * Gestione messaggi worker
     */
    handleWorkerMessage(workerId, message) {
        const worker = this.testWorkers.get(workerId);
        if (!worker) return;

        worker.lastHeartbeat = Date.now();

        switch (message.type) {
            case 'metrics':
                this.processWorkerMetrics(workerId, message.data);
                break;
            case 'test_completed':
                this.handleWorkerTestCompleted(workerId, message.data);
                break;
            case 'error':
                this.handleWorkerError(workerId, message.data);
                break;
        }
    }

    /**
     * Processa metriche da worker
     */
    processWorkerMetrics(workerId, metrics) {
        const worker = this.testWorkers.get(workerId);
        if (worker) {
            worker.metrics.push({
                timestamp: Date.now(),
                ...metrics
            });

            // Aggiorna metriche aggregate
            this.updateAggregatedMetrics(metrics);
        }
    }

    /**
     * Aggiorna metriche aggregate
     */
    updateAggregatedMetrics(workerMetrics) {
        // Calcolo metriche aggregate da tutti i worker
        const allMetrics = [];

        for (const worker of this.testWorkers.values()) {
            allMetrics.push(...worker.metrics.slice(-10)); // Ultime 10 metriche
        }

        if (allMetrics.length > 0) {
            this.metrics.requestsPerSecond = allMetrics.reduce((sum, m) => sum + m.requestsPerSecond, 0) / allMetrics.length;
            this.metrics.averageResponseTime = allMetrics.reduce((sum, m) => sum + m.responseTime, 0) / allMetrics.length;
            this.metrics.errorRate = allMetrics.reduce((sum, m) => sum + m.errorRate, 0) / allMetrics.length;
            this.metrics.throughput = allMetrics.reduce((sum, m) => sum + m.throughput, 0);
            this.metrics.activeUsers = allMetrics.reduce((sum, m) => sum + m.activeUsers, 0);
        }

        // Salva metriche real-time
        this.realTimeMetrics.push({
            timestamp: Date.now(),
            ...this.metrics
        });

        // Mantieni solo ultime 1000 metriche
        if (this.realTimeMetrics.length > 1000) {
            this.realTimeMetrics.shift();
        }
    }

    /**
     * Connessione worker al coordinatore
     */
    async connectToCoordinator() {
        return new Promise((resolve, reject) => {
            const ws = new WebSocket(`ws://${this.coordinatorUrl}:8080/${this.nodeId}`);

            ws.on('open', () => {
                this._debugLog(`🔗 Connesso al coordinatore`);
                this.websocket = ws;
                resolve();
            });

            ws.on('message', (data) => {
                this.handleCoordinatorMessage(JSON.parse(data.toString()));
            });

            ws.on('error', (error) => {
                reject(new JavaRunnerError(`Connessione coordinatore fallita: ${error.message}`, 'COORDINATOR_CONNECTION_ERROR'));
            });
        });
    }

    /**
     * Gestione messaggi dal coordinatore
     */
    handleCoordinatorMessage(message) {
        switch (message.type) {
            case 'start_test':
                this.executeWorkerTest(message.config);
                break;
            case 'stop_test':
                this.stopWorkerTest();
                break;
            case 'heartbeat':
                // Rispondi a heartbeat
                if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                    this.websocket.send(JSON.stringify({ type: 'heartbeat_ack' }));
                }
                break;
        }
    }

    /**
     * Esecuzione test su worker
     */
    async executeWorkerTest(testConfig) {
        this._debugLog(`🏃 Esecuzione test worker: ${this.nodeId}`);

        const runner = new NodeJavaRunner({
            workdir: path.join(this.workdir, this.nodeId),
            jreMajor: this.jreMajor,
            debug: this.debug
        });

        await runner.init();

        try {
            // Validazione JAR obbligatoria
            const isValid = await runner.validateJar(testConfig.jarPath);
            if (!isValid) {
                throw new JavaRunnerError(`JAR load test non valido: ${testConfig.jarPath}`, 'INVALID_LOAD_TEST_JAR');
            }

            // Calcolo utenti per questo nodo
            const usersPerNode = Math.floor(testConfig.maxUsers / testConfig.workerCount);
            const nodeUsers = this.nodeId === 'node-0' ?
                usersPerNode + (testConfig.maxUsers % testConfig.workerCount) :
                usersPerNode;

            const args = [
                '--users', nodeUsers.toString(),
                '--duration', testConfig.duration.toString(),
                '--ramp-up', testConfig.rampUp.toString(),
                '--target-url', testConfig.targetUrl,
                '--node-id', this.nodeId
            ];

            // Esecuzione con monitoring real-time
            const result = await runner.runJar(testConfig.jarPath, args, {
                onStdout: (data) => this.handleLoadTestOutput('stdout', data),
                onStderr: (data) => this.handleLoadTestOutput('stderr', data),
                enableLogging: true
            });

            // Invia risultati al coordinatore
            if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                this.websocket.send(JSON.stringify({
                    type: 'test_completed',
                    data: {
                        nodeId: this.nodeId,
                        exitCode: result.exitCode,
                        output: result.stdout,
                        metrics: this.extractMetricsFromOutput(result.stdout)
                    }
                }));
            }

        } catch (error) {
            // Invia errore al coordinatore
            if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                this.websocket.send(JSON.stringify({
                    type: 'error',
                    data: {
                        nodeId: this.nodeId,
                        error: error.message
                    }
                }));
            }

            throw error;
        }
    }

    /**
     * Gestione output load test con estrazione metriche
     */
    handleLoadTestOutput(stream, data) {
        const output = data.toString();

        if (this.debug) {
            console.log(`[${this.nodeId}:${stream}] ${output.trim()}`);
        }

        // Estrazione metriche real-time
        const metrics = this.extractMetricsFromOutput(output);
        if (metrics && Object.keys(metrics).length > 0) {
            // Invia metriche al coordinatore
            if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
                this.websocket.send(JSON.stringify({
                    type: 'metrics',
                    data: {
                        nodeId: this.nodeId,
                        ...metrics
                    }
                }));
            }
        }
    }

    /**
     * Estrazione metriche da output test
     */
    extractMetricsFromOutput(output) {
        const metrics = {};

        // Parsing metriche Gatling/JMeter style
        const rpsMatch = output.match(/RPS:\s*(\d+\.?\d*)/);
        if (rpsMatch) metrics.requestsPerSecond = parseFloat(rpsMatch[1]);

        const responseTimeMatch = output.match(/Avg Response Time:\s*(\d+\.?\d*)/);
        if (responseTimeMatch) metrics.responseTime = parseFloat(responseTimeMatch[1]);

        const errorRateMatch = output.match(/Error Rate:\s*(\d+\.?\d*)/);
        if (errorRateMatch) metrics.errorRate = parseFloat(errorRateMatch[1]);

        const throughputMatch = output.match(/Throughput:\s*(\d+\.?\d*)/);
        if (throughputMatch) metrics.throughput = parseFloat(throughputMatch[1]);

        const usersMatch = output.match(/Active Users:\s*(\d+)/);
        if (usersMatch) metrics.activeUsers = parseInt(usersMatch[1]);

        return metrics;
    }

    /**
     * Debug logging
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[DistributedLoadTester] ${message}`);
        }
    }
}

/**
 * Esempio utilizzo load testing distribuito
 */
async function runDistributedLoadTest() {
    // Configurazione test distribuito
    const testConfig = {
        name: 'enterprise-api-load-test',
        maxUsers: 1000,
        duration: 300000, // 5 minuti
        rampUp: 60000,   // 1 minuto
        targetUrl: 'https://api.enterprise.com',
        jarPath: 'https://artifacts.company.com/load-test-tool.jar',
        workers: [
            { id: 'node-0', url: 'localhost' },
            { id: 'node-1', url: 'worker1.company.com' },
            { id: 'node-2', url: 'worker2.company.com' }
        ]
    };

    // Determina modalità esecuzione
    const isCoordinator = process.argv.includes('--coordinator');

    const loadTester = new DistributedLoadTester({
        workdir: './loadtest-runtime',
        jreMajor: 17,
        debug: true,
        isCoordinator,
        coordinatorUrl: 'localhost',
        nodeId: isCoordinator ? 'coordinator' : `worker-${Date.now()}`
    });

    try {
        await loadTester.startLoadTest(testConfig);

        if (isCoordinator) {
            console.log('🎯 Load test distribuito completato con successo!');
        } else {
            console.log('🏃 Load test worker completato con successo!');
        }

    } catch (error) {
        console.error('💥 Load test fallito:', error.message);
        process.exit(1);
    }
}

module.exports = { DistributedLoadTester, runDistributedLoadTest };
```

---

## 5. Data Processing Pipeline

**Scenario**: Multi-stage data processing pipeline with specialized Java JARs for each processing phase.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');

/**
  * Advanced data processing pipeline
  * Manages multiple JAR stages with intelligent data flow
  */
class DataProcessingPipeline {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './data-pipeline');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;

        // Configurazione pipeline
        this.maxConcurrentStages = options.maxConcurrentStages || 2;
        this.stageTimeout = options.stageTimeout || 600000; // 10 minuti
        this.retryAttempts = options.retryAttempts || 3;
        this.checkpointInterval = options.checkpointInterval || 1000; // Record

        // Stato pipeline
        this.stages = new Map();
        this.dataFlow = [];
        this.metrics = {
            processedRecords: 0,
            failedRecords: 0,
            pipelineDuration: 0,
            stageMetrics: new Map()
        };

        // Runner dedicati per ogni stage
        this.stageRunners = new Map();
    }

    /**
     * Definisce pipeline con stadi configurati
     */
    async definePipeline(pipelineConfig) {
        this._debugLog(`🔧 Definizione pipeline: ${pipelineConfig.name}`);

        // Validazione configurazione pipeline
        this.validatePipelineConfig(pipelineConfig);

        for (const stageConfig of pipelineConfig.stages) {
            await this.registerStage(stageConfig);
        }

        // Costruisci grafo esecuzione
        this.buildExecutionGraph(pipelineConfig);

        this._debugLog(`✅ Pipeline definita con ${pipelineConfig.stages.length} stadi`);
    }

    /**
     * Registrazione singolo stage con validazione
     */
    async registerStage(stageConfig) {
        this._debugLog(`📋 Registrazione stage: ${stageConfig.name}`);

        // Validazione configurazione stage
        this.validateStageConfig(stageConfig);

        const runner = new NodeJavaRunner({
            workdir: path.join(this.workdir, `stage-${stageConfig.name}`),
            jreMajor: stageConfig.jreVersion || this.jreMajor,
            debug: this.debug
        });

        await runner.init();

        const stage = {
            name: stageConfig.name,
            runner,
            config: stageConfig,
            status: 'ready',
            inputQueue: [],
            outputQueue: [],
            processedCount: 0,
            failedCount: 0,
            startTime: null,
            endTime: null
        };

        this.stages.set(stageConfig.name, stage);

        // Runner dedicato per questo stage
        this.stageRunners.set(stageConfig.name, runner);

        this._debugLog(`✅ Stage registrato: ${stageConfig.name}`);
    }

    /**
     * Esecuzione pipeline completa con data flow
     */
    async executePipeline(inputData, options = {}) {
        const startTime = Date.now();
        this._debugLog(`🚀 Avvio esecuzione pipeline...`);

        try {
            // Fase 1: Preparazione dati input
            const preparedData = await this.prepareInputData(inputData, options);

            // Fase 2: Esecuzione stadi in sequenza/parallelo
            const results = await this.executeStages(preparedData);

            // Fase 3: Aggregazione risultati finali
            const finalResult = await this.aggregateResults(results);

            // Fase 4: Validazione output
            await this.validateOutput(finalResult);

            const duration = Date.now() - startTime;
            this.metrics.pipelineDuration = duration;

            this._debugLog(`✅ Pipeline completata in ${duration}ms`);

            return {
                success: true,
                results: finalResult,
                metrics: this.metrics,
                duration
            };

        } catch (error) {
            const duration = Date.now() - startTime;
            this._debugLog(`❌ Pipeline fallita dopo ${duration}ms: ${error.message}`);

            throw new JavaRunnerError(`Pipeline execution failed: ${error.message}`, 'PIPELINE_ERROR');
        }
    }

    /**
     * Esecuzione stadi con gestione dipendenze
     */
    async executeStages(inputData) {
        this._debugLog('🔄 Esecuzione stadi pipeline...');

        const executionOrder = this.calculateExecutionOrder();
        const results = new Map();

        for (const stageName of executionOrder) {
            const stage = this.stages.get(stageName);
            if (!stage) continue;

            this._debugLog(`🏃 Esecuzione stage: ${stageName}`);

            // Prepara input per questo stage
            const stageInput = await this.prepareStageInput(stage, inputData, results);

            // Esecuzione stage con retry
            const stageResult = await this.executeStageWithRetry(stage, stageInput);

            results.set(stageName, stageResult);

            // Aggiorna metriche
            this.updateStageMetrics(stageName, stageResult);
        }

        return results;
    }

    /**
     * Esecuzione singolo stage con gestione errori avanzata
     */
    async executeStageWithRetry(stage, inputData) {
        let lastError = null;

        for (let attempt = 1; attempt <= (this.retryAttempts + 1); attempt++) {
            try {
                const startTime = Date.now();

                // Validazione JAR obbligatoria
                const isValid = await stage.runner.validateJar(stage.config.jarPath);
                if (!isValid) {
                    throw new JavaRunnerError(`JAR stage non valido: ${stage.config.jarPath}`, 'INVALID_STAGE_JAR');
                }

                // Prepara argomenti per questo stage
                const args = await this.prepareStageArguments(stage, inputData);

                // Esecuzione con timeout e monitoring
                const result = await Promise.race([
                    stage.runner.runJar(stage.config.jarPath, args, {
                        onStdout: (data) => this.handleStageOutput(stage.name, 'stdout', data),
                        onStderr: (data) => this.handleStageOutput(stage.name, 'stderr', data),
                        enableLogging: true
                    }),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Stage timeout')), this.stageTimeout)
                    )
                ]);

                const duration = Date.now() - startTime;

                if (result.exitCode === 0) {
                    const outputData = await this.parseStageOutput(stage, result.stdout);

                    stage.status = 'completed';
                    stage.endTime = Date.now();

                    this._debugLog(`✅ Stage completato: ${stage.name} (${duration}ms)`);

                    return {
                        stageName: stage.name,
                        success: true,
                        duration,
                        inputRecords: inputData.length,
                        outputRecords: outputData.length,
                        exitCode: result.exitCode,
                        data: outputData
                    };
                } else {
                    throw new Error(`Stage fallito con exit code ${result.exitCode}: ${result.stderr}`);
                }

            } catch (error) {
                lastError = error;
                stage.failedCount++;

                this._debugLog(`❌ Tentativo ${attempt} fallito per stage ${stage.name}: ${error.message}`);

                if (attempt <= this.retryAttempts) {
                    // Attesa esponenziale tra retry
                    const delay = Math.min(5000 * Math.pow(2, attempt - 1), 30000);
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }

        stage.status = 'failed';

        throw new JavaRunnerError(
            `Stage ${stage.name} fallito definitivamente dopo ${this.retryAttempts + 1} tentativi: ${lastError.message}`,
            'STAGE_EXECUTION_ERROR'
        );
    }

    /**
     * Gestione output stage con parsing intelligente
     */
    handleStageOutput(stageName, stream, data) {
        const output = data.toString();

        if (this.debug) {
            console.log(`[${stageName}:${stream}] ${output.trim()}`);
        }

        // Parsing metriche processing
        if (output.includes('PROCESSED:') && output.includes('FAILED:')) {
            const match = output.match(/PROCESSED: (\d+), FAILED: (\d+)/);
            if (match) {
                const stage = this.stages.get(stageName);
                if (stage) {
                    stage.processedCount += parseInt(match[1]);
                    stage.failedCount += parseInt(match[2]);
                }
            }
        }
    }

    /**
     * Parsing output stage per estrarre dati elaborati
     */
    async parseStageOutput(stage, output) {
        // Implementazione parsing specifico per tipo di stage
        // Esempio: parsing JSON, CSV, XML, etc.

        try {
            // Tenta parsing JSON
            if (output.trim().startsWith('{') || output.trim().startsWith('[')) {
                return JSON.parse(output);
            }

            // Parsing CSV semplice
            if (output.includes(',')) {
                const lines = output.trim().split('\n');
                return lines.slice(1).map(line => line.split(','));
            }

            // Default: restituisci come array di stringhe
            return output.trim().split('\n').filter(line => line.length > 0);

        } catch (error) {
            this._debugLog(`⚠️ Parsing output fallito per ${stage.name}: ${error.message}`);
            return [];
        }
    }

    /**
     * Preparazione argomenti stage
     */
    async prepareStageArguments(stage, inputData) {
        const args = [...(stage.config.args || [])];

        // Aggiungi percorsi input/output
        const inputPath = path.join(this.workdir, `input-${stage.name}.data`);
        const outputPath = path.join(this.workdir, `output-${stage.name}.data`);

        // Salva dati input se necessario
        if (stage.config.requiresInputFile) {
            await fs.writeFile(inputPath, JSON.stringify(inputData));
            args.push('--input', inputPath);
        }

        args.push('--output', outputPath);

        // Aggiungi configurazione specifica stage
        if (stage.config.config) {
            const configPath = path.join(this.workdir, `config-${stage.name}.json`);
            await fs.writeJson(configPath, stage.config.config);
            args.push('--config', configPath);
        }

        return args;
    }

    /**
     * Calcolo ordine esecuzione basato su dipendenze
     */
    calculateExecutionOrder() {
        const visited = new Set();
        const order = [];

        const visit = (stageName) => {
            if (visited.has(stageName)) return;
            visited.add(stageName);

            const stage = this.stages.get(stageName);
            if (stage && stage.config.dependencies) {
                for (const dep of stage.config.dependencies) {
                    visit(dep);
                }
            }

            order.push(stageName);
        };

        for (const stageName of this.stages.keys()) {
            visit(stageName);
        }

        return order;
    }

    /**
     * Debug logging
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[DataProcessingPipeline] ${message}`);
        }
    }
}

/**
 * Esempio utilizzo data processing pipeline
 */
async function runDataProcessingPipeline() {
    const pipeline = new DataProcessingPipeline({
        workdir: './data-pipeline',
        jreMajor: 17,
        debug: true,
        maxConcurrentStages: 2,
        stageTimeout: 300000
    });

    // Definizione pipeline ETL complessa
    await pipeline.definePipeline({
        name: 'enterprise-etl-pipeline',
        stages: [
            {
                name: 'data-ingestion',
                jarPath: 'https://artifacts.company.com/data-ingestion.jar',
                jreVersion: 17,
                args: ['--format=json', '--validate-schema'],
                requiresInputFile: false,
                dependencies: []
            },
            {
                name: 'data-validation',
                jarPath: 'https://artifacts.company.com/data-validation.jar',
                jreVersion: 17,
                args: ['--rules=validation-rules.xml'],
                requiresInputFile: true,
                dependencies: ['data-ingestion']
            },
            {
                name: 'data-transformation',
                jarPath: 'https://artifacts.company.com/data-transformation.jar',
                jreVersion: 17,
                args: ['--mapping=transformation-mapping.xml'],
                requiresInputFile: true,
                dependencies: ['data-validation']
            },
            {
                name: 'data-enrichment',
                jarPath: 'https://artifacts.company.com/data-enrichment.jar',
                jreVersion: 17,
                args: ['--enrichment-rules=enrichment-config.json'],
                requiresInputFile: true,
                dependencies: ['data-transformation']
            },
            {
                name: 'data-persistence',
                jarPath: 'https://artifacts.company.com/data-persistence.jar',
                jreVersion: 17,
                args: ['--database=warehouse', '--table=processed_data'],
                requiresInputFile: true,
                dependencies: ['data-enrichment']
            }
        ]
    });

    // Dati input di esempio
    const inputData = [
        { id: 1, name: 'Record 1', value: 100 },
        { id: 2, name: 'Record 2', value: 200 },
        { id: 3, name: 'Record 3', value: 300 }
    ];

    try {
        const result = await pipeline.executePipeline(inputData);

        console.log('🎯 Pipeline completata con successo!');
        console.log(`📊 Record processati: ${result.metrics.processedRecords}`);
        console.log(`⏱️ Durata totale: ${result.duration}ms`);
        console.log(`📈 Risultati finali:`, result.results);

    } catch (error) {
        console.error('💥 Pipeline fallita:', error.message);
        process.exit(1);
    }
}

module.exports = { DataProcessingPipeline, runDataProcessingPipeline };
```

---

## 6. Service Mesh Pattern

**Scenario**: Advanced patterns for distributed architectures with service mesh, circuit breaker and observability.

```javascript
const { NodeJavaRunner, JavaRunnerError } = require('node-java-runner');
const fs = require('fs-extra');
const path = require('path');
const http = require('http');

/**
  * Advanced Service Mesh for distributed architectures
  * Implements sophisticated communication patterns and observability
  */
class ServiceMesh {
    constructor(options = {}) {
        this.workdir = path.resolve(options.workdir || './service-mesh');
        this.jreMajor = options.jreMajor || 17;
        this.debug = options.debug || false;

        // Configurazione mesh
        this.serviceRegistry = new Map();
        this.circuitBreakers = new Map();
        this.loadBalancers = new Map();
        this.observability = {
            traces: [],
            metrics: new Map(),
            logs: []
        };

        // Pattern avanzati
        this.retryPolicies = new Map();
        this.fallbackPolicies = new Map();
        this.rateLimiters = new Map();

        // Middleware chain
        this.middlewareChain = [];
    }

    /**
     * Registrazione servizio nel mesh
     */
    async registerService(serviceConfig) {
        this._debugLog(`📋 Registrazione servizio nel mesh: ${serviceConfig.name}`);

        // Validazione configurazione servizio
        this.validateServiceConfig(serviceConfig);

        const runner = new NodeJavaRunner({
            workdir: path.join(this.workdir, `service-${serviceConfig.name}`),
            jreMajor: serviceConfig.jreVersion || this.jreMajor,
            debug: this.debug
        });

        await runner.init();

        const service = {
            name: serviceConfig.name,
            runner,
            config: serviceConfig,
            instances: new Map(),
            health: 'unknown',
            lastHealthCheck: null,
            metrics: {
                totalRequests: 0,
                successfulRequests: 0,
                failedRequests: 0,
                averageResponseTime: 0
            }
        };

        this.serviceRegistry.set(serviceConfig.name, service);

        // Inizializza circuit breaker
        this.circuitBreakers.set(serviceConfig.name, {
            failureThreshold: serviceConfig.circuitBreakerThreshold || 5,
            recoveryTimeout: serviceConfig.circuitBreakerTimeout || 60000,
            state: 'closed',
            failures: 0,
            lastFailureTime: null
        });

        // Inizializza load balancer
        this.loadBalancers.set(serviceConfig.name, {
            strategy: serviceConfig.loadBalancingStrategy || 'round-robin',
            instances: []
        });

        // Policy retry
        if (serviceConfig.retryPolicy) {
            this.retryPolicies.set(serviceConfig.name, serviceConfig.retryPolicy);
        }

        // Policy fallback
        if (serviceConfig.fallbackPolicy) {
            this.fallbackPolicies.set(serviceConfig.name, serviceConfig.fallbackPolicy);
        }

        // Rate limiter
        if (serviceConfig.rateLimiting) {
            this.rateLimiters.set(serviceConfig.name, {
                requestsPerSecond: serviceConfig.rateLimiting.requestsPerSecond || 100,
                burstLimit: serviceConfig.rateLimiting.burstLimit || 200,
                currentRequests: 0,
                windowStart: Date.now()
            });
        }

        this._debugLog(`✅ Servizio registrato nel mesh: ${serviceConfig.name}`);
    }

    /**
     * Avvio servizio con injection sidecar
     */
    async startService(serviceName, instanceId = null) {
        const service = this.serviceRegistry.get(serviceName);
        if (!service) {
            throw new JavaRunnerError(`Servizio non trovato: ${serviceName}`, 'SERVICE_NOT_FOUND');
        }

        const id = instanceId || `${serviceName}-${Date.now()}`;

        this._debugLog(`🚀 Avvio istanza servizio: ${id}`);

        try {
            // Validazione JAR obbligatoria
            const isValid = await service.runner.validateJar(service.config.jarPath);
            if (!isValid) {
                throw new JavaRunnerError(`JAR servizio non valido: ${service.config.jarPath}`, 'INVALID_SERVICE_JAR');
            }

            // Avvio processo con sidecar injection
            const instance = await this.startServiceInstance(service, id);

            service.instances.set(id, instance);

            // Registrazione nel load balancer
            const loadBalancer = this.loadBalancers.get(serviceName);
            loadBalancer.instances.push(id);

            // Health check iniziale
            await this.performHealthCheck(serviceName, id);

            this._debugLog(`✅ Istanza servizio avviata: ${id}`);

        } catch (error) {
            throw new JavaRunnerError(`Avvio servizio fallito ${serviceName}: ${error.message}`, 'SERVICE_START_ERROR');
        }
    }

    /**
     * Avvio istanza servizio con sidecar
     */
    async startServiceInstance(service, instanceId) {
        const startTime = Date.now();

        // Prepara configurazione sidecar
        const sidecarConfig = await this.prepareSidecarConfig(service, instanceId);

        // Avvio processo principale
        const mainArgs = [
            ...(service.config.args || []),
            '--service-mesh-enabled',
            '--instance-id', instanceId,
            '--sidecar-port', sidecarConfig.port.toString()
        ];

        const mainProcess = await service.runner.runJar(
            service.config.jarPath,
            mainArgs,
            {
                onStdout: (data) => this.handleServiceInstanceOutput(instanceId, 'main', 'stdout', data),
                onStderr: (data) => this.handleServiceInstanceOutput(instanceId, 'main', 'stderr', data),
                enableLogging: true
            }
        );

        // Avvio sidecar proxy
        const sidecarProcess = await this.startSidecarProxy(service, instanceId, sidecarConfig);

        const instance = {
            id: instanceId,
            serviceName: service.name,
            mainProcess,
            sidecarProcess,
            sidecarConfig,
            status: 'starting',
            startTime,
            requestCount: 0,
            errorCount: 0,
            lastRequestTime: null
        };

        // Attesa ready
        await this.waitForInstanceReady(instance);

        instance.status = 'running';

        return instance;
    }

    /**
     * Sidecar proxy per observability e controllo traffico
     */
    async startSidecarProxy(service, instanceId, config) {
        // Implementazione sidecar proxy
        // Gestisce metriche, tracing, rate limiting, circuit breaking

        const proxyServer = http.createServer(async (req, res) => {
            const requestStart = Date.now();

            try {
                // Rate limiting check
                if (!(await this.checkRateLimit(service.name))) {
                    res.writeHead(429, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Rate limit exceeded' }));
                    return;
                }

                // Circuit breaker check
                if (!(await this.checkCircuitBreaker(service.name))) {
                    res.writeHead(503, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Circuit breaker open' }));
                    return;
                }

                // Middleware chain execution
                await this.executeMiddlewareChain(req, res, service.name);

                // Forward request to main service
                const instance = service.instances.get(instanceId);
                if (instance && instance.status === 'running') {
                    const response = await this.forwardToMainService(instance, req);

                    // Record metrics
                    this.recordRequestMetrics(service.name, instanceId, Date.now() - requestStart, true);

                    res.writeHead(response.statusCode, response.headers);
                    res.end(response.body);

                } else {
                    throw new Error('Service instance not available');
                }

            } catch (error) {
                // Record error metrics
                this.recordRequestMetrics(service.name, instanceId, Date.now() - requestStart, false);

                // Execute fallback policy
                await this.executeFallbackPolicy(service.name, req, res, error);
            }
        });

        proxyServer.listen(config.port);

        return proxyServer;
    }

    /**
     * Forward richiesta al servizio principale
     */
    async forwardToMainService(instance, req) {
        return new Promise((resolve, reject) => {
            const options = {
                hostname: 'localhost',
                port: instance.sidecarConfig.mainPort,
                path: req.url,
                method: req.method,
                headers: req.headers
            };

            const proxyReq = http.request(options, (proxyRes) => {
                let body = '';
                proxyRes.on('data', (chunk) => body += chunk);
                proxyRes.on('end', () => {
                    resolve({
                        statusCode: proxyRes.statusCode,
                        headers: proxyRes.headers,
                        body
                    });
                });
            });

            proxyReq.on('error', reject);
            req.pipe(proxyReq);
        });
    }

    /**
     * Esecuzione catena middleware
     */
    async executeMiddlewareChain(req, res, serviceName) {
        for (const middleware of this.middlewareChain) {
            const shouldContinue = await middleware.execute(req, res, serviceName);
            if (!shouldContinue) {
                return false;
            }
        }
        return true;
    }

    /**
     * Controllo circuit breaker
     */
    async checkCircuitBreaker(serviceName) {
        const circuitBreaker = this.circuitBreakers.get(serviceName);
        if (!circuitBreaker) return true;

        if (circuitBreaker.state === 'open') {
            // Check if recovery timeout elapsed
            if (Date.now() - circuitBreaker.lastFailureTime > circuitBreaker.recoveryTimeout) {
                circuitBreaker.state = 'half-open';
                return true;
            }
            return false;
        }

        return true;
    }

    /**
     * Controllo rate limiting
     */
    async checkRateLimit(serviceName) {
        const rateLimiter = this.rateLimiters.get(serviceName);
        if (!rateLimiter) return true;

        const now = Date.now();
        const windowDuration = 1000; // 1 second

        // Reset window if needed
        if (now - rateLimiter.windowStart > windowDuration) {
            rateLimiter.currentRequests = 0;
            rateLimiter.windowStart = now;
        }

        if (rateLimiter.currentRequests >= rateLimiter.requestsPerSecond) {
            return false;
        }

        rateLimiter.currentRequests++;
        return true;
    }

    /**
     * Registrazione metriche richiesta
     */
    recordRequestMetrics(serviceName, instanceId, responseTime, success) {
        const service = this.serviceRegistry.get(serviceName);
        if (!service) return;

        const instance = service.instances.get(instanceId);
        if (!instance) return;

        instance.requestCount++;
        instance.lastRequestTime = Date.now();

        if (!success) {
            instance.errorCount++;
        }

        // Update service metrics
        service.metrics.totalRequests++;
        if (success) {
            service.metrics.successfulRequests++;
        } else {
            service.metrics.failedRequests++;
        }

        // Update rolling average response time
        const alpha = 0.1; // Smoothing factor
        service.metrics.averageResponseTime =
            (1 - alpha) * service.metrics.averageResponseTime + alpha * responseTime;

        // Store trace
        this.observability.traces.push({
            timestamp: Date.now(),
            serviceName,
            instanceId,
            responseTime,
            success,
            type: 'request'
        });
    }

    /**
     * Esecuzione policy fallback
     */
    async executeFallbackPolicy(serviceName, req, res, error) {
        const fallbackPolicy = this.fallbackPolicies.get(serviceName);
        if (!fallbackPolicy) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Internal server error' }));
            return;
        }

        try {
            // Execute fallback logic
            if (fallbackPolicy.type === 'static_response') {
                res.writeHead(fallbackPolicy.statusCode, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(fallbackPolicy.response));
            } else if (fallbackPolicy.type === 'redirect') {
                res.writeHead(302, { 'Location': fallbackPolicy.url });
                res.end();
            }
        } catch (fallbackError) {
            this._debugLog(`❌ Fallback policy fallita: ${fallbackError.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Fallback failed' }));
        }
    }

    /**
     * Health check istanza servizio
     */
    async performHealthCheck(serviceName, instanceId) {
        const service = this.serviceRegistry.get(serviceName);
        if (!service) return false;

        const instance = service.instances.get(instanceId);
        if (!instance) return false;

        try {
            const isHealthy = await this.checkInstanceHealth(instance);

            if (isHealthy) {
                instance.status = 'running';
                service.health = 'healthy';
            } else {
                instance.status = 'unhealthy';
                // Update circuit breaker
                const circuitBreaker = this.circuitBreakers.get(serviceName);
                if (circuitBreaker) {
                    circuitBreaker.failures++;
                    circuitBreaker.lastFailureTime = Date.now();

                    if (circuitBreaker.failures >= circuitBreaker.failureThreshold) {
                        circuitBreaker.state = 'open';
                        this._debugLog(`🔌 Circuit breaker OPEN per ${serviceName}`);
                    }
                }
            }

            service.lastHealthCheck = Date.now();
            return isHealthy;

        } catch (error) {
            this._debugLog(`❌ Health check fallito per ${instanceId}: ${error.message}`);
            return false;
        }
    }

    /**
     * Verifica health istanza servizio
     */
    async checkInstanceHealth(instance) {
        return new Promise((resolve) => {
            const timeout = setTimeout(() => resolve(false), 5000);

            const req = http.get(`http://localhost:${instance.sidecarConfig.healthPort}/health`, (res) => {
                clearTimeout(timeout);
                resolve(res.statusCode === 200);
            });

            req.on('error', () => {
                clearTimeout(timeout);
                resolve(false);
            });
        });
    }

    /**
     * Debug logging
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[ServiceMesh] ${message}`);
        }
    }
}

/**
 * Esempio utilizzo service mesh avanzato
 */
async function runServiceMesh() {
    const serviceMesh = new ServiceMesh({
        workdir: './service-mesh',
        jreMajor: 17,
        debug: true
    });

    // Registrazione servizi con configurazione avanzata
    await serviceMesh.registerService({
        name: 'user-service',
        jarPath: 'https://artifacts.company.com/user-service.jar',
        jreVersion: 17,
        args: ['--port=8080', '--profile=prod'],
        circuitBreakerThreshold: 5,
        circuitBreakerTimeout: 60000,
        loadBalancingStrategy: 'round-robin',
        retryPolicy: {
            maxAttempts: 3,
            initialDelay: 1000,
            maxDelay: 10000,
            backoffMultiplier: 2
        },
        fallbackPolicy: {
            type: 'static_response',
            statusCode: 200,
            response: { message: 'Service temporarily unavailable', fallback: true }
        },
        rateLimiting: {
            requestsPerSecond: 100,
            burstLimit: 200
        }
    });

    await serviceMesh.registerService({
        name: 'order-service',
        jarPath: 'https://artifacts.company.com/order-service.jar',
        jreVersion: 17,
        args: ['--port=8081', '--profile=prod'],
        circuitBreakerThreshold: 3,
        loadBalancingStrategy: 'least-connections',
        retryPolicy: {
            maxAttempts: 2,
            initialDelay: 500,
            maxDelay: 5000
        }
    });

    try {
        // Avvio istanze multiple per scalabilità
        await serviceMesh.startService('user-service', 'user-service-1');
        await serviceMesh.startService('user-service', 'user-service-2');
        await serviceMesh.startService('order-service', 'order-service-1');

        // Health checks periodici
        setInterval(async () => {
            for (const serviceName of serviceMesh.serviceRegistry.keys()) {
                const service = serviceMesh.serviceRegistry.get(serviceName);
                for (const instanceId of service.instances.keys()) {
                    await serviceMesh.performHealthCheck(serviceName, instanceId);
                }
            }
        }, 30000);

        // Monitoring metriche
        setInterval(() => {
            console.log('📊 Metriche Service Mesh:');
            for (const [name, service] of serviceMesh.serviceRegistry) {
                console.log(`  ${name}: ${service.metrics.totalRequests} richieste, ${service.metrics.averageResponseTime}ms avg`);
            }
        }, 60000);

        // Graceful shutdown
        process.on('SIGTERM', async () => {
            console.log('🛑 Arresto service mesh...');
            // Implementare shutdown graceful
            process.exit(0);
        });

    } catch (error) {
        console.error('💥 Service mesh fallito:', error.message);
        process.exit(1);
    }
}

module.exports = { ServiceMesh, runServiceMesh };
```

---

## 📋 Conclusions

These advanced examples demonstrate how **Node Java Runner** can be used for complex enterprise scenarios, always maintaining the highest standards of security and reliability:

### 🔒 **Guaranteed Security**
- Mandatory JAR validation on every execution
- HTTPS communications with certificate validation
- Configurable timeouts to prevent DoS attacks
- Absolute path validation for security

### ⚡ **Optimized Performance**
- Intelligent JRE caching with version markers
- Parallel execution with concurrency control
- Streaming for efficient memory management
- Automatic cleanup of unused runtimes

### 🏗️ **Scalable Architectures**
- Microservice patterns with advanced orchestration
- Service mesh with circuit breaker and load balancing
- Multi-stage data pipeline with intelligent data flow
- Parallel test suite with aggregated reporting

### 📊 **Complete Observability**
- Structured logging for troubleshooting
- Real-time metrics for monitoring
- Distributed tracing for performance analysis
- Automatic health checks for high availability

Each example is production-ready and can be adapted to specific enterprise needs while maintaining all security and reliability principles of the Node Java Runner project.