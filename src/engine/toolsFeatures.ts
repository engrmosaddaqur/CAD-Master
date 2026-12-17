import {
  createId,
  dist,
  getEntityBBox,
  getEntityGeometricSummary,
  radToDeg,
} from './math';
import { UNIT_DEFINITIONS } from './units';
import { resolveCadFieldValue } from './insertImporters';
import type {
  CadEntity,
  CadStandardsConfig,
  DataLinkEntry,
  DrawingDocument,
  LinetypeName,
  Point2D,
  TableEntity,
  UnitName,
} from './types';

/* ============================================================================
 * 1. DRAW ORDER (DRAWORDER)
 * ========================================================================== */
export type DrawOrderMode =
  | 'front'
  | 'back'
  | 'above'
  | 'below'
  | 'text_front'
  | 'hatch_back';

const ANNOTATION_TYPES = new Set<CadEntity['type']>([
  'text',
  'mtext',
  'attdef',
  'dimension',
  'leader',
  'table',
]);

export function applyDrawOrder(
  entities: CadEntity[],
  selectedIds: Set<string>,
  mode: DrawOrderMode,
  referenceIds?: Set<string>
): CadEntity[] {
  if (entities.length <= 1) return entities;

  if (mode === 'text_front') {
    const rest = entities.filter((e) => !ANNOTATION_TYPES.has(e.type));
    const annos = entities.filter((e) => ANNOTATION_TYPES.has(e.type));
    return [...rest, ...annos];
  }

  if (mode === 'hatch_back') {
    const isBack = (e: CadEntity) =>
      e.type === 'hatch' || (e.type === 'polyline' && Boolean(e.wipeout));
    const hatches = entities.filter(isBack);
    const rest = entities.filter((e) => !isBack(e));
    return [...hatches, ...rest];
  }

  if (selectedIds.size === 0) return entities;

  const picked = entities.filter((e) => selectedIds.has(e.id));
  if (picked.length === 0) return entities;
  const remaining = entities.filter((e) => !selectedIds.has(e.id));

  if (mode === 'front') {
    return [...remaining, ...picked];
  }
  if (mode === 'back') {
    return [...picked, ...remaining];
  }

  // Above / Below: step one position toward front/back relative to neighbors or referenceIds
  if (referenceIds && referenceIds.size > 0) {
    const refIndices = remaining
      .map((e, i) => (referenceIds.has(e.id) ? i : -1))
      .filter((i) => i >= 0);
    if (refIndices.length > 0) {
      const insertAt =
        mode === 'above'
          ? Math.max(...refIndices) + 1
          : Math.min(...refIndices);
      return [
        ...remaining.slice(0, insertAt),
        ...picked,
        ...remaining.slice(insertAt),
      ];
    }
  }

  if (mode === 'above') {
    const lastIdx = entities.reduce(
      (acc, e, i) => (selectedIds.has(e.id) ? Math.max(acc, i) : acc),
      -1
    );
    const targetAfter = Math.min(entities.length - 1, lastIdx + 1);
    const anchorEnt = entities[targetAfter];
    if (!anchorEnt || selectedIds.has(anchorEnt.id)) {
      return [...remaining, ...picked];
    }
    const anchorInRem = remaining.findIndex((e) => e.id === anchorEnt.id);
    const pos = anchorInRem >= 0 ? anchorInRem + 1 : remaining.length;
    return [...remaining.slice(0, pos), ...picked, ...remaining.slice(pos)];
  }

  // below
  const firstIdx = entities.findIndex((e) => selectedIds.has(e.id));
  const targetBefore = Math.max(0, firstIdx - 1);
  const anchorEnt = entities[targetBefore];
  if (!anchorEnt || selectedIds.has(anchorEnt.id)) {
    return [...picked, ...remaining];
  }
  const anchorInRem = remaining.findIndex((e) => e.id === anchorEnt.id);
  const pos = anchorInRem >= 0 ? anchorInRem : 0;
  return [...remaining.slice(0, pos), ...picked, ...remaining.slice(pos)];
}

/* ============================================================================
 * 2. SPELLING CHECKER (SPELL)
 * ========================================================================== */
export interface SpellingIssue {
  id: string;
  entityId: string;
  entityType: CadEntity['type'];
  locationLabel: string;
  word: string;
  context: string;
  suggestions: string[];
  cellRow?: number;
  cellCol?: number;
}

const COMMON_CAD_TYPOS: Record<string, string[]> = {
  architecure: ['architecture'],
  architeture: ['architecture'],
  architecural: ['architectural'],
  structral: ['structural'],
  eletrical: ['electrical'],
  electircal: ['electrical'],
  mechnical: ['mechanical'],
  pluming: ['plumbing'],
  plumbng: ['plumbing'],
  dimenion: ['dimension'],
  dimesion: ['dimension'],
  dimenson: ['dimension'],
  secton: ['section'],
  setion: ['section'],
  elevaton: ['elevation'],
  elevtion: ['elevation'],
  foudation: ['foundation'],
  foundaton: ['foundation'],
  concret: ['concrete'],
  concrte: ['concrete'],
  colunm: ['column'],
  colum: ['column'],
  rebar: ['rebar'],
  windw: ['window'],
  widow: ['window'],
  dorr: ['door'],
  floro: ['floor'],
  florr: ['floor'],
  ceilling: ['ceiling'],
  cieling: ['ceiling'],
  parapet: ['parapet'],
  parapett: ['parapet'],
  staircas: ['staircase'],
  coridor: ['corridor'],
  corrdor: ['corridor'],
  balcny: ['balcony'],
  kitchn: ['kitchen'],
  bathrom: ['bathroom'],
  bedrom: ['bedroom'],
  garag: ['garage'],
  entrence: ['entrance'],
  entrace: ['entrance'],
  exisiting: ['existing'],
  propposed: ['proposed'],
  proposd: ['proposed'],
  demoltion: ['demolition'],
  scheudle: ['schedule'],
  shedule: ['schedule'],
  specfication: ['specification'],
  sepcification: ['specification'],
  tolerence: ['tolerance'],
  tolernace: ['tolerance'],
  alinment: ['alignment'],
  allignment: ['alignment'],
  centerlin: ['centerline'],
  centrelin: ['centerline'],
  boundry: ['boundary'],
  boundery: ['boundary'],
  drwing: ['drawing'],
  drawng: ['drawing'],
  layot: ['layout'],
  layput: ['layout'],
  revison: ['revision'],
  revion: ['revision'],
  approvd: ['approved'],
  aprovved: ['approved'],
  chekd: ['checked'],
  chcked: ['checked'],
  matrial: ['material'],
  materail: ['material'],
  steelwork: ['steelwork'],
  steell: ['steel'],
  aluminim: ['aluminum', 'aluminium'],
  alumium: ['aluminum', 'aluminium'],
  diamter: ['diameter'],
  diametr: ['diameter'],
  raduis: ['radius'],
  radios: ['radius'],
  perimetr: ['perimeter'],
  lenght: ['length'],
  widht: ['width'],
  heigth: ['height'],
  hight: ['height'],
  thikness: ['thickness'],
  thicknes: ['thickness'],
  offest: ['offset'],
  offet: ['offset'],
  parrallel: ['parallel'],
  paralel: ['parallel'],
  perpendiclar: ['perpendicular'],
  tanget: ['tangent'],
  horzontal: ['horizontal'],
  vertcal: ['vertical'],
  verticle: ['vertical'],
  symetrical: ['symmetrical'],
  symetric: ['symmetric'],
  isometirc: ['isometric'],
  isometic: ['isometric'],
  orthograhic: ['orthographic'],
  refernce: ['reference'],
  refrence: ['reference'],
  standrd: ['standard'],
  standart: ['standard'],
  deatil: ['detail'],
  detial: ['detail'],
  genral: ['general'],
  generel: ['general'],
  nots: ['notes'],
  notee: ['note'],
  labl: ['label'],
  lable: ['label'],
  titel: ['title'],
  tite: ['title'],
  scal: ['scale'],
  sacle: ['scale'],
  unites: ['units'],
  milimeter: ['millimeter'],
  milimeters: ['millimeters'],
  centemeter: ['centimeter'],
  kilomter: ['kilometer'],
  proejct: ['project'],
  projct: ['project'],
  clinet: ['client'],
  cleint: ['client'],
  enginer: ['engineer'],
  engineeer: ['engineer'],
  engneer: ['engineer'],
  railway: ['railway'],
  railwy: ['railway'],
  raill: ['rail'],
  sleepr: ['sleeper'],
  slepper: ['sleeper'],
  ballst: ['ballast'],
  balast: ['ballast'],
  embankmnt: ['embankment'],
  culvrt: ['culvert'],
  abutemnt: ['abutment'],
  abuttment: ['abutment'],
  cantilevr: ['cantilever'],
  reinfroced: ['reinforced'],
  reinforcd: ['reinforced'],
  prestressd: ['prestressed'],
  teh: ['the'],
  recieve: ['receive'],
  seperate: ['separate'],
  occurence: ['occurrence'],
  calender: ['calendar'],
  definately: ['definitely'],
  untill: ['until'],
  wich: ['which'],
  adn: ['and'],
};

const KNOWN_CAD_DICTIONARY = new Set<string>([
  'a', 'about', 'above', 'access', 'across', 'act', 'action', 'active', 'add', 'adjust',
  'after', 'air', 'aisle', 'alarm', 'align', 'alignment', 'all', 'allow', 'alloy',
  'along', 'also', 'alt', 'alternate', 'aluminum', 'aluminium', 'am', 'ambient',
  'anchor', 'and', 'angle', 'angular', 'anno', 'annotation', 'annotative', 'ansi',
  'any', 'app', 'applied', 'apply', 'approx', 'approved', 'apr', 'arc', 'arch',
  'architect', 'architectural', 'architecture', 'area', 'are', 'arm', 'around',
  'array', 'arrow', 'as', 'asbuilt', 'ashlar', 'assembly', 'at', 'attach', 'attic',
  'attribute', 'audit', 'aug', 'author', 'auto', 'aux', 'auxiliary', 'average', 'axis',
  'back', 'background', 'balcony', 'ballast', 'bar', 'base', 'baseline', 'basement',
  'basin', 'bath', 'bathroom', 'bay', 'be', 'beam', 'bearing', 'bed', 'bedroom',
  'before', 'below', 'bench', 'bend', 'bent', 'between', 'bevel', 'bldg', 'blk',
  'block', 'board', 'body', 'boiler', 'bolt', 'bond', 'border', 'bore', 'bot',
  'both', 'bottom', 'bound', 'boundary', 'box', 'brace', 'bracket', 'branch',
  'brass', 'break', 'brick', 'bridge', 'broken', 'bronze', 'building', 'built',
  'bulb', 'bulkhead', 'by', 'bylayer', 'byblock', 'cab', 'cabinet', 'cable', 'cad',
  'calc', 'calibrate', 'callout', 'cam', 'camera', 'can', 'canal', 'canopy',
  'cantilever', 'cap', 'capacity', 'car', 'card', 'case', 'cast', 'catwalk', 'cc',
  'ceiling', 'cell', 'cement', 'center', 'centerline', 'centimeter', 'central',
  'centroid', 'ceramic', 'chain', 'chair', 'chamber', 'chamfer', 'change', 'channel',
  'char', 'check', 'checked', 'chemical', 'chiller', 'chimney', 'chord', 'circle',
  'circuit', 'civil', 'clamp', 'class', 'clay', 'clean', 'clear', 'clearance',
  'client', 'clip', 'clock', 'close', 'closed', 'closet', 'cm', 'cmu', 'coat',
  'code', 'coil', 'col', 'cold', 'collar', 'color', 'column', 'combined', 'command',
  'comment', 'commercial', 'common', 'compact', 'complete', 'component', 'composite',
  'compound', 'conc', 'concrete', 'conduit', 'cone', 'config', 'connect',
  'connection', 'connector', 'const', 'construction', 'contact', 'contain',
  'continuous', 'contour', 'contract', 'contractor', 'control', 'conv', 'conveyor',
  'cool', 'cooling', 'coord', 'coordinate', 'coordinates', 'copper', 'copy',
  'core', 'corner', 'corridor', 'cost', 'count', 'counter', 'coupling', 'course',
  'cover', 'crane', 'crawl', 'create', 'crest', 'cross', 'crossing', 'crown',
  'ct', 'ctr', 'cu', 'culvert', 'curb', 'current', 'curtain', 'curve', 'custom',
  'cut', 'cycle', 'cylinder', 'cylindrical', 'd', 'damper', 'data', 'date',
  'datum', 'day', 'dbl', 'dead', 'dec', 'deck', 'deep', 'default', 'deflection',
  'deg', 'degree', 'degrees', 'delete', 'delta', 'demo', 'demolition', 'density',
  'depth', 'design', 'designer', 'desk', 'det', 'detail', 'details', 'detector',
  'dev', 'device', 'dgn', 'dia', 'diagonal', 'diagram', 'diameter', 'dim',
  'dimension', 'dimensions', 'dining', 'dir', 'direction', 'disabled', 'disc',
  'discharge', 'display', 'dist', 'distance', 'distribution', 'div', 'divide',
  'dn', 'do', 'doc', 'dock', 'document', 'dogleg', 'door', 'doors', 'dot',
  'double', 'down', 'drain', 'drainage', 'draw', 'drawing', 'drawings', 'drg',
  'drive', 'drn', 'drop', 'drywall', 'duct', 'due', 'dump', 'duplex', 'dust',
  'dwg', 'dwgs', 'dxf', 'dynamic', 'each', 'earth', 'east', 'edge', 'edit',
  'effect', 'effluent', 'elbow', 'elec', 'electric', 'electrical', 'elev',
  'elevation', 'elevator', 'ellipse', 'elv', 'embankment', 'embed', 'embedded',
  'emergency', 'empty', 'enabled', 'enclosure', 'end', 'eng', 'engineer',
  'engineering', 'enter', 'entire', 'entity', 'entrance', 'entry', 'envelope',
  'eq', 'equal', 'equip', 'equipment', 'erase', 'error', 'escape', 'est',
  'estimate', 'etc', 'eval', 'ex', 'excavation', 'except', 'exhaust', 'existing',
  'exit', 'expand', 'expansion', 'explode', 'export', 'ext', 'extend', 'extension',
  'exterior', 'external', 'extra', 'extract', 'extrude', 'eye', 'fab', 'fabric',
  'face', 'facility', 'factor', 'factory', 'fade', 'fan', 'far', 'fast',
  'fastener', 'faucet', 'feb', 'feed', 'feet', 'female', 'fence', 'fiber',
  'field', 'file', 'fill', 'fillet', 'filter', 'fin', 'final', 'finish',
  'finished', 'fire', 'first', 'fit', 'fitting', 'fix', 'fixed', 'fixture',
  'fixtures', 'fl', 'flange', 'flash', 'flashing', 'flat', 'flex', 'flexible',
  'floor', 'flow', 'flue', 'flush', 'foot', 'footing', 'for', 'force', 'form',
  'format', 'found', 'foundation', 'fps', 'frame', 'framing', 'free', 'freeze',
  'fresh', 'from', 'front', 'frozen', 'ft', 'fuel', 'full', 'furn', 'furniture',
  'fuse', 'future', 'gable', 'galv', 'galvanized', 'gap', 'garage', 'gas',
  'gate', 'gauge', 'gen', 'general', 'generator', 'geo', 'geographic', 'geometry',
  'gfi', 'girder', 'glass', 'glazing', 'global', 'glulam', 'grade', 'gradient',
  'granite', 'grass', 'grate', 'gravel', 'gray', 'grease', 'green', 'grid',
  'grille', 'grnd', 'grout', 'ground', 'group', 'guard', 'guardrail', 'guide',
  'gutter', 'gypsum', 'hall', 'hallway', 'hand', 'handle', 'handrail', 'hanger',
  'hard', 'hardware', 'hatch', 'haul', 'head', 'header', 'headroom', 'heat',
  'heater', 'heating', 'heavy', 'height', 'helix', 'hex', 'hidden', 'hide',
  'high', 'hinge', 'hip', 'hold', 'hole', 'hollow', 'home', 'hood', 'hook',
  'horiz', 'horizontal', 'hose', 'hot', 'hour', 'house', 'hr', 'hvac', 'hydrant',
  'hydraulic', 'i', 'id', 'if', 'ign', 'img', 'imperial', 'import', 'in', 'inc',
  'inch', 'inches', 'include', 'incl', 'index', 'industrial', 'info', 'inlet',
  'inner', 'input', 'ins', 'insert', 'inside', 'inspect', 'install', 'installed',
  'insul', 'insulated', 'insulation', 'int', 'intake', 'integral', 'interior',
  'internal', 'intersect', 'intersection', 'into', 'inv', 'invert', 'iron',
  'iso', 'isolate', 'isometric', 'issue', 'issued', 'item', 'items', 'jack',
  'jamb', 'jan', 'join', 'joint', 'joist', 'jul', 'jun', 'junction', 'keep',
  'key', 'keynote', 'kg', 'kitchen', 'km', 'knee', 'knob', 'kn', 'kpa', 'kw',
  'l', 'lab', 'label', 'ladder', 'lag', 'lamp', 'land', 'landing', 'landscape',
  'lane', 'lap', 'large', 'laser', 'last', 'lat', 'latch', 'lateral', 'lath',
  'lathe', 'latitude', 'lav', 'lavatory', 'law', 'layer', 'layers', 'layout',
  'lb', 'lbs', 'lead', 'leader', 'left', 'leg', 'legend', 'len', 'length',
  'lens', 'less', 'letter', 'level', 'levels', 'lever', 'library', 'lid', 'lift',
  'light', 'lighting', 'limit', 'limits', 'line', 'linear', 'lines', 'linetype',
  'lineweight', 'link', 'lintel', 'list', 'live', 'load', 'loading', 'lobby',
  'local', 'locate', 'location', 'lock', 'locked', 'loft', 'log', 'lon', 'long',
  'longitude', 'loop', 'lot', 'louver', 'low', 'lower', 'lp', 'lt', 'lug',
  'lumber', 'lumen', 'lv', 'lwt', 'm', 'machine', 'machined', 'main', 'make',
  'male', 'man', 'manage', 'manager', 'manhole', 'manifold', 'manual', 'map',
  'mar', 'marble', 'margin', 'mark', 'marked', 'marker', 'markup', 'mask',
  'masonry', 'mass', 'master', 'mat', 'match', 'material', 'materials', 'matrix',
  'max', 'maximum', 'may', 'mech', 'mechanical', 'med', 'median', 'medium', 'meet',
  'member', 'membrane', 'mep', 'mesh', 'metal', 'meter', 'meters', 'method',
  'metric', 'mezzanine', 'mi', 'mid', 'middle', 'midpoint', 'mile', 'mill',
  'millimeter', 'millimeters', 'min', 'minimum', 'minor', 'minus', 'mirror',
  'misc', 'miter', 'mix', 'mm', 'mod', 'mode', 'model', 'modify', 'module',
  'moment', 'mono', 'monochrome', 'more', 'mortar', 'motor', 'mount', 'mounted',
  'mounting', 'move', 'mpa', 'msg', 'mtext', 'mullion', 'multi', 'multileader',
  'multiline', 'multiple', 'n', 'nail', 'name', 'named', 'natural', 'nav',
  'near', 'nearest', 'neck', 'need', 'net', 'network', 'neutral', 'new', 'next',
  'nic', 'no', 'node', 'nom', 'nominal', 'non', 'none', 'normal', 'north', 'nos',
  'nose', 'not', 'note', 'notes', 'nov', 'nozzle', 'nts', 'num', 'number', 'nut',
  'obj', 'object', 'objects', 'oblique', 'oc', 'oct', 'od', 'of', 'off',
  'office', 'offset', 'oil', 'ok', 'old', 'ole', 'on', 'one', 'only', 'open',
  'opening', 'openings', 'op', 'opt', 'option', 'optional', 'options', 'or',
  'order', 'ordinate', 'org', 'orient', 'orientation', 'origin', 'ortho',
  'orthogonal', 'orthographic', 'osnap', 'other', 'out', 'outer', 'outlet',
  'outline', 'output', 'outside', 'ov', 'over', 'overall', 'overflow', 'overhead',
  'overlap', 'overlay', 'override', 'own', 'owner', 'p', 'pad', 'page', 'paint',
  'painted', 'pair', 'palette', 'pan', 'panel', 'paper', 'par', 'para',
  'parallel', 'parapet', 'park', 'parking', 'part', 'partial', 'partition',
  'parts', 'pass', 'passage', 'path', 'patio', 'pattern', 'pave', 'pavement',
  'pc', 'pcs', 'pdf', 'ped', 'pedestal', 'pen', 'pendant', 'per', 'percent',
  'perf', 'perforated', 'perim', 'perimeter', 'perp', 'perpendicular', 'phase',
  'phone', 'photo', 'pick', 'pier', 'pilaster', 'pile', 'pillar', 'pin', 'pipe',
  'piping', 'pit', 'pitch', 'pkg', 'pl', 'place', 'placed', 'plain', 'plan',
  'plane', 'plank', 'plant', 'plaster', 'plastic', 'plate', 'platform', 'play',
  'pline', 'plot', 'plug', 'plumb', 'plumbing', 'plus', 'ply', 'plywood', 'pm',
  'pneumatic', 'point', 'points', 'polar', 'pole', 'poly', 'polygon', 'polyline',
  'pond', 'pool', 'porch', 'port', 'portal', 'pos', 'position', 'post', 'potable',
  'power', 'pp', 'pre', 'precast', 'prefab', 'prelim', 'preliminary', 'press',
  'pressure', 'prestressed', 'prev', 'previous', 'pri', 'primary', 'print',
  'private', 'pro', 'profile', 'proj', 'project', 'projected', 'projection',
  'prop', 'properties', 'property', 'proposed', 'protect', 'protection', 'psi',
  'pt', 'pts', 'public', 'pull', 'pump', 'punch', 'purge', 'purlin', 'push',
  'pvc', 'qty', 'quad', 'quadrant', 'quality', 'quantity', 'quarter', 'quick',
  'r', 'rack', 'rad', 'radiator', 'radius', 'rail', 'railing', 'railroad',
  'railway', 'rain', 'ramp', 'range', 'rate', 'rated', 'ratio', 'raw', 'ray',
  'rd', 're', 'reach', 'read', 'ready', 'rear', 'rebar', 'rec', 'recess',
  'recessed', 'rect', 'rectangle', 'rectangular', 'red', 'redline', 'reducer',
  'redraw', 'ref', 'reference', 'refresh', 'regen', 'region', 'register',
  'reinforced', 'rel', 'related', 'relay', 'release', 'rem', 'remove', 'rename',
  'render', 'repair', 'repeat', 'replace', 'req', 'reqd', 'required', 'res',
  'reserve', 'reset', 'resist', 'resilient', 'resolved', 'rest', 'restore',
  'ret', 'retain', 'retaining', 'return', 'rev', 'reverse', 'review', 'revised',
  'revision', 'revolve', 'rh', 'rib', 'ridge', 'right', 'rigid', 'rim', 'ring',
  'rise', 'riser', 'rivet', 'rm', 'road', 'rod', 'roll', 'roof', 'roofing',
  'room', 'rooms', 'root', 'rot', 'rotate', 'rotation', 'rough', 'round', 'route',
  'row', 'rows', 'rpm', 'rubber', 'rule', 'run', 'rung', 'rw', 's', 'saddle',
  'safe', 'safety', 'sand', 'sanitary', 'sash', 'sat', 'save', 'saved', 'saw',
  'sc', 'scale', 'scaled', 'scalebar', 'sched', 'schedule', 'scheme', 'screen',
  'screw', 'scribing', 'seal', 'sealant', 'seam', 'seat', 'sec', 'second',
  'secondary', 'section', 'select', 'selected', 'selection', 'self', 'semi',
  'sensor', 'sep', 'separate', 'seq', 'sequence', 'series', 'serv', 'service',
  'set', 'setting', 'settings', 'setup', 'sewer', 'sf', 'shade', 'shaded',
  'shadow', 'shaft', 'shape', 'shear', 'sheathing', 'sheet', 'sheets', 'shelf',
  'shell', 'shield', 'shift', 'shim', 'ship', 'shop', 'short', 'shoulder', 'show',
  'shower', 'shutter', 'si', 'side', 'siding', 'sign', 'signal', 'sill', 'similar',
  'simple', 'single', 'sink', 'site', 'size', 'sketch', 'skew', 'skin', 'skip',
  'slab', 'sleeve', 'slide', 'sliding', 'slip', 'slope', 'slot', 'small', 'smoke',
  'smooth', 'snap', 'socket', 'soffit', 'soil', 'solar', 'solder', 'solid',
  'solids', 'sound', 'source', 'south', 'space', 'spacer', 'spacing', 'span',
  'spare', 'spec', 'special', 'specs', 'specification', 'speed', 'sphere', 'spin',
  'spiral', 'splice', 'spline', 'split', 'spot', 'spray', 'spring', 'sprinkler',
  'sq', 'sqft', 'sqm', 'square', 'ss', 'st', 'stack', 'staff', 'stage', 'stain',
  'stainless', 'stair', 'staircase', 'stairs', 'stairway', 'stall', 'stamp',
  'stand', 'standard', 'standards', 'standpipe', 'start', 'state', 'static',
  'station', 'status', 'std', 'steam', 'steel', 'step', 'steps', 'stiffener',
  'stile', 'stirrup', 'stock', 'stone', 'stop', 'storage', 'store', 'storm',
  'story', 'str', 'straight', 'strain', 'strap', 'street', 'strength', 'stress',
  'stretch', 'stringer', 'strip', 'stroke', 'struct', 'structural', 'structure',
  'strut', 'stud', 'studio', 'style', 'styles', 'sub', 'subject', 'suite',
  'summary', 'sump', 'sun', 'sup', 'super', 'supply', 'support', 'surface',
  'survey', 'suspend', 'suspended', 'sw', 'sweep', 'swing', 'switch', 'sym',
  'symbol', 'symmetric', 'symmetrical', 'sys', 'system', 'systems', 't', 'tab',
  'table', 'tabs', 'tag', 'tags', 'tail', 'take', 'tan', 'tangent', 'tank',
  'tap', 'taper', 'tapered', 'target', 'tb', 'tech', 'technical', 'tee', 'tel',
  'telecom', 'temp', 'tempered', 'template', 'tension', 'term', 'terminal',
  'terrace', 'test', 'text', 'texture', 'than', 'that', 'the', 'their', 'them',
  'then', 'thermal', 'thick', 'thickness', 'thin', 'third', 'this', 'thread',
  'threaded', 'three', 'threshold', 'throat', 'through', 'thru', 'tie', 'tile',
  'timber', 'time', 'tin', 'tint', 'title', 'titleblock', 'to', 'toe', 'toggle',
  'tol', 'tolerance', 'ton', 'tool', 'tools', 'top', 'torus', 'total', 'touch',
  'tower', 'track', 'tracking', 'traffic', 'trans', 'transfer', 'transformer',
  'transit', 'translate', 'transparent', 'transparency', 'trap', 'tread', 'treat',
  'treated', 'tree', 'trench', 'trim', 'triple', 'trough', 'true', 'trunk',
  'truss', 'tube', 'tubular', 'tunnel', 'turn', 'two', 'typ', 'type', 'typical',
  'u', 'ucs', 'ul', 'under', 'underlay', 'underground', 'ungroup', 'union',
  'unit', 'unitless', 'units', 'universal', 'unlock', 'up', 'update', 'upper',
  'urinal', 'use', 'used', 'user', 'using', 'util', 'utility', 'v', 'vac',
  'vacuum', 'val', 'valley', 'value', 'valve', 'vanity', 'var', 'variable',
  'vault', 'vba', 'vector', 'vel', 'vent', 'verify', 'vert', 'vertical',
  'vessel', 'vestibule', 'via', 'view', 'viewport', 'viewports', 'vinyl',
  'visible', 'visual', 'void', 'volt', 'voltage', 'volume', 'vp', 'vs', 'w',
  'walk', 'walkway', 'wall', 'walls', 'warehouse', 'warm', 'wash', 'washer',
  'waste', 'water', 'waterproof', 'watt', 'way', 'wc', 'wd', 'we', 'web',
  'wedge', 'weight', 'weld', 'welded', 'west', 'wet', 'wheel', 'when', 'where',
  'which', 'while', 'white', 'whole', 'wide', 'width', 'win', 'wind', 'window',
  'windows', 'wing', 'winter', 'wipeout', 'wire', 'wireframe', 'wiring', 'with',
  'within', 'without', 'wmf', 'wood', 'work', 'workspace', 'wp', 'wrap', 'write',
  'x', 'xline', 'xray', 'xref', 'y', 'yard', 'yd', 'year', 'yellow', 'yes',
  'yield', 'z', 'zero', 'zigzag', 'zone', 'zoom',
]);

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function findSuggestions(word: string): string[] {
  const lower = word.toLowerCase();
  if (COMMON_CAD_TYPOS[lower]) return COMMON_CAD_TYPOS[lower];
  const scored: Array<{ w: string; d: number }> = [];
  for (const cand of KNOWN_CAD_DICTIONARY) {
    if (Math.abs(cand.length - lower.length) > 2) continue;
    const d = levenshtein(lower, cand);
    if (d <= 2) {
      scored.push({ w: cand, d });
    }
  }
  scored.sort((a, b) => a.d - b.d || a.w.localeCompare(b.w));
  return scored.slice(0, 5).map((s) => s.w);
}

function matchOriginalCase(original: string, replacement: string): string {
  if (!original) return replacement;
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function collectTextTokens(
  text: string,
  extraIgnore: Set<string>,
  cb: (word: string) => void
): void {
  const stripped = text.replace(/%<[^>]+>%/g, ' ').replace(/\{\{[^}]+\}\}/g, ' ');
  const re = /\b[A-Za-z][A-Za-z']{1,}\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stripped)) !== null) {
    const token = m[0];
    const lower = token.toLowerCase();
    // Skip short all-caps technical designators like DN, EL, MK, HVAC
    if (token.length <= 3 && token === token.toUpperCase()) continue;
    if (extraIgnore.has(lower) || KNOWN_CAD_DICTIONARY.has(lower)) continue;
    cb(token);
  }
}

export function auditDrawingSpelling(
  entities: CadEntity[],
  ignoreWords: string[] = []
): SpellingIssue[] {
  const extraIgnore = new Set(ignoreWords.map((w) => w.toLowerCase()));
  const issues: SpellingIssue[] = [];

  for (const ent of entities) {
    if (ent.type === 'text' || ent.type === 'mtext') {
      const seenInEnt = new Set<string>();
      collectTextTokens(ent.text, extraIgnore, (word) => {
        if (seenInEnt.has(word)) return;
        seenInEnt.add(word);
        issues.push({
          id: createId('spell'),
          entityId: ent.id,
          entityType: ent.type,
          locationLabel: ent.type === 'mtext' ? 'MText' : 'Text',
          word,
          context: ent.text.slice(0, 80),
          suggestions: findSuggestions(word),
        });
      });
    } else if (ent.type === 'leader' && ent.text) {
      const seenInEnt = new Set<string>();
      collectTextTokens(ent.text, extraIgnore, (word) => {
        if (seenInEnt.has(word)) return;
        seenInEnt.add(word);
        issues.push({
          id: createId('spell'),
          entityId: ent.id,
          entityType: ent.type,
          locationLabel: ent.isMulti ? 'Multileader' : 'Leader',
          word,
          context: ent.text.slice(0, 80),
          suggestions: findSuggestions(word),
        });
      });
    } else if (ent.type === 'dimension' && ent.overrideText) {
      const seenInEnt = new Set<string>();
      collectTextTokens(ent.overrideText, extraIgnore, (word) => {
        if (seenInEnt.has(word)) return;
        seenInEnt.add(word);
        issues.push({
          id: createId('spell'),
          entityId: ent.id,
          entityType: ent.type,
          locationLabel: 'Dimension Override',
          word,
          context: ent.overrideText!.slice(0, 80),
          suggestions: findSuggestions(word),
        });
      });
    } else if (ent.type === 'attdef' && ent.defaultValue) {
      const seenInEnt = new Set<string>();
      collectTextTokens(ent.defaultValue, extraIgnore, (word) => {
        if (seenInEnt.has(word)) return;
        seenInEnt.add(word);
        issues.push({
          id: createId('spell'),
          entityId: ent.id,
          entityType: ent.type,
          locationLabel: `Attribute (${ent.tag})`,
          word,
          context: ent.defaultValue.slice(0, 80),
          suggestions: findSuggestions(word),
        });
      });
    } else if (ent.type === 'table') {
      for (let r = 0; r < ent.cells.length; r++) {
        for (let c = 0; c < (ent.cells[r]?.length || 0); c++) {
          const cellVal = ent.cells[r][c] || '';
          const seenInCell = new Set<string>();
          collectTextTokens(cellVal, extraIgnore, (word) => {
            if (seenInCell.has(word)) return;
            seenInCell.add(word);
            issues.push({
              id: createId('spell'),
              entityId: ent.id,
              entityType: ent.type,
              locationLabel: `Table R${r + 1}C${c + 1}`,
              word,
              context: cellVal.slice(0, 80),
              suggestions: findSuggestions(word),
              cellRow: r,
              cellCol: c,
            });
          });
        }
      }
    }
  }
  return issues;
}

export function applySpellingReplacement(
  entities: CadEntity[],
  issue: SpellingIssue,
  replacement: string
): CadEntity[] {
  const escaped = issue.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`\\b${escaped}\\b`, 'g');
  const formatted = matchOriginalCase(issue.word, replacement);

  return entities.map((ent) => {
    if (ent.id !== issue.entityId) return ent;
    if (ent.type === 'text' || ent.type === 'mtext') {
      return { ...ent, text: ent.text.replace(wordRe, formatted) };
    }
    if (ent.type === 'leader') {
      return { ...ent, text: ent.text.replace(wordRe, formatted) };
    }
    if (ent.type === 'dimension' && ent.overrideText) {
      return { ...ent, overrideText: ent.overrideText.replace(wordRe, formatted) };
    }
    if (ent.type === 'attdef') {
      return { ...ent, defaultValue: ent.defaultValue.replace(wordRe, formatted) };
    }
    if (
      ent.type === 'table' &&
      issue.cellRow !== undefined &&
      issue.cellCol !== undefined
    ) {
      const nextCells = ent.cells.map((row, ri) =>
        ri === issue.cellRow
          ? row.map((val, ci) =>
              ci === issue.cellCol ? val.replace(wordRe, formatted) : val
            )
          : row
      );
      return { ...ent, cells: nextCells };
    }
    return ent;
  });
}

/* ============================================================================
 * 3. UPDATE FIELDS (UPDATEFIELD)
 * ========================================================================== */
const FIELD_TOKEN_MAP: Record<string, string> = {
  FILENAME: 'Filename',
  DRAWINGNAME: 'Filename',
  FILE: 'Filename',
  AUTHOR: 'Author',
  TITLE: 'Title',
  SUBJECT: 'Subject',
  DATE: 'Date',
  PLOTDATE: 'PlotDate',
  CREATEDATE: 'CreateDate',
  SAVEDATE: 'SaveDate',
  UNITS: 'DrawingUnits',
  DRAWINGUNITS: 'DrawingUnits',
  LAYER: 'ActiveLayer',
  ACTIVELAYER: 'ActiveLayer',
  SCALE: 'AnnotationScale',
  CANNOSCALE: 'AnnotationScale',
  ANNOTATIONSCALE: 'AnnotationScale',
  LAYOUT: 'LayoutName',
  LAYOUTNAME: 'LayoutName',
  PAPERSIZE: 'PaperSize',
  ENTITYCOUNT: 'EntityCount',
  OBJECTS: 'EntityCount',
};

function resolveInlineFieldTokens(
  input: string,
  doc: DrawingDocument
): { next: string; changed: boolean } {
  let changed = false;
  // Support AutoCAD-style %<AcVar Key>% and mustache {{Field:Key}} / {{Key}} tokens
  const replaced = input
    .replace(/%<\s*(?:\\?AcVar\s+)?([A-Za-z0-9_]+)\s*>%/gi, (full, rawKey: string) => {
      const mapped = FIELD_TOKEN_MAP[rawKey.toUpperCase()];
      if (!mapped) return full;
      changed = true;
      return resolveCadFieldValue(mapped, doc, doc.entities, 'as_is');
    })
    .replace(/\{\{\s*(?:Field:)?([A-Za-z0-9_]+)\s*\}\}/gi, (full, rawKey: string) => {
      const mapped = FIELD_TOKEN_MAP[rawKey.toUpperCase()];
      if (!mapped) return full;
      changed = true;
      return resolveCadFieldValue(mapped, doc, doc.entities, 'as_is');
    });

  // Also refresh ISO YYYY-MM-DD dates in labels containing Date/Plot/Updated/Rev Date
  const today = new Date().toISOString().slice(0, 10);
  const dateUpdated = replaced.replace(
    /(\b(?:Date|Updated|Plot Date)\s*[:=]\s*)(\d{4}-\d{2}-\d{2})/gi,
    (full, prefix: string, oldDate: string) => {
      if (oldDate === today) return full;
      changed = true;
      return `${prefix}${today}`;
    }
  );

  return { next: dateUpdated, changed: changed || dateUpdated !== replaced };
}

export function updateDocumentFields(doc: DrawingDocument): {
  doc: DrawingDocument;
  updatedCount: number;
} {
  let updatedCount = 0;
  const updateList = (ents: CadEntity[]): CadEntity[] =>
    ents.map((ent) => {
      if (ent.type === 'text' || ent.type === 'mtext') {
        const res = resolveInlineFieldTokens(ent.text, doc);
        if (res.changed) {
          updatedCount++;
          return { ...ent, text: res.next };
        }
      } else if (ent.type === 'leader') {
        const res = resolveInlineFieldTokens(ent.text, doc);
        if (res.changed) {
          updatedCount++;
          return { ...ent, text: res.next };
        }
      } else if (ent.type === 'attdef') {
        const res = resolveInlineFieldTokens(ent.defaultValue, doc);
        if (res.changed) {
          updatedCount++;
          return { ...ent, defaultValue: res.next };
        }
      } else if (ent.type === 'table') {
        let tblChanged = false;
        const nextCells = ent.cells.map((row) =>
          row.map((val) => {
            const res = resolveInlineFieldTokens(val, doc);
            if (res.changed) {
              tblChanged = true;
              updatedCount++;
            }
            return res.next;
          })
        );
        if (tblChanged) return { ...ent, cells: nextCells };
      }
      return ent;
    });

  const nextEntities = updateList(doc.entities);
  const nextLayouts = doc.layouts.map((lay) => {
    if (lay.isModel) {
      const today = new Date().toISOString().slice(0, 10);
      if (lay.titleBlock.date !== today || lay.titleBlock.scaleLabel !== (doc.settings.annoScale || lay.titleBlock.scaleLabel)) {
        return lay;
      }
      return lay;
    }
    return {
      ...lay,
      paperEntities: lay.paperEntities ? updateList(lay.paperEntities) : lay.paperEntities,
    };
  });

  if (updatedCount === 0) return { doc, updatedCount: 0 };
  return {
    doc: {
      ...doc,
      entities: nextEntities,
      layouts: nextLayouts,
    },
    updatedCount,
  };
}

/* ============================================================================
 * 4. INQUIRY: LIST & MASSPROP
 * ========================================================================== */
export interface ListEntityReportItem {
  id: string;
  type: CadEntity['type'];
  layerName: string;
  color: string;
  linetype: string;
  lineweight: string;
  details: Array<{ label: string; value: string }>;
}

export function computeEntityListReport(
  entities: CadEntity[],
  doc: DrawingDocument
): ListEntityReportItem[] {
  const layerMap = new Map(doc.layers.map((l) => [l.id, l.name]));
  const p = doc.settings.precision ?? 2;
  const f = (n: number) => Number(n.toFixed(p));

  return entities.map((ent) => {
    const geo = getEntityGeometricSummary(ent, doc.blocks);
    const bbox = getEntityBBox(ent, doc.blocks);
    const details: Array<{ label: string; value: string }> = [
      { label: 'Handle / ID', value: ent.id },
      { label: 'Space', value: doc.layouts.find((l) => l.id === doc.activeLayoutId)?.name || 'Model' },
      {
        label: 'Bounding Box',
        value: `(${f(bbox.minX)}, ${f(bbox.minY)}) -> (${f(bbox.maxX)}, ${f(bbox.maxY)})`,
      },
    ];
    const gLen = geo.length ?? 0;
    const gArea = geo.area ?? 0;
    if (gLen > 0) details.push({ label: 'Length / Perimeter', value: `${f(gLen)}` });
    if (gArea > 0) details.push({ label: 'Area', value: `${f(gArea)}` });

    switch (ent.type) {
      case 'line':
        details.push(
          { label: 'From Point', value: `X=${f(ent.p1.x)}, Y=${f(ent.p1.y)}, Z=0` },
          { label: 'To Point', value: `X=${f(ent.p2.x)}, Y=${f(ent.p2.y)}, Z=0` },
          {
            label: 'Delta / Angle',
            value: `ΔX=${f(ent.p2.x - ent.p1.x)}, ΔY=${f(ent.p2.y - ent.p1.y)}, ∠=${f(
              radToDeg(Math.atan2(ent.p2.y - ent.p1.y, ent.p2.x - ent.p1.x))
            )}°`,
          }
        );
        break;
      case 'circle':
        details.push(
          { label: 'Center', value: `X=${f(ent.center.x)}, Y=${f(ent.center.y)}, Z=0` },
          { label: 'Radius', value: `${f(ent.radius)}` },
          { label: 'Diameter', value: `${f(ent.radius * 2)}` }
        );
        break;
      case 'arc':
        details.push(
          { label: 'Center', value: `X=${f(ent.center.x)}, Y=${f(ent.center.y)}` },
          { label: 'Radius', value: `${f(ent.radius)}` },
          { label: 'Start / End Angle', value: `${f(radToDeg(ent.startAngle))}° .. ${f(radToDeg(ent.endAngle))}°` }
        );
        break;
      case 'polyline':
        details.push(
          { label: 'Vertices', value: `${ent.points.length}` },
          { label: 'Closed', value: ent.closed ? 'Yes' : 'No' }
        );
        break;
      case 'rect':
        details.push(
          { label: 'Width × Height', value: `${f(Math.abs(ent.p2.x - ent.p1.x))} × ${f(Math.abs(ent.p2.y - ent.p1.y))}` }
        );
        break;
      case 'text':
      case 'mtext':
        details.push(
          { label: 'Position', value: `(${f(ent.position.x)}, ${f(ent.position.y)})` },
          { label: 'Height / Rotation', value: `${f(ent.height)} / ${f(ent.rotation)}°` },
          { label: 'Contents', value: ent.text }
        );
        break;
      case 'blockref':
        details.push(
          { label: 'Block Name', value: ent.blockName },
          { label: 'Insert Point', value: `(${f(ent.position.x)}, ${f(ent.position.y)})` },
          { label: 'Scale (X, Y)', value: `${f(ent.scaleX)}, ${f(ent.scaleY)}` },
          { label: 'Rotation', value: `${f(ent.rotation)}°` }
        );
        break;
      case 'hatch':
        details.push(
          { label: 'Pattern', value: ent.pattern },
          { label: 'Scale / Angle', value: `${ent.scale} / ${ent.angle}°` },
          { label: 'Islands / Holes', value: `${ent.holes?.length || 0}` }
        );
        break;
      case 'table':
        details.push({ label: 'Grid Size', value: `${ent.rows} rows × ${ent.cols} cols` });
        break;
      default:
        break;
    }

    return {
      id: ent.id,
      type: ent.type,
      layerName: layerMap.get(ent.layerId) || ent.layerId,
      color: ent.color,
      linetype: ent.linetype,
      lineweight: ent.lineweight < 0 ? 'BYLAYER' : `${ent.lineweight} mm`,
      details,
    };
  });
}

export interface MassPropertiesReport {
  regionCount: number;
  area: number;
  perimeter: number;
  centroid: Point2D;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  momentIx: number;
  momentIy: number;
}

function getPolygonMassStats(pts: Point2D[]): {
  area: number;
  perim: number;
  cx: number;
  cy: number;
  ix: number;
  iy: number;
} {
  if (pts.length < 3) {
    return { area: 0, perim: 0, cx: 0, cy: 0, ix: 0, iy: 0 };
  }
  let signedA = 0;
  let cxAcc = 0;
  let cyAcc = 0;
  let ixAcc = 0;
  let iyAcc = 0;
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    perim += dist(p0, p1);
    const cross = p0.x * p1.y - p1.x * p0.y;
    signedA += cross;
    cxAcc += (p0.x + p1.x) * cross;
    cyAcc += (p0.y + p1.y) * cross;
    ixAcc += (p0.y * p0.y + p0.y * p1.y + p1.y * p1.y) * cross;
    iyAcc += (p0.x * p0.x + p0.x * p1.x + p1.x * p1.x) * cross;
  }
  const area = Math.abs(signedA) / 2;
  if (area < 1e-9) return { area: 0, perim, cx: pts[0].x, cy: pts[0].y, ix: 0, iy: 0 };
  const factor = 1 / (6 * (signedA / 2));
  const cx = cxAcc * factor;
  const cy = cyAcc * factor;
  const ix = Math.abs(ixAcc / 12);
  const iy = Math.abs(iyAcc / 12);
  return { area, perim, cx, cy, ix, iy };
}

export function computeMassProperties(entities: CadEntity[]): MassPropertiesReport {
  let totalArea = 0;
  let totalPerim = 0;
  let weightedCx = 0;
  let weightedCy = 0;
  let totalIx = 0;
  let totalIy = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let regionCount = 0;

  const includePt = (p: Point2D) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  };

  for (const ent of entities) {
    if (ent.type === 'circle') {
      regionCount++;
      const a = Math.PI * ent.radius * ent.radius;
      const perim = 2 * Math.PI * ent.radius;
      const i0 = (Math.PI * Math.pow(ent.radius, 4)) / 4;
      totalArea += a;
      totalPerim += perim;
      weightedCx += a * ent.center.x;
      weightedCy += a * ent.center.y;
      totalIx += i0 + a * ent.center.y * ent.center.y;
      totalIy += i0 + a * ent.center.x * ent.center.x;
      includePt({ x: ent.center.x - ent.radius, y: ent.center.y - ent.radius });
      includePt({ x: ent.center.x + ent.radius, y: ent.center.y + ent.radius });
    } else if (ent.type === 'rect') {
      regionCount++;
      const w = Math.abs(ent.p2.x - ent.p1.x);
      const h = Math.abs(ent.p2.y - ent.p1.y);
      const cx = (ent.p1.x + ent.p2.x) / 2;
      const cy = (ent.p1.y + ent.p2.y) / 2;
      const a = w * h;
      totalArea += a;
      totalPerim += 2 * (w + h);
      weightedCx += a * cx;
      weightedCy += a * cy;
      totalIx += (w * Math.pow(h, 3)) / 12 + a * cy * cy;
      totalIy += (h * Math.pow(w, 3)) / 12 + a * cx * cx;
      includePt(ent.p1);
      includePt(ent.p2);
    } else if (ent.type === 'ellipse') {
      regionCount++;
      const a = Math.PI * ent.rx * ent.ry;
      const perim =
        Math.PI * (3 * (ent.rx + ent.ry) - Math.sqrt((3 * ent.rx + ent.ry) * (ent.rx + 3 * ent.ry)));
      totalArea += a;
      totalPerim += perim;
      weightedCx += a * ent.center.x;
      weightedCy += a * ent.center.y;
      totalIx += (Math.PI * ent.rx * Math.pow(ent.ry, 3)) / 4 + a * ent.center.y * ent.center.y;
      totalIy += (Math.PI * ent.ry * Math.pow(ent.rx, 3)) / 4 + a * ent.center.x * ent.center.x;
      includePt({ x: ent.center.x - ent.rx, y: ent.center.y - ent.ry });
      includePt({ x: ent.center.x + ent.rx, y: ent.center.y + ent.ry });
    } else if (
      (ent.type === 'polyline' && ent.closed && ent.points.length >= 3) ||
      ent.type === 'hatch'
    ) {
      const pts = ent.type === 'hatch' ? ent.boundary : ent.points;
      if (pts.length >= 3) {
        regionCount++;
        const st = getPolygonMassStats(pts);
        totalArea += st.area;
        totalPerim += st.perim;
        weightedCx += st.area * st.cx;
        weightedCy += st.area * st.cy;
        totalIx += st.ix;
        totalIy += st.iy;
        pts.forEach(includePt);
      }
    } else if (ent.type === 'polygon') {
      regionCount++;
      const pts: Point2D[] = [];
      for (let i = 0; i < ent.sides; i++) {
        const ang = ent.rotation + (2 * Math.PI * i) / ent.sides;
        pts.push({
          x: ent.center.x + ent.radius * Math.cos(ang),
          y: ent.center.y + ent.radius * Math.sin(ang),
        });
      }
      const st = getPolygonMassStats(pts);
      totalArea += st.area;
      totalPerim += st.perim;
      weightedCx += st.area * st.cx;
      weightedCy += st.area * st.cy;
      totalIx += st.ix;
      totalIy += st.iy;
      pts.forEach(includePt);
    }
  }

  return {
    regionCount,
    area: totalArea,
    perimeter: totalPerim,
    centroid:
      totalArea > 0
        ? { x: weightedCx / totalArea, y: weightedCy / totalArea }
        : { x: 0, y: 0 },
    minX: Number.isFinite(minX) ? minX : 0,
    minY: Number.isFinite(minY) ? minY : 0,
    maxX: Number.isFinite(maxX) ? maxX : 0,
    maxY: Number.isFinite(maxY) ? maxY : 0,
    momentIx: totalIx,
    momentIy: totalIy,
  };
}

/* ============================================================================
 * 5. DATA EXTRACTION (DATAEXTRACTION) & DATA LINKS (DATALINK)
 * ========================================================================== */
export interface DataExtractionRow {
  groupKey: string;
  count: number;
  entityType: string;
  nameOrText: string;
  layer: string;
  totalLength: number;
  totalArea: number;
}

export function extractDrawingData(
  doc: DrawingDocument,
  scope: 'all' | 'selection',
  selectedIds: Set<string>,
  groupIdentical = true
): DataExtractionRow[] {
  const layerMap = new Map(doc.layers.map((l) => [l.id, l.name]));
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  const pool = lay && !lay.isModel ? lay.paperEntities || [] : doc.entities;
  const source = scope === 'selection' && selectedIds.size > 0 ? pool.filter((e) => selectedIds.has(e.id)) : pool;

  const grouped = new Map<string, DataExtractionRow>();
  for (let i = 0; i < source.length; i++) {
    const ent = source[i];
    const layer = layerMap.get(ent.layerId) || ent.layerId;
    const geo = getEntityGeometricSummary(ent, doc.blocks);
    let nameOrText = '-';
    if (ent.type === 'blockref') nameOrText = ent.blockName;
    else if (ent.type === 'text' || ent.type === 'mtext') nameOrText = ent.text.slice(0, 32);
    else if (ent.type === 'hatch') nameOrText = ent.pattern;
    else if (ent.type === 'leader') nameOrText = ent.text.slice(0, 32);
    else if (ent.type === 'attdef') nameOrText = `${ent.tag}=${ent.defaultValue}`;

    const key = groupIdentical
      ? `${ent.type}|${layer}|${nameOrText}`
      : `${ent.id}`;

    const gLen = geo.length ?? 0;
    const gArea = geo.area ?? 0;
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalLength += gLen;
      existing.totalArea += gArea;
    } else {
      grouped.set(key, {
        groupKey: key,
        count: 1,
        entityType: ent.type.toUpperCase(),
        nameOrText,
        layer,
        totalLength: gLen,
        totalArea: gArea,
      });
    }
  }
  return Array.from(grouped.values()).sort(
    (a, b) => b.count - a.count || a.entityType.localeCompare(b.entityType)
  );
}

export function extractionRowsToCsv(rows: DataExtractionRow[]): string {
  const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  const lines = ['Count,Type,Name/Label,Layer,Total Length,Total Area'];
  for (const r of rows) {
    lines.push(
      [
        r.count,
        esc(r.entityType),
        esc(r.nameOrText),
        esc(r.layer),
        r.totalLength.toFixed(2),
        r.totalArea.toFixed(2),
      ].join(',')
    );
  }
  return lines.join('\n');
}

export function buildExtractionTableEntity(
  rows: DataExtractionRow[],
  position: Point2D,
  layerId: string
): TableEntity {
  const bodyRows = rows.slice(0, 40).map((r) => [
    String(r.count),
    r.entityType,
    r.nameOrText,
    r.layer,
    r.totalLength > 0 ? r.totalLength.toFixed(1) : '-',
    r.totalArea > 0 ? r.totalArea.toFixed(1) : '-',
  ]);
  const cells = [
    ['QTY', 'TYPE', 'NAME / TEXT', 'LAYER', 'LENGTH', 'AREA'],
    ...(bodyRows.length > 0 ? bodyRows : [['0', '-', 'No Objects', '-', '-', '-']]),
  ];
  return {
    id: createId('table'),
    type: 'table',
    layerId,
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    position,
    rows: cells.length,
    cols: 6,
    rowHeights: Array.from({ length: cells.length }, () => 120),
    colWidths: [160, 240, 420, 280, 220, 220],
    cells,
    textHeight: 42,
    headerRow: true,
    headerFillColor: '#1e293b',
  };
}

export function parseCsvToDataLinkTable(raw: string): {
  headers: string[];
  rows: string[][];
} {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { headers: ['Column 1', 'Column 2'], rows: [['Value A', 'Value B']] };
  }
  const splitLine = (line: string): string[] => {
    if (line.includes('\t') && !line.includes(',')) {
      return line.split('\t').map((c) => c.trim());
    }
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const parsed = lines.map(splitLine);
  const cols = Math.max(1, ...parsed.map((r) => r.length));
  const normalizeRow = (r: string[]) =>
    Array.from({ length: cols }, (_, i) => r[i] ?? '');
  return {
    headers: normalizeRow(parsed[0]),
    rows: parsed.slice(1).map(normalizeRow),
  };
}

export function syncDataLinksInDocument(doc: DrawingDocument): {
  doc: DrawingDocument;
  syncedCount: number;
} {
  const links = doc.dataLinks || [];
  if (links.length === 0) return { doc, syncedCount: 0 };
  let syncedCount = 0;
  const linkByTableId = new Map<string, DataLinkEntry>();
  for (const l of links) {
    if (l.tableEntityId) linkByTableId.set(l.tableEntityId, l);
  }
  const nowIso = new Date().toISOString();
  const nextEntities = doc.entities.map((ent) => {
    if (ent.type !== 'table') return ent;
    const link = linkByTableId.get(ent.id);
    if (!link) return ent;
    syncedCount++;
    const allCells = [link.headers, ...link.rows];
    const cols = Math.max(1, link.headers.length);
    return {
      ...ent,
      rows: allCells.length,
      cols,
      cells: allCells,
      rowHeights: Array.from({ length: allCells.length }, (_, i) => ent.rowHeights[i] || 120),
      colWidths: Array.from({ length: cols }, (_, i) => ent.colWidths[i] || 280),
    };
  });
  return {
    doc: {
      ...doc,
      entities: nextEntities,
      dataLinks: links.map((l) => ({ ...l, updatedAt: nowIso })),
    },
    syncedCount,
  };
}

/* ============================================================================
 * 6. CAD STANDARDS (STANDARDS / CHECKSTANDARDS / LAYTRANS)
 * ========================================================================== */
export interface CadStandardIssue {
  id: string;
  category: 'layer' | 'property' | 'geometry' | 'style';
  severity: 'warning' | 'error';
  title: string;
  description: string;
  fixActionLabel: string;
  entityId?: string;
  layerName?: string;
  styleId?: string;
  styleKind?: 'text' | 'dim';
}

export const DEFAULT_STANDARDS_CONFIG: CadStandardsConfig = {
  enforceByLayer: true,
  checkZeroLength: true,
  checkUnusedStyles: true,
  requiredLayers: ['0'],
  standardFileName: 'ISO-AIA-Standard.dws',
};

export function runCadStandardsCheck(doc: DrawingDocument): CadStandardIssue[] {
  const cfg = doc.settings.standardsConfig || DEFAULT_STANDARDS_CONFIG;
  const issues: CadStandardIssue[] = [];

  const layerNames = new Set(doc.layers.map((l) => l.name.toUpperCase()));
  for (const req of cfg.requiredLayers || ['0']) {
    const trimmed = req.trim();
    if (trimmed && !layerNames.has(trimmed.toUpperCase())) {
      issues.push({
        id: createId('std'),
        category: 'layer',
        severity: 'warning',
        title: `Missing required standard layer "${trimmed}"`,
        description: `Standard "${cfg.standardFileName || 'Default'}" requires layer "${trimmed}".`,
        fixActionLabel: `Create Layer "${trimmed}"`,
        layerName: trimmed,
      });
    }
  }

  for (const ent of doc.entities) {
    if (cfg.enforceByLayer && (ent.color !== 'BYLAYER' || ent.linetype !== 'BYLAYER')) {
      issues.push({
        id: createId('std'),
        category: 'property',
        severity: 'warning',
        title: `Non-BYLAYER override on ${ent.type.toUpperCase()} (${ent.id.slice(0, 8)})`,
        description: `Color=${ent.color}, Linetype=${ent.linetype}. Standards recommend BYLAYER inheritance.`,
        fixActionLabel: 'Reset to BYLAYER',
        entityId: ent.id,
      });
    }
    if (cfg.checkZeroLength) {
      if (ent.type === 'line' && dist(ent.p1, ent.p2) < 1e-4) {
        issues.push({
          id: createId('std'),
          category: 'geometry',
          severity: 'error',
          title: `Zero-length Line (${ent.id.slice(0, 8)})`,
          description: 'Degenerate zero-length line segment fails CAD geometry checks.',
          fixActionLabel: 'Remove Degenerate Line',
          entityId: ent.id,
        });
      } else if (ent.type === 'circle' && ent.radius <= 1e-4) {
        issues.push({
          id: createId('std'),
          category: 'geometry',
          severity: 'error',
          title: `Zero-radius Circle (${ent.id.slice(0, 8)})`,
          description: 'Degenerate circle with radius <= 0.',
          fixActionLabel: 'Remove Degenerate Circle',
          entityId: ent.id,
        });
      }
    }
  }

  if (cfg.checkUnusedStyles) {
    const usedTextStyles = new Set<string>([doc.activeTextStyleId]);
    const usedDimStyles = new Set<string>([doc.activeDimStyleId]);
    for (const ent of doc.entities) {
      if ('styleId' in ent && ent.styleId) {
        if (ent.type === 'dimension') usedDimStyles.add(ent.styleId);
        else usedTextStyles.add(ent.styleId);
      }
    }
    for (const ts of doc.textStyles) {
      if (ts.name !== 'Standard' && !usedTextStyles.has(ts.id)) {
        issues.push({
          id: createId('std'),
          category: 'style',
          severity: 'warning',
          title: `Unused Text Style "${ts.name}"`,
          description: 'Text style is not referenced by any entity or current default.',
          fixActionLabel: 'Purge Style',
          styleId: ts.id,
          styleKind: 'text',
        });
      }
    }
    for (const ds of doc.dimStyles) {
      if (ds.name !== 'ISO-25' && ds.name !== 'Standard' && !usedDimStyles.has(ds.id)) {
        issues.push({
          id: createId('std'),
          category: 'style',
          severity: 'warning',
          title: `Unused Dimension Style "${ds.name}"`,
          description: 'Dimension style is not referenced by any dimension.',
          fixActionLabel: 'Purge Style',
          styleId: ds.id,
          styleKind: 'dim',
        });
      }
    }
  }

  return issues;
}

export function fixCadStandardIssue(
  doc: DrawingDocument,
  issue: CadStandardIssue
): DrawingDocument {
  if (issue.category === 'layer' && issue.layerName) {
    return {
      ...doc,
      layers: [
        ...doc.layers,
        {
          id: createId('layer'),
          name: issue.layerName,
          color: '#e2e8f0',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          visible: true,
          frozen: false,
          locked: false,
        },
      ],
    };
  }
  if (issue.category === 'property' && issue.entityId) {
    return {
      ...doc,
      entities: doc.entities.map((e) =>
        e.id === issue.entityId ? { ...e, color: 'BYLAYER', linetype: 'BYLAYER' } : e
      ),
    };
  }
  if (issue.category === 'geometry' && issue.entityId) {
    return {
      ...doc,
      entities: doc.entities.filter((e) => e.id !== issue.entityId),
    };
  }
  if (issue.category === 'style' && issue.styleId) {
    if (issue.styleKind === 'text' && doc.textStyles.length > 1) {
      return {
        ...doc,
        textStyles: doc.textStyles.filter((s) => s.id !== issue.styleId),
      };
    }
    if (issue.styleKind === 'dim' && doc.dimStyles.length > 1) {
      return {
        ...doc,
        dimStyles: doc.dimStyles.filter((d) => d.id !== issue.styleId),
      };
    }
  }
  return doc;
}

export function translateDocumentLayers(
  doc: DrawingDocument,
  mapping: Record<string, string>, // sourceLayerId -> targetLayerId
  removeEmptySourceLayers: boolean
): { doc: DrawingDocument; movedCount: number } {
  const validTargets = new Set(doc.layers.map((l) => l.id));
  const resolvedMap = new Map<string, string>();
  for (const [src, tgt] of Object.entries(mapping)) {
    if (src !== tgt && validTargets.has(tgt)) {
      resolvedMap.set(src, tgt);
    }
  }
  if (resolvedMap.size === 0) return { doc, movedCount: 0 };

  let movedCount = 0;
  const remapEnt = (e: CadEntity): CadEntity => {
    const tgt = resolvedMap.get(e.layerId);
    if (!tgt) return e;
    movedCount++;
    return { ...e, layerId: tgt };
  };

  const nextEntities = doc.entities.map(remapEnt);
  const nextLayouts = doc.layouts.map((lay) =>
    lay.paperEntities ? { ...lay, paperEntities: lay.paperEntities.map(remapEnt) } : lay
  );
  const nextSolids = (doc.solids3d || []).map((s) => {
    const tgt = resolvedMap.get(s.layerId);
    if (!tgt) return s;
    movedCount++;
    return { ...s, layerId: tgt };
  });
  const nextActiveLayer = resolvedMap.get(doc.activeLayerId) || doc.activeLayerId;

  const usedLayers = new Set<string>([nextActiveLayer, '0']);
  nextEntities.forEach((e) => usedLayers.add(e.layerId));
  nextLayouts.forEach((l) => l.paperEntities?.forEach((e) => usedLayers.add(e.layerId)));
  nextSolids.forEach((s) => usedLayers.add(s.layerId));

  const nextLayers = removeEmptySourceLayers
    ? doc.layers.filter((l) => l.id === '0' || !resolvedMap.has(l.id) || usedLayers.has(l.id))
    : doc.layers;

  return {
    doc: {
      ...doc,
      entities: nextEntities,
      layouts: nextLayouts,
      solids3d: nextSolids,
      layers: nextLayers,
      activeLayerId: nextActiveLayer,
    },
    movedCount,
  };
}

/* ============================================================================
 * 7. QUICKCALC SAFE EXPRESSION EVALUATOR
 * ========================================================================== */
export function evaluateSafeMathExpression(expr: string): {
  ok: boolean;
  value?: number;
  error?: string;
} {
  const src = expr.trim();
  if (!src) return { ok: false, error: 'Empty expression' };

  type Tok =
    | { t: 'num'; v: number }
    | { t: 'id'; v: string }
    | { t: 'op'; v: string };

  const tokens: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < src.length && /[0-9.eE]/.test(src[i])) {
        numStr += src[i++];
        if ((src[i - 1] === 'e' || src[i - 1] === 'E') && (src[i] === '+' || src[i] === '-')) {
          numStr += src[i++];
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) return { ok: false, error: `Invalid number "${numStr}"` };
      tokens.push({ t: 'num', v: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) {
        id += src[i++];
      }
      tokens.push({ t: 'id', v: id.toLowerCase() });
      continue;
    }
    if ('+-*/^%(),'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    return { ok: false, error: `Unexpected character "${ch}"` };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  const parseExpr = (): number => parseAddSub();
  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.t === 'op' && (peek()!.v === '+' || peek()!.v === '-')) {
      const op = next().v;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseMulDiv = (): number => {
    let left = parsePow();
    while (
      peek()?.t === 'op' &&
      (peek()!.v === '*' || peek()!.v === '/' || peek()!.v === '%')
    ) {
      const op = next().v;
      const right = parsePow();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  };
  const parsePow = (): number => {
    let base = parseUnary();
    if (peek()?.t === 'op' && peek()!.v === '^') {
      next();
      const exp = parsePow();
      base = Math.pow(base, exp);
    }
    return base;
  };
  const parseUnary = (): number => {
    if (peek()?.t === 'op' && peek()!.v === '-') {
      next();
      return -parseUnary();
    }
    if (peek()?.t === 'op' && peek()!.v === '+') {
      next();
      return parseUnary();
    }
    return parsePrimary();
  };
  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');
    if (tok.t === 'num') {
      next();
      return tok.v;
    }
    if (tok.t === 'op' && tok.v === '(') {
      next();
      const v = parseExpr();
      if (peek()?.t !== 'op' || peek()!.v !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      next();
      return v;
    }
    if (tok.t === 'id') {
      next();
      if (tok.v === 'pi') return Math.PI;
      if (tok.v === 'e') return Math.E;
      if (peek()?.t !== 'op' || peek()!.v !== '(') {
        throw new Error(`Unknown identifier "${tok.v}"`);
      }
      next(); // (
      const args: number[] = [];
      if (!(peek()?.t === 'op' && peek()!.v === ')')) {
        args.push(parseExpr());
        while (peek()?.t === 'op' && peek()!.v === ',') {
          next();
          args.push(parseExpr());
        }
      }
      if (peek()?.t !== 'op' || peek()!.v !== ')') {
        throw new Error(`Missing ')' after ${tok.v}(...)`);
      }
      next();
      const x = args[0] ?? 0;
      const y = args[1] ?? 0;
      switch (tok.v) {
        case 'sin':
          return Math.sin((x * Math.PI) / 180);
        case 'cos':
          return Math.cos((x * Math.PI) / 180);
        case 'tan':
          return Math.tan((x * Math.PI) / 180);
        case 'sinr':
          return Math.sin(x);
        case 'cosr':
          return Math.cos(x);
        case 'tanr':
          return Math.tan(x);
        case 'asin':
          return (Math.asin(x) * 180) / Math.PI;
        case 'acos':
          return (Math.acos(x) * 180) / Math.PI;
        case 'atan':
          return (Math.atan(x) * 180) / Math.PI;
        case 'atan2':
          return (Math.atan2(x, y) * 180) / Math.PI;
        case 'sqrt':
          if (x < 0) throw new Error('sqrt of negative value');
          return Math.sqrt(x);
        case 'abs':
          return Math.abs(x);
        case 'round':
          return Math.round(x);
        case 'floor':
          return Math.floor(x);
        case 'ceil':
          return Math.ceil(x);
        case 'ln':
          return Math.log(x);
        case 'log':
          return Math.log10(x);
        case 'deg':
          return (x * 180) / Math.PI;
        case 'rad':
          return (x * Math.PI) / 180;
        case 'hypot':
          return Math.hypot(x, y);
        case 'min':
          return Math.min(...args);
        case 'max':
          return Math.max(...args);
        case 'd2r':
          return (x * Math.PI) / 180;
        case 'r2d':
          return (x * 180) / Math.PI;
        default:
          throw new Error(`Unknown function "${tok.v}"`);
      }
    }
    throw new Error(`Unexpected token "${tok.v}"`);
  };

  try {
    const value = parseExpr();
    if (pos < tokens.length) {
      return { ok: false, error: `Unexpected trailing input near "${tokens[pos].v}"` };
    }
    if (!Number.isFinite(value)) {
      return { ok: false, error: 'Result is not finite' };
    }
    return { ok: true, value };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid math expression' };
  }
}

/* ============================================================================
 * 8. SCRIPT (.SCR) & SAFE AUTOLISP (.LSP) INTERPRETERS
 * ========================================================================== */
export interface QueuedScriptStep {
  line: string;
}

export function parseCadScriptLines(scriptText: string): string[] {
  const out: string[] = [];
  for (const rawLine of scriptText.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(';')) continue;
    // Allow space-delimited inline commands only when NOT coordinates/quoted strings
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      out.push(trimmed.slice(1, -1));
    } else {
      out.push(trimmed);
    }
  }
  return out;
}

type LispVal = string | number | boolean | null | LispVal[];

export interface LispEvalResult {
  logs: string[];
  queuedScriptLines: string[];
  alerts: string[];
  returnValue: string;
}

function tokenizeLisp(code: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < code.length) {
    const ch = code[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === ';') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '(' || ch === ')' || ch === "'") {
      tokens.push(ch);
      i++;
      continue;
    }
    if (ch === '"') {
      let s = '"';
      i++;
      while (i < code.length && code[i] !== '"') {
        if (code[i] === '\\' && i + 1 < code.length) {
          s += code[i + 1];
          i += 2;
        } else {
          s += code[i++];
        }
      }
      if (i < code.length && code[i] === '"') i++;
      s += '"';
      tokens.push(s);
      continue;
    }
    let atom = '';
    while (i < code.length && !/[\s()';"]/.test(code[i])) {
      atom += code[i++];
    }
    tokens.push(atom);
  }
  return tokens;
}

export function evaluateMiniAutoLisp(code: string): LispEvalResult {
  const tokens = tokenizeLisp(code);
  let pos = 0;

  type Ast = { kind: 'num'; v: number } | { kind: 'str'; v: string } | { kind: 'sym'; v: string } | { kind: 'list'; items: Ast[] };

  const parseForm = (): Ast => {
    const tok = tokens[pos++];
    if (tok === "'") {
      return { kind: 'list', items: [{ kind: 'sym', v: 'QUOTE' }, parseForm()] };
    }
    if (tok === '(') {
      const items: Ast[] = [];
      while (pos < tokens.length && tokens[pos] !== ')') {
        items.push(parseForm());
      }
      if (tokens[pos] === ')') pos++;
      return { kind: 'list', items };
    }
    if (tok.startsWith('"') && tok.endsWith('"')) {
      return { kind: 'str', v: tok.slice(1, -1) };
    }
    if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(tok)) {
      return { kind: 'num', v: Number(tok) };
    }
    return { kind: 'sym', v: tok.toUpperCase() };
  };

  const forms: Ast[] = [];
  while (pos < tokens.length) {
    if (tokens[pos] === ')') {
      pos++;
      continue;
    }
    forms.push(parseForm());
  }

  const env = new Map<string, LispVal>([
    ['PI', Math.PI],
    ['T', true],
    ['NIL', null],
  ]);
  const funcs = new Map<string, { params: string[]; body: Ast[] }>();
  const logs: string[] = [];
  const queuedScriptLines: string[] = [];
  const alerts: string[] = [];

  const toNum = (v: LispVal): number => (typeof v === 'number' ? v : Number(v) || 0);
  const toStr = (v: LispVal): string => {
    if (v === null) return 'nil';
    if (v === true) return 'T';
    if (v === false) return 'nil';
    if (Array.isArray(v)) return `(${v.map(toStr).join(' ')})`;
    return String(v);
  };
  const truthy = (v: LispVal): boolean => v !== null && v !== false && !(Array.isArray(v) && v.length === 0);

  let opsGuard = 0;
  const evalAst = (node: Ast, localEnv?: Map<string, LispVal>): LispVal => {
    if (++opsGuard > 5000) throw new Error('AutoLISP iteration limit exceeded');
    const lookup = (sym: string): LispVal => {
      if (localEnv?.has(sym)) return localEnv.get(sym)!;
      if (env.has(sym)) return env.get(sym)!;
      return null;
    };
    if (node.kind === 'num' || node.kind === 'str') return node.v;
    if (node.kind === 'sym') return lookup(node.v);
    if (node.items.length === 0) return null;

    const head = node.items[0];
    const op = head.kind === 'sym' ? head.v : '';
    const args = node.items.slice(1);

    switch (op) {
      case 'QUOTE': {
        const q = args[0];
        if (!q) return null;
        if (q.kind === 'list') {
          return q.items.map((it) => (it.kind === 'num' || it.kind === 'str' ? it.v : it.kind === 'sym' ? it.v : evalAst(it, localEnv)));
        }
        return q.kind === 'sym' ? q.v : evalAst(q, localEnv);
      }
      case 'SETQ': {
        let last: LispVal = null;
        for (let i = 0; i + 1 < args.length; i += 2) {
          const symNode = args[i];
          const val = evalAst(args[i + 1], localEnv);
          if (symNode.kind === 'sym') {
            if (localEnv?.has(symNode.v)) localEnv.set(symNode.v, val);
            else env.set(symNode.v, val);
            last = val;
          }
        }
        return last;
      }
      case 'DEFUN': {
        const nameNode = args[0];
        const paramsNode = args[1];
        if (nameNode?.kind === 'sym') {
          const pNames =
            paramsNode?.kind === 'list'
              ? paramsNode.items.filter((x): x is { kind: 'sym'; v: string } => x.kind === 'sym').map((x) => x.v)
              : [];
          funcs.set(nameNode.v.replace(/^C:/, ''), {
            params: pNames,
            body: args.slice(2),
          });
          funcs.set(nameNode.v, {
            params: pNames,
            body: args.slice(2),
          });
          logs.push(`Defined function ${nameNode.v}`);
          return nameNode.v;
        }
        return null;
      }
      case 'PROGN': {
        let res: LispVal = null;
        for (const a of args) res = evalAst(a, localEnv);
        return res;
      }
      case 'IF': {
        const cond = evalAst(args[0], localEnv);
        if (truthy(cond)) return args[1] ? evalAst(args[1], localEnv) : null;
        return args[2] ? evalAst(args[2], localEnv) : null;
      }
      case 'REPEAT': {
        const n = Math.max(0, Math.min(500, Math.floor(toNum(evalAst(args[0], localEnv)))));
        let res: LispVal = null;
        for (let idx = 0; idx < n; idx++) {
          for (const b of args.slice(1)) res = evalAst(b, localEnv);
        }
        return res;
      }
      case 'COMMAND': {
        for (const a of args) {
          const v = evalAst(a, localEnv);
          if (Array.isArray(v) && v.length >= 2) {
            queuedScriptLines.push(`${toNum(v[0])},${toNum(v[1])}`);
          } else {
            queuedScriptLines.push(v === null ? '' : String(v));
          }
        }
        return null;
      }
      case '+': {
        return args.reduce((acc, a) => acc + toNum(evalAst(a, localEnv)), 0);
      }
      case '-': {
        const vals = args.map((a) => toNum(evalAst(a, localEnv)));
        if (vals.length === 1) return -vals[0];
        return vals.slice(1).reduce((acc, v) => acc - v, vals[0] ?? 0);
      }
      case '*': {
        return args.reduce((acc, a) => acc * toNum(evalAst(a, localEnv)), 1);
      }
      case '/': {
        const vals = args.map((a) => toNum(evalAst(a, localEnv)));
        return vals.slice(1).reduce((acc, v) => (v === 0 ? acc : acc / v), vals[0] ?? 0);
      }
      case '1+':
        return toNum(evalAst(args[0], localEnv)) + 1;
      case '1-':
        return toNum(evalAst(args[0], localEnv)) - 1;
      case 'SQRT':
        return Math.sqrt(Math.max(0, toNum(evalAst(args[0], localEnv))));
      case 'SIN':
        return Math.sin(toNum(evalAst(args[0], localEnv)));
      case 'COS':
        return Math.cos(toNum(evalAst(args[0], localEnv)));
      case 'ABS':
        return Math.abs(toNum(evalAst(args[0], localEnv)));
      case '=':
        return evalAst(args[0], localEnv) === evalAst(args[1], localEnv) ? true : null;
      case '<':
        return toNum(evalAst(args[0], localEnv)) < toNum(evalAst(args[1], localEnv)) ? true : null;
      case '>':
        return toNum(evalAst(args[0], localEnv)) > toNum(evalAst(args[1], localEnv)) ? true : null;
      case 'LIST':
        return args.map((a) => evalAst(a, localEnv));
      case 'CAR': {
        const lst = evalAst(args[0], localEnv);
        return Array.isArray(lst) && lst.length > 0 ? lst[0] : null;
      }
      case 'CDR': {
        const lst = evalAst(args[0], localEnv);
        return Array.isArray(lst) && lst.length > 1 ? lst.slice(1) : null;
      }
      case 'NTH': {
        const idx = Math.floor(toNum(evalAst(args[0], localEnv)));
        const lst = evalAst(args[1], localEnv);
        return Array.isArray(lst) ? lst[idx] ?? null : null;
      }
      case 'POLAR': {
        const pt = evalAst(args[0], localEnv);
        const ang = toNum(evalAst(args[1], localEnv));
        const d = toNum(evalAst(args[2], localEnv));
        if (Array.isArray(pt) && pt.length >= 2) {
          return [toNum(pt[0]) + Math.cos(ang) * d, toNum(pt[1]) + Math.sin(ang) * d];
        }
        return [Math.cos(ang) * d, Math.sin(ang) * d];
      }
      case 'STRCAT':
        return args.map((a) => toStr(evalAst(a, localEnv))).join('');
      case 'RTOS': {
        const num = toNum(evalAst(args[0], localEnv));
        const prec = args[2] ? Math.max(0, Math.min(8, Math.floor(toNum(evalAst(args[2], localEnv))))) : 2;
        return num.toFixed(prec);
      }
      case 'ITOA':
        return String(Math.round(toNum(evalAst(args[0], localEnv))));
      case 'PRINC':
      case 'PRINT': {
        const v = args[0] ? evalAst(args[0], localEnv) : '';
        if (v !== '' && v !== null) logs.push(toStr(v));
        return v;
      }
      case 'ALERT': {
        const msg = toStr(evalAst(args[0], localEnv));
        alerts.push(msg);
        logs.push(`[ALERT] ${msg}`);
        return null;
      }
      default: {
        const fn = funcs.get(op);
        if (fn) {
          const scope = new Map<string, LispVal>();
          fn.params.forEach((p, idx) => {
            if (!p.startsWith('/')) {
              scope.set(p, args[idx] ? evalAst(args[idx], localEnv) : null);
            }
          });
          let res: LispVal = null;
          for (const b of fn.body) res = evalAst(b, scope);
          return res;
        }
        throw new Error(`Unknown AutoLISP function "${op}"`);
      }
    }
  };

  let lastVal: LispVal = null;
  for (const form of forms) {
    lastVal = evalAst(form);
  }
  return {
    logs,
    queuedScriptLines,
    alerts,
    returnValue: toStr(lastVal),
  };
}

/* ============================================================================
 * 9. SYSTEM VARIABLES (SETVAR)
 * ========================================================================== */
export interface CadSystemVariableSpec {
  name: string;
  description: string;
  type: 'number' | 'boolean' | 'string' | 'enum';
  enumValues?: string[];
  read: (doc: DrawingDocument) => string;
  write: (doc: DrawingDocument, raw: string) => DrawingDocument;
}

export const CAD_SYSTEM_VARIABLES: CadSystemVariableSpec[] = [
  {
    name: 'LTSCALE',
    description: 'Global linetype scale factor',
    type: 'number',
    read: (d) => String(d.settings.ltscale ?? 1),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, ltscale: Math.max(0.05, Number(raw) || 1) } }),
  },
  {
    name: 'CELTSCALE',
    description: 'Current entity linetype scale factor',
    type: 'number',
    read: (d) => String(d.settings.celtscale ?? 1),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, celtscale: Math.max(0.05, Number(raw) || 1) } }),
  },
  {
    name: 'LWDEFAULT',
    description: 'Default lineweight thickness (mm)',
    type: 'number',
    read: (d) => String(d.settings.lwDefault ?? 0.25),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, lwDefault: Math.max(0, Number(raw) || 0.25) } }),
  },
  {
    name: 'LWDISPLAY',
    description: 'Display lineweights in viewport (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.lineweightDisplay ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, lineweightDisplay: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'CECOLOR',
    description: 'Current entity color',
    type: 'string',
    read: (d) => d.settings.cecolor || 'BYLAYER',
    write: (d, raw) => ({ ...d, settings: { ...d.settings, cecolor: raw.trim() || 'BYLAYER' } }),
  },
  {
    name: 'CETRANSPARENCY',
    description: 'Current entity transparency (0-90)',
    type: 'number',
    read: (d) => String(d.settings.cetransparency ?? 0),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, cetransparency: Math.max(0, Math.min(90, Number(raw) || 0)) } }),
  },
  {
    name: 'PDMODE',
    description: 'Point object display style code',
    type: 'number',
    read: (d) => String(d.settings.pdmode ?? 0),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, pdmode: Math.max(0, Math.round(Number(raw) || 0)) } }),
  },
  {
    name: 'PDSIZE',
    description: 'Point object display size',
    type: 'number',
    read: (d) => String(d.settings.pdsize ?? 5),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, pdsize: Number(raw) || 5 } }),
  },
  {
    name: 'THICKNESS',
    description: 'Current default 3D extrusion thickness',
    type: 'number',
    read: (d) => String(d.settings.thickness ?? 0),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, thickness: Number(raw) || 0 } }),
  },
  {
    name: 'GRIDMODE',
    description: 'Viewport grid visibility (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.grid ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, grid: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'GRIDUNIT',
    description: 'Grid spacing interval',
    type: 'number',
    read: (d) => String(d.settings.gridSpacing),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, gridSpacing: Math.max(1, Number(raw) || d.settings.gridSpacing) } }),
  },
  {
    name: 'SNAPMODE',
    description: 'Grid snap mode (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.snap ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, snap: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'SNAPUNIT',
    description: 'Grid snap spacing',
    type: 'number',
    read: (d) => String(d.settings.snapSpacing),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, snapSpacing: Math.max(1, Number(raw) || d.settings.snapSpacing) } }),
  },
  {
    name: 'ORTHOMODE',
    description: 'Orthogonal cursor constraint (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.ortho ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, ortho: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'POLARANG',
    description: 'Polar tracking angle increment (degrees)',
    type: 'number',
    read: (d) => String(d.settings.polarAngle),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, polarAngle: Math.max(5, Number(raw) || 45) } }),
  },
  {
    name: 'DYNMODE',
    description: 'Dynamic Input HUD enabled (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.dynInput ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, dynInput: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'PICKFIRST',
    description: 'Noun/Verb pre-selection enabled (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.pickFirst !== false ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, pickFirst: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'PICKADD',
    description: 'Additive selection mode (0=Shift, 2=Cumulative)',
    type: 'number',
    read: (d) => String(d.settings.pickAdd ?? 2),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, pickAdd: raw === '0' ? 0 : 2 } }),
  },
  {
    name: 'PICKSTYLE',
    description: 'Group selection mode (0=Off, 1=Group)',
    type: 'boolean',
    read: (d) => (d.settings.pickStyleGroup !== false ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, pickStyleGroup: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'FILLMODE',
    description: 'Display solid hatch fills & wide polylines (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.applySolidFill !== false ? '1' : '0'),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, applySolidFill: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' } }),
  },
  {
    name: 'HPSCALE',
    description: 'Default hatch pattern scale factor',
    type: 'number',
    read: (d) => String(d.settings.hatchScale ?? 1),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, hatchScale: Math.max(0.01, Number(raw) || 1) } }),
  },
  {
    name: 'HPANG',
    description: 'Default hatch pattern angle (degrees)',
    type: 'number',
    read: (d) => String(d.settings.hatchAngle ?? 0),
    write: (d, raw) => ({ ...d, settings: { ...d.settings, hatchAngle: Number(raw) || 0 } }),
  },
  {
    name: 'IMAGEFRAME',
    description: 'Raster image border display (0=Off, 1=On, 2=Display Only)',
    type: 'enum',
    enumValues: ['0', '1', '2'],
    read: (d) => String(d.settings.imageFrameMode ?? 1),
    write: (d, raw) => {
      const m = Number(raw);
      return {
        ...d,
        settings: { ...d.settings, imageFrameMode: m === 0 ? 0 : m === 2 ? 2 : 1 },
      };
    },
  },
  {
    name: 'IMAGEQUALITY',
    description: 'Raster image display quality (draft/high)',
    type: 'enum',
    enumValues: ['high', 'draft'],
    read: (d) => d.settings.imageQuality || 'high',
    write: (d, raw) => ({
      ...d,
      settings: { ...d.settings, imageQuality: raw.toLowerCase() === 'draft' ? 'draft' : 'high' },
    }),
  },
  {
    name: 'UCSICON',
    description: 'Display UCS icon on viewport (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.ucsIconVisible !== false ? '1' : '0'),
    write: (d, raw) => ({
      ...d,
      settings: { ...d.settings, ucsIconVisible: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' },
    }),
  },
  {
    name: 'UCSANGLE',
    description: 'Active User Coordinate System X-axis rotation (deg)',
    type: 'number',
    read: (d) => String(d.settings.ucsAngle || 0),
    write: (d, raw) => ({
      ...d,
      settings: { ...d.settings, ucsAngle: Number(raw) || 0 },
    }),
  },
  {
    name: 'CANNOSCALE',
    description: 'Active annotation scale label',
    type: 'string',
    read: (d) => d.settings.annoScale || '1:1',
    write: (d, raw) => ({
      ...d,
      settings: { ...d.settings, annoScale: raw.trim() || '1:1' },
    }),
  },
  {
    name: 'INSUNITS',
    description: 'Drawing insertion units (mm, cm, m, in, ft, etc.)',
    type: 'enum',
    enumValues: ['mm', 'cm', 'm', 'km', 'um', 'in', 'ft', 'yd', 'mi', 'unitless'],
    read: (d) => d.settings.units,
    write: (d, raw) => {
      const clean = raw.trim() as UnitName;
      return UNIT_DEFINITIONS[clean] ? { ...d, settings: { ...d.settings, units: clean } } : d;
    },
  },
  {
    name: 'TABLET',
    description: 'Tablet / Touch digitizer precision mode (0/1)',
    type: 'boolean',
    read: (d) => (d.settings.tabletMode ? '1' : '0'),
    write: (d, raw) => ({
      ...d,
      settings: { ...d.settings, tabletMode: raw === '1' || raw.toLowerCase() === 'on' || raw.toLowerCase() === 'true' },
    }),
  },
];

export function formatDrawingStatusLines(doc: DrawingDocument): Array<{ label: string; value: string }> {
  const lay = doc.layouts.find((l) => l.id === doc.activeLayoutId);
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);
  const minL = doc.settings.limitsMin || { x: 0, y: 0 };
  const maxL = doc.settings.limitsMax || { x: 42000, y: 29700 };
  return [
    { label: 'Drawing File', value: doc.metadata.filename },
    { label: 'Current Space', value: lay ? `${lay.name} (${lay.isModel ? 'Model Space' : 'Paper Space'})` : 'Model' },
    { label: 'Entities in Model', value: `${doc.entities.length} objects (+${doc.solids3d?.length || 0} 3D solids)` },
    { label: 'Layers / Blocks', value: `${doc.layers.length} layers, ${Object.keys(doc.blocks).length} blocks` },
    { label: 'Current Layer', value: activeLayer?.name || '0' },
    { label: 'Current Color / Linetype', value: `${doc.settings.cecolor || 'BYLAYER'} / Continuous` },
    { label: 'Drawing Units / Scale', value: `${doc.settings.units} (${doc.settings.linearUnitFormat || 'Decimal'}) · Anno ${doc.settings.annoScale || '1:1'}` },
    { label: 'Drawing Limits', value: `(${minL.x}, ${minL.y}) to (${maxL.x}, ${maxL.y})` },
    { label: 'Active UCS', value: `${doc.activeUcsName || 'World'} · Origin (${doc.settings.ucsOrigin.x}, ${doc.settings.ucsOrigin.y}) @ ${doc.settings.ucsAngle}°` },
    {
      label: 'Drafting Toggles',
      value: [
        `GRID:${doc.settings.grid ? 'ON' : 'OFF'}`,
        `SNAP:${doc.settings.snap ? 'ON' : 'OFF'}`,
        `ORTHO:${doc.settings.ortho ? 'ON' : 'OFF'}`,
        `POLAR:${doc.settings.polar ? `${doc.settings.polarAngle}°` : 'OFF'}`,
        `OSNAP:${doc.settings.osnap ? 'ON' : 'OFF'}`,
        `DYN:${doc.settings.dynInput ? 'ON' : 'OFF'}`,
        `LWT:${doc.settings.lineweightDisplay ? 'ON' : 'OFF'}`,
      ].join(' · '),
    },
  ];
}

export function normalizeLinetypeOrDefault(v: string): LinetypeName {
  const valid: LinetypeName[] = ['Continuous', 'Dashed', 'Center', 'Hidden', 'Phantom', 'DashDot'];
  return valid.includes(v as LinetypeName) ? (v as LinetypeName) : 'Continuous';
}
