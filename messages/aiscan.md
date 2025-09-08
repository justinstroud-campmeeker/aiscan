# summary

AI-powered static analysis for Apex code.

# description

Analyze Apex triggers and classes using AI to identify code quality, security, and performance issues. The analysis follows PMD-style rules and outputs results in CSV or JSON format.

# flags.target.summary

Path to Apex file or directory to analyze.

# flags.target.description

Specify a single .cls or .trigger file, or a directory containing Apex files. If a directory is provided, all .cls and .trigger files will be analyzed recursively.

# flags.format.summary

Output format for analysis results.

# flags.format.description

Choose between 'csv' or 'json' format for the analysis results. CSV format is suitable for spreadsheet import, while JSON format provides structured data for programmatic use.

# flags.api-key.summary

Claude API key for AI analysis.

# flags.api-key.description

Anthropic Claude API key required for AI-powered analysis. Can also be set via CLAUDE_API_KEY environment variable.

# examples

- Analyze a single Apex class:

  <%= config.bin %> <%= command.id %> --target force-app/main/default/classes/AccountController.cls

- Analyze all Apex files in a directory with JSON output:

  <%= config.bin %> <%= command.id %> --target force-app/main/default/classes --format json

- Analyze with API key parameter:

  <%= config.bin %> <%= command.id %> --target MyTrigger.trigger --api-key your-api-key-here

# error.noTarget

No target file or directory specified. Use --target to specify what to analyze.

# error.targetNotFound

Target file or directory not found: %s

# error.noApexFiles

No Apex files (.cls or .trigger) found in the specified target.

# error.noApiKey

Claude API key required. Set CLAUDE_API_KEY environment variable or use --api-key flag.

# error.invalidFormat

Invalid output format '%s'. Supported formats: csv, json.

# error.apiError

Error communicating with Claude API: %s

# info.analyzing

Analyzing %d Apex file(s)...

# info.analysisComplete

Analysis complete. Found %d issue(s) across %d file(s).

# info.noIssues

No issues found in the analyzed files.
