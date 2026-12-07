/**
 * The content file couldn't be loaded or is invalid. Each problem is a sentence written
 * for the person editing `content.json`, not for developers.
 */
export class ContentError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid content:\n- ${problems.join('\n- ')}`);
    this.name = 'ContentError';
    this.problems = problems;
  }
}
