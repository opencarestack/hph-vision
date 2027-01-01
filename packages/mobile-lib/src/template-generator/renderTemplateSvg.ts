import type {
  CalibrationMark,
  GeneralPath,
  LinePath,
  RectPath,
  RoundedRectPath,
  TemplateDocument,
  TemplateElement,
  TemplateElementRole,
  TextElement,
} from './types';

export type RenderTemplateSvgOptions = {
  pageIndex?: number;
};

type GroupConfig = {
  id: string;
  className: string;
  attributes: string;
};

const GROUP_ORDER: TemplateElementRole[] = [
  'cut',
  'fold',
  'glue',
  'slot',
  'guide',
  'calibration',
  'label',
];

const GROUP_CONFIG: Record<TemplateElementRole, GroupConfig> = {
  cut: {
    id: 'cut',
    className: 'cut',
    attributes: 'fill="none" stroke="#000000" stroke-width="0.25"',
  },
  fold: {
    id: 'fold',
    className: 'fold',
    attributes:
      'fill="none" stroke="#000000" stroke-width="0.25" stroke-dasharray="2 1"',
  },
  glue: {
    id: 'glue',
    className: 'glue',
    attributes:
      'fill="none" stroke="#595959" stroke-width="0.25" stroke-dasharray="0.5 1"',
  },
  slot: {
    id: 'slot',
    className: 'slot',
    attributes:
      'fill="none" stroke="#595959" stroke-width="0.25" stroke-dasharray="0.5 1"',
  },
  guide: {
    id: 'guide',
    className: 'guide',
    attributes:
      'fill="none" stroke="#595959" stroke-width="0.25" stroke-dasharray="0.5 1"',
  },
  calibration: {
    id: 'calibration',
    className: 'calibration',
    attributes: 'fill="none" stroke="#000000" stroke-width="0.25"',
  },
  label: {
    id: 'labels',
    className: 'labels',
    attributes: 'fill="#000000" stroke="none" font-family="sans-serif"',
  },
};

const formatNumber = (value: number): string => {
  if (!Number.isFinite(value)) {
    throw new Error(`Expected a finite SVG coordinate, got ${value}.`);
  }
  const rounded = Number(value.toFixed(4));
  return Object.is(rounded, -0) ? '0' : String(rounded);
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const formatCalibrationAttributes = (mark?: CalibrationMark): string => {
  if (!mark) {
    return '';
  }
  return ` data-calibration-kind="${escapeXml(
    mark.kind,
  )}" data-expected-size-mm="${formatNumber(mark.expectedSizeMm)}"`;
};

const renderLine = (element: LinePath, extraAttrs: string): string =>
  `<line id="${escapeXml(element.id)}" x1="${formatNumber(
    element.from.xMm,
  )}" y1="${formatNumber(element.from.yMm)}" x2="${formatNumber(
    element.to.xMm,
  )}" y2="${formatNumber(element.to.yMm)}"${extraAttrs} />`;

const renderRect = (element: RectPath, extraAttrs: string): string =>
  `<rect id="${escapeXml(element.id)}" x="${formatNumber(
    element.origin.xMm,
  )}" y="${formatNumber(element.origin.yMm)}" width="${formatNumber(
    element.widthMm,
  )}" height="${formatNumber(element.heightMm)}"${extraAttrs} />`;

const renderRoundedRect = (
  element: RoundedRectPath,
  extraAttrs: string,
): string => {
  const radius = Math.min(
    Math.max(element.cornerRadiusMm, 0),
    element.widthMm / 2,
    element.heightMm / 2,
  );
  return `<rect id="${escapeXml(element.id)}" x="${formatNumber(
    element.origin.xMm,
  )}" y="${formatNumber(element.origin.yMm)}" width="${formatNumber(
    element.widthMm,
  )}" height="${formatNumber(element.heightMm)}" rx="${formatNumber(
    radius,
  )}" ry="${formatNumber(radius)}"${extraAttrs} />`;
};

const renderGeneralPath = (
  element: GeneralPath,
  extraAttrs: string,
): string => {
  const points = element.points
    .map(pt => `${formatNumber(pt.xMm)},${formatNumber(pt.yMm)}`)
    .join(' ');
  return `<polyline id="${escapeXml(
    element.id,
  )}" points="${points}"${extraAttrs} />`;
};

const renderText = (element: TextElement, extraAttrs: string): string =>
  `<text id="${escapeXml(element.id)}" x="${formatNumber(
    element.origin.xMm,
  )}" y="${formatNumber(element.origin.yMm)}" font-size="${formatNumber(
    element.sizeMm,
  )}"${extraAttrs}>${escapeXml(element.fallbackText)}</text>`;

const renderElement = (
  element: TemplateElement,
  mark?: CalibrationMark,
): string => {
  const extraAttrs = formatCalibrationAttributes(mark);
  switch (element.kind) {
    case 'line':
      return renderLine(element, extraAttrs);
    case 'rect':
      return renderRect(element, extraAttrs);
    case 'rounded-rect':
      return renderRoundedRect(element, extraAttrs);
    case 'general':
      return renderGeneralPath(element, extraAttrs);
    case 'text':
      return renderText(element, extraAttrs);
  }
};

export const renderTemplateSvg = (
  document: TemplateDocument,
  options: RenderTemplateSvgOptions = {},
): string => {
  if (document.pages.length === 0) {
    throw new Error('TemplateDocument must contain at least one page.');
  }

  const pageIndex = options.pageIndex ?? 0;
  if (
    !Number.isInteger(pageIndex) ||
    pageIndex < 0 ||
    pageIndex >= document.pages.length
  ) {
    throw new Error(`Page index ${pageIndex} is out of bounds.`);
  }

  const page = document.pages[pageIndex];
  const {metadata} = document;

  const calibrationByElementId = new Map<string, CalibrationMark>();
  for (const mark of document.calibrationMarks) {
    if (mark.pageId === page.id) {
      calibrationByElementId.set(mark.elementId, mark);
    }
  }

  const elementsByRole = new Map<TemplateElementRole, TemplateElement[]>();
  for (const role of GROUP_ORDER) {
    elementsByRole.set(role, []);
  }
  for (const element of page.elements) {
    elementsByRole.get(element.role)?.push(element);
  }

  const groups = GROUP_ORDER.flatMap(role => {
    const items = elementsByRole.get(role) ?? [];
    if (items.length === 0) {
      return [];
    }
    const config = GROUP_CONFIG[role];
    const children = items
      .map(
        element =>
          `    ${renderElement(
            element,
            calibrationByElementId.get(element.id),
          )}`,
      )
      .join('\n');
    return [
      `  <g id="${config.id}" class="${config.className}" data-role="${role}" ${config.attributes}>`,
      children,
      '  </g>',
    ];
  });

  const width = formatNumber(page.widthMm);
  const height = formatNumber(page.heightMm);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}" data-template-version="${escapeXml(
      metadata.templateVersion,
    )}" data-page-size="${escapeXml(
      metadata.pageSize,
    )}" data-phone-model="${escapeXml(metadata.generatedForModel)}">`,
    `  <title>hphvision cardboard template for ${escapeXml(
      metadata.generatedForModel,
    )}</title>`,
    `  <desc>version=${escapeXml(
      metadata.templateVersion,
    )} pageSize=${escapeXml(
      metadata.pageSize,
    )} eyeToScreenDistanceMm=${formatNumber(
      metadata.eyeToScreenDistanceMm,
    )} cardboardThicknessMm=${formatNumber(
      metadata.cardboardThicknessMm,
    )}</desc>`,
    '  <style>',
    '    .cut { fill: none; stroke: #000000; stroke-width: 0.25; }',
    '    .fold { fill: none; stroke: #000000; stroke-width: 0.25; stroke-dasharray: 2 1; }',
    '    .glue, .slot, .guide { fill: none; stroke: #595959; stroke-width: 0.25; stroke-dasharray: 0.5 1; }',
    '    .calibration { fill: none; stroke: #000000; stroke-width: 0.25; }',
    '    .labels text { fill: #000000; stroke: none; font-family: sans-serif; }',
    '  </style>',
    ...groups,
    '</svg>',
  ].join('\n');
};
