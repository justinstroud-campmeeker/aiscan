# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is "aiscan" - a Salesforce CLI plugin that uses AI to perform PMD-like static analysis. The plugin is built using the oclif framework and follows Salesforce CLI plugin conventions.

## Essential Commands

### Development Commands

- `yarn build` - Build the plugin (compiles TypeScript and runs linting)
- `yarn compile` - Compile TypeScript only (`tsc -p . --pretty --incremental`)
- `yarn lint` - Run ESLint on source and test files
- `yarn format` - Format code with Prettier
- `yarn test` - Run full test suite (compiles tests, runs unit tests, and linting)
- `yarn test:only` - Run unit tests only (`nyc mocha "test/**/*.test.ts"`)
- `yarn test:nuts` - Run NUTs (Non-Unit Tests) for integration testing

### Local Development

- `./bin/dev.js <command>` - Run commands locally during development
- `sf plugins link .` - Link plugin to sf CLI for testing

### Testing Commands

- Single test: `nyc mocha "test/path/to/specific.test.ts"`
- NUTs testing: `nyc mocha "**/*.nut.ts" --slow 4500 --timeout 600000 --parallel`

## Architecture

### Plugin Structure

- **Commands**: Located in `src/commands/` following oclif conventions
  - Commands extend `SfCommand` from `@salesforce/sf-plugins-core`
  - Each command exports a result type and uses Messages for internationalization
- **Messages**: Located in `messages/` directory as Markdown files for command descriptions/help text
- **Build Output**: Compiled JavaScript goes to `lib/` directory

### Key Dependencies

- `@oclif/core` - CLI framework
- `@salesforce/core` - Salesforce core utilities
- `@salesforce/sf-plugins-core` - Salesforce plugin base classes and utilities
- Uses ES modules (`"type": "module"` in package.json)

### Configuration

- **TypeScript**: Extends `@salesforce/dev-config/tsconfig-strict-esm`
- **Testing**: Mocha with NYC coverage, 50% minimum coverage requirement
- **Code Quality**: ESLint with sf-plugin rules, Prettier formatting
- **Build System**: Uses Wireit for task orchestration and caching

### Message System

Commands use the Salesforce Messages system for internationalization:

- Messages are defined in `messages/<command.name>.md` files
- Loaded using `Messages.loadMessages('aiscan', 'command.name')`
- Support templating with parameters

### Development Workflow

1. Commands are written in TypeScript in `src/commands/`
2. Corresponding message files created in `messages/`
3. Unit tests in `test/commands/` (matching directory structure)
4. NUTs integration tests with `.nut.ts` extension
5. Build compiles to `lib/` and generates oclif manifest

### Plugin Registration

- Plugin binary is `sf` (standard Salesforce CLI)
- Commands manifest generated at `lib/` during build
- Plugin can be linked locally or installed via npm
