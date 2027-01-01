import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fixtureTemplateInput} from '../../packages/mobile-lib/src/fixtures';
import {
  generateTemplateDocument,
  renderTemplateSvg,
  type PageSize,
} from '../../packages/mobile-lib/src/template-generator';

const args = process.argv.slice(2);

const getArgValue = (flag: string): string | undefined => {
  const index = args.indexOf(flag);
  if (index === -1 || index + 1 >= args.length) {
    return undefined;
  }
  return args[index + 1];
};

const requestedSize = getArgValue('--page-size');
if (requestedSize && requestedSize !== 'A4' && requestedSize !== 'LETTER') {
  console.error('--page-size must be A4 or LETTER.');
  process.exit(1);
}
const pageSize: PageSize =
  requestedSize === 'LETTER' ? 'LETTER' : fixtureTemplateInput.options.pageSize;

const result = generateTemplateDocument(fixtureTemplateInput.phone, {
  ...fixtureTemplateInput.options,
  pageSize,
});

if (!result.ok) {
  console.error('Failed to generate template document:');
  for (const error of result.errors) {
    console.error(`- [${error.code}] ${error.message}`);
  }
  process.exit(1);
}

const svg = renderTemplateSvg(result.value);
const outPath = getArgValue('--out');

if (outPath) {
  const resolved = resolve(outPath);
  mkdirSync(dirname(resolved), {recursive: true});
  writeFileSync(resolved, svg, 'utf8');
  console.log(`Generated ${pageSize} SVG preview at ${resolved}`);
} else {
  console.log(svg);
}
