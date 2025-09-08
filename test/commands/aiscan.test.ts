/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from 'chai';
import { TestContext } from '@salesforce/core/testSetup';
import { stubSfCommandUx } from '@salesforce/sf-plugins-core';
import AIScan from '../../src/commands/aiscan.js';

describe('aiscan', () => {
  const $$ = new TestContext();
  let testDir: string;

  beforeEach(async () => {
    stubSfCommandUx($$.SANDBOX);
    testDir = join(process.cwd(), 'test-temp');
    await mkdir(testDir, { recursive: true });

    // Mock API key
    process.env.CLAUDE_API_KEY = 'test-api-key';

    // Mock fetch globally
    const mockFetch = $$.SANDBOX.stub().resolves({
      ok: true,
      json: async () => ({
        content: [{ text: '[]' }],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
    delete process.env.CLAUDE_API_KEY;
    $$.restore();
  });

  it('should analyze a single Apex class file', async () => {
    const testFile = join(testDir, 'TestClass.cls');
    await writeFile(
      testFile,
      `
public class TestClass {
    public void testMethod() {
        System.debug('Hello World');
    }
}
    `
    );

    const result = await AIScan.run(['--target', testFile]);

    expect(result.filesAnalyzed).to.equal(1);
    expect(result.issues).to.be.an('array');
    expect(result.totalIssues).to.equal(0);
  });

  it('should require API key', async () => {
    delete process.env.CLAUDE_API_KEY;

    const testFile = join(testDir, 'TestClass.cls');
    await writeFile(testFile, 'public class TestClass {}');

    try {
      await AIScan.run(['--target', testFile]);
      expect.fail('Should have thrown an error');
    } catch (error) {
      expect(error).to.have.property('name', 'NoApiKeyError');
    }
  });

  it('should handle non-existent target', async () => {
    try {
      await AIScan.run(['--target', '/non/existent/path']);
      expect.fail('Should have thrown an error');
    } catch (error) {
      expect(error).to.have.property('name', 'TargetNotFoundError');
    }
  });
});
