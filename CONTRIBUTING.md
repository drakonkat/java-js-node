# Contributing to Node Java Runner

Welcome! We're excited about your interest in contributing to **Node Java Runner**, a sophisticated Node.js-Java bridge that automatically runs JAR files while managing the Java runtime. Your contribution is valuable for maintaining and improving this critical tool for the JavaScript-Java ecosystem.

## 🌟 Introduction

Node Java Runner is a **system-critical** component that serves as a bridge between Node.js and Java ecosystems. Every contribution must maintain the highest standards of **security**, **reliability**, and **performance** to ensure the bridge functions correctly without compromising the systems that use it.

### Why your contributions are important

- **Security**: The project downloads critical components (JAR and JRE) from the internet
- **Reliability**: Used in production environments and CI/CD pipelines
- **Performance**: Handles ~100MB downloads and Java child processes
- **Compatibility**: Supports multiple Java versions (8, 11, 17, 21) across different platforms

## 📋 How to Contribute

Contributing is simple and rewarding! Follow these steps to get started:

### 1. Set up your environment

Before you begin, make sure you have:
- **Node.js**: >= 14.0.0 (as specified in `package.json`)
- **Git**: For version control
- **Java**: JDK/JRE for local testing (recommended)

### 2. Fork and Clone

```bash
# Fork the repository on GitHub
# Clone your fork
git clone https://github.com/YOUR_USERNAME/node-java-runner.git
cd node-java-runner

# Add the original repository as remote
git remote add upstream https://github.com/ORIGINAL_REPO/node-java-runner.git
```

### 3. Install dependencies

```bash
npm install
```

### 4. Create a branch for your feature

```bash
git checkout -b feature/descriptive-feature-name
# or for bug fixes
git checkout -b bugfix/bug-description
```

### 5. Implement your changes

Always remember to follow the project's [development rules](#-coding-standards).

### 6. Test your changes

```bash
# Run all tests
npm test

# Run a specific test
npm run test-file

# Check code coverage (must be >= 90%)
npm test -- --coverage
```

### 7. Commit and Push

```bash
# Make sure the code is properly formatted
git add .
git commit -m "feat: meaningful description of changes"

# Follow conventional commits for clear commit messages
git push origin feature/descriptive-feature-name
```

### 8. Create a Pull Request

Go to GitHub and create a Pull Request from your branch to the main repository. Make sure to:

- **Clearly describe** the changes made
- **Reference related issues** (if any)
- **Include tests** for new features
- **Update documentation** if necessary

## 💻 Local Development

### Development environment setup

1. **Clone the repository** (see above)
2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up test environment**:
   ```bash
   # Create directories for testing
   mkdir -p test/runtime
   mkdir -p logs
   ```

4. **Verify installation**:
   ```bash
   node test.js
   ```

### Project structure

```
node-java-runner/
├── lib/                    # Main code
│   └── NodeJavaRunner.js  # Main runner class
├── test/                  # JAR files for testing
├── scripts/               # Utility scripts
├── logs/                  # System logs
├── index.js              # Entry point
├── package.json          # Project configuration
└── README.md             # Main documentation
```

### Useful scripts

```bash
# Quick test
npm run test-file

# Cleanup runtime (removes old JREs)
npm run cleanup-runtime

# Cleanup dry-run (shows what would be removed)
npm run cleanup-runtime-dry
```

## 🔒 Coding Standards

The project follows strict rules to ensure **security**, **performance**, and **maintainability**. Every contribution must respect these guidelines:

### 1. Mandatory Security

#### JAR Validation
**Always** validate JARs before execution:
```javascript
// ✅ CORRECT
const isValid = await runner.validateJar(jarPath);
if (!isValid) {
    throw new Error('Unsafe or corrupted JAR');
}
await runner.runJar(jarPath, args);

// ❌ WRONG
await runner.runJar(jarPath, args); // No validation
```

#### HTTPS Communications
All communications must use HTTPS with SSL validation:
```javascript
// ✅ CORRECT
const requestOptions = {
    rejectUnauthorized: true,
    timeout: 30000
};
```

#### Download Timeout
Implement timeout to prevent DoS attacks:
```javascript
// ✅ CORRECT
const DOWNLOAD_TIMEOUT = 30000;
setTimeout(() => {
    reject(new JavaRunnerError('Download timeout', 'DOWNLOAD_TIMEOUT'));
}, DOWNLOAD_TIMEOUT);
```

### 2. Optimal Performance

#### Intelligent JRE Caching
Use markers to avoid unnecessary re-downloads:
```javascript
// ✅ CORRECT
const marker = path.join(cacheDir, '.ready');
if (await fs.pathExists(marker)) {
    return cachedJreDir;
}
```

#### Efficient Memory Management
Use streaming for I/O intensive operations:
```javascript
// ✅ CORRECT
res.pipe(out); // Streaming instead of full buffer
```

### 3. Code Quality

#### Mandatory ES6+ Standard
```javascript
// ✅ CORRECT - Modern ES6+
const _downloadFile = async (url, destPath) => {
    try {
        await fs.ensureDir(path.dirname(destPath));
        return await pipeline(res, out);
    } catch (error) {
        throw new JavaRunnerError(`Download failed: ${error.message}`);
    }
};
```

#### Specific Error Handling
```javascript
// ✅ CORRECT - Typed errors
throw new JavaRunnerError('JRE not found', 'JRE_NOT_FOUND');

// ❌ WRONG - Generic errors
throw new Error('Something went wrong');
```

#### Complete JSDoc Documentation
Every public method must have detailed JSDoc:
```javascript
/**
 * Validates if a file is a valid JAR
 * @param {string} jarPath - Path to JAR file (local or URL)
 * @returns {Promise<boolean>} True if valid JAR
 * @throws {JavaRunnerError} If validation fails
 * @example
 * const isValid = await runner.validateJar('./app.jar');
 */
async validateJar(jarPath) {
    // Implementation
}
```

## 🧪 Testing

### Minimum 90% Coverage

The project requires >= 90% test coverage to ensure reliability:

```bash
# Check coverage
npm test -- --coverage

# Required thresholds
coverageThreshold: {
    global: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90
    }
}
```

### Types of Tests

#### 1. Java-Node.js Integration Tests
```javascript
test('JAR execution with real Java process', async () => {
    const runner = createRunner();
    await runner.init();

    const result = await runner.runJar(testJarPath, ['--test']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('Hello World');
});
```

#### 2. Security Tests
```javascript
test('HTTPS validation prevents MITM', async () => {
    const runner = createRunner();
    await expect(runner._downloadFile('http://malicious-site.com/jre.zip'))
        .rejects.toThrow('Invalid HTTPS URL');
});
```

#### 3. Cross-platform Tests
```javascript
describe('Platform-specific behavior', () => {
    test('Windows path handling', () => {
        if (process.platform === 'win32') {
            // Windows-specific tests
        }
    });
});
```

### Writing Effective Tests

1. **Test real use cases**: Simulate production scenarios
2. **Include edge cases**: Corrupted files, network timeouts, insufficient permissions
3. **Security tests**: Verify JAR validation and HTTPS
4. **Performance tests**: Monitor memory and execution speed

## 🚀 Pull Request

### Before submitting a PR

- [ ] **All tests pass** (`npm test`)
- [ ] **Coverage >= 90%** (check with `--coverage`)
- [ ] **Coding standards respected** (security, performance, ES6+)
- [ ] **Documentation updated** (JSDoc, README if necessary)
- [ ] **Breaking changes documented** (if present)
- [ ] **Tests for new features** (if added)

### PR Template

```
## Description
[Clear and concise description of changes]

## Type of change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Performance improvement
- [ ] Documentation update

## Tests performed
- [ ] Unit tests
- [ ] Integration tests
- [ ] Security tests
- [ ] Cross-platform tests

## Related issues
[Link to GitHub issues if present]

## Checklist
- [ ] I respected security rules
- [ ] I maintained test coverage >= 90%
- [ ] I updated documentation
- [ ] I tested on at least one platform
```

## 🐛 Bug Reporting

Found a bug? Help us reproduce and fix it!

### Before reporting

1. **Check versions**: Make sure you're using supported versions
2. **Search existing issues**: It might already be known
3. **Test with latest version**: It might already be fixed

### How to report a bug

1. **Go to GitHub Issues**
2. **Click "New Issue"**
3. **Select "Bug report"**
4. **Include essential information**:

```markdown
## Bug Description
[Clear description of the problem]

## Steps to reproduce
1. [First step]
2. [Second step]
3. ...

## Expected behavior
[What should happen]

## Actual behavior
[What happens instead]

## Environment
- **Node.js**: [version]
- **Operating system**: [Windows/macOS/Linux]
- **Java**: [version, if relevant]
- **node-java-runner**: [version]

## Logs/Errors
[Include relevant logs or error messages]

## Code examples
[If applicable, include code that causes the problem]
```

### Welcome issue types

- 🐛 **Bug reports**: Functional problems
- 🔒 **Security issues**: Security vulnerabilities
- ⚡ **Performance issues**: Performance problems
- 📚 **Documentation issues**: Errors or gaps in documentation
- 💡 **Feature requests**: Ideas for new features

## 📋 Compliance Check

Before each commit or release, verify:

- [ ] All security rules are implemented
- [ ] Test coverage >= 90%
- [ ] Complete JSDoc for public APIs
- [ ] README updated with working examples
- [ ] Semantic versioning respected
- [ ] Cleanup scripts available and functional

## 🎯 General Guidelines

### Commit Conventions

Follow [Conventional Commits](https://conventionalcommits.org/):

```
feat: add new feature
fix: fix bug
docs: update documentation
style: improve code formatting
refactor: refactor code
test: add tests
chore: maintenance changes
```

### Communication

- **Be respectful**: Friendly and inclusive community
- **Be clear**: Precise and detailed descriptions
- **Be patient**: Maintainers might be busy
- **Be collaborative**: Ready to accept constructive feedback

### Recognition

Contributors are recognized in:
- **README.md**: Contributors section
- **Release notes**: For significant contributions
- **GitHub**: Stars and public recognition

---

**Thank you for contributing to Node Java Runner!** 🚀

Your work helps keep this critical bridge between Node.js and Java secure, reliable, and performant. Every contribution, big or small, makes a difference!

*Have questions? Don't hesitate to ask for help in the community or open a discussion on GitHub.*