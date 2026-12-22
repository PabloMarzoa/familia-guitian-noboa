import type { FamilyTreeData, Person } from '../types/family';

export type ZoomTier = 'macro' | 'surname' | 'name' | 'standard' | 'detail';

export function getZoomTier(zoom: number): ZoomTier {
  if (zoom <= 0.35) return 'macro';
  if (zoom <= 0.55) return 'surname';
  if (zoom <= 0.75) return 'name';
  if (zoom <= 1.15) return 'standard';
  return 'detail';
}

export type LayoutMode = 'desktop' | 'tablet' | 'mobile';

export function getLayoutMode(viewportWidth: number): LayoutMode {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  return 'desktop';
}

export interface LayoutMetrics {
  mode: LayoutMode;
  cardWidth: number;
  cardHeight: number;
  hGap: number;
  vGap: number;
  labelGutter: number;
  canvasPadding: number;
}

export function getLayoutMetrics(mode: LayoutMode): LayoutMetrics {
  if (mode === 'mobile') {
    return {
      mode,
      cardWidth: 170,
      cardHeight: 168,
      hGap: 16,
      vGap: 62,
      labelGutter: 104,
      canvasPadding: 36,
    };
  }
  if (mode === 'tablet') {
    return {
      mode,
      cardWidth: 204,
      cardHeight: 164,
      hGap: 22,
      vGap: 70,
      labelGutter: 218,
      canvasPadding: 56,
    };
  }
  return {
    mode,
    cardWidth: 280,
    cardHeight: 128,
    hGap: 28,
    vGap: 78,
    labelGutter: 248,
    canvasPadding: 90,
  };
}

export const CARD_WIDTH = 244;
export const CARD_HEIGHT = 104;
export const H_GAP = 26;
export const V_GAP = 72;
export const LABEL_GUTTER = 210;
export const CANVAS_PADDING = 90;

export interface LayoutNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number; // 0 = root (bottom), 1 = parents, 2 = grandparents...
  branch: 'root' | 'paternal' | 'maternal';
  x: number; // left coordinate
  y: number; // top coordinate
  width: number;
  height: number;
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  isCommonAncestor: boolean;
}

export interface LayoutEdge {
  id: string;
  fromNodeKey: string; // child (lower)
  toNodeKey: string;   // parent (upper)
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  proposed: boolean;
  branch: 'root' | 'paternal' | 'maternal';
}

export interface GenerationRow {
  generation: number;
  numberLabel: string;
  fullLabel: string;
  shortLabel: string;
  y: number;
  height: number;
}

export interface TreeLayoutResult {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  rows: GenerationRow[];
  width: number;
  height: number;
  rootNode: LayoutNode | null;
}

const GENERATION_TITLES: Array<{ full: string; short: string }> = [
  { full: 'PERSONA INICIAL', short: 'INICIO' },
  { full: 'PADRES', short: 'PADRES' },
  { full: 'ABUELOS', short: 'ABUELOS' },
  { full: 'BISABUELOS', short: 'BISABUELOS' },
  { full: 'TATARABUELOS', short: 'TATARAB.' },
  { full: 'TRASABUELOS', short: '6ª GEN.' },
  { full: '7ª GENERACIÓN', short: '7ª GEN.' },
  { full: '8ª GENERACIÓN', short: '8ª GEN.' },
];

export function getGenerationMeta(gen: number): { numberLabel: string; fullLabel: string; shortLabel: string } {
  const num = String(gen + 1).padStart(2, '0');
  const found = GENERATION_TITLES[gen];
  if (found) {
    return { numberLabel: num, fullLabel: found.full, shortLabel: found.short };
  }
  return {
    numberLabel: num,
    fullLabel: `${gen + 1}ª GENERACIÓN`,
    shortLabel: `${gen + 1}ª GEN.`,
  };
}

export function extractYear(dateStr?: string): string {
  if (!dateStr) return '';
  const match = dateStr.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  if (match) {
    const prefix = dateStr.trim().toLowerCase().startsWith('c.') ? 'c. ' : '';
    return `${prefix}${match[1]}`;
  }
  return dateStr.trim();
}

export function formatLifespan(person: Person): string {
  const b = extractYear(person.birthDate);
  const d = extractYear(person.deathDate);
  if (b && d) return `${b} – ${d}`;
  if (b) return `n. ${b}`;
  if (d) return `† ${d}`;
  return '';
}

export function getFullName(person: Person): string {
  return [person.firstName, person.lastName].filter(Boolean).join(' ').trim() || 'Sin nombre';
}

export function getPrimarySurname(person: Person): string {
  const last = (person.lastName || '').trim();
  if (last) {
    return last.split(/\s+/)[0];
  }
  return (person.firstName || 'Sin apellido').trim();
}

interface InternalTreeNode {
  nodeKey: string;
  personId: string;
  person: Person;
  generation: number;
  branch: 'root' | 'paternal' | 'maternal';
  parents: InternalTreeNode[];
  hasParents: boolean;
  hasProposedParent: boolean;
  isCollapsed: boolean;
  subtreeWidth: number;
  xCenter: number;
}

export function buildBottomUpLayout(
  data: FamilyTreeData,
  collapsedKeys: Set<string>,
  mode: LayoutMode = 'desktop',
  maxDepth = 8
): TreeLayoutResult {
  const metrics = getLayoutMetrics(mode);
  const { cardWidth, cardHeight, hGap, vGap, labelGutter, canvasPadding } = metrics;

  const rootPerson = data.people[data.rootPersonId];
  if (!rootPerson) {
    return { nodes: [], edges: [], rows: [], width: 800, height: 600, rootNode: null };
  }

  const personOccurrences = new Map<string, number>();
  let maxGen = 0;

  function buildSubtree(
    person: Person,
    generation: number,
    pathKey: string,
    branch: 'root' | 'paternal' | 'maternal',
    ancestorsInPath: Set<string>
  ): InternalTreeNode {
    if (generation > maxGen) maxGen = generation;
    personOccurrences.set(person.id, (personOccurrences.get(person.id) || 0) + 1);

    const father = person.fatherId ? data.people[person.fatherId] : undefined;
    const mother = person.motherId ? data.people[person.motherId] : undefined;
    const hasParents = Boolean(father || mother);
    const hasProposedParent = Boolean(
      (father && father.status === 'proposed') || (mother && mother.status === 'proposed')
    );

    const isCollapsed = collapsedKeys.has(pathKey);
    const parents: InternalTreeNode[] = [];

    if (!isCollapsed && generation < maxDepth) {
      const nextAncestors = new Set(ancestorsInPath);
      nextAncestors.add(person.id);

      if (father && !nextAncestors.has(father.id)) {
        const nextBranch = generation === 0 ? 'paternal' : branch;
        parents.push(
          buildSubtree(father, generation + 1, `${pathKey}.F`, nextBranch, nextAncestors)
        );
      }
      if (mother && !nextAncestors.has(mother.id)) {
        const nextBranch = generation === 0 ? 'maternal' : branch;
        parents.push(
          buildSubtree(mother, generation + 1, `${pathKey}.M`, nextBranch, nextAncestors)
        );
      }
    }

    let subtreeWidth = cardWidth;
    if (parents.length === 1) {
      subtreeWidth = Math.max(cardWidth, parents[0].subtreeWidth);
    } else if (parents.length === 2) {
      subtreeWidth = Math.max(
        cardWidth,
        parents[0].subtreeWidth + hGap + parents[1].subtreeWidth
      );
    }

    return {
      nodeKey: pathKey,
      personId: person.id,
      person,
      generation,
      branch,
      parents,
      hasParents,
      hasProposedParent,
      isCollapsed,
      subtreeWidth,
      xCenter: 0,
    };
  }

  const rootInternal = buildSubtree(rootPerson, 0, 'root', 'root', new Set());

  // Assign X coordinates recursively from left edge
  function assignX(node: InternalTreeNode, leftX: number) {
    if (node.parents.length === 0) {
      node.xCenter = leftX + node.subtreeWidth / 2;
      return;
    }

    if (node.parents.length === 1) {
      assignX(node.parents[0], leftX);
      node.xCenter = node.parents[0].xCenter;
      return;
    }

    const leftParent = node.parents[0];
    const rightParent = node.parents[1];
    assignX(leftParent, leftX);
    assignX(rightParent, leftX + leftParent.subtreeWidth + hGap);
    node.xCenter = (leftParent.xCenter + rightParent.xCenter) / 2;
  }

  const startX = canvasPadding + labelGutter;
  assignX(rootInternal, startX);

  // Bottom-to-top Y coordinate: highest generation at top, generation 0 (root) at bottom!
  const rowStep = cardHeight + vGap;
  const getRowY = (gen: number) => canvasPadding + (maxGen - gen) * rowStep;

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];

  function flatten(node: InternalTreeNode): LayoutNode {
    const y = getRowY(node.generation);
    const x = node.xCenter - cardWidth / 2;

    const layoutNode: LayoutNode = {
      nodeKey: node.nodeKey,
      personId: node.personId,
      person: node.person,
      generation: node.generation,
      branch: node.branch,
      x,
      y,
      width: cardWidth,
      height: cardHeight,
      hasParents: node.hasParents,
      hasProposedParent: node.hasProposedParent,
      isCollapsed: node.isCollapsed,
      isCommonAncestor: (personOccurrences.get(node.personId) || 0) > 1,
    };

    nodes.push(layoutNode);

    for (const parent of node.parents) {
      const parentLayout = flatten(parent);
      edges.push({
        id: `${node.nodeKey}->${parent.nodeKey}`,
        fromNodeKey: node.nodeKey,
        toNodeKey: parent.nodeKey,
        fromX: layoutNode.x + layoutNode.width / 2,
        fromY: layoutNode.y, // top edge of child card
        toX: parentLayout.x + parentLayout.width / 2,
        toY: parentLayout.y + parentLayout.height, // bottom edge of parent card
        proposed: parent.person.status === 'proposed',
        branch: parent.branch,
      });
    }

    return layoutNode;
  }

  const rootNode = flatten(rootInternal);

  const rows: GenerationRow[] = [];
  for (let g = 0; g <= maxGen; g++) {
    const meta = getGenerationMeta(g);
    rows.push({
      generation: g,
      numberLabel: meta.numberLabel,
      fullLabel: meta.fullLabel,
      shortLabel: meta.shortLabel,
      y: getRowY(g),
      height: cardHeight,
    });
  }

  const totalWidth = startX + rootInternal.subtreeWidth + canvasPadding;
  const totalHeight = canvasPadding * 2 + (maxGen + 1) * cardHeight + maxGen * vGap;

  return {
    nodes,
    edges,
    rows,
    width: Math.max(totalWidth, mode === 'mobile' ? 360 : 720),
    height: Math.max(totalHeight, 480),
    rootNode,
  };
}
