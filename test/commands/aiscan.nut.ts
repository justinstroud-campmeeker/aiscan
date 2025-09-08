/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { TestSession } from '@salesforce/cli-plugins-testkit';

describe('aiscan NUTs', () => {
  let session: TestSession;
  let testDir: string;

  before(async () => {
    session = await TestSession.create({ devhubAuthStrategy: 'NONE' });
    testDir = join(session.dir, 'test-apex');
    await mkdir(testDir, { recursive: true });
  });

  after(async () => {
    await rm(testDir, { recursive: true, force: true });
    await session?.clean();
  });

  it('should show help for aiscan command', () => {
    const result = session.exec('sf aiscan --help');
    result.ensureExitCode(0);
  });

  it('should fail when no target is specified', () => {
    const result = session.exec('sf aiscan');
    result.ensureExitCode(2); // Missing required flag
  });

  it('should fail when target does not exist', () => {
    const result = session.exec('sf aiscan --target /non/existent/file.cls --api-key test');
    result.ensureExitCode(1); // Error exit code
  });

  // Note: We don't test actual API calls in NUTs to avoid requiring real API keys
  // and making external API calls during testing
});
