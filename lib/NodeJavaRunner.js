/**
 * NodeJavaRunner - A Node.js module for running Java JAR files
 * @module node-java-runner
 */

const os = require('os');
const path = require('path');
const fs = require('fs-extra');
const {spawn} = require('child_process');
const https = require('https');
const {createWriteStream} = require('fs');
const {pipeline} = require('stream');
const {promisify} = require('util');
const zlib = require('zlib');
const tar = require('tar');

const streamPipeline = promisify(pipeline);

/**
 * Default configuration values
 */
const DEFAULT_JRE_MAJOR = 17;
const DEFAULT_WORKDIR = path.resolve(process.cwd(), 'runtime');

/**
 * Error class for Java-related errors
 */
class JavaRunnerError extends Error {
    constructor(message, code = 'JAVA_RUNNER_ERROR') {
        super(message);
        this.name = 'JavaRunnerError';
        this.code = code;
    }
}

/**
 * Main class for running Java JAR files
 */
class NodeJavaRunner {
    /**
     * Creates a new NodeJavaRunner instance
     * @param {Object} options - Configuration options
     * @param {string} options.workdir - Working directory for downloads and caching
     * @param {number} options.minimumVersion - Minor version acceptable if found by default in the system
     * @param {number} options.jreMajor - Major Java version to use (8, 11, 17, 21, etc.)
     * @param {string} options.javaPath - Custom path to Java binary (overrides auto-detection)
     * @param {boolean} options.debug - Enable debug logging
     */
    constructor(options = {}) {
        this.debug = options.debug || process.env.JAVA_RUNNER_DEBUG === 'true';
        this.workdir = options.workdir || process.env.JAVA_RUNNER_WORKDIR || DEFAULT_WORKDIR;
        this.minimumVersion = options.minimumVersion
        this.jreMajor = Math.max(this.minimumVersion || 0, DEFAULT_JRE_MAJOR)
    }

    async init(options = {}) {
        // Only set workdir and jreMajor if not already set in constructor
        if (!this.workdir || options.workdir) {
            this.workdir = options.workdir || process.env.JAVA_RUNNER_WORKDIR || DEFAULT_WORKDIR;
        }
        if (options.jreMajor) {
            this.jreMajor = options.jreMajor || parseInt(process.env.JAVA_RUNNER_JRE_MAJOR) || DEFAULT_JRE_MAJOR;
        }
        if (options.minimumVersion) {
            this.minimumVersion = options.minimumVersion
            this.jreMajor = Math.max(options.minimumVersion, this.jreMajor);
        }

        // Check existing Java installation
        const existingJava = options.javaPath || process.env.JAVA_HOME;
        if (existingJava) {
            try {
                this.javaPath = existingJava;
                const version = await this.checkJavaVersion();
                const majorVersion = parseInt(version.version.split('.')[0]);
                if (this.minimumVersion && majorVersion >= this.minimumVersion) {
                    return this;
                } else if (majorVersion === this.jreMajor) {
                    return this;
                }
            } catch (error) {
                this._debugLog(`Existing Java check failed: ${error.message}`);
            }
        }

        // Download and install required JRE version
        const jreDir = await this._ensureJre(this.jreMajor, this.workdir);
        this.javaPath = this._findJavaBinary(jreDir);
        return this;
    }

    /**
     * Detects the current platform and architecture
     * @private
     * @returns {Object} Platform information
     */
    _detectPlatform() {
        const platform = os.platform();
        const arch = os.arch();

        let vendorOs;
        if (platform === 'win32') vendorOs = 'windows';
        else if (platform === 'darwin') vendorOs = 'mac';
        else if (platform === 'linux') vendorOs = 'linux';
        else throw new JavaRunnerError(`Unsupported platform: ${platform}`, 'UNSUPPORTED_PLATFORM');

        let vendorArch;
        if (arch === 'x64') vendorArch = 'x64';
        else if (arch === 'arm64') vendorArch = 'aarch64';
        else if (arch === 'arm') vendorArch = 'arm';
        else throw new JavaRunnerError(`Unsupported architecture: ${arch}`, 'UNSUPPORTED_ARCH');

        return {vendorOs, vendorArch, isWindows: platform === 'win32'};
    }

    /**
     * Generates Temurin API URL for JRE download
     * @private
     * @param {number} jreMajor - Java major version
     * @param {string} vendorOs - Operating system
     * @param {string} vendorArch - Architecture
     * @returns {string} API URL
     */
    _temurinApiUrl(jreMajor, vendorOs, vendorArch) {
        return `https://api.adoptium.net/v3/assets/latest/${jreMajor}/hotspot?architecture=${vendorArch}&heap_size=normal&image_type=jre&jvm_impl=hotspot&os=${vendorOs}&page=0&page_size=1&project=jdk&sort_method=default&sort_order=desc&vendor=eclipse`;
    }

    /**
     * Returns list of available Java versions from Temurin API
     * @private
     * @returns {Promise<Object[]>} List of available Java versions with their details
     */
    async _getTemurinVersions() {
        const url = 'https://api.adoptium.net/v3/info/available_releases';
        return this._httpsGetJson(url);
    }

    /**
     * Returns list of available Java versions
     * @returns {Promise<number[]>} List of available major Java versions
     */
    async getAvailableJavaVersions() {
        try {
            const info = await this._getTemurinVersions();
            return info.available_releases || [];
        } catch (error) {
            throw new JavaRunnerError(`Failed to fetch available Java versions: ${error.message}`, 'VERSION_FETCH_ERROR');
        }
    }


    /**
     * Makes an HTTPS GET request and returns JSON
     * @private
     * @param {string} url - URL to request
     * @returns {Promise<Object>} Parsed JSON response
     */
    async _httpsGetJson(url) {
        return new Promise((resolve, reject) => {
            https.get(url, (res) => {
                if (res.statusCode !== 200) {
                    reject(new JavaRunnerError(`HTTP ${res.statusCode} for ${url}`, 'HTTP_ERROR'));
                    res.resume();
                    return;
                }
                let data = '';
                res.setEncoding('utf8');
                res.on('data', (chunk) => (data += chunk));
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(new JavaRunnerError(`Failed to parse JSON from ${url}: ${e.message}`, 'JSON_PARSE_ERROR'));
                    }
                });
            }).on('error', (err) => reject(new JavaRunnerError(`Network error for ${url}: ${err.message}`, 'NETWORK_ERROR')));
        });
    }

    /**
     * Downloads a file from URL to destination path
     * @private
     * @param {string} url - Source URL
     * @param {string} destPath - Destination file path
     * @returns {Promise<string>} Destination path
     */
    async _downloadFile(url, destPath) {
        await fs.ensureDir(path.dirname(destPath));
        return new Promise((resolve, reject) => {
            const handleResponse = (res) => {
                // Handle redirects (status codes 301, 302, 303, 307, 308)
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                    this._debugLog(`Following redirect to: ${res.headers.location}`);
                    https.get(res.headers.location, handleResponse)
                        .on('error', (err) => reject(new JavaRunnerError(
                            `Download error for ${url}: ${err.message}`,
                            'DOWNLOAD_ERROR'
                        )));
                    return;
                }

                if (res.statusCode !== 200) {
                    reject(new JavaRunnerError(
                        `Download failed: HTTP ${res.statusCode} for ${url}`,
                        'DOWNLOAD_ERROR'
                    ));
                    res.resume();
                    return;
                }

                const totalSize = parseInt(res.headers['content-length'], 10);
                let downloadedSize = 0;
                let lastLogTime = Date.now();
                let lastPercentage = 0;

                const out = createWriteStream(destPath);

                res.on('data', (chunk) => {
                    downloadedSize += chunk.length;

                    // Update progress every 1 second or when percentage changes significantly
                    const now = Date.now();
                    const percentage = totalSize ? Math.round((downloadedSize / totalSize) * 100) : 0;

                    if (now - lastLogTime >= 1000 || percentage - lastPercentage >= 5) {
                        const downloaded = (downloadedSize / 1024 / 1024).toFixed(2);
                        const total = totalSize ? (totalSize / 1024 / 1024).toFixed(2) : 'unknown';
                        this._debugLog(`Download progress: ${downloaded}MB / ${total}MB (${percentage}%)`);
                        lastLogTime = now;
                        lastPercentage = percentage;
                    }
                });

                res.pipe(out);

                out.on('finish', () => {
                    const finalSize = (downloadedSize / 1024 / 1024).toFixed(2);
                    this._debugLog(`Download completed: ${finalSize}MB total`);
                    out.close(() => resolve(destPath));
                });

                out.on('error', reject);
            };

            https.get(url, handleResponse)
                .on('error', (err) => reject(new JavaRunnerError(
                    `Download error for ${url}: ${err.message}`,
                    'DOWNLOAD_ERROR'
                )));
        });
    }

    /**
     * Extracts archive file to destination directory using JSZip for ZIP files
     * @private
     * @param {string} archivePath - Path to archive file
     * @param {string} destDir - Destination directory
     * @param {boolean} isWindows - Whether running on Windows (kept for compatibility)
     * @returns {Promise<void>}
     */
    async _extractArchive(archivePath, destDir, isWindows) {
        await fs.ensureDir(destDir);

        if (archivePath.endsWith('.zip')) {
            await this._extractZipArchive(archivePath, destDir);
        } else if (archivePath.endsWith('.tar.gz')) {
            // Keep existing TAR.GZ logic unchanged
            await streamPipeline(
                fs.createReadStream(archivePath),
                zlib.createGunzip(),
                tar.x({C: destDir})
            );
        } else {
            throw new JavaRunnerError(`Unknown archive format: ${archivePath}`, 'UNKNOWN_ARCHIVE_FORMAT');
        }
    }

    /**
     * Extracts ZIP archive using JSZip with advanced error handling and directory support
     * @private
     * @param {string} archivePath - Path to ZIP archive file
     * @param {string} destDir - Destination directory
     * @returns {Promise<void>}
     */
    async _extractZipArchive(archivePath, destDir) {
        try {
            // Validate archive exists and is readable
            if (!(await fs.pathExists(archivePath))) {
                throw new JavaRunnerError(`Archive file not found: ${archivePath}`, 'ARCHIVE_NOT_FOUND');
            }

            const stats = await fs.stat(archivePath);
            if (!stats.isFile()) {
                throw new JavaRunnerError(`Path is not a file: ${archivePath}`, 'NOT_A_FILE');
            }

            if (stats.size === 0) {
                throw new JavaRunnerError(`Archive file is empty: ${archivePath}`, 'EMPTY_ARCHIVE');
            }

            // Pre-read to ensure file is readable (keeps compatibility with tests expecting read errors)
            try {
                await fs.readFile(archivePath);
            } catch (err) {
                throw new JavaRunnerError(`Failed to read archive file: ${err.message}`, 'ARCHIVE_READ_ERROR');
            }

            await fs.ensureDir(destDir);

            // Use platform-native tools for ZIP extraction first
            const platform = os.platform();

            try {
                if (platform === 'win32') {
                    // Use PowerShell's Expand-Archive
                    const pwsh = 'powershell.exe';
                    // Escape single quotes for PowerShell string literals
                    const esc = (p) => String(p).replace(/'/g, "''");
                    const cmd = `Expand-Archive -Path '${esc(archivePath)}' -DestinationPath '${esc(destDir)}' -Force`;
                    await new Promise((resolve, reject) => {
                        const child = spawn(pwsh, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd], {stdio: 'pipe'});
                        let stderr = '';
                        child.stderr.on('data', (d) => (stderr += d.toString()));
                        child.on('exit', (code) => {
                            if (code === 0) return resolve();
                            const s = stderr || '';
                            if (/FileFormatException/i.test(s) || /is not a valid (Zip|ZIP)/i.test(s)) {
                                reject(new JavaRunnerError(`Invalid ZIP archive format: ${s.trim()}`, 'INVALID_ZIP_FORMAT'));
                                return;
                            }
                            reject(new JavaRunnerError(`Expand-Archive failed with code ${code}: ${s || 'Unknown error'}`, 'ZIP_EXTRACTION_ERROR'));
                        });
                        child.on('error', (err) => {
                            if (err && err.code === 'ENOENT') {
                                reject(new JavaRunnerError('PowerShell not found to extract ZIP. Ensure PowerShell is available.', 'UNZIP_NOT_FOUND'));
                            } else {
                                reject(new JavaRunnerError(`Failed to run PowerShell: ${err.message}`, 'ZIP_EXTRACTION_ERROR'));
                            }
                        });
                    });
                } else {
                    // Try unzip first
                    try {
                        await this._execCommand('unzip', ['-o', archivePath, '-d', destDir]);
                    } catch (e1) {
                        // On macOS, "ditto" is commonly available and can unzip
                        if (platform === 'darwin') {
                            try {
                                await this._execCommand('ditto', ['-x', '-k', archivePath, destDir]);
                            } catch (e2) {
                                // If unzip is missing and ditto also failed to start, fallback to library
                                if (e1 && e1.code === 'ENOENT') {
                                    await this._fallbackExtractZipWithLib(archivePath, destDir);
                                    this._debugLog(`Successfully extracted ZIP archive to ${destDir}`);
                                    return;
                                }
                                // Prefer surfacing first error if unzip exists but failed; otherwise combine
                                const msg = e1?.code === 'ENOENT' ? `${e2.message} | ${e1.message}` : e1.message;
                                throw new JavaRunnerError(`ZIP extraction failed: ${msg}`, 'ZIP_EXTRACTION_ERROR');
                            }
                        } else {
                            // Likely Linux without unzip
                            if (e1 && e1.code === 'ENOENT') {
                                await this._fallbackExtractZipWithLib(archivePath, destDir);
                                this._debugLog(`Successfully extracted ZIP archive to ${destDir}`);
                                return;
                            }
                            throw new JavaRunnerError(`ZIP extraction failed: ${e1.message}`, 'ZIP_EXTRACTION_ERROR');
                        }
                    }
                }
            } catch (nativeErr) {
                // If native path is unavailable, fallback to library
                if (nativeErr instanceof JavaRunnerError && nativeErr.code === 'UNZIP_NOT_FOUND') {
                    await this._fallbackExtractZipWithLib(archivePath, destDir);
                } else {
                    throw nativeErr;
                }
            }

            this._debugLog(`Successfully extracted ZIP archive to ${destDir}`);
        } catch (error) {
            if (error instanceof JavaRunnerError) {
                throw error;
            }
            throw new JavaRunnerError(`ZIP extraction failed: ${error.message}`, 'ZIP_EXTRACTION_ERROR');
        }
    }

    /**
     * Ensures JRE is available, downloading if necessary
     * @private
     * @param {number} jreMajor - Java major version
     * @param {string} workdir - Working directory
     * @returns {Promise<string>} Path to JRE directory
     */
    async _ensureJre(jreMajor, workdir) {
        const {vendorOs, vendorArch, isWindows} = this._detectPlatform();
        const cacheDir = path.join(workdir, `jre-${jreMajor}-${vendorOs}-${vendorArch}`);
        const marker = path.join(cacheDir, '.ready');

        if (await fs.pathExists(marker)) {
            this._debugLog(`Using cached JRE at ${cacheDir}`);
            return this._findBinSubDirectory(cacheDir);
        }

        const apiUrl = this._temurinApiUrl(jreMajor, vendorOs, vendorArch);
        this._debugLog(`Fetching JRE info from ${apiUrl}`);
        const assets = await this._httpsGetJson(apiUrl);

        if (!Array.isArray(assets) || assets.length === 0) {
            throw new JavaRunnerError(`No JRE assets found for Java ${jreMajor} on ${vendorOs} ${vendorArch}`, 'JRE_NOT_FOUND');
        }
        const asset = assets[0];
        const bin = asset?.binary;
        if (!bin?.package?.link) {
            throw new JavaRunnerError('Invalid JRE asset response (no download link)', 'INVALID_JRE_RESPONSE');
        }

        const downloadUrl = bin.package.link;
        const fileName = path.basename(downloadUrl.split('?')[0]);
        const downloadsDir = path.join(workdir, 'downloads');
        const archivePath = path.join(downloadsDir, fileName);

        this._debugLog(`Downloading JRE from ${downloadUrl}`);
        await this._downloadFile(downloadUrl, archivePath);

        this._debugLog('Extracting JRE...');
        await this._extractArchive(archivePath, cacheDir, isWindows);

        await fs.writeFile(marker, 'ok');
        return this._findBinSubDirectory(cacheDir);
    }

    /**
     * Recursively searches for a 'bin' subdirectory within the given directory.
     * If found, returns the path to the 'bin' subdirectory; otherwise, returns null.
     *
     * @param {string} cacheDir - The root directory to start the search.
     * @return {string|null} The path to the 'bin' subdirectory if found, or null if not found.
     * @throws {JavaRunnerError} Throws if the provided directory does not exist.
     */
    _findBinSubDirectory(cacheDir) {
        // Check if path exists
        if (!fs.pathExistsSync(cacheDir)) {
            throw new JavaRunnerError(`Directory not found: ${cacheDir}`, 'DIRECTORY_NOT_FOUND');
        }

        // Check immediate bin directory first
        let binPath = path.join(cacheDir, 'bin');
        if (fs.pathExistsSync(binPath)) {
            return path.dirname(binPath);
        }

        // Get directory contents
        const entries = fs.readdirSync(cacheDir);

        // Recursively search subdirectories
        for (const entry of entries) {
            const fullPath = path.join(cacheDir, entry);

            try {
                if (fs.statSync(fullPath).isDirectory()) {
                    // Recursive call to search in subdirectory
                    const result = this._findBinSubDirectory(fullPath);
                    if (result) {
                        return result;
                    }
                }
            } catch (err) {
                this._debugLog(`Error accessing ${fullPath}: ${err.message}`);
                continue; // Skip problematic entries
            }
        }

        // Return null if bin directory not found
        return null;
    }

    /**
     * Finds Java binary in JRE directory
     * @private
     * @param {string} jreDir - JRE directory path
     * @returns {string} Path to Java binary
     */
    _findJavaBinary(jreDir) {
        const entries = fs.readdirSync(jreDir);
        let root = jreDir;
        if (entries.length === 1) {
            const maybeRoot = path.join(jreDir, entries[0]);
            if (fs.statSync(maybeRoot).isDirectory()) {
                root = maybeRoot;
            }
        }
        const javaPath = path.join(root, 'bin', os.platform() === 'win32' ? 'java.exe' : 'java');
        if (!fs.existsSync(javaPath)) {
            throw new JavaRunnerError(`Java binary not found at ${javaPath}`, 'JAVA_BINARY_NOT_FOUND');
        }
        return root;
    }

    /**
     * Ensures JAR file is available locally
     * @private
     * @param {string} jarPath - Local JAR path or URL
     * @param {string} workdir - Working directory
     * @returns {Promise<string>} Local JAR file path
     */
    async _ensureJar(jarPath, workdir) {
        // Check if it's already a local path
        if (fs.existsSync(jarPath) && !jarPath.match(/^https?:\/\//)) {
            return path.resolve(jarPath);
        }

        // Handle URL downloads
        if (jarPath.match(/^https?:\/\//)) {
            // Aggiungere validazione URL più robusta
            if (!jarPath.match(/^https:\/\/.+/)) {
                throw new JavaRunnerError(`Invalid HTTPS URL: ${jarPath}`, 'INVALID_HTTPS_URL');
            }

            const jarDir = path.join(workdir, 'jar');
            const localJarPath = path.join(jarDir, path.basename(jarPath.split('?')[0]) || 'app.jar');
            if (!(await fs.pathExists(localJarPath))) {
                this._debugLog(`Downloading JAR from ${jarPath}`);
                await this._downloadFile(jarPath, localJarPath);
            }
            return localJarPath;
        }

        throw new JavaRunnerError(`JAR file not found: ${jarPath}`, 'JAR_NOT_FOUND');
    }

    /**
     * Debug logging helper
     * @private
     * @param {string} message - Message to log
     */
    _debugLog(message) {
        if (this.debug) {
            console.log(`[NodeJavaRunner] ${message}`);
        }
    }

    /**
     * Validates if a file is a valid JAR
     * @param {string} jarPath - Path to JAR file
     * @returns {Promise<boolean>} True if valid JAR
     */
    async validateJar(jarPath) {
        try {
            const resolvedPath = path.resolve(jarPath);
            if (!(await fs.pathExists(resolvedPath))) {
                throw new JavaRunnerError(`JAR file not found: ${jarPath}`, 'JAR_NOT_FOUND');
            }

            const stats = await fs.stat(resolvedPath);
            if (!stats.isFile()) {
                throw new JavaRunnerError(`Path is not a file: ${jarPath}`, 'NOT_A_FILE');
            }

            // Check file extension
            if (!resolvedPath.toLowerCase().endsWith('.jar')) {
                throw new JavaRunnerError(`File is not a JAR: ${jarPath}`, 'INVALID_JAR_EXTENSION');
            }

            // Check JAR magic bytes (PK header)
            const fd = await fs.open(resolvedPath, 'r');
            const buffer = Buffer.alloc(4);
            await fs.read(fd, buffer, 0, 4, 0);
            await fs.close(fd);

            const isZip = buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04;
            if (!isZip) {
                throw new JavaRunnerError(`File is not a valid JAR/ZIP: ${jarPath}`, 'INVALID_JAR_FORMAT');
            }

            return true;
        } catch (error) {
            if (error instanceof JavaRunnerError) {
                throw error;
            }
            throw new JavaRunnerError(`JAR validation failed: ${error.message}`, 'JAR_VALIDATION_ERROR');
        }
    }

    /**
     * Finds Java path in the system
     * @returns {Promise<string|null>} Path to Java binary or null if not found
     */
    async findJavaPath() {
        // Check custom Java path first
        if (this.javaPath) {
            const customPath = os.platform() === 'win32' ?
                path.join(this.javaPath, 'bin', 'java.exe') :
                path.join(this.javaPath, 'bin', 'java');
            if (await fs.pathExists(customPath)) {
                return customPath;
            }
        }

        // Check JAVA_HOME environment variable
        const javaHome = process.env.JAVA_HOME;
        if (javaHome) {
            const javaHomePath = os.platform() === 'win32' ?
                path.join(javaHome, 'bin', 'java.exe') :
                path.join(javaHome, 'bin', 'java');
            if (await fs.pathExists(javaHomePath)) {
                return javaHomePath;
            }
        }

        // Check PATH environment variable
        const pathEnv = process.env.PATH || '';
        const paths = pathEnv.split(path.delimiter);

        for (const p of paths) {
            const javaPath = os.platform() === 'win32' ?
                path.join(p, 'java.exe') :
                path.join(p, 'java');
            if (await fs.pathExists(javaPath)) {
                return javaPath;
            }
        }

        // Try 'which' or 'where' command as fallback
        try {
            const cmd = os.platform() === 'win32' ? 'where' : 'which';
            const javaPath = await this._execCommand(cmd, ['java']);
            if (javaPath.trim()) {
                return javaPath.trim();
            }
        } catch (error) {
            // Command failed, continue
        }

        return null;
    }

    /**
     * Executes a system command
     * @private
     * @param {string} command - Command to execute
     * @param {string[]} args - Command arguments
     * @returns {Promise<string>} Command output
     */
    async _execCommand(command, args = []) {
        return new Promise((resolve, reject) => {
            const child = spawn(command, args, {stdio: 'pipe'});
            let stdout = '';
            let stderr = '';

            child.stdout.on('data', (data) => (stdout += data.toString()));
            child.stderr.on('data', (data) => (stderr += data.toString()));

            child.on('exit', (code) => {
                if (code === 0) {
                    resolve(stdout + stderr);
                } else {
                    reject(new JavaRunnerError(`Command failed: ${command} ${args.join(' ')}`, 'COMMAND_ERROR'));
                }
            });

            child.on('error', (err) => {
                // Preserve ENOENT to allow callers to detect missing commands
                if (err && err.code === 'ENOENT') return reject(err);
                reject(err);
            });
        });
    }

    /**
     * Fallback ZIP extraction using extract-zip library when native tools are unavailable
     * @private
     * @param {string} archivePath
     * @param {string} destDir
     */
    async _fallbackExtractZipWithLib(archivePath, destDir) {
        let extract;
        try {
            extract = require('extract-zip');
        } catch (e) {
            throw new JavaRunnerError('ZIP extraction library not installed. Please install "extract-zip".', 'UNZIP_NOT_FOUND');
        }
        try {
            await extract(archivePath, {dir: destDir});
        } catch (err) {
            const msg = String((err && err.message) || err || 'Unknown error');
            if (/end of central directory/i.test(msg) || /invalid signature/i.test(msg) || /not a zip/i.test(msg) || /central directory/i.test(msg)) {
                throw new JavaRunnerError(`Invalid ZIP archive format: ${msg}`, 'INVALID_ZIP_FORMAT');
            }
            throw new JavaRunnerError(`ZIP extraction failed: ${msg}`, 'ZIP_EXTRACTION_ERROR');
        }
    }

    /**
     * Checks Java version and returns version info
     * @returns {Promise<Object>} Java version information
     */
    async checkJavaVersion() {
        const javaPath = await this.findJavaPath();
        if (!javaPath) {
            throw new JavaRunnerError('Java not found in system', 'JAVA_NOT_FOUND');
        }

        try {
            const output = await this._execCommand(javaPath, ['-version']);
            const versionMatch = output.match(/version "([^"]+)"/);
            const version = versionMatch ? versionMatch[1] : 'unknown';

            return {
                path: javaPath,
                version: version,
                available: true
            };
        } catch (error) {
            throw new JavaRunnerError(`Failed to check Java version: ${error.message}`, 'JAVA_VERSION_CHECK_ERROR');
        }
    }

    /**
     * Runs a JAR file with specified arguments
     * @param {string} jarPath - Path to JAR file (local or URL)
     * @param {string[]} args - Arguments to pass to JAR
     * @param {Object} options - Listener options
     * @param {Function} options.onStdout - Callback function for stdout data (data) => void
     * @param {Function} options.onStderr - Callback function for stderr data (data) => void
     * @param {boolean} options.enableLogging - Whether to capture logs in result (default: true)
     * @returns {Promise<Object>} Execution result with stdout, stderr, and exitCode
     */
    async runJar(jarPath, args = [], options = {}) {
        try {
            // Ensure local JAR path
            const localJarPath = await this._ensureJar(jarPath, this.workdir);
            // Validate JAR first
            await this.validateJar(localJarPath);

            // Find Java binary
            let javaBin = await this.findJavaPath();
            if (!javaBin) {
                // Download JRE if not available
                this._debugLog('Java not found, downloading JRE...');
                const jreDir = await this._ensureJre(this.jreMajor, this.workdir);
                javaBin = this._findJavaBinary(jreDir);
            }


            this._debugLog(`Running JAR: ${localJarPath} with Java: ${javaBin}`);

            return new Promise((resolve, reject) => {
                const child = spawn(javaBin, ['-jar', localJarPath, ...args], {
                    stdio: ['pipe', 'pipe', 'pipe'],
                    env: process.env,
                });

                let stdout = '';
                let stderr = '';

                // Set up stdout listener
                child.stdout.on('data', (data) => {
                    const dataStr = data.toString();
                    if (options.onStdout && typeof options.onStdout === 'function') {
                        options.onStdout(dataStr);
                    }
                    if (options.enableLogging !== false) {
                        stdout += dataStr;
                    }
                });

                // Set up stderr listener (main focus for JAR logging)
                child.stderr.on('data', (data) => {
                    const dataStr = data.toString();
                    if (options.onStderr && typeof options.onStderr === 'function') {
                        options.onStderr(dataStr);
                    }
                    if (options.enableLogging !== false) {
                        stderr += dataStr;
                    }
                });

                child.on('exit', (exitCode) => {
                    resolve({
                        stdout: stdout,
                        stderr: stderr,
                        exitCode: exitCode
                    });
                });

                child.on('error', (error) => {
                    reject(new JavaRunnerError(`Failed to start JAR process: ${error.message}`, 'PROCESS_START_ERROR'));
                });
            });

        } catch (error) {
            if (error instanceof JavaRunnerError) {
                throw error;
            }
            throw new JavaRunnerError(`JAR execution failed: ${error.message}`, 'JAR_EXECUTION_ERROR');
        }
    }
}

// Export the class as ES module
module.exports = NodeJavaRunner;

// Export a default instance for convenience
module.exports.default = new NodeJavaRunner();