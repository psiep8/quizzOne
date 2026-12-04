import { readFileSync } from 'node:fs';

/** Q-09: una sola versione leggibile in ogni punto del monorepo. */
const read = (path: string): string => readFileSync(path, 'utf8');
const VERSION = read('../../VERSION').trim();

describe(`versione ${VERSION} coerente`, () => {
  it('VERSION è la fonte di verità', () => {
    expect(read('../../VERSION').trim()).toBe(VERSION);
  });

  it('pacchetti npm dichiarano la stessa versione', () => {
    expect(JSON.parse(read('../../package.json')).version).toBe(VERSION);
    expect(JSON.parse(read('../../package-lock.json')).version).toBe(VERSION);
    expect(JSON.parse(read('package.json')).version).toBe(VERSION);
  });

  it('backend, container e avvio locale usano la stessa versione', () => {
    const pom = read('../backend/pom.xml');
    const projectVersion = /<artifactId>quizzone-be<\/artifactId>\s*<version>([^<]+)<\/version>/.exec(pom);
    expect(projectVersion?.[1]).toBe(VERSION);
    expect(read('../../Dockerfile')).toContain(`quizzone:${VERSION}`);
    expect(read('../../deploy/docker-compose.service.yml')).toContain(`QUIZZONE_TAG:-${VERSION}`);
    expect(read('../backend/start-8090.cmd')).toContain(`quizzone-be-${VERSION}.jar`);
  });

  it(`README e presentazione dichiarano ${VERSION}`, () => {
    expect(read('../../README.md')).toContain(`**${VERSION}**`);
    expect(read('../../PRESENTAZIONE-QUIZZONE.md')).toContain(`VERSIONE ${VERSION}`);
  });
});
