import { readFile, readdir, stat } from 'node:fs/promises';
import { join, extname, relative } from 'node:path';
import { SfCommand, Flags } from '@salesforce/sf-plugins-core';
import { Messages } from '@salesforce/core';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('aiscan', 'aiscan');

export type AIScanIssue = {
  file: string;
  line: number;
  rule: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
};

export type AIScanResult = {
  issues: AIScanIssue[];
  filesAnalyzed: number;
  totalIssues: number;
};

export default class AIScan extends SfCommand<AIScanResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    target: Flags.string({
      char: 't',
      summary: messages.getMessage('flags.target.summary'),
      description: messages.getMessage('flags.target.description'),
      required: true,
    }),
    format: Flags.string({
      char: 'f',
      summary: messages.getMessage('flags.format.summary'),
      description: messages.getMessage('flags.format.description'),
      default: 'csv',
      options: ['csv', 'json'],
    }),
    'api-key': Flags.string({
      char: 'k',
      summary: messages.getMessage('flags.api-key.summary'),
      description: messages.getMessage('flags.api-key.description'),
    }),
  };

  private apiKey: string = '';
  private pmdRules: string = '';

  private static async pathExists(path: string): Promise<boolean> {
    try {
      await stat(path);
      return true;
    } catch {
      return false;
    }
  }

  private static async findApexFiles(target: string): Promise<string[]> {
    const targetStat = await stat(target);

    if (targetStat.isFile()) {
      const ext = extname(target).toLowerCase();
      if (ext === '.cls' || ext === '.trigger') {
        return [target];
      }
      return [];
    }

    return AIScan.findApexFilesRecursive(target);
  }

  private static async findApexFilesRecursive(dir: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await readdir(dir);

    const promises = entries.map(async (entry) => {
      const fullPath = join(dir, entry);
      const entryStat = await stat(fullPath);

      if (entryStat.isDirectory()) {
        return AIScan.findApexFilesRecursive(fullPath);
      }
      const ext = extname(entry).toLowerCase();
      if (ext === '.cls' || ext === '.trigger') {
        return [fullPath];
      }
      return [];
    });

    const results = await Promise.all(promises);
    for (const result of results) {
      files.push(...result);
    }

    return files;
  }

  public async run(): Promise<AIScanResult> {
    const { flags } = await this.parse(AIScan);

    // Validate API key
    this.apiKey = flags['api-key'] ?? process.env.CLAUDE_API_KEY ?? '';
    if (!this.apiKey) {
      throw messages.createError('error.noApiKey');
    }

    // Load PMD rules
    await this.loadPmdRules();

    // Validate target exists
    const targetExists = await AIScan.pathExists(flags.target);
    if (!targetExists) {
      throw messages.createError('error.targetNotFound', [flags.target]);
    }

    // Find Apex files
    const apexFiles = await AIScan.findApexFiles(flags.target);
    if (apexFiles.length === 0) {
      throw messages.createError('error.noApexFiles');
    }

    this.log(messages.getMessage('info.analyzing', [apexFiles.length]));

    // Analyze files
    const allIssues: AIScanIssue[] = [];
    const promises = apexFiles.map(async (file) => this.analyzeFile(file));
    const issueArrays = await Promise.all(promises);
    for (const issues of issueArrays) {
      allIssues.push(...issues);
    }

    const result: AIScanResult = {
      issues: allIssues,
      filesAnalyzed: apexFiles.length,
      totalIssues: allIssues.length,
    };

    // Output results
    if (flags.format === 'csv') {
      this.outputCSV(result);
    } else {
      this.outputJSON(result);
    }

    this.log(messages.getMessage('info.analysisComplete', [result.totalIssues, result.filesAnalyzed]));

    return result;
  }

  private async loadPmdRules(): Promise<void> {
    try {
      const rulesPath = join(import.meta.dirname, '../../pmdrules.xml');
      this.pmdRules = await readFile(rulesPath, 'utf-8');
    } catch (error) {
      this.debug(`Failed to load PMD rules: ${String(error)}`);
      this.pmdRules = '';
    }
  }

  private async analyzeFile(filePath: string): Promise<AIScanIssue[]> {
    try {
      const content = await readFile(filePath, 'utf-8');
      const relativePath = relative(process.cwd(), filePath);

      const analysisPrompt = this.buildAnalysisPrompt(content, relativePath);
      const response = await this.callClaudeAPI(analysisPrompt);

      return this.parseAnalysisResponse(response, relativePath);
    } catch (error) {
      this.debug(`Error analyzing file ${filePath}: ${String(error)}`);
      return [];
    }
  }

  private buildAnalysisPrompt(content: string, fileName: string): string {
    return `You are a static code analyzer for Salesforce Apex code. Analyze the following Apex code for potential issues based on the PMD-style rules provided.

PMD Rules to follow:
${this.pmdRules}

Apex Code to analyze (file: ${fileName}):
\`\`\`apex
${content}
\`\`\`

Instructions:
1. Analyze the code against each relevant rule from the PMD ruleset
2. Identify the specific line numbers where issues occur
3. Classify each issue as: error, warning, or info
4. Provide clear, actionable messages for each issue

Respond with ONLY a JSON array of issues in this exact format:
[
  {
    "line": 123,
    "rule": "RuleName",
    "severity": "error|warning|info",
    "message": "Clear description of the issue"
  }
]

If no issues are found, respond with an empty array: []

Do not include any other text, explanations, or markdown formatting in your response.`;
  }

  private async callClaudeAPI(prompt: string): Promise<string> {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-sonnet-20240229',
          max_tokens: 4096,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as { content: Array<{ text: string }> };
      return data.content[0].text;
    } catch (error) {
      throw messages.createError('error.apiError', [error instanceof Error ? error.message : String(error)]);
    }
  }

  private parseAnalysisResponse(response: string, fileName: string): AIScanIssue[] {
    try {
      // Clean up the response - remove any markdown formatting
      const cleanResponse = response
        .trim()
        .replace(/^```json\s*/, '')
        .replace(/\s*```$/, '');
      const issues = JSON.parse(cleanResponse) as unknown;

      if (!Array.isArray(issues)) {
        this.debug(`Invalid response format for ${fileName}: not an array`);
        return [];
      }

      return issues.map((issue: unknown) => {
        const issueObj = issue as Record<string, unknown>;
        return {
          file: fileName,
          line: typeof issueObj.line === 'number' ? issueObj.line : 0,
          rule: typeof issueObj.rule === 'string' ? issueObj.rule : 'Unknown',
          severity:
            typeof issueObj.severity === 'string' && ['error', 'warning', 'info'].includes(issueObj.severity)
              ? (issueObj.severity as 'error' | 'warning' | 'info')
              : 'info',
          message: typeof issueObj.message === 'string' ? issueObj.message : 'No description provided',
        };
      });
    } catch (error) {
      this.debug(`Error parsing analysis response for ${fileName}: ${String(error)}`);
      this.debug(`Response was: ${response}`);
      return [];
    }
  }

  private outputCSV(result: AIScanResult): void {
    if (result.issues.length === 0) {
      this.log(messages.getMessage('info.noIssues'));
      return;
    }

    // CSV header
    this.log('File,Line,Rule,Severity,Message');

    // CSV rows
    for (const issue of result.issues) {
      const csvRow = [
        issue.file,
        issue.line.toString(),
        issue.rule,
        issue.severity,
        `"${issue.message.replace(/"/g, '""')}"`, // Escape quotes in message
      ].join(',');
      this.log(csvRow);
    }
  }

  private outputJSON(result: AIScanResult): void {
    this.log(JSON.stringify(result, null, 2));
  }
}
