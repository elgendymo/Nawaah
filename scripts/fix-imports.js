#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * Script to fix unused imports and import shortening warnings
 * Supports both frontend and backend TypeScript/JavaScript files
 */

class ImportFixer {
  constructor() {
    this.processedFiles = 0;
    this.errors = [];
    this.supportedExtensions = ['.ts', '.tsx', '.js', '.jsx'];
    this.excludeDirs = ['node_modules', '.next', 'dist', 'build', 'coverage', 'out', '.git'];
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const prefix = type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️';
    console.log(`${prefix} [${timestamp}] ${message}`);
  }

  isValidFile(filePath) {
    const ext = path.extname(filePath);
    return this.supportedExtensions.includes(ext);
  }

  shouldSkipDirectory(dirName) {
    return this.excludeDirs.includes(dirName) || dirName.startsWith('.');
  }

  async getAllFiles(dir, files = []) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory() && !this.shouldSkipDirectory(entry.name)) {
          await this.getAllFiles(fullPath, files);
        } else if (entry.isFile() && this.isValidFile(fullPath)) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      this.log(`Error reading directory ${dir}: ${error.message}`, 'error');
    }

    return files;
  }

  removeUnusedImports(content, filePath) {
    const lines = content.split('\n');
    const imports = [];
    const usedIdentifiers = new Set();
    let modifiedContent = content;

    // Extract all import statements
    const importRegex = /^import\s+(?:(?:\{([^}]+)\})|(?:(\w+))|(?:\*\s+as\s+(\w+)))\s+from\s+['"]([^'"]+)['"];?$/gm;
    let match;

    while ((match = importRegex.exec(content)) !== null) {
      const [fullMatch, namedImports, defaultImport, namespaceImport, modulePath] = match;
      imports.push({
        fullMatch,
        namedImports: namedImports ? namedImports.split(',').map(i => i.trim()) : [],
        defaultImport,
        namespaceImport,
        modulePath,
        lineStart: content.lastIndexOf('\n', match.index) + 1,
        lineEnd: content.indexOf('\n', match.index + fullMatch.length)
      });
    }

    // Find all used identifiers in the code (excluding import lines)
    const codeWithoutImports = content.replace(/^import\s+.*$/gm, '');

    // Create regex patterns for each imported identifier
    imports.forEach(importInfo => {
      let hasUsedImports = false;
      const usedNamed = [];

      // Check default import usage
      if (importInfo.defaultImport) {
        const defaultRegex = new RegExp(`\\b${importInfo.defaultImport}\\b`, 'g');
        if (defaultRegex.test(codeWithoutImports)) {
          hasUsedImports = true;
          usedIdentifiers.add(importInfo.defaultImport);
        }
      }

      // Check namespace import usage
      if (importInfo.namespaceImport) {
        const namespaceRegex = new RegExp(`\\b${importInfo.namespaceImport}\\b`, 'g');
        if (namespaceRegex.test(codeWithoutImports)) {
          hasUsedImports = true;
          usedIdentifiers.add(importInfo.namespaceImport);
        }
      }

      // Check named imports usage
      importInfo.namedImports.forEach(namedImport => {
        const cleanImport = namedImport.replace(/\s+as\s+\w+/, '').trim();
        const alias = namedImport.includes(' as ') ? namedImport.split(' as ')[1].trim() : cleanImport;

        const namedRegex = new RegExp(`\\b${alias}\\b`, 'g');
        if (namedRegex.test(codeWithoutImports)) {
          usedNamed.push(namedImport);
          usedIdentifiers.add(alias);
          hasUsedImports = true;
        }
      });

      // Reconstruct import or remove if unused
      if (!hasUsedImports) {
        // Remove entire import line
        modifiedContent = modifiedContent.replace(importInfo.fullMatch, '');
        this.log(`Removed unused import: ${importInfo.modulePath}`, 'success');
      } else if (usedNamed.length < importInfo.namedImports.length && importInfo.namedImports.length > 0) {
        // Rebuild import with only used named imports
        let newImport = 'import ';

        if (importInfo.defaultImport && usedIdentifiers.has(importInfo.defaultImport)) {
          newImport += importInfo.defaultImport;
          if (usedNamed.length > 0) newImport += ', ';
        }

        if (usedNamed.length > 0) {
          newImport += `{ ${usedNamed.join(', ')} }`;
        }

        if (importInfo.namespaceImport && usedIdentifiers.has(importInfo.namespaceImport)) {
          newImport += ` * as ${importInfo.namespaceImport}`;
        }

        newImport += ` from '${importInfo.modulePath}';`;

        modifiedContent = modifiedContent.replace(importInfo.fullMatch, newImport);
        this.log(`Optimized import from: ${importInfo.modulePath}`, 'success');
      }
    });

    return modifiedContent;
  }

  shortenImports(content) {
    // Fix relative imports that can be shortened
    const lines = content.split('\n');
    let modifiedLines = [...lines];

    lines.forEach((line, index) => {
      if (line.trim().startsWith('import')) {
        // Convert long relative paths to shorter ones
        const shortenedLine = line
          .replace(/from\s+['"]\.\.\/\.\.\/\.\.\//g, "from '@/")
          .replace(/from\s+['"]\.\.\/\.\.\//g, "from '@/")
          .replace(/from\s+['"]\.\.\/lib\//g, "from '@/lib/")
          .replace(/from\s+['"]\.\.\/components\//g, "from '@/components/")
          .replace(/from\s+['"]\.\.\/utils\//g, "from '@/utils/")
          .replace(/from\s+['"]\.\.\/types\//g, "from '@/types/")
          .replace(/from\s+['"]\.\/lib\//g, "from '@/lib/")
          .replace(/from\s+['"]\.\/components\//g, "from '@/components/")
          .replace(/from\s+['"]\.\/utils\//g, "from '@/utils/")
          .replace(/from\s+['"]\.\/types\//g, "from '@/types/");

        if (shortenedLine !== line) {
          modifiedLines[index] = shortenedLine;
          this.log(`Shortened import path in line ${index + 1}`, 'success');
        }
      }
    });

    return modifiedLines.join('\n');
  }

  organizeImports(content) {
    const lines = content.split('\n');
    const imports = [];
    const nonImportLines = [];
    let inImportSection = true;

    lines.forEach(line => {
      if (line.trim().startsWith('import ')) {
        imports.push(line);
      } else if (line.trim() === '' && inImportSection) {
        // Keep empty lines in import section
      } else {
        if (inImportSection && line.trim() !== '') {
          inImportSection = false;
        }
        nonImportLines.push(line);
      }
    });

    // Sort imports: external libraries first, then internal
    imports.sort((a, b) => {
      const aIsExternal = !a.includes('@/') && !a.includes('./') && !a.includes('../');
      const bIsExternal = !b.includes('@/') && !b.includes('./') && !b.includes('../');

      if (aIsExternal && !bIsExternal) return -1;
      if (!aIsExternal && bIsExternal) return 1;
      return a.localeCompare(b);
    });

    const result = [...imports];
    if (imports.length > 0 && nonImportLines.length > 0) {
      result.push(''); // Add empty line after imports
    }
    result.push(...nonImportLines);

    return result.join('\n');
  }

  async processFile(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      let modifiedContent = content;

      // Remove unused imports
      modifiedContent = this.removeUnusedImports(modifiedContent, filePath);

      // Shorten import paths
      modifiedContent = this.shortenImports(modifiedContent);

      // Organize imports
      modifiedContent = this.organizeImports(modifiedContent);

      // Remove excessive empty lines
      modifiedContent = modifiedContent.replace(/\n{3,}/g, '\n\n');

      if (modifiedContent !== content) {
        fs.writeFileSync(filePath, modifiedContent, 'utf8');
        this.log(`Fixed imports in: ${path.relative(process.cwd(), filePath)}`, 'success');
      }

      this.processedFiles++;
    } catch (error) {
      this.errors.push({ file: filePath, error: error.message });
      this.log(`Error processing ${filePath}: ${error.message}`, 'error');
    }
  }

  async runESLintFix(directory) {
    try {
      this.log(`Running ESLint auto-fix on ${directory}...`);
      execSync(`npx eslint "${directory}/**/*.{ts,tsx,js,jsx}" --fix --quiet`, {
        stdio: 'pipe',
        cwd: process.cwd()
      });
      this.log('ESLint auto-fix completed', 'success');
    } catch (error) {
      // ESLint might exit with non-zero code even when fixing issues
      this.log('ESLint completed with some warnings (this is normal)', 'info');
    }
  }

  async run(targetDirs = ['frontend', 'backend']) {
    this.log('Starting import cleanup process...');

    const rootDir = process.cwd();
    const allFiles = [];

    // Collect all files from target directories
    for (const dir of targetDirs) {
      const fullPath = path.join(rootDir, dir);
      if (fs.existsSync(fullPath)) {
        this.log(`Scanning directory: ${dir}`);
        const files = await this.getAllFiles(fullPath);
        allFiles.push(...files);
        this.log(`Found ${files.length} files in ${dir}`);
      } else {
        this.log(`Directory not found: ${dir}`, 'error');
      }
    }

    this.log(`Processing ${allFiles.length} files...`);

    // Process files in batches to avoid overwhelming the system
    const batchSize = 50;
    for (let i = 0; i < allFiles.length; i += batchSize) {
      const batch = allFiles.slice(i, i + batchSize);
      await Promise.all(batch.map(file => this.processFile(file)));
    }

    // Run ESLint fix on each directory
    for (const dir of targetDirs) {
      const fullPath = path.join(rootDir, dir);
      if (fs.existsSync(fullPath)) {
        await this.runESLintFix(fullPath);
      }
    }

    // Print summary
    this.log(`\n📊 Summary:`);
    this.log(`✅ Processed: ${this.processedFiles} files`);
    this.log(`❌ Errors: ${this.errors.length}`);

    if (this.errors.length > 0) {
      this.log('\n🔍 Errors encountered:');
      this.errors.forEach(({ file, error }) => {
        this.log(`  ${path.relative(process.cwd(), file)}: ${error}`, 'error');
      });
    }

    this.log('\n🎉 Import cleanup completed!');
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  const targetDirs = args.length > 0 ? args : ['frontend', 'backend'];

  console.log('🚀 Import Fixer - Removing unused imports and fixing import paths\n');

  const fixer = new ImportFixer();
  await fixer.run(targetDirs);
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = { ImportFixer };
