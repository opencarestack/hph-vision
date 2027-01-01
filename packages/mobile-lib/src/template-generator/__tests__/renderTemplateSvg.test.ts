import {describe, expect, it} from '@jest/globals';
import {
  fixtureLargeUSLetterTemplateInput,
  fixtureTemplateInput,
} from '../../fixtures';
import {generateTemplateDocument} from '../geometry';
import {path, point} from '../primitives';
import {renderTemplateSvg} from '../renderTemplateSvg';

const getValidDocument = (input: typeof fixtureTemplateInput) => {
  const result = generateTemplateDocument(input.phone, input.options);
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error('Expected a valid template document.');
  }
  return result.value;
};

describe('renderTemplateSvg', () => {
  it('renders a deterministic SVG with millimeter viewBox for A4', () => {
    const doc = getValidDocument(fixtureTemplateInput);
    const svg = renderTemplateSvg(doc);

    expect(renderTemplateSvg(doc)).toBe(svg);
    expect(svg).toContain('width="210mm" height="297mm"');
    expect(svg).toContain('viewBox="0 0 210 297"');
    expect(svg).toMatchSnapshot();
  });

  it('renders a millimeter viewBox for US Letter', () => {
    const doc = getValidDocument(fixtureLargeUSLetterTemplateInput);
    const svg = renderTemplateSvg(doc);

    expect(svg).toContain('width="215.9mm" height="279.4mm"');
    expect(svg).toContain('viewBox="0 0 215.9 279.4"');
    expect(svg).toMatchSnapshot();
  });

  it('renders semantic groups for cut, fold, glue, labels, and calibration', () => {
    const doc = getValidDocument(fixtureTemplateInput);
    const svg = renderTemplateSvg(doc);

    expect(svg).toContain('<g id="cut" class="cut"');
    expect(svg).toContain('<g id="fold" class="fold"');
    expect(svg).toContain('<g id="glue" class="glue"');
    expect(svg).toContain('<g id="labels" class="labels"');
    expect(svg).toContain('<g id="calibration" class="calibration"');
  });

  it('renders labels as text elements and calibration marks with expected size', () => {
    const doc = getValidDocument(fixtureTemplateInput);
    const svg = renderTemplateSvg(doc);

    expect(svg).toContain('<text id="title"');
    expect(svg).toContain(
      'id="scale-check-square-50mm" x="10" y="229" width="50" height="50" data-calibration-kind="square" data-expected-size-mm="50"',
    );
    expect(svg).toContain('<line id="calibration-ruler"');
  });

  it('escapes XML special characters in labels and metadata', () => {
    const result = generateTemplateDocument(
      {...fixtureTemplateInput.phone, modelName: 'Phone <Pro> & "1"'},
      fixtureTemplateInput.options,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const svg = renderTemplateSvg(result.value);
    expect(svg).toContain('Phone &lt;Pro&gt; &amp; &quot;1&quot;');
  });

  it('throws when the document has no pages', () => {
    const doc = getValidDocument(fixtureTemplateInput);
    expect(() => renderTemplateSvg({...doc, pages: []})).toThrow(
      'TemplateDocument must contain at least one page.',
    );
  });
  it.each([-1, 1, 0.5, NaN])('throws for invalid page index %p', pageIndex => {
    const doc = getValidDocument(fixtureTemplateInput);
    expect(() => renderTemplateSvg(doc, {pageIndex})).toThrow('out of bounds');
  });

  it('renders general paths as polylines', () => {
    const doc = getValidDocument(fixtureTemplateInput);
    const element = path(
      'custom-path',
      [point(0, 0), point(10, 0), point(10, 5)],
      'cut',
    );
    const svg = renderTemplateSvg({
      ...doc,
      pages: [{...doc.pages[0], elements: [element]}],
    });

    expect(svg).toContain(
      '<polyline id="custom-path" points="0,0 10,0 10,5" />',
    );
  });
});
