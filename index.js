/**
 * Node Java Runner - A Node.js module to run Java JAR files from URLs or local paths with enhanced features
 * @module node-java-runner
 */

const NodeJavaRunner = require('./lib/NodeJavaRunner');

/**
 * Main class for running Java JAR files
 */
class NodeJavaRunnerAPI {
    /**
     * Creates a new NodeJavaRunner instance
     * @param {Object} options - Configuration options
     * @param {string} options.workdir - Working directory for downloads and caching
     * @param {number} options.jreMajor - Major Java version to use (8, 11, 17, 21, etc.)
     * @param {string} options.javaPath - Custom path to Java binary (overrides auto-detection)
     * @param {boolean} options.debug - Enable debug logging
     * @returns {NodeJavaRunner} Configured NodeJavaRunner instance
     */
    static create(options = {}) {
        return new NodeJavaRunner(options);
    }

    /**
     * Runs a JAR file with specified arguments using default configuration
     * @param {string} jarPath - Path to JAR file (local or URL)
     * @param {string[]} args - Arguments to pass to JAR
     * @param {Object} options - Listener options
     * @param {Function} options.onStdout - Callback function for stdout data (data) => void
     * @param {Function} options.onStderr - Callback function for stderr data (data) => void
     * @param {boolean} options.enableLogging - Whether to capture logs in result (default: true)
     * @returns {Promise<Object>} Execution result with stdout, stderr, and exitCode
     */
    static async runJar(jarPath, args = [], options = {}) {
        const runner = new NodeJavaRunner();
        return runner.runJar(jarPath, args, options);
    }

    /**
     * Validates if a file is a valid JAR using default configuration
     * @param {string} jarPath - Path to JAR file
     * @returns {Promise<boolean>} True if valid JAR
     */
    static async validateJar(jarPath) {
        const runner = new NodeJavaRunner();
        return runner.validateJar(jarPath);
    }

    /**
     * Finds Java path in the system using default configuration
     * @returns {Promise<string|null>} Path to Java binary or null if not found
     */
    static async findJavaPath() {
        const runner = new NodeJavaRunner();
        return runner.findJavaPath();
    }

    /**
     * Checks Java version and returns version info using default configuration
     * @returns {Promise<Object>} Java version information
     */
    static async checkJavaVersion() {
        const runner = new NodeJavaRunner();
        return runner.checkJavaVersion();
    }
}

// Export the main class
module.exports = NodeJavaRunner;

// Export static API methods for convenience
module.exports.runJar = NodeJavaRunnerAPI.runJar;
module.exports.validateJar = NodeJavaRunnerAPI.validateJar;
module.exports.findJavaPath = NodeJavaRunnerAPI.findJavaPath;
module.exports.checkJavaVersion = NodeJavaRunnerAPI.checkJavaVersion;
module.exports.create = NodeJavaRunnerAPI.create;

// Export default instance for convenience
module.exports.default = new NodeJavaRunner();