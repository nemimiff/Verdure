'use strict';

/********************************************************************
- 1. STATIC DEFINITIONS (ICONS, SPECS, CARE CARDS, BOTANICAL SVGS)
 ********************************************************************/
const APP_NAME = 'VERDURE Botanical Manager';

function formatDisplayDate(dateStr, fallback = '') {
  if (!dateStr) return fallback;
  const raw = String(dateStr);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw.replace(/-/g, '/') : raw;
}

function formatRelativeDaysText(days) {
  if (days === null || days === undefined || !Number.isFinite(days)) return '';
  if (days === 0) return '今日';
  return days > 0 ? `${days}日前` : `${Math.abs(days)}日後`;
}

function formatCareDateWithDays(dateStr) {
  if (!dateStr) return '未記録';
  const displayDate = formatDisplayDate(dateStr);
  const rel = formatRelativeDaysText(calcDaysBetween(dateStr));
  return rel ? `${displayDate}（${rel}）` : displayDate;
}

function formatBackupExportText(status) {
  if (!status?.lastExportedAt) {
    return '最終JSONエクスポート: 未実施（端末内データ保護のため定期エクスポートをおすすめします）';
  }
  const rel = formatRelativeDaysText(status.daysSinceExport);
  return `最終JSONエクスポート: ${formatIsoDateTime(status.lastExportedAt)}${rel ? `（${rel}）` : ''}`;
}

const SPEC_DEFINITIONS = [
  {
    key: 'lastWatered',
    id: 'specLastWatered',
    label: '最終水やり',
    formatValue: (plant) => formatCareDateWithDays(plant.lastWatered)
  },
  {
    key: 'lastFertilized',
    id: 'specLastFertilized',
    label: '最終肥料',
    formatValue: (plant) => formatCareDateWithDays(plant.lastFertilized)
  },
  {
    key: 'lastChemical',
    id: 'specLastChemical',
    label: '最終薬剤',
    formatValue: (plant) => formatCareDateWithDays(plant.lastChemical)
  },
  {
    key: 'lastRepotted',
    id: 'specLastRepotted',
    label: '最終植替え',
    formatValue: (plant) => formatCareDateWithDays(plant.lastRepotted)
  },
  { key: 'growthType', id: 'specGrowthType', label: '生育型' },
  { key: 'lightLevel', id: 'specLight', label: '光量目安' },
  { key: 'humidity', id: 'specHumidity', label: '湿度・葉水' },
  { key: 'airflow', id: 'specAirflow', label: '風通し・送風' },
  { key: 'temperature', id: 'specTemperature', label: '耐寒・適温' },
  { key: 'soil', id: 'specSoil', label: '用土・鉢' },
  {
    key: 'waterIntervalDays',
    id: 'specWaterInterval',
    label: '水やり目安・方法',
    formatValue: (plant) => plant.waterIntervalDays
      ? `${plant.waterIntervalDays}日ごと / ${plant.waterMethod || '通常'}`
      : (plant.waterMethod || '未設定')
  },
  { key: 'shop', id: 'specShop', label: '購入店' },
  {
    key: 'price',
    id: 'specPrice',
    label: '購入価格',
    formatValue: (plant) => plant.price !== null && plant.price !== undefined
      ? `¥${Number(plant.price).toLocaleString()}`
      : '未設定'
  },
  {
    key: 'purchaseDate',
    id: 'specPurchaseDate',
    label: 'お迎え日',
    formatValue: (plant) => formatDisplayDate(plant.purchaseDate, '未設定')
  }
];

/********************************************************************
- 2. STATE & INDEXED-DB STORAGE ENGINE
 ********************************************************************/
const DB_NAME = 'BotanicalLogDB';
const DB_VERSION = 1;
const STORE_NAME = 'appData';
const STATE_KEY = 'verdure_state_v1';
const UI_PREFS_KEY = 'verdure_ui_prefs_v1';
const BACKUP_META_KEY = 'verdure_backup_meta_v1';
const BACKUP_REMINDER_DAYS = 14;
const TIMELINE_PAGE_SIZE = 50;
const MAX_IMPORT_BYTES = 1000 * 1024 * 1024;

const appState = {
  plants: [],
  activeView: 'plants',
  calendarViewMonth: new Date().getMonth() + 1,
  selectedSvgTypes: new Set(),
  selectedLocations: new Set(),
  onlyNeedsWater: false,
  selectedStatuses: new Set(),
  selectedCalendarTasks: new Set(),
  selectedSort: 'water_priority',
  compareBeforeIdx: 0,
  compareNowIdx: 0,
  compareBeforeKey: null,
  compareNowKey: null,
  comparePickerSlot: 'before',
  comparePickerOrder: 'asc',
  timelineOnlyPhotos: false,
  timelineSelectedTag: '',
  timelineLimit: TIMELINE_PAGE_SIZE,
  timelineGalleryItems: [],
  compareGalleryItems: [],
  compareExportBlob: null,
  compareExportUrl: '',
  compareExportFilename: '',
  compareExportRenderId: 0,
  compareExportIncludeNotes: true,
  backupMeta: { lastExportedAt: null, lastModifiedAt: null },
  batchMode: false,
  batchSelectedIds: new Set(),
  batchSelectedMaterials: new Set(),
  activeDetailPlantId: null,
  activeDetailTab: 'log',
  detailLogFilterTag: '',
  detailLogOnlyPhotos: false,
  activeBatchEditTab: 'location',
  returnToDetailPlantId: null,
  selectedFormSvgType: '',
  tempFormPhotos: [],
  tempFormPhotoDate: null,
  formPhotoSelectionId: 0,
  formPhotoAutoDetectedDate: null,
  activeQuickLogPlantId: null,
  tempQuickLogPhotos: [],
  quickLogPhotoSelectionId: 0,
  quickLogAutoDetectedDate: null,
  quickLogSelectedMaterials: new Set(),
  quickLogAutoNote: '',
  quickLogReturnToCalendar: false,
  activeAiAssistTab: 'export',
  aiExportSelectedFields: new Set(),
  aiExportScope: 'missing',
  aiExportIncludePrompt: true,
  aiImportOnlyEmpty: true,
  aiImportPlan: null,
  dbLoadError: true
};

let cachedDB = null;
let svgUniqueCounter = 0;
let activeConfirmCleanup = null;

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

const SORT_OPTIONS = [
  { value: 'water_priority', label: '水やりが必要な順（目安基準）' },
  { value: 'water_desc', label: '水やり経過が長い順' },
  { value: 'log_desc', label: '最新の育成ログ順' },
  { value: 'fertilized_desc', label: '肥料の経過が長い順' },
  { value: 'chemical_desc', label: '薬剤の経過が長い順' },
  { value: 'repotted_desc', label: '植替えの経過が長い順' },
  { value: 'log_count_desc', label: '育成ログが多い順' },
  { value: 'name_asc', label: '植物名順（A-Z）' },
  { value: 'purchase_desc', label: 'お迎えが新しい順' },
  { value: 'purchase_asc', label: 'お迎えが古い順' },
  { value: 'price_desc', label: '価格が高い順' }
];

const PLANT_STATUSES = {
  normal:  { label: '通常', btnClass: 'ui-canvas' },
  rooting: { label: '発根管理中', btnClass: 'ui-soft' },
  curing:  { label: '養生中', btnClass: 'ui-alert-soft' },
  ended:   { label: '育成終了', btnClass: '' }
};

function isEndedPlant(plant) {
  return plant?.status === 'ended';
}

function getActivePlants() {
  return appState.plants.filter(p => !isEndedPlant(p));
}

function getEndedPlants() {
  return appState.plants.filter(isEndedPlant);
}

function getFilterBasePlants() {
  if (appState.batchMode || !appState.selectedStatuses.has('ended')) {
    return getActivePlants();
  }
  if (appState.selectedStatuses.size === 1) {
    return getEndedPlants();
  }
  return appState.plants;
}

const MATERIAL_DEFS = {
  menedel:     { label: 'メネデール', group: 'water', updatesWatered: true,  logTag: 'fertilizer' },
  hyponex_liq: { label: 'ハイポ原液', group: 'water', updatesWatered: true,  logTag: 'fertilizer' },
  hyponex_pow: { label: '微粉ハイポ', group: 'water', updatesWatered: true,  logTag: 'fertilizer' },
  magamp:      { label: 'マグァンプ', group: 'solid', updatesWatered: false, logTag: 'fertilizer' },
  fruit_fert:  { label: '果樹の肥料', group: 'solid', updatesWatered: false, logTag: 'fertilizer' },
  ortran:      { label: 'オルトラン', group: 'solid', updatesWatered: false, logTag: 'chemical' },
  benika:      { label: 'ベニカ',     group: 'solid', updatesWatered: false, logTag: 'chemical' }
};

const CALENDAR_TASK_DEFS = {
  repot:      { label: '植替え', svgKey: 'repot',      cellClass: 'bg-sage-500/80',    btnActiveClass: 'bg-sage-600 text-white' },
  fertilizer: { label: '肥料',   svgKey: 'fertilizer', cellClass: 'bg-terracotta/75',  btnActiveClass: 'bg-terracotta text-white' },
  prune:      { label: '剪定',   svgKey: 'cut',        cellClass: 'bg-amber-500/75',   btnActiveClass: 'bg-amber-600 text-white' },
  dormant:    { label: '休眠',   svgKey: 'dormant',    cellClass: 'bg-charcoal/35',    btnActiveClass: 'bg-charcoal/75 text-white' }
};

const AI_PATCH_FORMAT = 'verdure-plant-info-v1';
const MAX_AI_IMPORT_CHARS = 5 * 1024 * 1024;
const WATER_METHOD_OPTIONS = ['通常水やり', '底面給水(ドボン)', '葉水＋辛め管理', '腰水管理'];
const GROWTH_TYPE_PRESETS = ['夏型', '春秋型', '冬型', '通年(熱帯)'];
const HUMIDITY_PRESETS = ['高湿度(60%〜)・毎日葉水', '通常湿度・週2〜3回葉水', '乾燥好み・葉水不要', '葉水NG(蒸れ注意)'];
const AIRFLOW_PRESETS = ['強めの送風必須(葉を動かす)', 'サーキュレーター循環', '緩やかな風(直風NG)'];
const TEMPERATURE_PRESETS = ['最低10℃(適温20〜28℃)', '最低5℃(適温15〜28℃)', '最低15℃(寒さ弱い)', '耐寒あり(0℃前後・霜NG)'];
const AI_EXPORT_SCOPES = [
  { key: 'missing', label: '未設定がある株' },
  { key: 'all', label: 'すべての株' }
];
const AI_UNIFY_FIELD_PRESETS = {
  growthType: GROWTH_TYPE_PRESETS,
  lightLevel: [],
  humidity: HUMIDITY_PRESETS,
  airflow: AIRFLOW_PRESETS,
  temperature: TEMPERATURE_PRESETS,
  soil: []
};
const MAX_AI_EXISTING_VALUES_PER_FIELD = 30;
const AI_ASSIST_FIELDS = [
  {
    key: 'careCalendar',
    label: '定期作業',
    isEmpty: (plant) => isCareCalendarEmpty(plant.careCalendar),
    formatValue: (plant) => formatCareCalendarSummary(plant.careCalendar),
    formatRawValue: (val) => formatCareCalendarSummary(val),
    emptyExportValue: () => ({ repot: [], fertilizer: [], prune: [], dormant: [] }),
    currentExportValue: (plant) => normalizeCareCalendarForExport(plant.careCalendar),
    promptSpec: '定期作業（月別スケジュール）。キーは repot(植替え), fertilizer(肥料), prune(剪定), dormant(休眠) の4つのみとし、該当月を1〜12の整数配列で指定（該当なしは []）'
  },
  {
    key: 'growthType',
    label: '生育型',
    isEmpty: (plant) => !(plant.growthType || '').trim(),
    formatValue: (plant) => (plant.growthType || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.growthType || '').trim() || null,
    promptSpec: '生育型を簡潔に（20文字程度まで）。原則として下の【既存・基準の表記一覧】から選択'
  },
  {
    key: 'lightLevel',
    label: '光量目安',
    isEmpty: (plant) => !(plant.lightLevel || '').trim(),
    formatValue: (plant) => (plant.lightLevel || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.lightLevel || '').trim() || null,
    promptSpec: '光量の目安を1行で簡潔に（60文字程度まで）。照度と日当たりの強さ、必要なら夏の遮光率だけを書く（例: "20,000 lx (強光・夏は30%遮光)", "4,000 lx (明るい半日陰)"）'
  },
  {
    key: 'humidity',
    label: '湿度・葉水',
    isEmpty: (plant) => !(plant.humidity || '').trim(),
    formatValue: (plant) => (plant.humidity || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.humidity || '').trim() || null,
    promptSpec: '空中湿度の目安と葉水の必要性・頻度を1行で簡潔に（60文字程度まで）。原則として下の【既存・基準の表記一覧】から選択し、白粉・産毛・蒸れやすい品種は葉水NG・葉水不要を優先'
  },
  {
    key: 'airflow',
    label: '風通し・送風',
    isEmpty: (plant) => !(plant.airflow || '').trim(),
    formatValue: (plant) => (plant.airflow || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.airflow || '').trim() || null,
    promptSpec: '風通し・サーキュレーター送風の目安を1行で簡潔に（60文字程度まで）。原則として下の【既存・基準の表記一覧】から選択'
  },
  {
    key: 'temperature',
    label: '耐寒・適温',
    isEmpty: (plant) => !(plant.temperature || '').trim(),
    formatValue: (plant) => (plant.temperature || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.temperature || '').trim() || null,
    promptSpec: '冬越しの最低温度と生育適温を1行で簡潔に（60文字程度まで）。原則として下の【既存・基準の表記一覧】から選択'
  },
  {
    key: 'waterIntervalDays',
    label: '水やり目安',
    isEmpty: (plant) => plant.waterIntervalDays == null || plant.waterIntervalDays === '',
    formatValue: (plant) => (plant.waterIntervalDays ? `${plant.waterIntervalDays}日ごと` : '未設定'),
    formatRawValue: (val) => `${val}日ごと`,
    emptyExportValue: () => null,
    currentExportValue: (plant) => (typeof plant.waterIntervalDays === 'number' && Number.isFinite(plant.waterIntervalDays) ? plant.waterIntervalDays : null),
    promptSpec: '生育期の水やり間隔の日数（1〜90の整数のみ、例: 7）'
  },
  {
    key: 'waterMethod',
    label: '水やり方法',
    isEmpty: (plant) => !(plant.waterMethod || '').trim(),
    formatValue: (plant) => (plant.waterMethod || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.waterMethod || '').trim() || null,
    promptSpec: `水やり方法。次の4つから完全一致で1つ選択: ${WATER_METHOD_OPTIONS.map(v => JSON.stringify(v)).join(', ')}`
  },
  {
    key: 'soil',
    label: '用土・鉢',
    isEmpty: (plant) => !(plant.soil || '').trim(),
    formatValue: (plant) => (plant.soil || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.soil || '').trim() || null,
    promptSpec: 'おすすめの用土・鉢を1行で簡潔に（60文字程度まで、配合比などの詳細は不要。例: "無機質土・スリット鉢"）'
  },
  {
    key: 'notes',
    label: '育成メモ',
    isEmpty: (plant) => !(plant.notes || '').trim(),
    formatValue: (plant) => (plant.notes || '').trim() || '未設定',
    formatRawValue: (val) => val || '未設定',
    emptyExportValue: () => null,
    currentExportValue: (plant) => (plant.notes || '').trim() || null,
    promptSpec: '育成メモ（400文字程度まで、「・」始まりの短い箇条書き）。品種固有の性質・弱点、季節変化時の注意点、病害虫、増やし方など、他の専用欄では表せない情報だけを書く'
  }
];
const AI_ASSIST_FIELD_MAP = Object.fromEntries(AI_ASSIST_FIELDS.map(field => [field.key, field]));

const LOG_TAGS = {
  growth:     { label: '成長記録',   badgeClass: 'is-tint' },
  repot:      { label: '植替え',     badgeClass: 'is-tint' },
  cut:        { label: '剪定',       badgeClass: 'is-tint' },
  water:      { label: '水やり',     badgeClass: 'is-tint' },
  fertilizer: { label: '肥料',       badgeClass: 'is-tint' },
  chemical:   { label: '薬剤',       badgeClass: 'is-tint' },
  material:   { label: '肥料・薬剤', badgeClass: 'is-tint', legacy: true },
  rooting:    { label: '水差し',     badgeClass: 'is-tint', legacy: true },
  check:      { label: '根を見る',   badgeClass: 'is-tint', legacy: true },
  move:       { label: '場所変更',   badgeClass: 'is-tint', legacy: true },
  status:     { label: '状態変更',   badgeClass: 'is-alert-soft', legacy: true }
};


function getSortedGrowthLogs(plant) {
  if (!Array.isArray(plant?.growthLogs)) return [];
  return [...plant.growthLogs].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
}

const MAX_PHOTOS_PER_LOG = 6;

function getLogPhotos(entry) {
  if (!entry) return [];
  if (Array.isArray(entry.photos) && entry.photos.length > 0) return entry.photos;
  if (entry.photoDataUrl) return [entry.photoDataUrl];
  return [];
}

function getPhotoLogs(plant) {
  return getSortedGrowthLogs(plant).filter(g => getLogPhotos(g).length > 0);
}

function canEditData() {
  if (!appState.dbLoadError) return true;
  showToast('データ保護モード中のため変更できません（JSONインポートで復元してください）');
  return false;
}

async function runWithButtonDisabled(button, task) {
  if (button?.disabled) return;
  if (button) button.disabled = true;
  try {
    await task();
  } finally {
    if (button) button.disabled = false;
  }
}

function openDB() {
  if (cachedDB) return Promise.resolve(cachedDB);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      cachedDB = req.result;
      cachedDB.onclose = () => { cachedDB = null; };
      resolve(cachedDB);
    };
    req.onerror = () => reject(req.error);
  });
}

function waitForTransaction(tx, getResult = () => undefined) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(getResult());
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

async function saveToDB(plants = appState.plants, allowRecovery = false) {
  if (appState.dbLoadError && !allowRecovery) {
    showToast('データ保護モード中のため保存できません（JSONインポートで復元してください）');
    throw new Error('データの読み込みに失敗したため保存できません');
  }
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      version: '1.0',
      updatedAt: new Date().toISOString(),
      plants
    }, STATE_KEY);
    await waitForTransaction(tx);
  } catch (err) {
    console.error('IndexedDB Save Error:', err);
    showToast(`保存に失敗しました: ${err.message || err.name}。画面を閉じる前にJSONにエクスポートしてください`, true);
    throw err;
  }
}

async function loadFromDB() {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
  const stored = await waitForTransaction(tx, () => req.result);
  return stored == null ? null : validatePlantRecords(stored.plants, { pruneUnknownParents: true });
}

async function saveUIPrefs() {
  if (appState.dbLoadError) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      selectedSort: appState.selectedSort,
      selectedSvgTypes: Array.from(appState.selectedSvgTypes),
      selectedLocations: Array.from(appState.selectedLocations),
      selectedStatuses: Array.from(appState.selectedStatuses),
      selectedCalendarTasks: Array.from(appState.selectedCalendarTasks),
      onlyNeedsWater: Boolean(appState.onlyNeedsWater)
    }, UI_PREFS_KEY);
    await waitForTransaction(tx);
  } catch (err) {
    console.warn('UI Preferences Save Warning:', err);
  }
}

async function loadUIPrefs() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(UI_PREFS_KEY);
    const prefs = await waitForTransaction(tx, () => req.result);
    if (!prefs || typeof prefs !== 'object') return;

    if (typeof prefs.selectedSort === 'string' && SORT_OPTIONS.some(opt => opt.value === prefs.selectedSort)) {
      appState.selectedSort = prefs.selectedSort;
    }
    const restoreSet = (raw, targetSet, validator = () => true) => {
      targetSet.clear();
      if (!Array.isArray(raw)) return;
      raw.forEach(item => {
        if (typeof item === 'string' && validator(item)) targetSet.add(item);
      });
    };
    restoreSet(prefs.selectedSvgTypes, appState.selectedSvgTypes, key => Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, key));
    restoreSet(prefs.selectedLocations, appState.selectedLocations);
    restoreSet(prefs.selectedStatuses, appState.selectedStatuses, key => Object.prototype.hasOwnProperty.call(PLANT_STATUSES, key));
    restoreSet(prefs.selectedCalendarTasks, appState.selectedCalendarTasks, key => Object.prototype.hasOwnProperty.call(CALENDAR_TASK_DEFS, key));
    appState.onlyNeedsWater = Boolean(prefs.onlyNeedsWater);
  } catch (err) {
    console.warn('UI Preferences Load Warning:', err);
  }
}

function getBackupReminderStatus() {
  const { lastExportedAt, lastModifiedAt } = appState.backupMeta || {};
  const hasUnsavedChanges = Boolean(lastModifiedAt && (!lastExportedAt || lastModifiedAt > lastExportedAt));
  const parsedExportDate = lastExportedAt ? new Date(lastExportedAt) : null;
  const isValidExportDate = Boolean(parsedExportDate && !Number.isNaN(parsedExportDate.getTime()));
  const daysSinceExport = isValidExportDate
    ? Math.max(0, calcDaysBetween(formatLocalDate(parsedExportDate)) ?? 0)
    : null;
  const shouldRemind =
    appState.plants.length > 0 &&
    ((!lastExportedAt && Boolean(lastModifiedAt)) ||
      (daysSinceExport !== null && daysSinceExport >= BACKUP_REMINDER_DAYS && (!lastModifiedAt || lastModifiedAt > lastExportedAt)));
  return { shouldRemind, daysSinceExport, hasUnsavedChanges, lastExportedAt, lastModifiedAt };
}

function renderSettingsBackupStatus() {
  const box = document.getElementById('settingsBackupStatusBox');
  const protectionNotice = document.getElementById('settingsProtectionNotice');
  if (protectionNotice) {
    protectionNotice.classList.toggle('hidden', !appState.dbLoadError);
  }
  if (!box) return;
  box.replaceChildren();

  const status = getBackupReminderStatus();
  const card = createElement(
    'div',
    `ui-notice${status.shouldRemind ? ' is-alert' : ''} is-stack`
  );
  const titleRow = createElement('div', 'flex items-center justify-between flex-wrap gap-2');
  const left = createElement('div', status.shouldRemind ? 'ui-section-heading is-strong is-alert' : 'ui-section-heading is-strong');
  left.append(
    createLucideIcon('download'),
    createElement('span', '', 'バックアップ状況')
  );
  titleRow.appendChild(left);
  if (status.shouldRemind) {
    titleRow.appendChild(createElement('span', 'ui-chip ui-xs is-alert shrink-0', 'エクスポート推奨'));
  } else if (status.hasUnsavedChanges) {
    titleRow.appendChild(createElement('span', 'ui-chip ui-xs is-medium is-alert-soft shrink-0', '未エクスポートの変更あり'));
  }

  const exportDateText = formatBackupExportText(status);
  card.append(
    titleRow,
    createElement('p', 'ui-subtext', exportDateText)
  );
  box.appendChild(card);
}

function updateBackupReminderUI() {
  const dot = document.getElementById('exportReminderDot');
  const settingsBtn = document.getElementById('openSettingsModalBtn');
  const status = getBackupReminderStatus();
  if (dot) dot.classList.toggle('hidden', !status.shouldRemind);
  if (settingsBtn) {
    if (status.shouldRemind) {
      settingsBtn.title = status.lastExportedAt
        ? `設定・データ管理（前回のJSONエクスポートから${status.daysSinceExport}日経過）`
        : '設定・データ管理（JSONバックアップ未実施）';
    } else {
      settingsBtn.title = '設定・データ管理';
    }
  }
  if (document.getElementById('settingsModal')?.open) {
    renderSettingsBackupStatus();
  }
}

function openSettingsModal() {
  renderSettingsBackupStatus();
  openNativeDialog('settingsModal');
}

function closeSettingsModal() {
  closeNativeDialog('settingsModal');
}

async function saveBackupMeta(patch = {}) {
  appState.backupMeta = { ...appState.backupMeta, ...patch };
  updateBackupReminderUI();
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(appState.backupMeta, BACKUP_META_KEY);
    await waitForTransaction(tx);
  } catch (err) {
    console.warn('Backup Meta Save Warning:', err);
  }
}

async function loadBackupMeta() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(BACKUP_META_KEY);
    const meta = await waitForTransaction(tx, () => req.result);
    if (meta && typeof meta === 'object') {
      appState.backupMeta = {
        lastExportedAt: typeof meta.lastExportedAt === 'string' ? meta.lastExportedAt : null,
        lastModifiedAt: typeof meta.lastModifiedAt === 'string' ? meta.lastModifiedAt : null
      };
    }
  } catch (err) {
    console.warn('Backup Meta Load Warning:', err);
  }
}

/********************************************************************
- 3. CLIENT-SIDE AUTOMATIC IMAGE COMPRESSION
 ********************************************************************/
function parseExifDateStr(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(/(\d{4}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, y, mo, d] = m;
  const year = Number(y), month = Number(mo), day = Number(d);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${mo}-${d}`;
}

function readExifDateFromBuffer(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) return null;

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xFFDA || marker === 0xFFD9) break;
    if ((marker & 0xFF00) !== 0xFF00) break;
    const size = view.getUint16(offset, false);
    if (size < 2 || offset + size > view.byteLength) break;

    if (marker === 0xFFE1 && size >= 14) {
      const headerOffset = offset + 2;
      if (view.getUint32(headerOffset, false) === 0x45786966 && view.getUint16(headerOffset + 4, false) === 0x0000) {
        const tiffStart = headerOffset + 6;
        const endian = view.getUint16(tiffStart, false);
        const little = endian === 0x4949;
        if (!little && endian !== 0x4D4D) return null;

        const readAscii = (valOffset, count) => {
          if (valOffset < 0 || valOffset + count > view.byteLength) return '';
          let out = '';
          for (let i = 0; i < count; i++) {
            const c = view.getUint8(valOffset + i);
            if (c === 0) break;
            out += String.fromCharCode(c);
          }
          return out;
        };

        const scanIfd = (ifdOffset) => {
          if (ifdOffset <= 0 || ifdOffset + 2 > view.byteLength) return {};
          const entries = view.getUint16(ifdOffset, little);
          const found = {};
          for (let i = 0; i < entries; i++) {
            const entryOff = ifdOffset + 2 + i * 12;
            if (entryOff + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOff, little);
            const type = view.getUint16(entryOff + 2, little);
            const count = view.getUint32(entryOff + 4, little);
            if (tag === 0x8769) {
              found.exifIfdPtr = tiffStart + view.getUint32(entryOff + 8, little);
            } else if ((tag === 0x9003 || tag === 0x9004 || tag === 0x0132) && type === 2 && count >= 10) {
              const valOff = count <= 4 ? entryOff + 8 : tiffStart + view.getUint32(entryOff + 8, little);
              const parsed = parseExifDateStr(readAscii(valOff, Math.min(count, 32)));
              if (parsed) found[tag] = parsed;
            }
          }
          return found;
        };

        const firstIfdOffset = tiffStart + view.getUint32(tiffStart + 4, little);
        const ifd0 = scanIfd(firstIfdOffset);
        const exifIfd = ifd0.exifIfdPtr ? scanIfd(ifd0.exifIfdPtr) : {};
        return exifIfd[0x9003] || exifIfd[0x9004] || ifd0[0x0132] || null;
      }
    }
    offset += size;
  }
  return null;
}

async function extractPhotoDate(file) {
  if (!file) return null;
  try {
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const exifDate = readExifDateFromBuffer(buffer);
    if (exifDate) return { date: exifDate, source: 'exif' };
  } catch (e) {
    // Fallback to file.lastModified
  }
  if (typeof file.lastModified === 'number' && file.lastModified > 0) {
    return { date: formatLocalDate(new Date(file.lastModified)), source: 'file' };
  }
  return null;
}

function compressImageFile(file, maxDim = 1280, quality = 0.80) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        const approxKB = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, approxKB, width, height });
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/********************************************************************
- 4. DATE UTILITIES & SAMPLE DATA
 ********************************************************************/
function formatLocalDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayStr() {
  return formatLocalDate(new Date());
}

function getDaysAgoStr(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatLocalDate(d);
}

function calcDaysBetween(dateStr1, dateStr2 = getTodayStr()) {
  if (!dateStr1) return null;
  const d1 = new Date(`${dateStr1}T00:00:00`);
  const d2 = new Date(`${dateStr2}T00:00:00`);
  const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
  return Number.isNaN(diff) ? null : diff;
}

function getInitialSamplePlants() {
  return [
    {
      id: 'p_sample_1',
      name: 'アガベ チタノタ シーザー',
      svgType: 'agave',
      location: 'ライト棚・直下',
      soil: '無機質土・スリット鉢',
      lightLevel: '25,000 lx (強光)',
      growthType: '夏型',
      humidity: '乾燥好み・葉水不要',
      airflow: '強めの送風必須(葉を動かす)',
      temperature: '最低5℃(適温20〜30℃)',
      waterIntervalDays: 7,
      waterMethod: '底面給水(ドボン)',
      purchaseDate: getDaysAgoStr(95),
      price: 6800,
      shop: 'Botanical Market',
      lastWatered: getDaysAgoStr(8),
      lastFertilized: getDaysAgoStr(15),
      lastChemical: getDaysAgoStr(30),
      lastRepotted: getDaysAgoStr(60),
      notes: '鋸歯のうねりが強い選抜株。サーキュレーター24時間直風で締め作り中。',
      status: 'normal',
      materialLogs: {},
      materialAutoLog: [],
      growthLogs: []
    },
    {
      id: 'p_sample_2',
      name: 'モンステラ デリシオーサ',
      svgType: 'monstera',
      location: '窓際・室内',
      soil: 'ベラボン / ねこチップ',
      lightLevel: '4,000 lx (中光)',
      growthType: '通年(熱帯)',
      humidity: '高湿度(60%〜)・毎日葉水',
      airflow: '緩やかな風(直風NG)',
      temperature: '最低10℃(適温20〜28℃)',
      waterIntervalDays: 5,
      waterMethod: '通常水やり',
      purchaseDate: getDaysAgoStr(140),
      price: 4200,
      shop: 'Green Interior Tokyo',
      lastWatered: getDaysAgoStr(2),
      lastFertilized: getDaysAgoStr(10),
      lastChemical: null,
      lastRepotted: getDaysAgoStr(120),
      notes: 'ねこチップ＋透明スリット鉢で根の動きを観察中。新葉の切れ込みが増えてきた。',
      status: 'normal',
      materialLogs: {},
      materialAutoLog: [],
      growthLogs: []
    },
    {
      id: 'p_sample_3',
      name: 'パキポディウム グラキリス',
      svgType: 'caudex',
      location: 'ライト棚・直下',
      soil: '無機質土・プレステラ',
      lightLevel: '28,000 lx (強光)',
      growthType: '夏型',
      humidity: '乾燥好み・葉水不要',
      airflow: '強めの送風必須(葉を動かす)',
      temperature: '最低10℃(適温20〜32℃)',
      waterIntervalDays: 6,
      waterMethod: '底面給水(ドボン)',
      purchaseDate: getDaysAgoStr(210),
      price: 12500,
      shop: '塊根植物フェア',
      lastWatered: getDaysAgoStr(6),
      lastFertilized: getDaysAgoStr(20),
      lastChemical: getDaysAgoStr(45),
      lastRepotted: getDaysAgoStr(180),
      notes: '塊根部の張り良好。水やり後はしっかり風を当てて2日で乾かすサイクル。',
      status: 'normal',
      materialLogs: {},
      materialAutoLog: [],
      growthLogs: []
    },
    {
      id: 'p_sample_4',
      name: 'リプサリス カスッサ',
      svgType: 'hanging',
      location: 'キッチンレール',
      soil: '観葉植物ブレンド土',
      lightLevel: '2,000 lx (弱〜中光)',
      growthType: '春秋型',
      humidity: '通常湿度・週2〜3回葉水',
      airflow: '緩やかな風(直風NG)',
      temperature: '最低10℃(適温18〜26℃)',
      waterIntervalDays: 6,
      waterMethod: '通常水やり',
      purchaseDate: getDaysAgoStr(45),
      price: 2900,
      shop: '地元の園芸店',
      lastWatered: getDaysAgoStr(4),
      lastFertilized: getDaysAgoStr(25),
      lastChemical: null,
      lastRepotted: getDaysAgoStr(40),
      notes: 'ダクトレールからハンギング。エアコンの風が直接当たらない位置をキープ。',
      status: 'normal',
      materialLogs: {},
      materialAutoLog: [],
      growthLogs: []
    }
  ];
}

/********************************************************************
- 5. DOM HELPERS & RENDERING ENGINE
 ********************************************************************/
function createElement(tagName, className = '', text = null) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== null) element.textContent = text;
  return element;
}

const lucidePathCache = new Map();
const botanicalSvgCache = new Map();

function createLucideIcon(name, className = '', strokeWidth = '1.5') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.setAttribute('class', className);

  const paths = ICON_PATHS[name];
  if (paths) {
    let cachedNodes = lucidePathCache.get(name);
    if (!cachedNodes) {
      const parsed = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${paths}</svg>`,
        'image/svg+xml'
      );
      cachedNodes = parsed.documentElement.tagName === 'svg'
        ? Array.from(parsed.documentElement.childNodes).map(node => document.importNode(node, true))
        : [];
      lucidePathCache.set(name, cachedNodes);
    }
    cachedNodes.forEach(node => {
      svg.appendChild(node.cloneNode(true));
    });
  }
  return svg;
}

function initializeIconPlaceholders() {
  const brandWrap = document.getElementById('brandLogoWrap');
  if (brandWrap && typeof BRAND_LOGO_SVG === 'string') {
    appendBotanicalSvg(brandWrap, BRAND_LOGO_SVG);
  }
  document.querySelectorAll('span[data-icon]').forEach(element => {
    const iconName = element.dataset.icon;
    const iconClasses = element.dataset.iconClass || '';
    const iconStroke = element.dataset.iconStroke || '1.5';
    if (iconName && ICON_PATHS[iconName]) {
      element.replaceWith(createLucideIcon(iconName, iconClasses, iconStroke));
    }
  });
  [
    ['span[data-log-icon]', 'logIcon', typeof LOG_TAG_SVGS === 'object' ? LOG_TAG_SVGS : null],
    ['span[data-spec-icon]', 'specIcon', typeof SPEC_ICON_SVGS === 'object' ? SPEC_ICON_SVGS : null]
  ].forEach(([selector, datasetKey, svgMap]) => {
    if (!svgMap) return;
    document.querySelectorAll(selector).forEach(element => {
      const key = element.dataset[datasetKey];
      if (key && svgMap[key]) appendBotanicalSvg(element, svgMap[key]);
    });
  });
}

function appendBotanicalSvg(container, svgMarkup) {
  let templateSvg = botanicalSvgCache.get(svgMarkup);
  if (!templateSvg) {
    const parsed = new DOMParser().parseFromString(svgMarkup, 'image/svg+xml');
    if (parsed.documentElement.tagName !== 'svg') {
      throw new Error('Invalid built-in botanical SVG');
    }
    templateSvg = document.importNode(parsed.documentElement, true);
    botanicalSvgCache.set(svgMarkup, templateSvg);
  }
  const svgEl = templateSvg.cloneNode(true);
  svgEl.setAttribute('aria-hidden', 'true');
  svgEl.setAttribute('focusable', 'false');
  const idElements = svgEl.querySelectorAll('[id]');
  if (idElements.length > 0) {
    const suffix = `_${++svgUniqueCounter}`;
    const idMap = new Map();
    idElements.forEach(el => {
      const oldId = el.getAttribute('id');
      const newId = `${oldId}${suffix}`;
      idMap.set(oldId, newId);
      el.setAttribute('id', newId);
    });
    svgEl.querySelectorAll('*').forEach(el => {
      for (const attr of Array.from(el.attributes)) {
        if (attr.value.includes('url(#')) {
          let nextVal = attr.value;
          idMap.forEach((newId, oldId) => {
            nextVal = nextVal.replaceAll(`url(#${oldId})`, `url(#${newId})`);
          });
          if (nextVal !== attr.value) el.setAttribute(attr.name, nextVal);
        }
      }
    });
  }
  container.replaceChildren(svgEl);
}

function createIllustSpan(svgMarkup) {
  const wrap = createElement('span', 'ui-illust');
  if (svgMarkup) appendBotanicalSvg(wrap, svgMarkup);
  return wrap;
}

function createIconHeading(tagName, className, iconName, text) {
  const heading = createElement(tagName, className);
  heading.append(createLucideIcon(iconName), createElement('span', '', text));
  return heading;
}

function renderApp() {
  renderSvgTypeFilters();
  renderStatusFilterChips();
  renderLocationTabs();
  renderCalendarFilterChips();
  renderPlantGrid();
  updateHeaderBadges();
  updateActiveFilterDot();
  updateBackupReminderUI();
  if (appState.activeView === 'calendar') renderCalendarView();
  else if (appState.activeView === 'timeline') renderTimelineView();
  else if (appState.activeView === 'summary') renderSummaryView();
  updateFloatingActionVisibility();
}

function getSvgTypeCounts(plants = getFilterBasePlants()) {
  const counts = new Map();
  plants.forEach(p => {
    const key = Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, p.svgType) ? p.svgType : 'agave';
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return counts;
}

function populateSvgTypeButtons(container, counts, sizeClass, showLabel = true, showCount = true, totalCount = getFilterBasePlants().length) {
  if (!container) return;
  container.replaceChildren();

  const isAll = appState.selectedSvgTypes.size === 0;
  const allBtn = createElement('button', isAll ? `ui-btn ${sizeClass} ui-selected` : `ui-btn ${sizeClass}`);
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(isAll));
  allBtn.addEventListener('click', () => {
    appState.selectedSvgTypes.clear();
    saveUIPrefs();
    renderApp();
  });
  allBtn.append(
    createLucideIcon('layout-grid'),
    createElement('span', '', 'すべて'),
    createElement('span', `ui-count ${isAll ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(totalCount))
  );
  container.appendChild(allBtn);

  const iconOnlyClass = !showLabel && !showCount ? ' is-icon' : '';
  Object.entries(BOTANICAL_SVGS).forEach(([key, info]) => {
    const count = counts.get(key) || 0;
    if (count === 0) return;
    const active = appState.selectedSvgTypes.has(key);
    const btn = createElement('button', `${active ? `ui-btn ${sizeClass} ui-selected` : `ui-btn ${sizeClass}`}${iconOnlyClass}`);
    btn.type = 'button';
    btn.title = info.label;
    btn.setAttribute('aria-label', `${info.label} (${count})`);
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => {
      if (appState.selectedSvgTypes.has(key)) appState.selectedSvgTypes.delete(key);
      else appState.selectedSvgTypes.add(key);
      saveUIPrefs();
      renderApp();
    });
    const svgWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(svgWrap, info.svg);
    btn.appendChild(svgWrap);
    if (showLabel) {
      btn.appendChild(createElement('span', '', info.label));
    }
    if (showCount) {
      btn.appendChild(
        createElement('span', `ui-count ${active ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(count))
      );
    }
    container.appendChild(btn);
  });
}

function renderSvgTypeFilters() {
  const basePlants = getFilterBasePlants();
  const counts = getSvgTypeCounts(basePlants);
  Array.from(appState.selectedSvgTypes).forEach(key => {
    if (!counts.has(key)) appState.selectedSvgTypes.delete(key);
  });
  populateSvgTypeButtons(document.getElementById('quickSvgTypeBar'), counts, 'ui-sm', false, false, basePlants.length);
  populateSvgTypeButtons(document.getElementById('svgTypeFilterChips'), counts, 'ui-md', true, true, basePlants.length);
}

function getWaterMarginDays(plant) {
  if (isEndedPlant(plant)) return null;
  if (!plant.waterIntervalDays) return null;
  if (!plant.lastWatered) return -9999;
  const elapsed = calcDaysBetween(plant.lastWatered);
  return elapsed === null ? null : Number(plant.waterIntervalDays) - elapsed;
}

function isPlantNeedingWater(plant) {
  if (isEndedPlant(plant)) return false;
  if (plant.status && plant.status !== 'normal') return false;
  const margin = getWaterMarginDays(plant);
  return margin !== null && margin <= 0;
}

function updateHeaderBadges() {
  const needsWaterCount = getActivePlants().filter(isPlantNeedingWater).length;
  const badge = document.getElementById('needsWaterCountBadge');
  const btn = document.getElementById('filterNeedsWaterBtn');
  if (badge && btn) {
    badge.textContent = needsWaterCount;
    btn.setAttribute('aria-pressed', String(appState.onlyNeedsWater));
    if (appState.onlyNeedsWater) {
      btn.className = 'ui-btn ui-md ui-amber';
      badge.className = 'ui-count bg-white/20 text-white';
    } else {
      btn.className = 'ui-btn ui-md';
      badge.className = 'ui-count bg-terracotta/15 text-terracotta';
    }
  }
}

function getLocationCounts(plants = getFilterBasePlants()) {
  const counts = new Map();
  plants.forEach(p => {
    const loc = p.location || '未設定';
    counts.set(loc, (counts.get(loc) || 0) + 1);
  });
  return counts;
}

function getAllLocationOptions() {
  const seen = new Set();
  const list = [];
  getActivePlants().forEach(p => {
    const loc = (p.location || '').trim();
    if (loc && loc !== '未設定' && !seen.has(loc)) {
      seen.add(loc);
      list.push(loc);
    }
  });
  return list;
}

function getAllSoilOptions() {
  const seen = new Set();
  const list = [];
  appState.plants.forEach(p => {
    const soil = (p.soil || '').trim();
    if (soil && !seen.has(soil)) {
      seen.add(soil);
      list.push(soil);
    }
  });
  return list;
}

function getAllLightOptions() {
  const seen = new Set();
  const list = [];
  appState.plants.forEach(p => {
    const light = (p.lightLevel || '').trim();
    if (light && !seen.has(light)) {
      seen.add(light);
      list.push(light);
    }
  });
  return list;
}

function getFieldOptionsWithPresets(fieldKey, presets = []) {
  const seen = new Set();
  const list = [];
  presets.forEach(val => {
    if (val && !seen.has(val)) {
      seen.add(val);
      list.push(val);
    }
  });
  appState.plants.forEach(p => {
    const val = (p[fieldKey] || '').trim();
    if (val && !seen.has(val)) {
      seen.add(val);
      list.push(val);
    }
  });
  return list;
}

function getAllGrowthTypeOptions() {
  return getFieldOptionsWithPresets('growthType', GROWTH_TYPE_PRESETS);
}

function getAllHumidityOptions() {
  return getFieldOptionsWithPresets('humidity', HUMIDITY_PRESETS);
}

function getAllAirflowOptions() {
  return getFieldOptionsWithPresets('airflow', AIRFLOW_PRESETS);
}

function getAllTemperatureOptions() {
  return getFieldOptionsWithPresets('temperature', TEMPERATURE_PRESETS);
}

function renderLocationTabs() {
  const container = document.getElementById('locationFilterChips');
  if (!container) return;
  const basePlants = getFilterBasePlants();
  const counts = getLocationCounts(basePlants);

  // 存在しなくなった場所を選択状態から除外
  Array.from(appState.selectedLocations).forEach(loc => {
    if (!counts.has(loc)) appState.selectedLocations.delete(loc);
  });

  container.replaceChildren();

  const isAll = appState.selectedLocations.size === 0;
  const allBtn = createElement('button', isAll ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(isAll));
  allBtn.addEventListener('click', () => {
    appState.selectedLocations.clear();
    saveUIPrefs();
    renderApp();
  });
  allBtn.append(
    createLucideIcon('layout-grid'),
    createElement('span', '', 'すべて'),
    createElement('span', `ui-count ${isAll ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(basePlants.length))
  );
  container.appendChild(allBtn);

  counts.forEach((count, loc) => {
    const active = appState.selectedLocations.has(loc);
    const button = createElement('button', active ? 'ui-btn ui-md ui-selected max-w-full min-w-0' : 'ui-btn ui-md max-w-full min-w-0');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(active));
    button.addEventListener('click', () => {
      if (appState.selectedLocations.has(loc)) {
        appState.selectedLocations.delete(loc);
      } else {
        appState.selectedLocations.add(loc);
      }
      saveUIPrefs();
      renderApp();
    });
    button.append(
      createLucideIcon('map-pin'),
      createElement('span', 'truncate', loc),
      createElement('span', `ui-count ${active ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(count))
    );
    container.appendChild(button);
  });
}

function renderStatusFilterChips() {
  const container = document.getElementById('statusFilterChips');
  if (!container) return;
  container.replaceChildren();

  const isAll = appState.selectedStatuses.size === 0;
  const allBtn = createElement('button', isAll ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md', 'すべて');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(isAll));
  allBtn.addEventListener('click', () => {
    appState.selectedStatuses.clear();
    saveUIPrefs();
    renderApp();
  });
  container.appendChild(allBtn);

  const endedCount = getEndedPlants().length;
  Object.entries(PLANT_STATUSES).forEach(([key, info]) => {
    const active = appState.selectedStatuses.has(key);
    const btn = key === 'ended'
      ? createElement('button', active ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md')
      : createElement('button', active ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md', info.label);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    if (key === 'ended') {
      btn.append(
        createElement('span', '', info.label),
        createElement('span', `ui-count ${active ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(endedCount))
      );
    }
    btn.addEventListener('click', () => {
      if (appState.selectedStatuses.has(key)) appState.selectedStatuses.delete(key);
      else appState.selectedStatuses.add(key);
      saveUIPrefs();
      renderApp();
    });
    container.appendChild(btn);
  });
}

function renderCalendarFilterChips() {
  const container = document.getElementById('calendarFilterChips');
  if (!container) return;
  container.replaceChildren();

  const isAll = appState.selectedCalendarTasks.size === 0;
  const allBtn = createElement('button', isAll ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(isAll));
  allBtn.addEventListener('click', () => {
    appState.selectedCalendarTasks.clear();
    saveUIPrefs();
    renderApp();
  });
  allBtn.append(
    createLucideIcon('layout-grid'),
    createElement('span', '', 'すべて')
  );
  container.appendChild(allBtn);

  Object.entries(CALENDAR_TASK_DEFS).forEach(([key, def]) => {
    const active = appState.selectedCalendarTasks.has(key);
    const btn = createElement('button', active ? 'ui-btn ui-md ui-selected' : 'ui-btn ui-md');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => {
      if (appState.selectedCalendarTasks.has(key)) appState.selectedCalendarTasks.delete(key);
      else appState.selectedCalendarTasks.add(key);
      saveUIPrefs();
      renderApp();
    });
    btn.append(
      createIllustSpan(LOG_TAG_SVGS[def.svgKey] || LOG_TAG_SVGS.growth),
      createElement('span', '', def.label)
    );
    container.appendChild(btn);
  });
}

function getLatestGrowthLogDate(plant) {
  if (!Array.isArray(plant.growthLogs) || plant.growthLogs.length === 0) return '';
  let maxDate = '';
  plant.growthLogs.forEach(g => {
    if (g.date && g.date > maxDate) maxDate = g.date;
  });
  return maxDate;
}

function matchesNonStatusFilters(p, q, currentMonth) {
  if (appState.selectedSvgTypes.size > 0) {
    const typeKey = Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, p.svgType) ? p.svgType : 'agave';
    if (!appState.selectedSvgTypes.has(typeKey)) return false;
  }
  if (appState.selectedLocations.size > 0) {
    const loc = p.location || '未設定';
    if (!appState.selectedLocations.has(loc)) return false;
  }
  if (appState.onlyNeedsWater && !isPlantNeedingWater(p)) return false;
  if (appState.selectedCalendarTasks.size > 0) {
    const matched = Array.from(appState.selectedCalendarTasks).some(taskKey => {
      const months = p.careCalendar?.[taskKey];
      return Array.isArray(months) && months.includes(currentMonth);
    });
    if (!matched) return false;
  }
  if (q) {
    const typeLabel = BOTANICAL_SVGS[p.svgType]?.label || '';
    const logNotes = Array.isArray(p.growthLogs) ? p.growthLogs.map(g => g.note || '').join(' ') : '';
    const hay = `${p.name || ''} ${typeLabel} ${p.soil || ''} ${p.shop || ''} ${p.location || ''} ${p.lightLevel || ''} ${p.growthType || ''} ${p.humidity || ''} ${p.airflow || ''} ${p.temperature || ''} ${p.waterMethod || ''} ${p.notes || ''} ${logNotes}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function getFilteredAndSortedPlants() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  document.getElementById('clearSearchBtn').classList.toggle('hidden', !q);

  const currentMonth = new Date().getMonth() + 1;
  const list = appState.plants.filter(p => {
    const plantStatus = p.status && PLANT_STATUSES[p.status] ? p.status : 'normal';
    if (appState.batchMode) {
      if (plantStatus === 'ended') return false;
      const activeSelected = Array.from(appState.selectedStatuses).filter(s => s !== 'ended');
      if (activeSelected.length > 0 && !activeSelected.includes(plantStatus)) return false;
    } else if (appState.selectedStatuses.size > 0) {
      if (!appState.selectedStatuses.has(plantStatus)) return false;
    } else if (plantStatus === 'ended') {
      return false;
    }
    return matchesNonStatusFilters(p, q, currentMonth);
  });

  const sortVal = appState.selectedSort || 'water_priority';
  list.sort((a, b) => {
    if (sortVal === 'water_priority') {
      const ma = getWaterMarginDays(a) ?? 9999;
      const mb = getWaterMarginDays(b) ?? 9999;
      if (ma !== mb) return ma - mb;
      const da = a.lastWatered ? calcDaysBetween(a.lastWatered) : 9999;
      const db = b.lastWatered ? calcDaysBetween(b.lastWatered) : 9999;
      return db - da;
    }
    if (sortVal === 'water_desc') {
      const da = a.lastWatered ? calcDaysBetween(a.lastWatered) : 9999;
      const db = b.lastWatered ? calcDaysBetween(b.lastWatered) : 9999;
      return db - da;
    }
    if (sortVal === 'log_desc') {
      return getLatestGrowthLogDate(b).localeCompare(getLatestGrowthLogDate(a));
    }
    if (sortVal === 'fertilized_desc') {
      const da = a.lastFertilized ? calcDaysBetween(a.lastFertilized) : 9999;
      const db = b.lastFertilized ? calcDaysBetween(b.lastFertilized) : 9999;
      return db - da;
    }
    if (sortVal === 'chemical_desc') {
      const da = a.lastChemical ? calcDaysBetween(a.lastChemical) : 9999;
      const db = b.lastChemical ? calcDaysBetween(b.lastChemical) : 9999;
      return db - da;
    }
    if (sortVal === 'repotted_desc') {
      const da = a.lastRepotted ? calcDaysBetween(a.lastRepotted) : 9999;
      const db = b.lastRepotted ? calcDaysBetween(b.lastRepotted) : 9999;
      return db - da;
    }
    if (sortVal === 'log_count_desc') {
      return (b.growthLogs?.length || 0) - (a.growthLogs?.length || 0);
    }
    if (sortVal === 'name_asc') return (a.name || '').localeCompare(b.name || '', 'ja');
    if (sortVal === 'purchase_desc') return (b.purchaseDate || '').localeCompare(a.purchaseDate || '');
    if (sortVal === 'purchase_asc') return (a.purchaseDate || '9999').localeCompare(b.purchaseDate || '9999');
    if (sortVal === 'price_desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
    return 0;
  });

  return list;
}

function createPlantCard(plant) {
  const svgInfo = BOTANICAL_SVGS[plant.svgType] || BOTANICAL_SVGS.agave;
  const photoLogs = getPhotoLogs(plant);
  const latestLog = photoLogs[photoLogs.length - 1];
  const latestPhotos = getLogPhotos(latestLog);
  const latestPhoto = latestPhotos[0] || null;

  const ended = isEndedPlant(plant);
  const isBatchSelected = appState.batchSelectedIds.has(plant.id);
  const card = createElement('article', `group bg-canvas rounded-2xl transition-all duration-200 flex flex-col overflow-hidden ${
    isBatchSelected ? 'ring-2 ring-sage-600' : ''
  }${appState.batchMode ? ' cursor-pointer' : ''}`);
  card.id = `card_${plant.id}`;
  if (appState.batchMode) card.addEventListener('click', () => toggleSelectInBatch(plant.id));

  // Thumbnail / SVG Visual Area（上半分は canvas 面、下半分は sage-50 面で分離）
  const visual = createElement('div', 'relative h-32 sm:h-44 bg-canvas flex items-center justify-center overflow-hidden cursor-pointer');
  if (latestPhoto) {
    const image = createElement('img', `w-full h-full object-cover group-hover:scale-105 transition duration-500${ended ? ' opacity-75' : ''}`);
    image.src = latestPhoto;
    image.alt = plant.name;
    image.loading = 'lazy';
    image.decoding = 'async';
    visual.appendChild(image);
  } else {
    const svgWrap = createElement('div', `w-16 h-16 sm:w-24 sm:h-24 p-1 sm:p-2 transition-transform duration-300 group-hover:scale-105 flex items-center justify-center${ended ? ' opacity-75' : ''}`);
    appendBotanicalSvg(svgWrap, svgInfo.svg);
    visual.appendChild(svgWrap);
  }

  // 一括操作モード時のみ選択チェックを左上に表示、育成終了時はラベル表示
  if (appState.batchMode) {
    const checkWrap = createElement('div', `absolute top-2 left-2 w-6 h-6 rounded-lg ${isBatchSelected ? 'bg-sage-600 text-white' : 'bg-surface/90 backdrop-blur-sm text-charcoal/50'} flex items-center justify-center pointer-events-none`);
    checkWrap.appendChild(createLucideIcon('check', 'ui-svg-md'));
    visual.appendChild(checkWrap);
  } else if (ended) {
    visual.appendChild(createElement('span', 'ui-chip ui-ss is-dark absolute top-2 left-2', '育成終了'));
  }

  visual.addEventListener('click', event => {
    event.stopPropagation();
    if (appState.batchMode) {
      toggleSelectInBatch(plant.id);
      return;
    }
    openDetailModal(plant.id, 'log');
  });
  card.appendChild(visual);

  // Card Body（下半分は sage-50 背景・育成終了は控えめな canvas 面）
  const body = createElement('div', `${ended ? 'bg-canvas border-t border-stoneborder' : 'bg-sage-50'} p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2`);

  // 1行目: [品種SVGアイコン] 植物名
  const titleRow = createElement('div', 'ui-plant-title');
  titleRow.addEventListener('click', event => {
    event.stopPropagation();
    if (appState.batchMode) {
      toggleSelectInBatch(plant.id);
      return;
    }
    openDetailModal(plant.id, 'log');
  });
  const titleSvg = createElement('span', 'ui-illust');
  titleSvg.title = svgInfo.label;
  appendBotanicalSvg(titleSvg, svgInfo.svg);
  const name = createElement('h3', 'group-hover:text-sage-700 transition truncate min-w-0', plant.name);
  titleRow.append(titleSvg, name);
  body.appendChild(titleRow);

  // 2行目: 詳細 & 記録 Buttons（sage-50 背景上で浮かぶ白面ボタン）
  const actions = createElement('div', 'grid grid-cols-2 gap-1.5');

  const detailInfoBtn = createElement('button', 'ui-btn ui-md ui-surface card-action');
  detailInfoBtn.type = 'button';
  detailInfoBtn.title = '基本情報・育成ガイドを見る';
  detailInfoBtn.append(
    createLucideIcon('sliders-horizontal'),
    createElement('span', '', '詳細')
  );
  detailInfoBtn.addEventListener('click', event => {
    event.stopPropagation();
    openDetailModal(plant.id, 'info');
  });

  const quickLogBtn = createElement('button', 'ui-btn ui-md ui-surface card-action');
  quickLogBtn.type = 'button';
  quickLogBtn.title = '育成ログを追加';
  quickLogBtn.append(
    createLucideIcon('square-pen'),
    createElement('span', '', '記録')
  );
  quickLogBtn.addEventListener('click', event => {
    event.stopPropagation();
    openQuickLogModal(plant.id);
  });

  actions.append(detailInfoBtn, quickLogBtn);
  body.appendChild(actions);

  card.appendChild(body);
  return card;
}

function renderPlantGrid() {
  const grid = document.getElementById('plantGrid');
  const emptyState = document.getElementById('emptyState');
  const list = getFilteredAndSortedPlants();

  if (list.length === 0) {
    grid.replaceChildren();
    const titleEl = document.getElementById('emptyStateTitle');
    const descEl = document.getElementById('emptyStateDesc');
    const showEndedBtn = document.getElementById('emptyStateShowEndedBtn');
    const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const currentMonth = new Date().getMonth() + 1;
    const endedHitCount = (!appState.batchMode && !appState.selectedStatuses.has('ended'))
      ? getEndedPlants().filter(p => matchesNonStatusFilters(p, q, currentMonth)).length
      : 0;
    if (titleEl) titleEl.textContent = '表示できる植物がありません';
    if (endedHitCount > 0 && (Boolean(q) || getActivePlants().length === 0)) {
      if (descEl) {
        descEl.textContent = q
          ? `育成終了の株に ${endedHitCount}株 の一致があります。`
          : `管理中の株はありません（育成終了の株が ${endedHitCount}株 あります）。`;
      }
      showEndedBtn?.classList.remove('hidden');
    } else {
      if (descEl) descEl.textContent = '条件を変更するか、右下の追加ボタンから株を追加してください。';
      showEndedBtn?.classList.add('hidden');
    }
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');
  grid.replaceChildren(...list.map(createPlantCard));
}

/********************************************************************
- 6. ONE-TAP QUICK CARE & BATCH ACTIONS
 ********************************************************************/
function getTodayCareUndo(plant, today) {
  if (!plant.careUndo || plant.careUndo.date !== today) {
    plant.careUndo = { date: today, fields: {}, materials: {} };
  }
  return plant.careUndo;
}

function addCareSource(plant, field, source, today) {
  const undo = getTodayCareUndo(plant, today);
  if (!undo.fields[field]) {
    undo.fields[field] = { previous: plant[field] || '', sources: [] };
  }
  const sources = undo.fields[field].sources;
  if (!sources.includes(source)) sources.push(source);
  plant[field] = today;
}

function removeCareSource(plant, field, source, today) {
  const entry = plant.careUndo?.date === today ? plant.careUndo.fields[field] : null;
  if (!entry || !entry.sources.includes(source)) return false;
  entry.sources = entry.sources.filter(item => item !== source);
  if (plant[field] === today && entry.sources.length === 0) {
    plant[field] = entry.previous;
  }
  if (entry.sources.length === 0) delete plant.careUndo.fields[field];
  return true;
}

function getMaterialCareField(code) {
  return MATERIAL_DEFS[code]?.logTag === 'chemical' ? 'lastChemical' : 'lastFertilized';
}

function updateCareFieldFromLog(plant, field, date) {
  if (plant[field] && date < plant[field]) return;
  const entry = plant.careUndo?.fields[field];
  if (entry) {
    if (date === plant.careUndo.date) entry.previous = date;
    else delete plant.careUndo.fields[field];
  }
  plant[field] = date;
}

function updateRepottedFromLog(plant, date) {
  updateCareFieldFromLog(plant, 'lastRepotted', date);
}

function updateWateredFromLog(plant, date) {
  updateCareFieldFromLog(plant, 'lastWatered', date);
}

function updateFertilizedFromLog(plant, date) {
  updateCareFieldFromLog(plant, 'lastFertilized', date);
}

function updateChemicalFromLog(plant, date) {
  updateCareFieldFromLog(plant, 'lastChemical', date);
}

function getLatestLogDateByTag(plant, tagKey) {
  if (!Array.isArray(plant?.growthLogs)) return '';
  let maxDate = '';
  plant.growthLogs.forEach(g => {
    const key = LOG_TAGS[g?.tag] ? g.tag : 'growth';
    if (key === tagKey && g.date && g.date > maxDate) maxDate = g.date;
  });
  return maxDate;
}

function getCalendarTaskLogTag(taskKey) {
  if (taskKey === 'repot') return 'repot';
  if (taskKey === 'fertilizer') return 'fertilizer';
  if (taskKey === 'prune') return 'cut';
  return '';
}

function isCalendarTaskTagMatch(logTag, taskKey) {
  const normalized = LOG_TAGS[logTag] ? logTag : 'growth';
  if (taskKey === 'fertilizer') return normalized === 'fertilizer' || normalized === 'material';
  const target = getCalendarTaskLogTag(taskKey);
  return Boolean(target) && normalized === target;
}

function getCalendarTaskLastDate(plant, taskKey) {
  if (taskKey === 'repot') {
    const logDate = getLatestLogDateByTag(plant, 'repot');
    if (plant.lastRepotted && logDate) return plant.lastRepotted > logDate ? plant.lastRepotted : logDate;
    return plant.lastRepotted || logDate || '';
  }
  if (taskKey === 'fertilizer') {
    const fertDate = getLatestLogDateByTag(plant, 'fertilizer');
    const legacyMatDate = getLatestLogDateByTag(plant, 'material');
    const logDate = fertDate > legacyMatDate ? fertDate : legacyMatDate;
    if (plant.lastFertilized && logDate) return plant.lastFertilized > logDate ? plant.lastFertilized : logDate;
    return plant.lastFertilized || logDate || '';
  }
  if (taskKey === 'prune') {
    return getLatestLogDateByTag(plant, 'cut');
  }
  return '';
}

function isCalendarTaskDoneInMonth(plant, taskKey, year, month) {
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  if (taskKey === 'repot' && plant.lastRepotted?.startsWith(ym)) return true;
  if (taskKey === 'fertilizer' && plant.lastFertilized?.startsWith(ym)) return true;
  if (!getCalendarTaskLogTag(taskKey) || !Array.isArray(plant?.growthLogs)) return false;
  return plant.growthLogs.some(g => isCalendarTaskTagMatch(g?.tag, taskKey) && g.date?.startsWith(ym));
}

function isCalendarTaskDoneToday(plant, taskKey, todayStr) {
  if (taskKey === 'repot' && plant.lastRepotted === todayStr) return true;
  if (taskKey === 'fertilizer' && plant.lastFertilized === todayStr) return true;
  if (!getCalendarTaskLogTag(taskKey) || !Array.isArray(plant?.growthLogs)) return false;
  return plant.growthLogs.some(g => isCalendarTaskTagMatch(g?.tag, taskKey) && g.date === todayStr);
}

async function quickRecordCalendarTask(plantId, taskKey, triggerBtn = null) {
  if (!canEditData()) return;
  if (taskKey === 'fertilizer') {
    openQuickLogModal(plantId, { initialTag: 'fertilizer', returnToCalendar: true });
    return;
  }
  if (taskKey !== 'repot' && taskKey !== 'prune') return;

  await runWithButtonDisabled(triggerBtn, async () => {
    const plant = appState.plants.find(p => p.id === plantId);
    if (!plant) return;

    const today = getTodayStr();
    const currentYear = new Date().getFullYear();
    if (
      isCalendarTaskDoneToday(plant, taskKey, today) ||
      isCalendarTaskDoneInMonth(plant, taskKey, currentYear, appState.calendarViewMonth)
    ) {
      renderApp();
      return;
    }

    const tag = taskKey === 'prune' ? 'cut' : 'repot';
    const note = taskKey === 'prune' ? '剪定を実施' : '植替えを実施';

    if (!Array.isArray(plant.growthLogs)) plant.growthLogs = [];
    plant.growthLogs.push({
      id: createId('g'),
      tag,
      date: today,
      photos: [],
      photoDataUrl: '',
      note
    });
    if (taskKey === 'repot') {
      addCareSource(plant, 'lastRepotted', 'direct', today);
    }

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      return;
    }
    renderApp();
    if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
    showToast(`${CALENDAR_TASK_DEFS[taskKey].label}を記録しました（${plant.name}）`);
  });
}

function undoTodayCalendarTask(plantId, taskKey) {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === plantId);
  const def = CALENDAR_TASK_DEFS[taskKey];
  if (!plant || !def) return;

  openConfirmDialog('記録の取り消し', `今日記録した「${def.label}」（${plant.name}）を取り消しますか？`, async () => {
    if (!canEditData()) return;
    const today = getTodayStr();
    const tagKey = getCalendarTaskLogTag(taskKey);
    const removedLogIds = new Set();

    if (tagKey && Array.isArray(plant.growthLogs)) {
      plant.growthLogs = plant.growthLogs.filter(g => {
        const isTodayTarget = isCalendarTaskTagMatch(g?.tag, taskKey) && g.date === today;
        if (isTodayTarget && g.id) removedLogIds.add(g.id);
        return !isTodayTarget;
      });
    }

    if (taskKey === 'repot') {
      removeCareSource(plant, 'lastRepotted', 'direct', today);
      if (plant.lastRepotted === today) {
        plant.lastRepotted = getLatestLogDateByTag(plant, 'repot');
      }
    } else if (taskKey === 'fertilizer') {
      if (plant.careUndo?.date === today && plant.careUndo.materials) {
        Object.entries(plant.careUndo.materials).forEach(([code, snap]) => {
          const isTarget = removedLogIds.size === 0
            ? MATERIAL_DEFS[code]?.logTag !== 'chemical'
            : Boolean(snap?.logId && removedLogIds.has(snap.logId));
          if (isTarget) {
            if (snap.previous) plant.materialLogs[code] = snap.previous;
            else if (plant.materialLogs) delete plant.materialLogs[code];
            const careField = getMaterialCareField(code);
            const removed = removeCareSource(plant, careField, `material:${code}`, today);
            if (!removed && careField === 'lastChemical') {
              removeCareSource(plant, 'lastFertilized', `material:${code}`, today);
            }
            if (MATERIAL_DEFS[code]?.updatesWatered) {
              removeCareSource(plant, 'lastWatered', `material:${code}`, today);
            }
            delete plant.careUndo.materials[code];
          }
        });
      }
      if (plant.lastFertilized === today) {
        const fertDate = getLatestLogDateByTag(plant, 'fertilizer');
        const legacyMatDate = getLatestLogDateByTag(plant, 'material');
        plant.lastFertilized = fertDate > legacyMatDate ? fertDate : legacyMatDate;
      }
    }

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
      return;
    }
    renderApp();
    if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
    showToast(`今日の${def.label}記録を取り消しました（${plant.name}）`);
  }, { confirmLabel: '取り消す', danger: true });
}

function setBatchMode(mode) {
  const nextMode = mode === 'care' || mode === 'edit' ? mode : (mode === true ? 'care' : false);
  if (nextMode && appState.activeView !== 'plants') {
    switchMainView('plants');
  }
  appState.batchMode = nextMode;
  appState.batchSelectedIds.clear();
  appState.batchSelectedMaterials.clear();
  renderBatchMaterialChips();
  document.getElementById('batchActionBar')?.classList.toggle('hidden', !appState.batchMode);

  const modeLabel = document.getElementById('batchModeLabel');
  if (modeLabel) {
    modeLabel.textContent = appState.batchMode === 'edit' ? '一括編集' : '一括ケア';
  }
  document.getElementById('batchCareActions')?.classList.toggle('hidden', appState.batchMode !== 'care');
  document.getElementById('batchEditActions')?.classList.toggle('hidden', appState.batchMode !== 'edit');

  updateBatchCountUI();
  updateFloatingActionVisibility();
  renderApp();
}

function toggleBatchMode() {
  setBatchMode(appState.batchMode ? false : 'care');
}

function toggleSelectInBatch(plantId) {
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant || isEndedPlant(plant)) return;
  if (appState.batchSelectedIds.has(plantId)) {
    appState.batchSelectedIds.delete(plantId);
  } else {
    appState.batchSelectedIds.add(plantId);
  }
  updateBatchCountUI();
  updateFloatingActionVisibility();
  renderApp();
}

function selectAllVisibleInBatch() {
  getFilteredAndSortedPlants().forEach(p => {
    if (!isEndedPlant(p)) appState.batchSelectedIds.add(p.id);
  });
  updateBatchCountUI();
  updateFloatingActionVisibility();
  renderApp();
}

function clearBatchSelection() {
  appState.batchSelectedIds.clear();
  updateBatchCountUI();
  updateFloatingActionVisibility();
  renderApp();
}

function updateBatchCountUI() {
  document.getElementById('batchSelectedCount').textContent = appState.batchSelectedIds.size;
}

async function executeBatchCare(careFields, toastMessage) {
  if (!canEditData()) return;
  if (appState.batchSelectedIds.size === 0) {
    showToast('ケア対象の株カードをタップして選択してください');
    return;
  }
  const today = getTodayStr();
  let count = 0;
  appState.plants.forEach(p => {
    if (appState.batchSelectedIds.has(p.id) && !isEndedPlant(p)) {
      careFields.forEach(field => addCareSource(p, field, 'direct', today));
      count++;
    }
  });
  try {
    await saveToDB();
  } catch (err) {
    renderApp();
    return;
  }
  showToast(toastMessage.replace('{count}', count));
  setBatchMode(false);
}

function applyMaterialUsage(plant, code, today) {
  const def = MATERIAL_DEFS[code];
  if (!def) return null;
  if (!plant.materialLogs || typeof plant.materialLogs !== 'object') plant.materialLogs = {};
  if (plant.materialLogs[code] === today) return null;
  const undo = getTodayCareUndo(plant, today);
  const previous = plant.materialLogs[code] || '';
  plant.materialLogs[code] = today;
  addCareSource(plant, getMaterialCareField(code), `material:${code}`, today);
  if (def.updatesWatered) addCareSource(plant, 'lastWatered', `material:${code}`, today);

  let createdLogId = null;
  if (Array.isArray(plant.materialAutoLog) && plant.materialAutoLog.includes(code)) {
    if (!Array.isArray(plant.growthLogs)) plant.growthLogs = [];
    createdLogId = createId('g');
    plant.growthLogs.push({
      id: createdLogId,
      tag: def.logTag || 'fertilizer',
      date: today,
      photos: [],
      photoDataUrl: '',
      note: `${def.label}を使用${def.updatesWatered ? '（水やり兼用）' : ''}`
    });
  }
  undo.materials[code] = { previous, logId: createdLogId || '' };
  return createdLogId;
}

async function recordMaterialUsage(plantId, code) {
  if (!canEditData()) return;
  const def = MATERIAL_DEFS[code];
  const plant = appState.plants.find(p => p.id === plantId);
  if (!def || !plant) return;

  const today = getTodayStr();
  if (!plant.materialLogs || typeof plant.materialLogs !== 'object') plant.materialLogs = {};
  const isUndo = plant.materialLogs[code] === today;

  if (isUndo) {
    const snap = plant.careUndo?.date === today ? plant.careUndo.materials[code] : null;
    if (!snap) {
      showToast('以前の肥料・薬剤記録を復元できないため取り消せません');
      return;
    }
    if (snap.previous) plant.materialLogs[code] = snap.previous;
    else delete plant.materialLogs[code];
    const careField = getMaterialCareField(code);
    const removed = removeCareSource(plant, careField, `material:${code}`, today);
    if (!removed && careField === 'lastChemical') {
      removeCareSource(plant, 'lastFertilized', `material:${code}`, today);
    }
    if (def.updatesWatered) removeCareSource(plant, 'lastWatered', `material:${code}`, today);
    if (snap.logId && Array.isArray(plant.growthLogs)) {
      plant.growthLogs = plant.growthLogs.filter(g => g.id !== snap.logId);
    }
    delete plant.careUndo.materials[code];
  } else {
    applyMaterialUsage(plant, code, today);
  }

  try {
    await saveToDB();
  } catch (err) {
    renderApp();
    if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
    return;
  }
  renderApp();
  if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
  showToast(isUndo ? `${def.label}の記録を取り消しました（${plant.name}）` : `${def.label}を記録しました（${plant.name}）`);
}

function resetModalScroll(modalOrId) {
  const modal = typeof modalOrId === 'string' ? document.getElementById(modalOrId) : modalOrId;
  if (!modal) return;
  modal.scrollTop = 0;
  modal.querySelectorAll('.ui-modal-body, .overflow-y-auto, .overflow-auto').forEach(el => {
    el.scrollTop = 0;
  });
}

function openNativeDialog(dialogOrId) {
  const dialog = typeof dialogOrId === 'string' ? document.getElementById(dialogOrId) : dialogOrId;
  if (!dialog) return;
  if (!dialog.hasAttribute('tabindex')) dialog.tabIndex = -1;
  if (!dialog.open) dialog.showModal();
  dialog.focus({ preventScroll: true });
  resetModalScroll(dialog);
}

function closeNativeDialog(dialogOrId) {
  const dialog = typeof dialogOrId === 'string' ? document.getElementById(dialogOrId) : dialogOrId;
  if (dialog?.open) dialog.close();
}

function bindDialogBackdropClose(dialogId, onClose = null) {
  const dialog = document.getElementById(dialogId);
  if (!dialog) return;
  let startedOnBackdrop = false;
  dialog.addEventListener('pointerdown', (e) => {
    startedOnBackdrop = e.target === dialog;
  });
  dialog.addEventListener('click', (e) => {
    const isBackdropClick = startedOnBackdrop && e.target === dialog;
    startedOnBackdrop = false;
    if (!isBackdropClick) return;
    if (onClose) onClose();
    else closeNativeDialog(dialog);
  });
}

function openBatchMaterialModal() {
  if (!canEditData()) return;
  if (appState.batchSelectedIds.size === 0) {
    showToast('対象の株カードをタップして選択してください');
    return;
  }
  appState.batchSelectedMaterials.clear();
  document.getElementById('batchMaterialTitle').textContent = `${appState.batchSelectedIds.size}株に肥料・薬剤を記録`;
  renderBatchMaterialChips();
  openNativeDialog('batchMaterialModal');
}

function closeBatchMaterialModal() {
  closeNativeDialog('batchMaterialModal');
}

function renderBatchMaterialChips() {
  const container = document.getElementById('batchMaterialChips');
  if (!container) return;
  container.replaceChildren();

  const groups = [
    { key: 'water', title: '水やり兼用（最終水やり日も更新）' },
    { key: 'solid', title: '固形肥料・薬剤（水やり日とは独立）' }
  ];

  groups.forEach(grp => {
    const entries = Object.entries(MATERIAL_DEFS).filter(([, def]) => def.group === grp.key);
    if (!entries.length) return;
    const section = createElement('div', 'flex flex-col gap-2');
    section.appendChild(createIconHeading('p', 'ui-section-heading is-strong', grp.key === 'water' ? 'droplets' : 'flask-conical', grp.title));
    const row = createElement('div', 'flex flex-wrap gap-1.5');

    entries.forEach(([code, def]) => {
      const selected = appState.batchSelectedMaterials.has(code);
      const chip = createElement(
        'button',
        selected
          ? 'ui-btn ui-md ui-primary'
          : (def.updatesWatered ? 'ui-btn ui-md ui-canvas' : 'ui-btn ui-md')
      );
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(selected));
      if (selected) {
        chip.appendChild(createLucideIcon('check', 'text-white'));
      } else if (def.updatesWatered) {
        chip.appendChild(createLucideIcon('droplets', 'text-sage-600'));
      }
      chip.appendChild(createElement('span', '', def.label));
      chip.addEventListener('click', () => {
        if (appState.batchSelectedMaterials.has(code)) {
          appState.batchSelectedMaterials.delete(code);
        } else {
          appState.batchSelectedMaterials.add(code);
        }
        renderBatchMaterialChips();
      });
      row.appendChild(chip);
    });

    section.appendChild(row);
    container.appendChild(section);
  });

  const labelEl = document.getElementById('batchMaterialBtnLabel');
  if (labelEl) {
    const codes = Array.from(appState.batchSelectedMaterials);
    if (codes.length === 0) {
      labelEl.textContent = '肥料・薬剤を記録';
    } else {
      const hasWater = codes.some(c => MATERIAL_DEFS[c]?.updatesWatered);
      labelEl.textContent = hasWater
        ? `水やり＋肥料・薬剤（${codes.length}）を記録`
        : `肥料・薬剤（${codes.length}）を記録`;
    }
  }
}

async function executeBatchMaterial() {
  if (!canEditData()) return;
  const submitBtn = document.getElementById('batchMaterialBtn');
  await runWithButtonDisabled(submitBtn, async () => {
    const codes = Array.from(appState.batchSelectedMaterials);
    if (codes.length === 0) {
      showToast('使用する肥料・薬剤チップをタップして選択してください');
      return;
    }
    if (appState.batchSelectedIds.size === 0) {
      showToast('対象の株カードをタップして選択してください');
      return;
    }
    const today = getTodayStr();
    let count = 0;
    appState.plants.forEach(p => {
      if (appState.batchSelectedIds.has(p.id) && !isEndedPlant(p)) {
        codes.forEach(code => applyMaterialUsage(p, code, today));
        count++;
      }
    });
    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      return;
    }
    closeBatchMaterialModal();
    const names = codes.map(c => MATERIAL_DEFS[c]?.label).filter(Boolean).join('・');
    showToast(`${count}株に「${names}」を一括記録しました`);
    setBatchMode(false);
  });
}

function openBatchEditModal(initialTabOrEvent = 'location') {
  let mode = 'location';
  if (typeof initialTabOrEvent === 'string') {
    mode = initialTabOrEvent;
  } else if (initialTabOrEvent?.target instanceof Element) {
    mode = initialTabOrEvent.target.closest('[data-tab]')?.dataset?.tab || 'location';
  }
  if (!['location', 'calendar', 'ai'].includes(mode)) mode = 'location';

  const selectedCount = appState.batchSelectedIds.size;
  if (mode !== 'ai') {
    if (!canEditData()) return;
    if (selectedCount === 0) {
      showToast('対象の株カードをタップして選択してください');
      return;
    }
  }

  const isAi = mode === 'ai';
  const dialog = document.getElementById('batchEditModal');
  if (dialog) {
    dialog.className = isAi ? 'ui-dialog max-w-2xl' : 'ui-dialog max-w-lg';
  }
  const panel = document.getElementById('batchEditModalPanel');
  if (panel) {
    panel.className = `ui-modal-panel w-full ${isAi ? 'modal-box-fixed' : 'modal-box-responsive'} flex flex-col`;
  }

  const titleEl = document.getElementById('batchEditTitle');
  if (titleEl) {
    const iconName = mode === 'location' ? 'map-pin' : (mode === 'calendar' ? 'calendar' : 'ai-sparkle');
    const existingSvg = titleEl.querySelector('svg');
    const nextIcon = createLucideIcon(iconName);
    if (existingSvg) existingSvg.replaceWith(nextIcon);
    else titleEl.prepend(nextIcon);
  }

  const titleTextEl = document.getElementById('batchEditTitleText');
  if (titleTextEl) {
    if (mode === 'location') titleTextEl.textContent = `置き場所を一括編集（${selectedCount}株）`;
    else if (mode === 'calendar') titleTextEl.textContent = `定期作業を一括編集（${selectedCount}株）`;
    else titleTextEl.textContent = selectedCount > 0 ? `AI補完（${selectedCount}株）` : 'クイックAI補完';
  }

  document.getElementById('batchEditLocationInput').value = '';
  document.getElementById('batchEditLocationInput').classList.add('hidden');
  populateBatchEditLocationSelect();
  populateBatchCalendarCopySelect();
  renderCalendarEditorGrid('batchEditCalendarGrid', {});

  appState.aiExportSelectedFields.clear();
  appState.aiImportPlan = null;
  const onlyEmptyCb = document.getElementById('aiImportOnlyEmpty');
  if (onlyEmptyCb) onlyEmptyCb.checked = appState.aiImportOnlyEmpty;
  document.getElementById('aiImportProtectionNotice')?.classList.toggle('hidden', !appState.dbLoadError);
  if (selectedCount > 0) {
    appState.aiExportScope = 'selected';
  } else if (appState.aiExportScope === 'selected') {
    appState.aiExportScope = 'missing';
  }

  showBatchEditSection(mode);
  openNativeDialog('batchEditModal');
}

function closeBatchEditModal() {
  closeNativeDialog('batchEditModal');
}

function showBatchEditSection(section) {
  const nextSection = ['location', 'calendar', 'ai'].includes(section) ? section : 'location';
  appState.activeBatchEditTab = nextSection;
  const isLoc = nextSection === 'location';
  const isCal = nextSection === 'calendar';
  const isAi = nextSection === 'ai';

  document.getElementById('batchEditTabLocation')?.classList.toggle('hidden', !isLoc);
  document.getElementById('batchEditTabCalendar')?.classList.toggle('hidden', !isCal);
  document.getElementById('batchEditTabAi')?.classList.toggle('hidden', !isAi);

  document.getElementById('batchEditFooterLocation')?.classList.toggle('hidden', !isLoc);
  document.getElementById('batchEditFooterCalendar')?.classList.toggle('hidden', !isCal);
  if (isAi) {
    switchAiAssistTab(appState.activeAiAssistTab || 'export');
  } else {
    document.getElementById('batchEditFooterAiExport')?.classList.add('hidden');
    document.getElementById('batchEditFooterAiImport')?.classList.add('hidden');
  }
  resetModalScroll('batchEditModal');
}

function populateBatchEditLocationSelect() {
  const select = document.getElementById('batchEditLocationSelect');
  if (!select) return;
  select.replaceChildren();

  const placeholder = createElement('option', '', '-- 置き場所を選択 --');
  placeholder.value = '';
  select.appendChild(placeholder);

  const counts = getLocationCounts(getActivePlants());
  const allLocations = getAllLocationOptions();
  allLocations.forEach(loc => {
    const cnt = counts.get(loc);
    const label = cnt ? `${loc} (${cnt}株)` : loc;
    const opt = createElement('option', '', label);
    opt.value = loc;
    select.appendChild(opt);
  });

  const customOpt = createElement('option', '', '＋ 新しく場所を入力...');
  customOpt.value = '__custom__';
  select.appendChild(customOpt);
  select.value = '';
}

async function submitBatchLocation() {
  if (!canEditData()) return;
  if (appState.batchSelectedIds.size === 0) {
    showToast('対象の株カードをタップして選択してください');
    return;
  }
  const submitBtn = document.getElementById('submitBatchLocationBtn');
  await runWithButtonDisabled(submitBtn, async () => {
    const selectVal = document.getElementById('batchEditLocationSelect')?.value || '';
    const newLoc = selectVal === '__custom__'
      ? document.getElementById('batchEditLocationInput').value.trim()
      : selectVal.trim();
    if (!newLoc) {
      showToast('置き場所を入力してください');
      return;
    }
    let count = 0;

    appState.plants.forEach(p => {
      if (!appState.batchSelectedIds.has(p.id) || isEndedPlant(p)) return;
      const prevLoc = p.location || '未設定';
      if (prevLoc !== newLoc) {
        p.location = newLoc;
      }
      count++;
    });

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      return;
    }

    closeBatchEditModal();
    showToast(`${count}株の置き場所を「${newLoc}」に更新しました`);
    setBatchMode(false);
  });
}

function populateBatchCalendarCopySelect() {
  const wrap = document.getElementById('batchEditCalendarCopyWrap');
  const select = document.getElementById('batchEditCalendarCopySelect');
  if (!select) return;
  select.replaceChildren(createElement('option', '', '-- 株を選択 --'));
  select.firstChild.value = '';

  let count = 0;
  getActivePlants().forEach(p => {
    const cal = p.careCalendar || {};
    const hasAny = Object.keys(CALENDAR_TASK_DEFS).some(k => Array.isArray(cal[k]) && cal[k].length > 0);
    if (!hasAny) return;
    const opt = createElement('option', '', p.name);
    opt.value = p.id;
    select.appendChild(opt);
    count++;
  });
  wrap?.classList.toggle('hidden', count === 0);
}

function clearBatchCalendarGrid() {
  const select = document.getElementById('batchEditCalendarCopySelect');
  if (select) select.value = '';
  renderCalendarEditorGrid('batchEditCalendarGrid', {});
}

async function applyBatchCalendar(calData) {
  const submitBtn = document.getElementById('submitBatchCalendarBtn');
  await runWithButtonDisabled(submitBtn, async () => {
    let count = 0;
    appState.plants.forEach(p => {
      if (!appState.batchSelectedIds.has(p.id) || isEndedPlant(p)) return;
      p.careCalendar = {};
      Object.entries(calData).forEach(([k, months]) => {
        if (months.length > 0) p.careCalendar[k] = [...months];
      });
      count++;
    });

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      return;
    }

    closeBatchEditModal();
    showToast(`${count}株の定期作業を一括適用しました`);
    setBatchMode(false);
  });
}

async function submitBatchCalendar() {
  if (!canEditData()) return;
  if (appState.batchSelectedIds.size === 0) {
    showToast('対象の株カードをタップして選択してください');
    return;
  }
  const calData = readCalendarEditorData('batchEditCalendarGrid');
  const hasAny = Object.values(calData).some(months => months.length > 0);
  if (!hasAny) {
    openConfirmDialog(
      '定期作業の一括クリア',
      `月が1つも選択されていません。選択中の ${appState.batchSelectedIds.size}株 の定期作業をすべてクリアしますか？`,
      () => applyBatchCalendar(calData),
      { confirmLabel: 'クリア', danger: true }
    );
    return;
  }
  await applyBatchCalendar(calData);
}

/********************************************************************
- 7. PLANT DETAIL & GROWTH COMPARISON MODAL
 ********************************************************************/
function switchDetailTab(tab) {
  appState.activeDetailTab = tab === 'info' ? 'info' : 'log';
  const isLog = appState.activeDetailTab === 'log';
  document.getElementById('detailTabLog')?.classList.toggle('hidden', !isLog);
  document.getElementById('detailTabInfo')?.classList.toggle('hidden', isLog);
  document.getElementById('detailModalFooter')?.classList.toggle('hidden', !isLog);

  const scrollArea = document.getElementById('detailModalScrollArea');
  if (scrollArea) scrollArea.scrollTop = 0;

  const logBtn = document.getElementById('detailTabBtnLog');
  const infoBtn = document.getElementById('detailTabBtnInfo');
  if (logBtn) logBtn.setAttribute('aria-selected', String(isLog));
  if (infoBtn) infoBtn.setAttribute('aria-selected', String(!isLog));
}

function openDetailModal(plantId, initialTab = 'log') {
  appState.activeDetailPlantId = plantId;
  appState.detailLogFilterTag = '';
  appState.detailLogOnlyPhotos = false;
  resetCompareSelection();
  switchDetailTab(initialTab);
  populateDetailModal(plantId);
  openNativeDialog('detailModal');
}

function renderQuickStatusOptions(plant) {
  const list = document.getElementById('quickStatusOptionsList');
  if (!list || !plant) return;
  list.replaceChildren();

  const currentKey = PLANT_STATUSES[plant.status] ? plant.status : 'normal';
  const createStatusOptionBtn = (key, subtext = '') => {
    const info = PLANT_STATUSES[key];
    const active = key === currentKey;
    const btn = createElement('button', 'ui-option-item');
    btn.type = 'button';
    btn.setAttribute('aria-selected', String(active));
    if (subtext) {
      const labelWrap = createElement('span', 'min-w-0');
      labelWrap.append(
        createElement('span', 'block', info.label),
        createElement('span', 'ui-subtext is-muted block', subtext)
      );
      btn.appendChild(labelWrap);
    } else {
      btn.appendChild(createElement('span', 'truncate', info.label));
    }
    if (active) {
      btn.appendChild(createLucideIcon('check', 'ui-svg-lg text-sage-600'));
    }
    btn.addEventListener('click', () => applyQuickStatus(key));
    return btn;
  };

  const normalGroup = createElement('div', 'flex flex-col gap-1');
  ['normal', 'rooting', 'curing'].forEach(key => {
    normalGroup.appendChild(createStatusOptionBtn(key));
  });
  list.appendChild(normalGroup);

  const endedWrap = createElement('div', 'border-t border-stoneborder pt-2');
  endedWrap.appendChild(createStatusOptionBtn('ended', '一覧・定期作業・まとめから除外'));
  list.appendChild(endedWrap);
}

function openQuickStatusModal() {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant) return;

  renderQuickStatusOptions(plant);
  openNativeDialog('quickStatusModal');
}

function closeQuickStatusModal() {
  closeNativeDialog('quickStatusModal');
}

async function applyQuickStatus(nextKey) {
  if (!canEditData()) return;
  if (!Object.prototype.hasOwnProperty.call(PLANT_STATUSES, nextKey)) return;
  const plantId = appState.activeDetailPlantId;
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant) return;

  const currentKey = PLANT_STATUSES[plant.status] ? plant.status : 'normal';
  if (nextKey === currentKey) {
    closeQuickStatusModal();
    return;
  }

  plant.status = nextKey;
  try {
    await saveToDB();
  } catch (err) {
    renderApp();
    populateDetailModal(plantId);
    return;
  }

  closeQuickStatusModal();
  populateDetailModal(plantId);
  renderApp();
  showToast(
    nextKey === 'ended'
      ? `「${plant.name}」を育成終了にしました`
      : `育成ステータスを「${PLANT_STATUSES[nextKey].label}」に変更しました`
  );
}

function renderQuickLocationOptions(plant) {
  const list = document.getElementById('quickLocationOptionsList');
  if (!list || !plant) return;
  list.replaceChildren();

  const currentLoc = (plant.location || '').trim() || '未設定';
  const options = [...getAllLocationOptions()];
  if (currentLoc !== '未設定' && !options.includes(currentLoc)) {
    options.unshift(currentLoc);
  }
  options.push('未設定');

  options.forEach(loc => {
    const active = loc === currentLoc;
    const btn = createElement('button', 'ui-option-item');
    btn.type = 'button';
    btn.setAttribute('aria-selected', String(active));
    btn.appendChild(createElement('span', 'truncate', loc));
    if (active) {
      btn.appendChild(createLucideIcon('check', 'ui-svg-lg text-sage-600'));
    }
    btn.addEventListener('click', () => applyQuickLocation(loc));
    list.appendChild(btn);
  });
}

function openQuickLocationModal() {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant) return;

  renderQuickLocationOptions(plant);
  const input = document.getElementById('quickLocationCustomInput');
  if (input) input.value = '';
  openNativeDialog('quickLocationModal');
}

function closeQuickLocationModal() {
  closeNativeDialog('quickLocationModal');
}

async function applyQuickLocation(rawLoc) {
  if (!canEditData()) return;
  const plantId = appState.activeDetailPlantId;
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant) return;

  const nextLoc = (rawLoc || '').trim() || '未設定';
  const prevLoc = (plant.location || '').trim() || '未設定';
  if (nextLoc === prevLoc) {
    closeQuickLocationModal();
    return;
  }

  plant.location = nextLoc;
  try {
    await saveToDB();
  } catch (err) {
    renderApp();
    populateDetailModal(plantId);
    return;
  }

  closeQuickLocationModal();
  populateDetailModal(plantId);
  renderApp();
  showToast(`置き場所を「${nextLoc}」に変更しました`);
}

function submitCustomQuickLocation() {
  const input = document.getElementById('quickLocationCustomInput');
  const val = (input?.value || '').trim();
  if (!val) {
    showToast('新しい置き場所を入力してください');
    input?.focus();
    return;
  }
  applyQuickLocation(val);
}

function closeDetailModal() {
  appState.activeDetailPlantId = null;
  resetCompareSelection();
  closeNativeDialog('detailModal');
}

function createTimelineDivider(label, isFirst) {
  const divider = createElement('div', `flex items-center gap-2.5 ${isFirst ? 'mb-2' : 'mt-3 mb-2'}`);
  divider.append(
    createElement('span', 'h-px flex-1 bg-stoneborder/80'),
    createElement('span', 'ui-chip ui-xs is-canvas-sage is-pill tabular-nums', label),
    createElement('span', 'h-px flex-1 bg-stoneborder/80')
  );
  return divider;
}

function renderDetailCalendar(plant) {
  const sec = document.getElementById('detailCalendarSection');
  const grid = document.getElementById('detailCalendarGrid');
  const badge = document.getElementById('detailCalendarCurrentMonthBadge');
  if (!sec || !grid) return;

  const cal = plant.careCalendar || {};
  const activeEntries = Object.entries(CALENDAR_TASK_DEFS).filter(
    ([key]) => Array.isArray(cal[key]) && cal[key].length > 0
  );

  if (activeEntries.length === 0) {
    sec.classList.add('hidden');
    grid.replaceChildren();
    return;
  }

  const currentMonth = new Date().getMonth() + 1;
  if (badge) badge.textContent = `今月: ${currentMonth}月`;
  sec.classList.remove('hidden');

  const table = createElement('table', 'ui-cal-table');
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.appendChild(createElement('th', 'text-left font-medium text-charcoal/55 pb-1.5 pr-2 w-10 sm:w-24', '作業'));

  for (let m = 1; m <= 12; m++) {
    const isNow = m === currentMonth;
    headRow.appendChild(createElement(
      'th',
      `text-center pb-1.5 font-medium tabular-nums ${isNow ? 'text-sage-700 bg-sage-100/80 rounded-t-md' : 'text-charcoal/55'}`,
      `${m}`
    ));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  activeEntries.forEach(([key, def]) => {
    const months = new Set(cal[key]);
    const tr = createElement('tr', 'border-t border-stoneborder/70');
    tr.appendChild(createElement('td', 'py-1.5 pr-2 font-medium text-charcoal whitespace-nowrap', def.label));

    for (let m = 1; m <= 12; m++) {
      const isNow = m === currentMonth;
      const td = createElement('td', `py-1.5 px-0.5 text-center ${isNow ? 'bg-sage-100/50' : ''}`);
      if (months.has(m)) {
        td.appendChild(createElement('span', `block h-3.5 sm:h-4 rounded-sm ${def.cellClass}`));
      }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  grid.replaceChildren(table);
}

function getPlantPhotoGallery(plant) {
  const items = [];
  const logs = getSortedGrowthLogs(plant);
  logs.forEach(entry => {
    const photos = getLogPhotos(entry);
    if (!photos.length) return;
    const tagKey = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
    const tagInfo = LOG_TAGS[tagKey];
    photos.forEach((src, photoIdx) => {
      const suffix = photos.length > 1 ? ` (${photoIdx + 1}/${photos.length})` : '';
      items.push({
        src,
        caption: `${formatDisplayDate(entry.date)}${suffix} ${entry.note || ''}`.trim(),
        date: entry.date || '',
        note: entry.note || '',
        tagKey,
        tagLabel: tagInfo.label,
        logId: entry.id,
        photoIdx,
        photoCount: photos.length
      });
    });
  });
  return items;
}

function getComparePhotoKey(item) {
  return item ? `${item.logId}:${item.photoIdx}` : null;
}

function resetCompareSelection() {
  appState.compareBeforeIdx = 0;
  appState.compareNowIdx = 0;
  appState.compareBeforeKey = null;
  appState.compareNowKey = null;
  appState.compareGalleryItems = [];
  closeComparePicker();
  closeCompareExportModal();
}

function formatCompareSpanText(beforeDate, nowDate) {
  const diffDays = (beforeDate && nowDate) ? calcDaysBetween(beforeDate, nowDate) : null;
  if (diffDays === null) return '成長変化の比較';
  if (diffDays > 0) return `${diffDays}日間`;
  if (diffDays === 0) return '同日比較';
  return `${Math.abs(diffDays)}日前との比較`;
}

function getThemeColor(varName) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    img.src = src;
  });
}

function loadSvgImageElement(svgMarkup, pixelSize) {
  if (!svgMarkup) return Promise.resolve(null);
  const sizedSvg = svgMarkup.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs.replace(/\s+(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
    return `<svg${cleaned} width="${pixelSize}" height="${pixelSize}">`;
  });
  return loadImageElement(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizedSvg)}`);
}

function drawRoundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateCanvasText(ctx, text, maxWidth) {
  const raw = String(text || '');
  if (!raw || ctx.measureText(raw).width <= maxWidth) return raw;
  const ellipsis = '…';
  let lo = 0;
  let hi = raw.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(raw.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return raw.slice(0, lo) + ellipsis;
}

function buildCompareExportFilename(plant, before, now) {
  const safeName = (plant?.name || 'plant')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
    .slice(0, 40) || 'plant';
  const beforeDate = before?.date || 'before';
  const nowDate = now?.date || 'now';
  return `VERDURE_${safeName}_${beforeDate}_${nowDate}.png`;
}

function canShareImageFiles() {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Blob([], { type: 'image/png' })], 'verdure-compare.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch (err) {
    return false;
  }
}

function revokeCompareExportUrl() {
  if (appState.compareExportUrl) {
    URL.revokeObjectURL(appState.compareExportUrl);
  }
  appState.compareExportUrl = '';
  appState.compareExportBlob = null;
}

function handleCompareExportClosed() {
  appState.compareExportRenderId++;
  revokeCompareExportUrl();
  const img = document.getElementById('compareExportPreviewImg');
  if (img) {
    img.src = '';
    img.classList.add('hidden');
  }
}

async function generateCompareCanvasBlob(plant, before, now, includeNotes) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  const plantSvgInfo = BOTANICAL_SVGS[plant?.svgType] || BOTANICAL_SVGS.agave;
  const [beforeImg, nowImg, plantIconImg, faviconImg] = await Promise.all([
    loadImageElement(before.src),
    loadImageElement(now.src),
    loadSvgImageElement(plantSvgInfo.svg, 96).catch(() => null),
    loadSvgImageElement(typeof FAVICON_SVG === 'string' ? FAVICON_SVG : '', 64).catch(() => null)
  ]);

  const width = 1200;
  const height = includeNotes ? 860 : 816;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('描画コンテキストを取得できません');

  const colorSage50 = getThemeColor('--color-sage-50');
  const colorSurface = getThemeColor('--color-surface');
  const colorCanvas = getThemeColor('--color-canvas');
  const colorCharcoal = getThemeColor('--color-charcoal');
  const colorSage600 = getThemeColor('--color-sage-600');
  const colorSage700 = getThemeColor('--color-sage-700');
  const colorBorder = getThemeColor('--color-stoneborder');
  const fontFamily = '"Zen Kaku Gothic New", sans-serif';

  // 背景
  ctx.fillStyle = colorSage50;
  ctx.fillRect(0, 0, width, height);

  // ヘッダー（植物名 + 期間ピル）
  const padX = 46;
  const headerY = 64;
  const spanText = formatCompareSpanText(before.date, now.date);
  ctx.font = `700 20px ${fontFamily}`;
  const pillPadX = 18;
  const pillWidth = Math.ceil(ctx.measureText(spanText).width) + pillPadX * 2;
  const pillHeight = 40;
  const pillX = width - padX - pillWidth;
  const pillY = headerY - 26;

  drawRoundedRectPath(ctx, pillX, pillY, pillWidth, pillHeight, 20);
  ctx.fillStyle = colorSurface;
  ctx.fill();
  ctx.strokeStyle = colorBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = colorSage700;
  ctx.textBaseline = 'middle';
  ctx.fillText(spanText, pillX + pillPadX, pillY + pillHeight / 2 + 1);

  const headerCenterY = pillY + pillHeight / 2;
  let titleX = padX;
  if (plantIconImg) {
    const iconSize = 40;
    const iconGap = 12;
    ctx.drawImage(plantIconImg, padX, headerCenterY - iconSize / 2, iconSize, iconSize);
    titleX += iconSize + iconGap;
  }

  ctx.font = `700 32px ${fontFamily}`;
  ctx.fillStyle = colorCharcoal;
  ctx.textBaseline = 'middle';
  const titleMaxWidth = pillX - titleX - 24;
  ctx.fillText(truncateCanvasText(ctx, plant.name, titleMaxWidth), titleX, headerCenterY + 1);

  // 比較カード（BEFORE / NOW）
  const gap = 24;
  const cardW = (width - padX * 2 - gap) / 2;
  const cardH = includeNotes ? 656 : 612;
  const cardY = 112;
  const innerPad = 18;
  const photoSize = cardW - innerPad * 2;
  const slots = [
    { item: before, img: beforeImg, label: 'BEFORE', isNow: false, x: padX },
    { item: now, img: nowImg, label: 'NOW', isNow: true, x: padX + cardW + gap }
  ];

  slots.forEach(slot => {
    drawRoundedRectPath(ctx, slot.x, cardY, cardW, cardH, 24);
    ctx.fillStyle = colorSurface;
    ctx.fill();
    ctx.strokeStyle = colorBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const photoX = slot.x + innerPad;
    const photoY = cardY + innerPad;

    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoSize, photoSize, 16);
    ctx.clip();
    ctx.fillStyle = colorCanvas;
    ctx.fillRect(photoX, photoY, photoSize, photoSize);

    const iw = slot.img.naturalWidth || slot.img.width;
    const ih = slot.img.naturalHeight || slot.img.height;
    const scale = Math.max(photoSize / iw, photoSize / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = photoX + (photoSize - dw) / 2;
    const dy = photoY + (photoSize - dh) / 2;
    ctx.drawImage(slot.img, dx, dy, dw, dh);
    ctx.restore();

    // 写真左上チップ
    ctx.font = `700 16px ${fontFamily}`;
    const tagW = Math.ceil(ctx.measureText(slot.label).width) + 22;
    const tagH = 30;
    const tagX = photoX + 14;
    const tagY = photoY + 14;
    ctx.save();
    drawRoundedRectPath(ctx, tagX, tagY, tagW, tagH, 10);
    if (slot.isNow) {
      ctx.fillStyle = colorSage600;
    } else {
      ctx.fillStyle = colorCharcoal;
      ctx.globalAlpha = 0.74;
    }
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = colorSurface;
    ctx.textBaseline = 'middle';
    ctx.fillText(slot.label, tagX + 11, tagY + tagH / 2 + 1);

    // 日付とメモ
    const textX = photoX + 2;
    const textMaxW = photoSize - 4;
    const suffix = slot.item.photoCount > 1 ? ` (${slot.item.photoIdx + 1}/${slot.item.photoCount})` : '';
    const dateLabel = `${formatDisplayDate(slot.item.date, '日付未設定')}${suffix}`;
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillStyle = colorCharcoal;
    ctx.textBaseline = 'top';
    ctx.fillText(truncateCanvasText(ctx, dateLabel, textMaxW), textX, photoY + photoSize + 18);

    if (includeNotes) {
      const noteText = slot.item.note || slot.item.tagLabel || '';
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.font = `500 18px ${fontFamily}`;
      ctx.fillStyle = colorCharcoal;
      ctx.fillText(truncateCanvasText(ctx, noteText, textMaxW), textX, photoY + photoSize + 52);
      ctx.restore();
    }
  });

  // フッター
  const footerY = height - 42;
  if (plant.purchaseDate) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.font = `500 16px ${fontFamily}`;
    ctx.fillStyle = colorCharcoal;
    ctx.textBaseline = 'middle';
    ctx.fillText(`お迎え日: ${formatDisplayDate(plant.purchaseDate)}`, padX, footerY);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillStyle = colorSage700;
  ctx.textBaseline = 'middle';
  const brandText = 'VERDURE';
  const brandW = ctx.measureText(brandText).width;
  const brandX = width - padX - brandW;
  ctx.fillText(brandText, brandX, footerY);
  ctx.restore();

  if (faviconImg) {
    const favSize = 22;
    const favGap = 7;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(faviconImg, brandX - favGap - favSize, footerY - favSize / 2, favSize, favSize);
    ctx.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('PNG画像の生成に失敗しました'));
    }, 'image/png');
  });
}

async function renderCompareExportPreview() {
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant || appState.compareGalleryItems.length < 2) return;

  const [before, now] = appState.compareGalleryItems;
  const renderId = ++appState.compareExportRenderId;
  const img = document.getElementById('compareExportPreviewImg');
  const loading = document.getElementById('compareExportLoading');
  const downloadBtn = document.getElementById('compareExportDownloadBtn');
  const shareBtn = document.getElementById('compareExportShareBtn');

  if (img) img.classList.add('hidden');
  if (loading) {
    loading.textContent = '画像を生成しています...';
    loading.classList.remove('hidden');
  }
  if (downloadBtn) downloadBtn.disabled = true;
  if (shareBtn) shareBtn.disabled = true;

  try {
    const blob = await generateCompareCanvasBlob(plant, before, now, appState.compareExportIncludeNotes);
    if (renderId !== appState.compareExportRenderId) return;

    revokeCompareExportUrl();
    const url = URL.createObjectURL(blob);
    appState.compareExportBlob = blob;
    appState.compareExportUrl = url;
    appState.compareExportFilename = buildCompareExportFilename(plant, before, now);

    if (img) {
      img.src = url;
      img.classList.remove('hidden');
    }
    if (loading) loading.classList.add('hidden');
    if (downloadBtn) downloadBtn.disabled = false;
    if (shareBtn) shareBtn.disabled = false;
  } catch (err) {
    if (renderId !== appState.compareExportRenderId) return;
    if (loading) {
      loading.textContent = '画像を生成できませんでした';
      loading.classList.remove('hidden');
    }
    showToast(`比較画像を生成できませんでした: ${err.message || err.name}`, true);
  }
}

function openCompareExportModal() {
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant || appState.compareGalleryItems.length < 2) {
    showToast('比較できる写真が2枚以上ありません');
    return;
  }
  const includeNotesEl = document.getElementById('compareExportIncludeNotes');
  if (includeNotesEl) {
    includeNotesEl.checked = appState.compareExportIncludeNotes;
  }

  const canShare = canShareImageFiles();
  const shareBtn = document.getElementById('compareExportShareBtn');
  const downloadBtn = document.getElementById('compareExportDownloadBtn');
  if (shareBtn) shareBtn.classList.toggle('hidden', !canShare);
  if (downloadBtn) downloadBtn.classList.toggle('ui-primary', !canShare);

  openNativeDialog('compareExportModal');
  renderCompareExportPreview();
}

function closeCompareExportModal() {
  const modal = document.getElementById('compareExportModal');
  if (modal?.open) {
    closeNativeDialog(modal);
  } else {
    handleCompareExportClosed();
  }
}

async function shareCompareImage() {
  if (!appState.compareExportBlob) return;
  try {
    const file = new File([appState.compareExportBlob], appState.compareExportFilename || 'verdure_compare.png', {
      type: 'image/png'
    });
    await navigator.share({
      files: [file],
      title: appState.compareExportFilename || 'VERDURE 成長比較'
    });
  } catch (err) {
    if (err?.name === 'AbortError') return;
    showToast('共有できないためダウンロードをご利用ください');
  }
}

function downloadCompareImage() {
  if (!appState.compareExportUrl) return;
  const a = document.createElement('a');
  a.href = appState.compareExportUrl;
  a.download = appState.compareExportFilename || 'verdure_compare.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('比較画像をダウンロードしました');
}

function getPlantParentIds(plant) {
  if (!Array.isArray(plant?.parentPlantIds)) return [];
  const validSet = new Set(appState.plants.map(p => p.id));
  const out = [];
  plant.parentPlantIds.forEach(pid => {
    if (typeof pid === 'string' && pid && pid !== plant.id && validSet.has(pid) && !out.includes(pid)) {
      if (out.length < 2) out.push(pid);
    }
  });
  return out;
}

function getParentPlants(plant) {
  const byId = new Map(appState.plants.map(p => [p.id, p]));
  return getPlantParentIds(plant).map(pid => byId.get(pid)).filter(Boolean);
}

function getChildPlants(plantId) {
  if (!plantId) return [];
  const children = appState.plants.filter(p => getPlantParentIds(p).includes(plantId));
  return children.sort((a, b) => {
    const aEnded = isEndedPlant(a) ? 1 : 0;
    const bEnded = isEndedPlant(b) ? 1 : 0;
    if (aEnded !== bEnded) return aEnded - bEnded;
    const dateCmp = (b.purchaseDate || '').localeCompare(a.purchaseDate || '');
    if (dateCmp !== 0) return dateCmp;
    return (a.name || '').localeCompare(b.name || '', 'ja');
  });
}

function getDescendantPlantIds(plantId) {
  const descendants = new Set();
  const queue = [plantId];
  while (queue.length > 0) {
    const curId = queue.shift();
    appState.plants.forEach(p => {
      if (p.id === plantId || descendants.has(p.id)) return;
      if (Array.isArray(p.parentPlantIds) && p.parentPlantIds.includes(curId)) {
        descendants.add(p.id);
        queue.push(p.id);
      }
    });
  }
  return descendants;
}

function normalizeParentSelection(id1, id2, selfId = null) {
  const validSet = new Set(appState.plants.map(p => p.id));
  const blocked = selfId ? new Set([selfId, ...getDescendantPlantIds(selfId)]) : new Set();
  const out = [];
  [id1, id2].forEach(rawId => {
    const pid = typeof rawId === 'string' ? rawId.trim() : '';
    if (!pid || blocked.has(pid) || !validSet.has(pid) || out.includes(pid)) return;
    if (out.length < 2) out.push(pid);
  });
  return out;
}

function createLineagePlantCard(targetPlant, options = {}) {
  const { roleLabel = '', subInfo = '' } = options;
  const btn = createElement('button', 'ui-card-btn w-full');
  btn.type = 'button';
  btn.addEventListener('click', () => {
    openDetailModal(targetPlant.id, 'info');
  });

  const left = createElement('div', 'flex items-center gap-2.5 min-w-0 flex-1');
  const thumb = createElement('div', 'ui-lineage-thumb');
  const photoLogs = getPhotoLogs(targetPlant);
  const latestLog = photoLogs[photoLogs.length - 1];
  const latestPhoto = getLogPhotos(latestLog)[0] || null;
  if (latestPhoto) {
    const img = document.createElement('img');
    img.src = latestPhoto;
    img.alt = targetPlant.name;
    thumb.appendChild(img);
  } else {
    const svgInfo = BOTANICAL_SVGS[targetPlant.svgType] || BOTANICAL_SVGS.agave;
    const illust = createElement('span', 'ui-illust');
    appendBotanicalSvg(illust, svgInfo.svg);
    thumb.appendChild(illust);
  }

  const info = createElement('div', 'min-w-0 flex-1 flex flex-col gap-0.5');
  const titleRow = createElement('div', 'flex items-center gap-1.5 min-w-0');
  if (roleLabel) {
    titleRow.appendChild(createElement('span', 'ui-chip ui-xs is-sage shrink-0', roleLabel));
  }
  titleRow.appendChild(createElement('p', 'ui-item-title truncate', targetPlant.name));
  if (isEndedPlant(targetPlant)) {
    titleRow.appendChild(createElement('span', 'ui-chip ui-xs is-medium is-neutral shrink-0', '育成終了'));
  }

  const subText = subInfo || targetPlant.location || '未設定';
  info.append(titleRow, createElement('p', 'ui-subtext is-muted is-tight truncate', subText));
  left.append(thumb, info);

  btn.append(left, createLucideIcon('chevron-right', 'ui-svg-md text-charcoal/45 shrink-0'));
  return btn;
}

function renderDetailLineage(plant) {
  const container = document.getElementById('detailLineageContent');
  if (!container || !plant) return;
  container.replaceChildren();

  const parents = getParentPlants(plant);
  const children = getChildPlants(plant.id);

  if (parents.length === 0 && children.length === 0) {
    container.appendChild(
      createElement('p', 'ui-subtext is-muted', '親株・子株はまだ紐づけられていません（「子株を追加」や「編集」から設定できます）')
    );
    return;
  }

  if (parents.length > 0) {
    const parentSec = createElement('div', 'flex flex-col gap-1');
    parentSec.appendChild(createElement('p', 'ui-field-label', parents.length === 2 ? '親株（交配親）' : '親株'));
    const grid = createElement('div', parents.length === 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-2' : 'flex flex-col gap-1');
    parents.forEach((parentPlant, idx) => {
      const roleLabel = parents.length === 2 ? (idx === 0 ? '母株' : '父株') : '';
      const subParts = [parentPlant.location || '未設定'];
      if (parentPlant.purchaseDate) subParts.push(`お迎え日: ${formatDisplayDate(parentPlant.purchaseDate)}`);
      grid.appendChild(createLineagePlantCard(parentPlant, {
        roleLabel,
        subInfo: subParts.join(' · ')
      }));
    });
    parentSec.appendChild(grid);
    container.appendChild(parentSec);
  }

  if (children.length > 0) {
    const childSec = createElement('div', parents.length > 0 ? 'border-t border-stoneborder pt-2 flex flex-col gap-1' : 'flex flex-col gap-1');
    const headingRow = createElement('div', 'flex items-center gap-1.5');
    headingRow.append(
      createElement('p', 'ui-field-label', '子株'),
      createElement('span', 'ui-chip ui-xs is-medium is-neutral tabular-nums', `${children.length}株`)
    );
    childSec.appendChild(headingRow);
    const grid = createElement('div', children.length >= 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-2' : 'flex flex-col gap-1');
    children.forEach(childPlant => {
      const otherParents = getParentPlants(childPlant).filter(p => p.id !== plant.id);
      const subParts = [];
      if (otherParents.length > 0) {
        subParts.push(`× ${otherParents.map(p => p.name).join(' / ')}`);
      }
      if (childPlant.purchaseDate) subParts.push(`お迎え日: ${formatDisplayDate(childPlant.purchaseDate)}`);
      if (childPlant.location && childPlant.location !== '未設定') subParts.push(childPlant.location);
      grid.appendChild(createLineagePlantCard(childPlant, {
        subInfo: subParts.join(' · ') || '未設定'
      }));
    });
    childSec.appendChild(grid);
    container.appendChild(childSec);
  }
}

function renderGrowthComparison(plant, galleryItems = getPlantPhotoGallery(plant)) {
  if (!plant || galleryItems.length < 2) {
    appState.compareGalleryItems = [];
    return;
  }
  const beforeIdx = Math.min(Math.max(0, appState.compareBeforeIdx), galleryItems.length - 1);
  const nowIdx = Math.min(Math.max(0, appState.compareNowIdx), galleryItems.length - 1);
  const before = galleryItems[beforeIdx];
  const now = galleryItems[nowIdx];
  const beforeCaption = `BEFORE ${before.caption}`.trim();
  const nowCaption = `NOW ${now.caption}`.trim();
  const beforeSuffix = before.photoCount > 1 ? ` (${before.photoIdx + 1}/${before.photoCount})` : '';
  const nowSuffix = now.photoCount > 1 ? ` (${now.photoIdx + 1}/${now.photoCount})` : '';

  appState.compareGalleryItems = [
    { ...before, prefix: 'BEFORE', caption: beforeCaption },
    { ...now, prefix: 'NOW', caption: nowCaption }
  ];

  const firstImg = document.getElementById('compareFirstImg');
  firstImg.src = before.src;
  firstImg.dataset.caption = beforeCaption;
  firstImg.dataset.plantId = plant.id;
  firstImg.dataset.galleryScope = 'compare';
  firstImg.dataset.photoIndex = '0';
  document.getElementById('compareFirstDate').textContent = `${formatDisplayDate(before.date, '日付未設定')}${beforeSuffix}`;
  document.getElementById('compareFirstNote').textContent = before.note || before.tagLabel;

  const latestImg = document.getElementById('compareLatestImg');
  latestImg.src = now.src;
  latestImg.dataset.caption = nowCaption;
  latestImg.dataset.plantId = plant.id;
  latestImg.dataset.galleryScope = 'compare';
  latestImg.dataset.photoIndex = '1';
  document.getElementById('compareLatestDate').textContent = `${formatDisplayDate(now.date, '日付未設定')}${nowSuffix}`;
  document.getElementById('compareLatestNote').textContent = now.note || now.tagLabel;

  document.getElementById('comparisonSpanBadge').textContent = formatCompareSpanText(before.date, now.date);
}

function updateDetailTimelineCompareBadges(hasComparison) {
  const grid = document.getElementById('growthTimelineGrid');
  if (!grid) return;
  grid.querySelectorAll('[data-compare-badge-wrap]').forEach(wrap => {
    wrap.replaceChildren();
    if (!hasComparison) return;
    const idx = Number(wrap.dataset.compareBadgeWrap);
    if (idx === appState.compareBeforeIdx) {
      wrap.appendChild(createElement('span', 'ui-chip ui-ss is-dark', 'BEFORE'));
    }
    if (idx === appState.compareNowIdx) {
      wrap.appendChild(createElement('span', 'ui-chip ui-ss is-solid-sage', 'NOW'));
    }
  });
}

function selectComparePhoto(slot, galleryIdx, options = {}) {
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant) return;
  const galleryItems = getPlantPhotoGallery(plant);
  if (galleryItems.length < 2) return;
  if (!Number.isInteger(galleryIdx) || galleryIdx < 0 || galleryIdx >= galleryItems.length) return;

  const targetSlot = slot === 'now' ? 'now' : 'before';
  const selectedKey = getComparePhotoKey(galleryItems[galleryIdx]);
  const prevIdx = targetSlot === 'now' ? appState.compareNowIdx : appState.compareBeforeIdx;

  if (targetSlot === 'now') {
    appState.compareNowIdx = galleryIdx;
    appState.compareNowKey = selectedKey;
  } else {
    appState.compareBeforeIdx = galleryIdx;
    appState.compareBeforeKey = selectedKey;
  }

  renderGrowthComparison(plant, galleryItems);
  updateDetailTimelineCompareBadges(true);

  if (options.closePicker !== false) {
    closeComparePicker();
  }

  if (prevIdx === galleryIdx) {
    showToast(targetSlot === 'now' ? 'すでにNOWに設定されています' : 'すでにBEFOREに設定されています');
  } else {
    showToast(targetSlot === 'now' ? 'NOWの写真を変更しました' : 'BEFOREの写真を変更しました');
  }
}

function renderComparePhotoPicker() {
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  const body = document.getElementById('comparePhotoPickerBody');
  if (!plant || !body) return;

  const logs = getSortedGrowthLogs(plant);
  const logStartIndexMap = new Map();
  const photoLogs = [];
  let runningIdx = 0;
  logs.forEach(entry => {
    const photos = getLogPhotos(entry);
    if (photos.length > 0) {
      logStartIndexMap.set(entry.id, runningIdx);
      runningIdx += photos.length;
      photoLogs.push(entry);
    }
  });

  if (runningIdx < 2) {
    closeComparePicker();
    return;
  }

  const countEl = document.getElementById('comparePickerCount');
  if (countEl) countEl.textContent = `（全${runningIdx}枚）`;

  const isNowSlot = appState.comparePickerSlot === 'now';
  document.getElementById('comparePickerTabBefore')?.setAttribute('aria-selected', String(!isNowSlot));
  document.getElementById('comparePickerTabNow')?.setAttribute('aria-selected', String(isNowSlot));

  const orderLabelEl = document.getElementById('comparePickerOrderLabel');
  if (orderLabelEl) {
    orderLabelEl.textContent = appState.comparePickerOrder === 'asc' ? '古い順' : '新しい順';
  }

  const orderedLogs = appState.comparePickerOrder === 'desc' ? [...photoLogs].reverse() : photoLogs;
  body.replaceChildren();

  let lastYear = null;
  orderedLogs.forEach((entry, idx) => {
    const isLast = idx === orderedLogs.length - 1;
    const photos = getLogPhotos(entry);
    const baseIdx = logStartIndexMap.get(entry.id) ?? 0;
    const tagKey = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
    const tagInfo = LOG_TAGS[tagKey];

    const dateStr = entry.date || '';
    const parts = dateStr.split('-');
    const year = parts.length === 3 ? parts[0] : '';
    const shortDate = parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : (dateStr || '-');

    if (year && year !== lastYear) {
      body.appendChild(createTimelineDivider(`${year}年`, idx === 0));
      lastYear = year;
    }

    const nextDateParts = orderedLogs[idx + 1]?.date ? orderedLogs[idx + 1].date.split('-') : [];
    const nextYear = nextDateParts.length === 3 ? nextDateParts[0] : '';
    const isYearLast = isLast || (year && nextYear && year !== nextYear);

    const row = createElement('div', 'flex items-stretch group');

    // Left: Date (M/D)
    const dateCol = createElement('div', 'ui-timeline-date', shortDate);

    // Center: Dot & Vertical Line
    const axisCol = createElement('div', 'flex flex-col items-center shrink-0');
    axisCol.appendChild(createElement('span', 'w-2.5 h-2.5 rounded-full bg-sage-500 ring-4 ring-surface mt-1.5 shrink-0 z-10'));
    if (!isYearLast) {
      axisCol.appendChild(createElement('span', 'w-px flex-1 bg-stoneborder my-0.5'));
    }

    // Right: Content
    const contentCol = createElement('div', `flex-1 min-w-0 pl-3 ${isLast ? 'pb-1' : (isYearLast ? 'pb-2' : 'pb-4')}`);
    const headerRow = createElement('div', 'flex items-center justify-between gap-2');

    const tagBadge = createElement('span', `ui-chip ui-xs is-medium ${tagInfo.badgeClass}`);
    const tagIconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(tagIconWrap, LOG_TAG_SVGS[tagKey] || LOG_TAG_SVGS.growth);
    tagBadge.append(tagIconWrap, createElement('span', '', tagInfo.label));

    headerRow.appendChild(tagBadge);
    if (photos.length > 1) {
      headerRow.appendChild(createElement('span', 'ui-subtext is-muted is-tight tabular-nums shrink-0', `${photos.length}枚`));
    }
    contentCol.appendChild(headerRow);

    if (entry.note) {
      contentCol.appendChild(createElement('p', 'ui-subtext is-body is-tight truncate mt-1', entry.note));
    }

    const gridEl = createElement('div', 'mt-2 grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2');
    photos.forEach((src, photoIdx) => {
      const galleryIdx = baseIdx + photoIdx;
      const isBefore = galleryIdx === appState.compareBeforeIdx;
      const isNow = galleryIdx === appState.compareNowIdx;
      let selectedClass = '';
      if (isBefore && isNow) {
        selectedClass = isNowSlot ? ' is-selected-now' : ' is-selected-before';
      } else if (isBefore) {
        selectedClass = ' is-selected-before';
      } else if (isNow) {
        selectedClass = ' is-selected-now';
      }

      const tileBtn = createElement('button', `ui-card-btn is-photo-tile${selectedClass}`);
      tileBtn.type = 'button';
      const suffixText = photos.length > 1 ? ` (${photoIdx + 1}/${photos.length})` : '';
      tileBtn.setAttribute('aria-label', `${formatDisplayDate(entry.date, '日付未設定')}${suffixText} ${tagInfo.label} を${isNowSlot ? 'NOW' : 'BEFORE'}に選択`);

      const img = createElement('img', '');
      img.src = src;
      img.alt = `${plant.name} ${formatDisplayDate(entry.date)}${suffixText}`.trim();
      img.loading = 'lazy';
      img.decoding = 'async';
      tileBtn.appendChild(img);

      if (isBefore || isNow) {
        const badgeWrap = createElement('div', 'absolute top-1.5 left-1.5 flex flex-wrap gap-1 pointer-events-none');
        if (isBefore) badgeWrap.appendChild(createElement('span', 'ui-chip ui-ss is-dark', 'BEFORE'));
        if (isNow) badgeWrap.appendChild(createElement('span', 'ui-chip ui-ss is-solid-sage', 'NOW'));
        tileBtn.appendChild(badgeWrap);
      }

      tileBtn.addEventListener('click', () => {
        selectComparePhoto(appState.comparePickerSlot, galleryIdx);
      });
      gridEl.appendChild(tileBtn);
    });

    contentCol.appendChild(gridEl);
    row.append(dateCol, axisCol, contentCol);
    body.appendChild(row);
  });
}

function openComparePicker(slot = 'before') {
  const plant = appState.plants.find(p => p.id === appState.activeDetailPlantId);
  if (!plant || getPlantPhotoGallery(plant).length < 2) return;
  appState.comparePickerSlot = slot === 'now' ? 'now' : 'before';
  appState.comparePickerOrder = appState.comparePickerSlot === 'before' ? 'asc' : 'desc';
  renderComparePhotoPicker();
  openNativeDialog('comparePhotoPickerModal');
}

function closeComparePicker() {
  closeNativeDialog('comparePhotoPickerModal');
}

function switchComparePickerSlot(slot) {
  const nextSlot = slot === 'now' ? 'now' : 'before';
  if (appState.comparePickerSlot === nextSlot) return;
  appState.comparePickerSlot = nextSlot;
  appState.comparePickerOrder = nextSlot === 'before' ? 'asc' : 'desc';
  renderComparePhotoPicker();
  resetModalScroll('comparePhotoPickerModal');
}

function toggleComparePickerOrder() {
  appState.comparePickerOrder = appState.comparePickerOrder === 'asc' ? 'desc' : 'asc';
  renderComparePhotoPicker();
  resetModalScroll('comparePhotoPickerModal');
}

function renderDetailLogFilterBar(plant, logs) {
  const bar = document.getElementById('detailLogFilterBar');
  if (!bar) return;
  bar.replaceChildren();

  if (!logs || logs.length === 0) {
    bar.classList.add('hidden');
    return;
  }

  const tagCounts = new Map();
  let photoCount = 0;
  logs.forEach(entry => {
    const key = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
    tagCounts.set(key, (tagCounts.get(key) || 0) + 1);
    if (getLogPhotos(entry).length > 0) photoCount++;
  });

  if (appState.detailLogFilterTag && !tagCounts.has(appState.detailLogFilterTag)) {
    appState.detailLogFilterTag = '';
  }

  bar.classList.remove('hidden');

  const isAll = !appState.detailLogOnlyPhotos && !appState.detailLogFilterTag;
  const allBtn = createElement('button', isAll ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(isAll));
  allBtn.append(
    createElement('span', '', 'すべて'),
    createElement('span', `ui-count ${isAll ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(logs.length))
  );
  allBtn.addEventListener('click', () => {
    appState.detailLogOnlyPhotos = false;
    appState.detailLogFilterTag = '';
    populateDetailModal(plant.id);
  });
  bar.appendChild(allBtn);

  if (photoCount > 0) {
    const photoBtn = createElement('button', appState.detailLogOnlyPhotos ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm');
    photoBtn.type = 'button';
    photoBtn.setAttribute('aria-pressed', String(appState.detailLogOnlyPhotos));
    photoBtn.append(
      createLucideIcon('images'),
      createElement('span', '', '写真あり'),
      createElement('span', `ui-count ${appState.detailLogOnlyPhotos ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(photoCount))
    );
    photoBtn.addEventListener('click', () => {
      appState.detailLogOnlyPhotos = !appState.detailLogOnlyPhotos;
      populateDetailModal(plant.id);
    });
    bar.appendChild(photoBtn);
  }

  Object.entries(LOG_TAGS).forEach(([tagKey, info]) => {
    const count = tagCounts.get(tagKey) || 0;
    if (count === 0) return;
    const active = appState.detailLogFilterTag === tagKey;
    const btn = createElement('button', active ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    const tagIconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(tagIconWrap, LOG_TAG_SVGS[tagKey] || LOG_TAG_SVGS.growth);
    btn.append(
      tagIconWrap,
      createElement('span', '', info.label),
      createElement('span', `ui-count ${active ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(count))
    );
    btn.addEventListener('click', () => {
      appState.detailLogFilterTag = active ? '' : tagKey;
      populateDetailModal(plant.id);
    });
    bar.appendChild(btn);
  });
}

function populateDetailModal(plantId) {
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant) return;

  const svgInfo = BOTANICAL_SVGS[plant.svgType] || BOTANICAL_SVGS.agave;
  appendBotanicalSvg(document.getElementById('detailSvgBadge'), svgInfo.svg);
  document.getElementById('detailLocationBadge').textContent = plant.location || '未設定';
  const statusEl = document.getElementById('detailStatusBadge');
  const statusLabelEl = document.getElementById('detailStatusLabel');
  const stKey = plant.status && PLANT_STATUSES[plant.status] ? plant.status : 'normal';
  const stInfo = PLANT_STATUSES[stKey];
  if (statusEl) {
    statusEl.className = `ui-btn ui-sm shrink-0${stInfo.btnClass ? ` ${stInfo.btnClass}` : ''}`;
  }
  if (statusLabelEl) {
    statusLabelEl.textContent = stInfo.label;
  }
  document.getElementById('detailPlantName').textContent = plant.name;

  const daysOwned = plant.purchaseDate ? calcDaysBetween(plant.purchaseDate) : null;
  const daysOwnedEl = document.getElementById('detailDaysOwnedBadge');
  if (daysOwnedEl) {
    if (isEndedPlant(plant)) {
      daysOwnedEl.textContent = plant.purchaseDate ? `お迎え日: ${formatDisplayDate(plant.purchaseDate)}（育成終了）` : '育成終了';
      daysOwnedEl.classList.remove('hidden');
    } else if (daysOwned !== null && daysOwned >= 0) {
      daysOwnedEl.textContent = `お迎えから ${daysOwned}日目`;
      daysOwnedEl.classList.remove('hidden');
    } else {
      daysOwnedEl.textContent = '';
      daysOwnedEl.classList.add('hidden');
    }
  }

  SPEC_DEFINITIONS.forEach(spec => {
    const specEl = document.getElementById(spec.id);
    if (!specEl) return;
    specEl.textContent = spec.formatValue ? spec.formatValue(plant) : (plant[spec.key] || '未設定');
  });

  const notesBox = document.getElementById('specNotesBox');
  if (plant.notes) {
    notesBox.classList.remove('hidden');
    document.getElementById('specNotes').textContent = plant.notes;
  } else {
    notesBox.classList.add('hidden');
  }

  renderDetailLineage(plant);
  renderDetailCalendar(plant);

  const logs = getSortedGrowthLogs(plant);
  const photoLogs = logs.filter(g => getLogPhotos(g).length > 0);
  const galleryItems = getPlantPhotoGallery(plant);
  const logStartIndexMap = new Map();
  let runningPhotoIdx = 0;
  logs.forEach(entry => {
    const photos = getLogPhotos(entry);
    if (photos.length > 0) {
      logStartIndexMap.set(entry.id, runningPhotoIdx);
      runningPhotoIdx += photos.length;
    }
  });
  document.getElementById('growthCountBadge').textContent = `（${logs.length}件）`;

  const compSec = document.getElementById('growthComparisonSection');
  if (galleryItems.length >= 2) {
    compSec.classList.remove('hidden');
    const latestLog = photoLogs[photoLogs.length - 1];
    const defaultBeforeIdx = 0;
    let defaultNowIdx = latestLog ? (logStartIndexMap.get(latestLog.id) ?? (galleryItems.length - 1)) : (galleryItems.length - 1);
    if (defaultNowIdx === defaultBeforeIdx) {
      defaultNowIdx = galleryItems.length - 1;
    }

    const savedBeforeIdx = appState.compareBeforeKey
      ? galleryItems.findIndex(item => getComparePhotoKey(item) === appState.compareBeforeKey)
      : -1;
    const savedNowIdx = appState.compareNowKey
      ? galleryItems.findIndex(item => getComparePhotoKey(item) === appState.compareNowKey)
      : -1;

    const beforeIdx = savedBeforeIdx >= 0 ? savedBeforeIdx : defaultBeforeIdx;
    const nowIdx = savedNowIdx >= 0 ? savedNowIdx : defaultNowIdx;

    appState.compareBeforeIdx = beforeIdx;
    appState.compareNowIdx = nowIdx;
    appState.compareBeforeKey = getComparePhotoKey(galleryItems[beforeIdx]);
    appState.compareNowKey = getComparePhotoKey(galleryItems[nowIdx]);

    renderGrowthComparison(plant, galleryItems);
  } else {
    resetCompareSelection();
    compSec.classList.add('hidden');
  }

  renderDetailLogFilterBar(plant, logs);

  const filteredLogs = logs.filter(entry => {
    if (appState.detailLogOnlyPhotos && getLogPhotos(entry).length === 0) return false;
    if (appState.detailLogFilterTag) {
      const key = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
      if (key !== appState.detailLogFilterTag) return false;
    }
    return true;
  });

  const timelineGrid = document.getElementById('growthTimelineGrid');
  const reversed = [...filteredLogs].reverse();
  timelineGrid.replaceChildren();

  if (reversed.length === 0) {
    const emptyBox = createElement('div', 'ui-empty-state');
    const emptyIcon = createElement('div', 'ui-empty-icon');
    emptyIcon.appendChild(createLucideIcon('clock'));
    emptyBox.append(
      emptyIcon,
      createElement('p', 'ui-empty-title', logs.length === 0 ? 'まだ育成ログがありません' : '条件に一致する育成ログがありません'),
      createElement('p', 'ui-empty-desc', logs.length === 0 ? '下の「記録を追加」ボタンから成長写真や作業メモを残せます。' : '絞り込み条件を変更するか、すべて表示に戻してください。')
    );
    if (logs.length > 0) {
      const clearBtn = createElement('button', 'ui-btn ui-md mx-auto', '絞り込みを解除');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        appState.detailLogOnlyPhotos = false;
        appState.detailLogFilterTag = '';
        populateDetailModal(plant.id);
      });
      emptyBox.appendChild(clearBtn);
    }
    timelineGrid.appendChild(emptyBox);
    return;
  }

  let lastYear = null;
  reversed.forEach((entry, idx) => {
    const isLast = idx === reversed.length - 1;
    const tagKey = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
    const tagInfo = LOG_TAGS[tagKey];

    const dateStr = entry.date || '';
    const parts = dateStr.split('-');
    const year = parts.length === 3 ? parts[0] : '';
    const shortDate = parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : formatDisplayDate(dateStr);

    if (year && year !== lastYear) {
      timelineGrid.appendChild(createTimelineDivider(`${year}年`, idx === 0));
      lastYear = year;
    }

    const nextDateParts = reversed[idx + 1]?.date ? reversed[idx + 1].date.split('-') : [];
    const nextYear = nextDateParts.length === 3 ? nextDateParts[0] : '';
    const isYearLast = isLast || (year && nextYear && year !== nextYear);

    const row = createElement('div', 'flex items-stretch group');

    // Left: Date (M/D)
    const dateCol = createElement(
      'div',
      'ui-timeline-date',
      shortDate
    );

    // Center: Dot & Vertical Line
    const axisCol = createElement('div', 'flex flex-col items-center shrink-0');
    axisCol.appendChild(createElement('span', 'w-2.5 h-2.5 rounded-full bg-sage-500 ring-4 ring-surface mt-1.5 shrink-0 z-10'));
    if (!isYearLast) {
      axisCol.appendChild(createElement('span', 'w-px flex-1 bg-stoneborder my-0.5'));
    }

    // Right: Content
    const contentCol = createElement('div', `flex-1 min-w-0 pl-3 ${isLast ? 'pb-1' : (isYearLast ? 'pb-2' : 'pb-4')}`);
    const headerRow = createElement('div', 'flex items-center justify-between gap-2');
    const tagBadge = createElement('span', `ui-chip ui-xs is-medium ${tagInfo.badgeClass}`);
    const tagIconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(tagIconWrap, LOG_TAG_SVGS[tagKey] || LOG_TAG_SVGS.growth);
    tagBadge.append(tagIconWrap, createElement('span', '', tagInfo.label));

    const controlsWrap = createElement('div', 'flex items-center gap-1 shrink-0 -my-1');
    const editButton = createElement('button', 'ui-btn ui-sm ui-ghost is-icon');
    editButton.type = 'button';
    editButton.title = 'この記録を編集';
    editButton.setAttribute('aria-label', 'この記録を編集');
    editButton.appendChild(createLucideIcon('pencil'));
    editButton.addEventListener('click', () => openQuickLogModal(plant.id, { editLogId: entry.id }));

    const deleteButton = createElement('button', 'ui-btn ui-sm ui-ghost-danger is-icon');
    deleteButton.type = 'button';
    deleteButton.title = 'この記録を削除';
    deleteButton.setAttribute('aria-label', 'この記録を削除');
    deleteButton.appendChild(createLucideIcon('trash-2'));
    deleteButton.addEventListener('click', () => deleteGrowthLogEntry(plant.id, entry.id));

    controlsWrap.append(editButton, deleteButton);
    headerRow.append(tagBadge, controlsWrap);
    contentCol.appendChild(headerRow);

    if (entry.note) {
      contentCol.appendChild(createElement('p', 'ui-subtext is-body mt-1 whitespace-pre-line', entry.note));
    }

    const photos = getLogPhotos(entry);
    if (photos.length > 0) {
      const imgWrap = createElement('div', photos.length === 1 ? 'mt-2' : 'mt-2 flex flex-wrap gap-1.5');
      const thumbSize = photos.length === 1 ? 'w-28 h-28 sm:w-32 sm:h-32' : 'w-20 h-20 sm:w-24 sm:h-24';
      const basePhotoIdx = logStartIndexMap.get(entry.id) ?? 0;
      photos.forEach((src, photoIdx) => {
        const galleryIdx = basePhotoIdx + photoIdx;
        const thumbBox = createElement('div', `relative inline-block ${thumbSize} shrink-0`);
        const image = createElement('img', 'w-full h-full rounded-xl object-cover cursor-zoom-in');
        image.src = src;
        image.alt = `${plant.name} 育成ログ写真`;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.dataset.action = 'viewImageFullscreen';
        image.dataset.galleryScope = 'detail';
        image.dataset.plantId = plant.id;
        image.dataset.photoIndex = String(galleryIdx);
        const suffix = photos.length > 1 ? ` (${photoIdx + 1}/${photos.length})` : '';
        image.dataset.tagKey = tagKey;
        image.dataset.caption = `${formatDisplayDate(entry.date)}${suffix} ${entry.note || ''}`.trim();
        const badgeWrap = createElement('div', 'absolute top-1.5 left-1.5 flex flex-wrap gap-1 pointer-events-none');
        badgeWrap.dataset.compareBadgeWrap = String(galleryIdx);
        thumbBox.append(image, badgeWrap);
        imgWrap.appendChild(thumbBox);
      });
      contentCol.appendChild(imgWrap);
    }

    row.append(dateCol, axisCol, contentCol);
    timelineGrid.appendChild(row);
  });
  updateDetailTimelineCompareBadges(galleryItems.length >= 2);
}

function renderPhotoPreviewList(listEl, photos, onRemove) {
  listEl.replaceChildren();
  photos.forEach((src, idx) => {
    const wrap = createElement('div', 'ui-photo-thumb');
    const img = createElement('img', '');
    img.src = src;
    img.alt = `選択した写真 ${idx + 1}`;
    const removeBtn = createElement('button', 'ui-photo-thumb-remove');
    removeBtn.type = 'button';
    removeBtn.title = 'この写真を外す';
    removeBtn.setAttribute('aria-label', 'この写真を外す');
    removeBtn.appendChild(createLucideIcon('x'));
    removeBtn.addEventListener('click', () => onRemove(idx));
    wrap.append(img, removeBtn);
    listEl.appendChild(wrap);
  });
}

function syncPhotoPickerControls({ count, pickerLabelEl, pickerTextEl, pickerInputEl, cameraLabelEl, cameraInputEl }) {
  const isMax = count >= MAX_PHOTOS_PER_LOG;
  if (pickerTextEl) {
    pickerTextEl.textContent = count === 0 ? '写真を選ぶ' : (isMax ? `上限（${MAX_PHOTOS_PER_LOG}枚）` : 'さらに追加');
  }
  if (pickerInputEl) pickerInputEl.disabled = isMax;
  if (cameraInputEl) cameraInputEl.disabled = isMax;
  if (pickerLabelEl) {
    pickerLabelEl.classList.toggle('is-disabled', isMax);
    pickerLabelEl.setAttribute('aria-disabled', String(isMax));
  }
  if (cameraLabelEl) {
    cameraLabelEl.classList.toggle('is-disabled', isMax);
    cameraLabelEl.setAttribute('aria-disabled', String(isMax));
  }
}

async function appendCompressedPhotos(files, targetPhotos, { getSelectionId, needDate }) {
  const remain = MAX_PHOTOS_PER_LOG - targetPhotos.length;
  if (remain <= 0) {
    showToast(`写真は1投稿あたり最大${MAX_PHOTOS_PER_LOG}枚までです`);
    return { cancelled: false, detectedDateInfo: null, addedCount: 0 };
  }
  const selectionId = getSelectionId();
  const targets = files.slice(0, remain);
  if (files.length > remain) {
    showToast(`最大${MAX_PHOTOS_PER_LOG}枚までのため、先頭${remain}枚を読み込みます`);
  }

  let detectedDateInfo = null;
  let addedCount = 0;

  for (const file of targets) {
    try {
      const candDateInfo = needDate && !detectedDateInfo ? await extractPhotoDate(file) : null;
      const { dataUrl } = await compressImageFile(file);
      if (selectionId !== getSelectionId()) {
        return { cancelled: true, detectedDateInfo: null, addedCount };
      }
      if (targetPhotos.length >= MAX_PHOTOS_PER_LOG) {
        showToast(`写真は1投稿あたり最大${MAX_PHOTOS_PER_LOG}枚までです`);
        break;
      }
      targetPhotos.push(dataUrl);
      addedCount++;
      if (!detectedDateInfo && candDateInfo) {
        detectedDateInfo = candDateInfo;
      }
    } catch (e) {
      if (selectionId !== getSelectionId()) {
        return { cancelled: true, detectedDateInfo: null, addedCount };
      }
      showToast(targets.length === 1 ? '画像の読み込みに失敗しました' : '一部の画像の読み込みに失敗しました');
    }
  }

  return { cancelled: false, detectedDateInfo, addedCount };
}

function updateQuickLogPhotoPreviewUI() {
  const photos = appState.tempQuickLogPhotos;
  const wrap = document.getElementById('quickLogPreviewWrap');
  const list = document.getElementById('quickLogPreviewList');
  const count = document.getElementById('quickLogPhotoCount');

  syncPhotoPickerControls({
    count: photos.length,
    pickerLabelEl: document.getElementById('quickLogPhotoBtn'),
    pickerTextEl: document.getElementById('quickLogPhotoLabel'),
    pickerInputEl: document.getElementById('quickLogPhotoInput'),
    cameraLabelEl: document.getElementById('quickLogPhotoCameraBtn'),
    cameraInputEl: document.getElementById('quickLogPhotoCameraInput')
  });

  if (photos.length === 0) {
    wrap.classList.add('hidden');
    list.replaceChildren();
    return;
  }

  wrap.classList.remove('hidden');
  count.textContent = `${photos.length} / ${MAX_PHOTOS_PER_LOG}枚 選択中（軽量化済）`;
  renderPhotoPreviewList(list, photos, idx => {
    appState.tempQuickLogPhotos.splice(idx, 1);
    if (appState.tempQuickLogPhotos.length === 0) {
      clearQuickLogPhoto();
    } else {
      updateQuickLogPhotoPreviewUI();
    }
  });
}

function openFilterModal() {
  openNativeDialog('filterModal');
}

function closeFilterModal() {
  closeNativeDialog('filterModal');
  updateActiveFilterDot();
}

function renderSortOptions() {
  const list = document.getElementById('sortOptionsList');
  if (!list) return;
  list.replaceChildren();

  SORT_OPTIONS.forEach(opt => {
    const active = appState.selectedSort === opt.value;
    const btn = createElement('button', 'ui-option-item');
    btn.type = 'button';
    btn.setAttribute('aria-selected', String(active));
    btn.appendChild(createElement('span', '', opt.label));
    if (active) {
      btn.appendChild(createLucideIcon('check', 'ui-svg-lg text-sage-600'));
    }
    btn.addEventListener('click', () => {
      appState.selectedSort = opt.value;
      saveUIPrefs();
      renderApp();
      closeSortModal();
    });
    list.appendChild(btn);
  });
}

function openSortModal() {
  renderSortOptions();
  openNativeDialog('sortModal');
}

function closeSortModal() {
  closeNativeDialog('sortModal');
  updateActiveFilterDot();
}

/********************************************************************
- 7B. ALL-PLANTS TIMELINE & COLLECTION SUMMARY MODALS
 ********************************************************************/
function getAllTimelineEntries() {
  const entries = [];
  getActivePlants().forEach(plant => {
    const logs = getSortedGrowthLogs(plant);
    let runningPhotoIdx = 0;
    logs.forEach((entry, orderInPlant) => {
      const photos = getLogPhotos(entry);
      const basePhotoIdx = runningPhotoIdx;
      runningPhotoIdx += photos.length;
      entries.push({ plant, entry, photos, basePhotoIdx, orderInPlant });
    });
  });
  entries.sort((a, b) => {
    const dateCmp = (b.entry.date || '').localeCompare(a.entry.date || '');
    if (dateCmp !== 0) return dateCmp;
    if (a.plant.id === b.plant.id) return b.orderInPlant - a.orderInPlant;
    return (b.entry.id || '').localeCompare(a.entry.id || '');
  });
  return entries;
}

function renderTimelineFilterControls(allEntries) {
  const container = document.getElementById('timelineFilterControls');
  if (!container) return;
  container.replaceChildren();

  const photoCount = allEntries.filter(item => item.photos.length > 0).length;
  const photoBtn = createElement(
    'button',
    appState.timelineOnlyPhotos ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm'
  );
  photoBtn.type = 'button';
  photoBtn.setAttribute('aria-pressed', String(appState.timelineOnlyPhotos));
  photoBtn.addEventListener('click', () => {
    appState.timelineOnlyPhotos = !appState.timelineOnlyPhotos;
    appState.timelineLimit = TIMELINE_PAGE_SIZE;
    renderTimelineView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  photoBtn.append(
    createLucideIcon('images'),
    createElement('span', '', '写真ありのみ'),
    createElement('span', `ui-count ${appState.timelineOnlyPhotos ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(photoCount))
  );
  container.appendChild(photoBtn);

  const tagCounts = new Map();
  allEntries.forEach(item => {
    const key = LOG_TAGS[item.entry.tag] ? item.entry.tag : 'growth';
    tagCounts.set(key, (tagCounts.get(key) || 0) + 1);
  });

  if (appState.timelineSelectedTag && !tagCounts.has(appState.timelineSelectedTag)) {
    appState.timelineSelectedTag = '';
  }

  const allTagActive = !appState.timelineSelectedTag;
  const allBtn = createElement('button', allTagActive ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm', 'すべて');
  allBtn.type = 'button';
  allBtn.setAttribute('aria-pressed', String(allTagActive));
  allBtn.addEventListener('click', () => {
    appState.timelineSelectedTag = '';
    appState.timelineLimit = TIMELINE_PAGE_SIZE;
    renderTimelineView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  container.appendChild(allBtn);

  Object.entries(LOG_TAGS).forEach(([tagKey, info]) => {
    const count = tagCounts.get(tagKey) || 0;
    if (count === 0) return;
    const active = appState.timelineSelectedTag === tagKey;
    const btn = createElement('button', active ? 'ui-btn ui-sm ui-selected' : 'ui-btn ui-sm');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => {
      appState.timelineSelectedTag = active ? '' : tagKey;
      appState.timelineLimit = TIMELINE_PAGE_SIZE;
      renderTimelineView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const tagIconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(tagIconWrap, LOG_TAG_SVGS[tagKey] || LOG_TAG_SVGS.growth);
    btn.append(
      tagIconWrap,
      createElement('span', '', info.label),
      createElement('span', `ui-count ${active ? 'bg-surface text-sage-800' : 'bg-surface text-charcoal/65'}`, String(count))
    );
    container.appendChild(btn);
  });
}

function renderTimelineView() {
  const allEntries = getAllTimelineEntries();
  renderTimelineFilterControls(allEntries);

  const filtered = allEntries.filter(item => {
    if (appState.timelineOnlyPhotos && item.photos.length === 0) return false;
    if (appState.timelineSelectedTag) {
      const key = LOG_TAGS[item.entry.tag] ? item.entry.tag : 'growth';
      if (key !== appState.timelineSelectedTag) return false;
    }
    return true;
  });

  const badge = document.getElementById('timelineTotalBadge');
  if (badge) badge.textContent = `（${filtered.length}件）`;

  const listEl = document.getElementById('timelineList');
  const loadMoreWrap = document.getElementById('timelineLoadMoreWrap');
  const loadMoreBtn = document.getElementById('timelineLoadMoreBtn');
  if (!listEl) return;
  listEl.replaceChildren();

  if (filtered.length === 0) {
    appState.timelineGalleryItems = [];
    loadMoreWrap?.classList.add('hidden');
    const emptyBox = createElement('div', 'ui-empty-state');
    const emptyIcon = createElement('div', 'ui-empty-icon');
    emptyIcon.appendChild(createLucideIcon('clock'));
    emptyBox.append(
      emptyIcon,
      createElement('p', 'ui-empty-title', allEntries.length === 0 ? 'まだ育成ログがありません' : '条件に一致する育成ログがありません'),
      createElement('p', 'ui-empty-desc', allEntries.length === 0 ? '株カードの「記録」ボタンから写真やメモを残してみましょう。' : '絞り込み条件を変更するか、すべて表示に戻してください。')
    );
    if (allEntries.length > 0) {
      const clearBtn = createElement('button', 'ui-btn ui-md mx-auto', '絞り込みを解除');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        appState.timelineOnlyPhotos = false;
        appState.timelineSelectedTag = '';
        appState.timelineLimit = TIMELINE_PAGE_SIZE;
        renderTimelineView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      emptyBox.appendChild(clearBtn);
    }
    listEl.appendChild(emptyBox);
    return;
  }

  const timelineGallery = [];
  const timelineStartMap = new Map();
  filtered.forEach((item) => {
    if (item.photos.length === 0) return;
    timelineStartMap.set(item, timelineGallery.length);
    const tagKey = LOG_TAGS[item.entry.tag] ? item.entry.tag : 'growth';
    item.photos.forEach((src, photoIdx) => {
      const suffix = item.photos.length > 1 ? ` (${photoIdx + 1}/${item.photos.length})` : '';
      timelineGallery.push({
        src,
        plantName: item.plant.name,
        date: item.entry.date || '',
        tagKey,
        note: item.entry.note || '',
        photoIdx,
        photoCount: item.photos.length,
        caption: `${item.plant.name} / ${formatDisplayDate(item.entry.date)}${suffix} ${item.entry.note || ''}`.trim()
      });
    });
  });
  appState.timelineGalleryItems = timelineGallery;

  const visibleItems = filtered.slice(0, appState.timelineLimit);
  const getMonthKey = (dateStr) => {
    const parts = (dateStr || '').split('-');
    return parts.length === 3 ? `${parts[0]}年${Number(parts[1])}月` : '日付未設定';
  };
  let lastMonthKey = null;
  let lastDateStr = null;

  visibleItems.forEach((item, idx) => {
    const { plant, entry, photos } = item;
    const timelineBaseIdx = timelineStartMap.get(item) ?? 0;
    const dateStr = entry.date || '';
    const parts = dateStr.split('-');
    const monthKey = getMonthKey(dateStr);
    const shortDate = parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : (formatDisplayDate(dateStr) || '-');

    if (monthKey !== lastMonthKey) {
      listEl.appendChild(createTimelineDivider(monthKey, lastMonthKey === null));
      lastMonthKey = monthKey;
      lastDateStr = null;
    }

    const isSameDate = lastDateStr !== null && dateStr === lastDateStr;
    lastDateStr = dateStr;

    const nextItem = visibleItems[idx + 1];
    const isLast = idx === visibleItems.length - 1;
    const isMonthLast = isLast || getMonthKey(nextItem?.entry?.date) !== monthKey;

    const row = createElement('div', 'flex items-stretch group');

    // Left: Date (M/D — 同日2件目以降は省略)
    const dateCol = createElement(
      'div',
      'ui-timeline-date',
      isSameDate ? '' : shortDate
    );

    // Center: Dot & Vertical Line
    const axisCol = createElement('div', 'flex flex-col items-center shrink-0');
    axisCol.appendChild(createElement(
      'span',
      isSameDate
        ? 'w-2 h-2 rounded-full bg-sage-200 ring-4 ring-surface mt-2 shrink-0 z-10'
        : 'w-2.5 h-2.5 rounded-full bg-sage-500 ring-4 ring-surface mt-1.5 shrink-0 z-10'
    ));
    if (!isMonthLast) {
      axisCol.appendChild(createElement('span', 'w-px flex-1 bg-stoneborder my-0.5'));
    }

    // Right: Content (枠なし軽やかレイアウト)
    const contentCol = createElement('div', `flex-1 min-w-0 pl-3 ${isLast ? 'pb-1' : (isMonthLast ? 'pb-2' : 'pb-4')}`);
    const headerRow = createElement('div', 'flex items-center justify-between gap-2');

    const plantBtn = createElement('button', 'ui-link-btn ui-section-heading is-strong group');
    plantBtn.type = 'button';
    plantBtn.title = `「${plant.name}」の詳細を開く`;
    plantBtn.addEventListener('click', () => {
      openDetailModal(plant.id);
    });
    const svgInfo = BOTANICAL_SVGS[plant.svgType] || BOTANICAL_SVGS.agave;
    const svgWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(svgWrap, svgInfo.svg);
    plantBtn.append(
      svgWrap,
      createElement('span', 'group-hover:text-sage-600 transition truncate', plant.name)
    );

    const tagKey = LOG_TAGS[entry.tag] ? entry.tag : 'growth';
    const tagInfo = LOG_TAGS[tagKey];
    const tagBadge = createElement('span', `ui-chip ui-xs is-medium shrink-0 ${tagInfo.badgeClass}`);
    const tagIconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(tagIconWrap, LOG_TAG_SVGS[tagKey] || LOG_TAG_SVGS.growth);
    tagBadge.append(tagIconWrap, createElement('span', '', tagInfo.label));

    headerRow.append(plantBtn, tagBadge);
    contentCol.appendChild(headerRow);

    if (entry.note) {
      contentCol.appendChild(createElement('p', 'ui-subtext is-body mt-1 whitespace-pre-line', entry.note));
    }

    if (photos.length > 0) {
      const imgWrap = createElement('div', 'mt-2 flex flex-wrap gap-1.5');
      const thumbSize = photos.length === 1 ? 'w-32 h-32 sm:w-36 sm:h-36' : 'w-20 h-20 sm:w-24 sm:h-24';
      photos.forEach((src, photoIdx) => {
        const image = createElement('img', `${thumbSize} rounded-xl object-cover cursor-zoom-in`);
        image.src = src;
        image.alt = `${plant.name} 育成ログ`;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.dataset.action = 'viewImageFullscreen';
        image.dataset.galleryScope = 'timeline';
        image.dataset.photoIndex = String(timelineBaseIdx + photoIdx);
        const suffix = photos.length > 1 ? ` (${photoIdx + 1}/${photos.length})` : '';
        image.dataset.tagKey = tagKey;
        image.dataset.caption = `${plant.name} / ${formatDisplayDate(entry.date)}${suffix} ${entry.note || ''}`.trim();
        imgWrap.appendChild(image);
      });
      contentCol.appendChild(imgWrap);
    }

    row.append(dateCol, axisCol, contentCol);
    listEl.appendChild(row);
  });

  const remain = filtered.length - visibleItems.length;
  if (remain > 0 && loadMoreWrap && loadMoreBtn) {
    loadMoreWrap.classList.remove('hidden');
    loadMoreBtn.textContent = `さらに${Math.min(TIMELINE_PAGE_SIZE, remain)}件表示（残り${remain}件）`;
  } else {
    loadMoreWrap?.classList.add('hidden');
  }
}

function loadMoreTimeline() {
  appState.timelineLimit += TIMELINE_PAGE_SIZE;
  renderTimelineView();
}

function updateFloatingActionVisibility() {
  const addFab = document.getElementById('addPlantFab');
  if (addFab) {
    addFab.classList.toggle('hidden', appState.activeView !== 'plants' || Boolean(appState.batchMode));
  }
}

function switchMainView(view) {
  const nextView = ['plants', 'calendar', 'timeline', 'summary'].includes(view) ? view : 'plants';
  if (nextView !== 'plants' && appState.batchMode) {
    setBatchMode(false);
  }
  appState.activeView = nextView;

  const subHeaders = {
    plants: 'subHeaderPlants',
    calendar: 'subHeaderCalendar',
    timeline: 'subHeaderTimeline',
    summary: 'subHeaderSummary'
  };
  Object.entries(subHeaders).forEach(([key, id]) => {
    document.getElementById(id)?.classList.toggle('hidden', key !== nextView);
  });

  const views = {
    plants: 'viewPlants',
    calendar: 'viewCalendar',
    timeline: 'viewTimeline',
    summary: 'viewSummary'
  };
  Object.entries(views).forEach(([key, id]) => {
    document.getElementById(id)?.classList.toggle('hidden', key !== nextView);
  });

  document.querySelectorAll('#bottomNavBar [data-view]').forEach(btn => {
    const active = btn.dataset.view === nextView;
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });

  if (nextView === 'calendar') {
    renderCalendarView();
  } else if (nextView === 'timeline') {
    appState.timelineLimit = TIMELINE_PAGE_SIZE;
    renderTimelineView();
  } else if (nextView === 'summary') {
    renderSummaryView();
  }

  updateFloatingActionVisibility();
  window.scrollTo({ top: 0, behavior: 'auto' });
  updatePinnedSubHeader();
}

function stepCalendarViewMonth(step) {
  const delta = Number(step) || 0;
  const zeroBased = (appState.calendarViewMonth - 1 + delta) % 12;
  appState.calendarViewMonth = (zeroBased + 12) % 12 + 1;
  renderCalendarView();
}

function resetCalendarViewMonth() {
  appState.calendarViewMonth = new Date().getMonth() + 1;
  renderCalendarView();
}

function renderCalendarView() {
  const month = appState.calendarViewMonth;
  const currentMonth = new Date().getMonth() + 1;

  const heading = document.getElementById('calendarViewHeading');
  if (heading) heading.textContent = `${month}月の定期作業`;
  document.getElementById('calendarViewCurrentBadge')?.classList.toggle('hidden', month !== currentMonth);
  const todayBtn = document.getElementById('calendarViewTodayBtn');
  if (todayBtn) todayBtn.disabled = month === currentMonth;

  const monthChips = document.getElementById('calendarViewMonthChips');
  if (monthChips) {
    monthChips.replaceChildren();
    for (let m = 1; m <= 12; m++) {
      const selected = m === month;
      const isNow = m === currentMonth;
      const btn = createElement(
        'button',
        selected
          ? 'ui-btn ui-sm ui-primary tabular-nums'
          : (isNow ? 'ui-btn ui-sm ui-soft tabular-nums' : 'ui-btn ui-sm tabular-nums'),
        `${m}月`
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(selected));
      btn.addEventListener('click', () => {
        appState.calendarViewMonth = m;
        renderCalendarView();
      });
      monthChips.appendChild(btn);
    }
  }

  const content = document.getElementById('calendarViewContent');
  if (!content) return;
  content.replaceChildren();

  const activePlants = getActivePlants();
  if (activePlants.length === 0) {
    const emptyBox = createElement('div', 'ui-empty-state');
    const emptyIcon = createElement('div', 'ui-empty-icon');
    emptyIcon.appendChild(createLucideIcon('calendar'));
    emptyBox.append(
      emptyIcon,
      createElement('p', 'ui-empty-title', appState.plants.length === 0 ? 'まだ株が追加されていません' : '管理中の株がありません'),
      createElement('p', 'ui-empty-desc', '「植物」タブ右下の追加ボタンから株を追加し、定期作業を設定すると月ごとの予定が一覧できます。')
    );
    content.appendChild(emptyBox);
    return;
  }

  let hasAnyCalendarSetting = false;
  activePlants.forEach(p => {
    if (!isCareCalendarEmpty(p.careCalendar)) hasAnyCalendarSetting = true;
  });

  const currentYear = new Date().getFullYear();
  const todayStr = getTodayStr();

  Object.entries(CALENDAR_TASK_DEFS).forEach(([taskKey, def]) => {
    const matched = activePlants
      .filter(p => Array.isArray(p.careCalendar?.[taskKey]) && p.careCalendar[taskKey].includes(month))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ja'));

    const section = createElement('section', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col gap-2');
    const headerRow = createElement('div', 'ui-card-head');
    const left = createElement('h3', 'ui-section-heading is-strong');
    const iconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(iconWrap, LOG_TAG_SVGS[def.svgKey] || LOG_TAG_SVGS.growth);
    left.append(
      iconWrap,
      createElement('span', 'truncate', def.label)
    );
    headerRow.append(
      left,
      createElement('span', 'ui-chip ui-xs is-medium is-neutral tabular-nums shrink-0', `${matched.length}株`)
    );
    section.appendChild(headerRow);

    if (matched.length === 0) {
      section.appendChild(createElement('p', 'ui-subtext is-muted', `${month}月に${def.label}の予定がある株はありません`));
    } else {
      const grid = createElement('div', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2');
      matched.forEach(plant => {
        const photoLogs = getPhotoLogs(plant);
        const latestPhotos = getLogPhotos(photoLogs[photoLogs.length - 1]);
        const latestPhoto = latestPhotos[0] || null;
        const svgInfo = BOTANICAL_SVGS[plant.svgType] || BOTANICAL_SVGS.agave;

        const isDoneInMonth = taskKey !== 'dormant' && isCalendarTaskDoneInMonth(plant, taskKey, currentYear, month);
        const isDoneToday = taskKey !== 'dormant' && isCalendarTaskDoneToday(plant, taskKey, todayStr);
        const isDone = isDoneInMonth || isDoneToday;

        const card = createElement('div', 'bg-surface rounded-xl p-2 sm:p-3 flex items-center gap-2 min-w-0');
        const infoBtn = createElement('button', 'ui-link-btn flex items-center gap-2 flex-1 min-w-0 group');
        infoBtn.type = 'button';
        infoBtn.title = `「${plant.name}」の詳細を開く`;
        infoBtn.addEventListener('click', () => openDetailModal(plant.id, 'log'));

        if (latestPhoto) {
          const thumb = createElement('img', 'w-10 h-10 rounded-xl object-cover shrink-0 bg-canvas');
          thumb.src = latestPhoto;
          thumb.alt = plant.name;
          thumb.loading = 'lazy';
          thumb.decoding = 'async';
          infoBtn.appendChild(thumb);
        } else {
          const thumbWrap = createElement('div', 'ui-plant-avatar');
          appendBotanicalSvg(thumbWrap, svgInfo.svg);
          infoBtn.appendChild(thumbWrap);
        }

        const meta = createElement('div', 'min-w-0 flex-1 flex flex-col gap-0.5');
        meta.appendChild(createElement(
          'p',
          `ui-item-title truncate${isDone ? ' is-done' : ''}`,
          plant.name
        ));

        const subRow = createElement('p', 'ui-icon-label ui-svg-sm text-charcoal/60');
        if (taskKey === 'dormant') {
          const tempText = (plant.temperature || '').trim();
          if (tempText) {
            subRow.append(
              createIllustSpan(SPEC_ICON_SVGS.temperature),
              createElement('span', 'truncate tabular-nums', tempText)
            );
          } else {
            const statusKey = plant.status && PLANT_STATUSES[plant.status] ? plant.status : 'normal';
            const subParts = [plant.location || '未設定'];
            if (statusKey !== 'normal') subParts.push(PLANT_STATUSES[statusKey].label);
            subRow.append(
              createIllustSpan(SPEC_ICON_SVGS.location),
              createElement('span', 'truncate', subParts.join(' ・ '))
            );
          }
        } else {
          const lastDate = getCalendarTaskLastDate(plant, taskKey);
          const dateText = lastDate ? `前回: ${formatCareDateWithDays(lastDate)}` : '前回: 未記録';
          subRow.append(
            createIllustSpan(LOG_TAG_SVGS[def.svgKey] || LOG_TAG_SVGS.growth),
            createElement('span', 'truncate tabular-nums', dateText)
          );
        }
        meta.appendChild(subRow);
        infoBtn.appendChild(meta);
        card.appendChild(infoBtn);

        if (taskKey !== 'dormant') {
          if (isDone) {
            const doneBtn = createElement('button', `ui-btn ui-sm shrink-0 ${isDoneToday ? 'ui-soft' : ''}`);
            doneBtn.type = 'button';
            if (isDoneToday) {
              doneBtn.title = `今日記録した${def.label}を取り消す`;
              doneBtn.addEventListener('click', () => undoTodayCalendarTask(plant.id, taskKey));
            } else {
              doneBtn.disabled = true;
              doneBtn.title = `${month}月に実施済みです`;
            }
            doneBtn.append(
              createLucideIcon('check', isDoneToday ? 'text-sage-700' : ''),
              createElement('span', '', '済')
            );
            card.appendChild(doneBtn);
          } else {
            const actBtn = createElement('button', 'ui-btn ui-sm ui-canvas shrink-0');
            actBtn.type = 'button';
            actBtn.title = taskKey === 'fertilizer'
              ? `「${plant.name}」の肥料を記録`
              : `「${plant.name}」の${def.label}を今日実施として記録`;
            actBtn.addEventListener('click', () => quickRecordCalendarTask(plant.id, taskKey, actBtn));
            actBtn.append(
              createLucideIcon(taskKey === 'fertilizer' ? 'flask-conical' : 'check', 'text-sage-600'),
              createElement('span', '', '記録')
            );
            card.appendChild(actBtn);
          }
        }

        grid.appendChild(card);
      });
      section.appendChild(grid);
    }

    content.appendChild(section);
  });

  if (!hasAnyCalendarSetting) {
    const guide = createElement('div', 'ui-empty-state is-sage');
    const actionBtn = createElement('button', 'ui-btn ui-md ui-primary mx-auto');
    actionBtn.type = 'button';
    actionBtn.dataset.action = 'openBatchEditAiDirect';
    actionBtn.append(
      createLucideIcon('ai-sparkle'),
      createElement('span', '', 'AI補完でまとめて設定')
    );
    guide.append(
      createElement('p', 'ui-empty-title', '定期作業が設定されている株がまだありません'),
      createElement('p', 'ui-empty-desc', '各株の編集画面や設定の「一括編集」から、植替え・肥料・剪定・休眠の適期月を設定できます。'),
      actionBtn
    );
    content.appendChild(guide);
  }
}

function formatByteSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatIsoDateTime(isoStr) {
  if (!isoStr) return '未実施';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '未実施';
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${formatDisplayDate(formatLocalDate(d))} ${hm}`;
}

function renderSummaryView() {
  const container = document.getElementById('summaryContent');
  if (!container) return;
  container.replaceChildren();

  const activePlants = getActivePlants();
  const endedPlants = getEndedPlants();
  const totalPlants = activePlants.length;
  let totalLogs = 0;
  let totalPhotos = 0;
  let pricedCount = 0;
  let totalPrice = 0;

  activePlants.forEach(p => {
    const logs = Array.isArray(p.growthLogs) ? p.growthLogs : [];
    totalLogs += logs.length;
    logs.forEach(g => { totalPhotos += getLogPhotos(g).length; });
    if (p.price !== null && p.price !== undefined && Number.isFinite(Number(p.price))) {
      pricedCount++;
      totalPrice += Number(p.price);
    }
  });

  const dataBytes = new Blob([JSON.stringify(appState.plants)]).size;

  // 1. 概要カード
  const overviewSec = createElement('div', 'flex flex-col gap-2');
  overviewSec.appendChild(createIconHeading('h4', 'ui-section-heading', 'bar-chart-3', 'コレクション概要'));
  const kpiGrid = createElement('div', 'grid grid-cols-2 sm:grid-cols-4 gap-2');
  const kpis = [
    { label: '管理中の株数', value: `${totalPlants}株`, sub: pricedCount > 0 ? `購入総額 ¥${totalPrice.toLocaleString()}（${pricedCount}株）` : '価格未設定' },
    { label: '写真総数', value: `${totalPhotos}枚`, sub: totalPlants > 0 ? `平均 ${(totalPhotos / totalPlants).toFixed(1)}枚/株` : '-' },
    { label: '育成ログ総数', value: `${totalLogs}件`, sub: totalPlants > 0 ? `平均 ${(totalLogs / totalPlants).toFixed(1)}件/株` : '-' },
    { label: 'データ概算容量', value: formatByteSize(dataBytes), sub: endedPlants.length > 0 ? 'IndexedDB保存中（育成終了分を含む）' : 'IndexedDB保存中' }
  ];
  kpis.forEach(kpi => {
    const card = createElement('div', 'bg-canvas rounded-2xl p-3 flex flex-col gap-0.5 min-w-0');
    card.append(
      createElement('p', 'ui-subtext is-tight truncate', kpi.label),
      createElement('p', 'text-base sm:text-lg font-bold text-charcoal tabular-nums', kpi.value),
      createElement('p', 'ui-subtext is-xs is-muted truncate tabular-nums', kpi.sub)
    );
    kpiGrid.appendChild(card);
  });
  overviewSec.appendChild(kpiGrid);
  container.appendChild(overviewSec);

  // 2. バックアップ状況
  const backupStatus = getBackupReminderStatus();
  const backupCard = createElement(
    'div',
    `ui-notice${backupStatus.shouldRemind ? ' is-alert' : ''} is-row`
  );
  const backupInfo = createElement('div', 'flex flex-col gap-1 min-w-0');
  const backupTitleRow = createElement('div', 'flex items-center flex-wrap gap-2');
  const backupTitle = createElement('div', backupStatus.shouldRemind ? 'ui-section-heading is-strong is-alert' : 'ui-section-heading is-strong');
  backupTitle.append(
    createLucideIcon('download'),
    createElement('span', '', 'バックアップ状況')
  );
  backupTitleRow.appendChild(backupTitle);
  if (backupStatus.shouldRemind) {
    backupTitleRow.appendChild(createElement('span', 'ui-chip ui-xs is-alert', 'エクスポート推奨'));
  } else if (backupStatus.hasUnsavedChanges) {
    backupTitleRow.appendChild(createElement('span', 'ui-chip ui-xs is-medium is-alert-soft', '未エクスポートの変更あり'));
  }
  const exportDateText = formatBackupExportText(backupStatus);
  backupInfo.append(
    backupTitleRow,
    createElement('p', 'ui-subtext', exportDateText)
  );
  const exportBtn = createElement('button', 'ui-btn ui-md ui-primary shrink-0');
  exportBtn.type = 'button';
  exportBtn.dataset.action = 'exportData';
  exportBtn.append(
    createLucideIcon('download'),
    createElement('span', '', 'エクスポート')
  );
  backupCard.append(backupInfo, exportBtn);
  container.appendChild(backupCard);

  // 3. 今月の定期作業予定（タップで定期作業画面を表示）
  const currentMonth = new Date().getMonth() + 1;
  const calSec = createElement('div', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col gap-2');
  calSec.appendChild(createIconHeading('h4', 'ui-section-heading is-strong', 'calendar', `${currentMonth}月の定期作業予定（タップで定期作業を表示）`));
  const calGrid = createElement('div', 'grid grid-cols-2 sm:grid-cols-4 gap-2');
  Object.entries(CALENDAR_TASK_DEFS).forEach(([taskKey, def]) => {
    const cnt = activePlants.filter(p => Array.isArray(p.careCalendar?.[taskKey]) && p.careCalendar[taskKey].includes(currentMonth)).length;
    const btn = createElement('button', 'ui-card-btn');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      appState.calendarViewMonth = currentMonth;
      switchMainView('calendar');
    });
    const left = createElement('span', 'ui-icon-label ui-svg-md text-charcoal');
    const svgWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(svgWrap, LOG_TAG_SVGS[def.svgKey] || LOG_TAG_SVGS.growth);
    left.append(
      svgWrap,
      createElement('span', 'truncate', def.label)
    );
    btn.append(
      left,
      createElement('span', 'font-bold text-xs text-sage-700 tabular-nums shrink-0', `${cnt}株`)
    );
    calGrid.appendChild(btn);
  });
  calSec.appendChild(calGrid);
  container.appendChild(calSec);

  // 4. 種類別・置き場所別内訳
  const breakdownGrid = createElement('div', 'grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-4');

  const typeCounts = getSvgTypeCounts(activePlants);
  const typeBox = createElement('div', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col gap-3');
  typeBox.appendChild(createIconHeading('h4', 'ui-section-heading is-strong', 'layout-grid', '種類別の内訳'));
  const typeList = createElement('div', 'flex flex-col gap-3');
  const typeEntries = Object.entries(BOTANICAL_SVGS).filter(([key]) => (typeCounts.get(key) || 0) > 0);
  if (typeEntries.length === 0) {
    typeList.appendChild(createElement('p', 'ui-subtext is-muted', 'データがありません'));
  } else {
    typeEntries.forEach(([key, info]) => {
      const cnt = typeCounts.get(key) || 0;
      const pct = totalPlants > 0 ? Math.round((cnt / totalPlants) * 100) : 0;
      const row = createElement('div', 'flex flex-col gap-1');
      const labelRow = createElement('div', 'flex items-center justify-between gap-2');
      const left = createElement('span', 'ui-icon-label ui-svg-md text-charcoal');
      const svgWrap = createElement('span', 'ui-illust');
      appendBotanicalSvg(svgWrap, info.svg);
      left.append(svgWrap, createElement('span', 'truncate', info.label));
      labelRow.append(left, createElement('span', 'ui-subtext is-strong is-tight whitespace-nowrap tabular-nums shrink-0', `${cnt}株 (${pct}%)`));
      const barBg = createElement('div', 'h-1.5 rounded-full bg-surface overflow-hidden');
      const barFill = createElement('div', 'h-full bg-sage-500 rounded-full');
      barFill.style.width = `${pct}%`;
      barBg.appendChild(barFill);
      row.append(labelRow, barBg);
      typeList.appendChild(row);
    });
  }
  typeBox.appendChild(typeList);

  const locCounts = Array.from(getLocationCounts(activePlants).entries()).sort((a, b) => b[1] - a[1]);
  const locBox = createElement('div', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col gap-3');
  locBox.appendChild(createIconHeading('h4', 'ui-section-heading is-strong', 'map-pin', '置き場所別の内訳'));
  const locList = createElement('div', 'flex flex-col gap-3');
  if (locCounts.length === 0) {
    locList.appendChild(createElement('p', 'ui-subtext is-muted', 'データがありません'));
  } else {
    locCounts.forEach(([loc, cnt]) => {
      const pct = totalPlants > 0 ? Math.round((cnt / totalPlants) * 100) : 0;
      const row = createElement('div', 'flex flex-col gap-1');
      const labelRow = createElement('div', 'flex items-center justify-between gap-2');
      const left = createElement('span', 'ui-icon-label ui-svg-md text-charcoal');
      left.append(
        createLucideIcon('map-pin', 'text-sage-600'),
        createElement('span', 'truncate', loc)
      );
      labelRow.append(left, createElement('span', 'ui-subtext is-strong is-tight whitespace-nowrap tabular-nums shrink-0', `${cnt}株 (${pct}%)`));
      const barBg = createElement('div', 'h-1.5 rounded-full bg-surface overflow-hidden');
      const barFill = createElement('div', 'h-full bg-sage-500 rounded-full');
      barFill.style.width = `${pct}%`;
      barBg.appendChild(barFill);
      row.append(labelRow, barBg);
      locList.appendChild(row);
    });
  }
  locBox.appendChild(locList);

  breakdownGrid.append(typeBox, locBox);
  container.appendChild(breakdownGrid);

  // 5. 育成終了の株（別枠集計）
  let endedLogs = 0;
  let endedPhotos = 0;
  endedPlants.forEach(p => {
    const logs = Array.isArray(p.growthLogs) ? p.growthLogs : [];
    endedLogs += logs.length;
    logs.forEach(g => { endedPhotos += getLogPhotos(g).length; });
  });
  const endedBox = createElement('div', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3');
  const endedInfo = createElement('div', 'flex flex-col gap-1 min-w-0');
  const endedTitleRow = createElement('div', 'flex items-center flex-wrap gap-2');
  const endedTitle = createElement('div', 'ui-section-heading is-strong');
  endedTitle.append(
    createLucideIcon('archive'),
    createElement('span', '', '育成終了の株')
  );
  endedTitleRow.append(
    endedTitle,
    createElement('span', 'ui-chip ui-xs is-medium is-neutral tabular-nums', `${endedPlants.length}株`)
  );
  const endedDesc = endedPlants.length > 0
    ? `育成ログ ${endedLogs}件・写真 ${endedPhotos}枚（一覧・定期作業・まとめ集計の対象外）`
    : '育成終了の株はありません（一覧・定期作業・まとめ集計の対象外）';
  endedInfo.append(
    endedTitleRow,
    createElement('p', 'ui-subtext', endedDesc)
  );
  endedBox.appendChild(endedInfo);
  if (endedPlants.length > 0) {
    const viewEndedBtn = createElement('button', 'ui-btn ui-md ui-surface shrink-0');
    viewEndedBtn.type = 'button';
    viewEndedBtn.append(
      createLucideIcon('search'),
      createElement('span', '', '一覧で見る')
    );
    viewEndedBtn.addEventListener('click', openEndedPlantsView);
    endedBox.appendChild(viewEndedBtn);
  }
  container.appendChild(endedBox);
}

/********************************************************************
- 7C. AI PLANT INFO ASSIST MODAL
 ********************************************************************/
function isCareCalendarEmpty(cal) {
  if (!cal || typeof cal !== 'object') return true;
  return !Object.keys(CALENDAR_TASK_DEFS).some(k => Array.isArray(cal[k]) && cal[k].length > 0);
}

function normalizeCareCalendarObject(cal, includeEmptyKeys = false) {
  const out = {};
  Object.keys(CALENDAR_TASK_DEFS).forEach(key => {
    const raw = Array.isArray(cal?.[key]) ? cal[key] : [];
    const sorted = Array.from(new Set(raw))
      .filter(m => Number.isInteger(m) && m >= 1 && m <= 12)
      .sort((a, b) => a - b);
    if (includeEmptyKeys || sorted.length > 0) {
      out[key] = sorted;
    }
  });
  return out;
}

function normalizeCareCalendarForExport(cal) {
  return normalizeCareCalendarObject(cal, true);
}

function formatMonthRangeText(months) {
  if (!Array.isArray(months) || months.length === 0) return '';
  const sorted = Array.from(new Set(months))
    .filter(m => Number.isInteger(m) && m >= 1 && m <= 12)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const groups = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      groups.push([start, end]);
      start = sorted[i];
      end = sorted[i];
    }
  }
  groups.push([start, end]);

  const parts = [];
  groups.forEach(([s, e]) => {
    if (e - s >= 2) {
      parts.push(`${s}〜${e}`);
    } else {
      for (let m = s; m <= e; m++) parts.push(String(m));
    }
  });
  return `${parts.join('・')}月`;
}

function formatCareCalendarSummary(cal) {
  const parts = [];
  Object.entries(CALENDAR_TASK_DEFS).forEach(([key, def]) => {
    const months = Array.isArray(cal?.[key]) ? cal[key] : [];
    const text = formatMonthRangeText(months);
    if (text) parts.push(`${def.label}: ${text}`);
  });
  return parts.length > 0 ? parts.join(' / ') : '未設定';
}

function areCareCalendarsEqual(a, b) {
  const normA = normalizeCareCalendarObject(a, true);
  const normB = normalizeCareCalendarObject(b, true);
  return Object.keys(CALENDAR_TASK_DEFS).every(key => {
    const arrA = normA[key];
    const arrB = normB[key];
    return arrA.length === arrB.length && arrA.every((val, idx) => val === arrB[idx]);
  });
}

function truncatePreviewText(text, maxLen = 120) {
  if (typeof text !== 'string') return '';
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

function getAiExportTargetPlants() {
  const selectedKeys = AI_ASSIST_FIELDS
    .map(f => f.key)
    .filter(k => appState.aiExportSelectedFields.has(k));
  if (selectedKeys.length === 0) return [];

  const activePlants = getActivePlants();
  if (appState.batchSelectedIds.size === 0 && appState.aiExportScope === 'selected') {
    appState.aiExportScope = 'missing';
  }
  if (appState.aiExportScope === 'selected') {
    return activePlants.filter(p => appState.batchSelectedIds.has(p.id));
  }
  if (appState.aiExportScope === 'missing') {
    return activePlants.filter(p => selectedKeys.some(k => AI_ASSIST_FIELD_MAP[k]?.isEmpty(p)));
  }
  return [...activePlants];
}

function buildAiExportPayload(targets, selectedFieldKeys, scope) {
  const plants = targets.map(plant => {
    const category = (BOTANICAL_SVGS[plant.svgType] || BOTANICAL_SVGS.agave).label;
    const entry = {
      id: plant.id,
      name: plant.name,
      category
    };
    selectedFieldKeys.forEach(key => {
      const def = AI_ASSIST_FIELD_MAP[key];
      if (!def) return;
      if (scope === 'missing') {
        if (def.isEmpty(plant)) {
          entry[key] = def.emptyExportValue();
        }
      } else {
        entry[key] = def.currentExportValue(plant);
      }
    });
    return entry;
  });
  return {
    format: AI_PATCH_FORMAT,
    plants
  };
}

function getAiExistingValueCandidates(fieldKey) {
  if (!Object.prototype.hasOwnProperty.call(AI_UNIFY_FIELD_PRESETS, fieldKey)) {
    return [];
  }
  const presets = Array.from(new Set(AI_UNIFY_FIELD_PRESETS[fieldKey]));
  const presetSet = new Set(presets);
  const extraCounts = new Map();
  appState.plants.forEach(plant => {
    const val = typeof plant?.[fieldKey] === 'string' ? plant[fieldKey].trim() : '';
    if (!val || presetSet.has(val)) return;
    extraCounts.set(val, (extraCounts.get(val) || 0) + 1);
  });
  const extraValues = Array.from(extraCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([val]) => val);
  return [...presets, ...extraValues].slice(0, MAX_AI_EXISTING_VALUES_PER_FIELD);
}

function buildAiPromptText(payload, selectedFieldKeys) {
  const fieldSpecs = selectedFieldKeys
    .map(key => {
      const def = AI_ASSIST_FIELD_MAP[key];
      return def ? `- ${def.key}（${def.label}）: ${def.promptSpec}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const hasUnifiableField = selectedFieldKeys.some(key =>
    Object.prototype.hasOwnProperty.call(AI_UNIFY_FIELD_PRESETS, key)
  );
  const existingValueLines = selectedFieldKeys
    .map(key => {
      const def = AI_ASSIST_FIELD_MAP[key];
      if (!def) return '';
      const candidates = getAiExistingValueCandidates(key);
      if (candidates.length === 0) return '';
      return `- ${def.key}（${def.label}）: ${candidates.map(v => JSON.stringify(v)).join(', ')}`;
    })
    .filter(Boolean);
  const hasExistingValueList = existingValueLines.length > 0;

  const rules = [
    '- format と各株の id は絶対に変更・削除しないでください。',
    '- 以下の対象項目以外のキー（置き場所・価格・水やり実績など）を追加しないでください。',
    '- すでに値が入っている項目はそのまま維持するか、明らかな不足・誤りがある場合のみ補完・修正してください。',
    '- 不明または該当しない項目は null（careCalendar の該当なし作業は []）にしてください。',
    '- 各項目にはその項目の内容だけを書き、見出し（【】など）や前置きは付けないでください。',
    '- 教科書的な一般論ではなく、蒸れ・根腐れ・葉焼け・水垢・白粉剥げなどの失敗リスクを回避する安全側の管理基準を優先してください。',
    '- カテゴリ単位で一律の値を入れず、品種名から「白粉（ブルーム）の有無（葉水NG）」「太い主根・塊根の有無（秋植替えNGなど）」「斑入りによる耐性低下（葉焼け・耐寒性低下など）」といった品種固有の弱点を個別に判定して反映してください。',
    '- VERDUREには「生育型」「光量目安」「湿度・葉水」「風通し・送風」「耐寒・適温」「水やり目安」「水やり方法」「用土・鉢」「定期作業（植替え・肥料・剪定・休眠の時期）」の専用欄があります。今回の対象項目に含まれていなくても、これらの内容（日照・湿度・葉水・風通し・温度・水やり頻度や方法・用土や鉢・作業時期）を notes（育成メモ）や他の項目に重複して書かないでください。',
    '- notes（育成メモ）に他欄と関連する要素を書く場合は、管理方法や資材の指定ではなく植物側の性質として表現してください（例：「深鉢が適する」は soil と重複するためNG、「太い直根が長く伸びる性質」はOK）。'
  ];

  if (hasExistingValueList) {
    rules.push(
      '- 下記の【既存・基準の表記一覧】に意味や管理水準が近い項目がある場合は、新しい表現を作らず一言一句そのまま完全一致で再利用してください。一覧にない表現を新しく作る場合も、既存の表記形式（区切り文字・単位・括弧など）に合わせ、今回の複数株の間で同じ水準のものは同一の表記に統一し、似ていて微妙に異なる表現は作らないでください。'
    );
  } else if (hasUnifiableField) {
    rules.push(
      '- 今回出力する複数株の間で意味や管理水準が近い項目は、表記形式を揃えて同一の表現に統一し、似ていて微妙に異なる表現は作らないでください。'
    );
  }

  const selfReviewChecks = [
    '①蒸れ・根腐れ・水垢・白粉剥げなどの栽培リスクがないか',
    '②他欄との内容重複がないか'
  ];
  if (hasExistingValueList) {
    selfReviewChecks.push('③既存表記や他株と意味が近いのに微妙に異なる表記を作っていないか');
  } else if (hasUnifiableField) {
    selfReviewChecks.push('③他株と意味が近いのに微妙に異なる表記を作っていないか');
  }
  rules.push(
    `- 回答を出力する直前に、全株について「${selfReviewChecks.join('」「')}」を厳密に自己検証し、修正を完了させた最終JSONのみを出力してください（検証過程や説明文は出力しないこと）。`
  );

  const jsonStr = JSON.stringify(payload, null, 2);
  const lines = [
    '以下のJSONに含まれる植物リストについて、各株の name（植物名）と category（分類目安）を参考に、日本の室内・ベランダ園芸環境を想定して対象項目の値を調査・補完してください。',
    '回答はVERDUREへそのままインポートできるよう、有効なJSONのみを1つのコードブロック（```json ... ```）で出力してください。',
    '',
    '【ルール】',
    ...rules,
    '',
    '【対象項目の形式】',
    fieldSpecs
  ];

  if (hasExistingValueList) {
    lines.push(
      '',
      '【既存・基準の表記一覧（近い内容は完全一致で再利用）】',
      ...existingValueLines
    );
  }

  lines.push(
    '',
    '```json',
    jsonStr,
    '```'
  );

  return lines.join('\n');
}

function renderAiExportFieldChips() {
  const container = document.getElementById('aiExportFieldChips');
  if (!container) return;
  container.replaceChildren();

  AI_ASSIST_FIELDS.forEach(def => {
    const active = appState.aiExportSelectedFields.has(def.key);
    const btn = createElement('button', active ? 'ui-btn ui-md ui-primary w-full' : 'ui-btn ui-md w-full');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    if (active) {
      btn.appendChild(createLucideIcon('check', 'text-white'));
    }
    btn.appendChild(createElement('span', '', def.label));
    btn.addEventListener('click', () => {
      if (appState.aiExportSelectedFields.has(def.key)) {
        appState.aiExportSelectedFields.delete(def.key);
      } else {
        appState.aiExportSelectedFields.add(def.key);
      }
      renderAiExportTab();
    });
    container.appendChild(btn);
  });
}

function renderAiExportScopeChips() {
  const container = document.getElementById('aiExportScopeChips');
  if (!container) return;
  container.replaceChildren();

  const scopes = appState.batchSelectedIds.size > 0
    ? [{ key: 'selected', label: `選択中の株（${appState.batchSelectedIds.size}）` }, ...AI_EXPORT_SCOPES]
    : AI_EXPORT_SCOPES;
  if (appState.batchSelectedIds.size === 0 && appState.aiExportScope === 'selected') {
    appState.aiExportScope = 'missing';
  }

  scopes.forEach(scopeDef => {
    const active = appState.aiExportScope === scopeDef.key;
    const btn = createElement('button', active ? 'ui-btn ui-md ui-primary' : 'ui-btn ui-md', scopeDef.label);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => {
      appState.aiExportScope = scopeDef.key;
      renderAiExportTab();
    });
    container.appendChild(btn);
  });
}

function renderAiExportTab() {
  renderAiExportFieldChips();
  renderAiExportScopeChips();

  const includeCb = document.getElementById('aiExportIncludePrompt');
  if (includeCb) includeCb.checked = appState.aiExportIncludePrompt;

  const selectedKeys = AI_ASSIST_FIELDS
    .map(f => f.key)
    .filter(k => appState.aiExportSelectedFields.has(k));
  const targets = getAiExportTargetPlants();

  const countEl = document.getElementById('aiExportMatchCount');
  if (countEl) countEl.textContent = `${targets.length}株`;

  const emptyState = document.getElementById('aiExportEmptyState');
  const emptyMsg = document.getElementById('aiExportEmptyMessage');
  const previewWrap = document.getElementById('aiExportPreviewWrap');
  const textarea = document.getElementById('aiExportTextarea');
  const charCountEl = document.getElementById('aiExportCharCount');
  const copyBtn = document.getElementById('copyAiExportBtn');

  if (selectedKeys.length === 0 || targets.length === 0) {
    emptyState?.classList.remove('hidden');
    previewWrap?.classList.add('hidden');
    if (textarea) textarea.value = '';
    if (charCountEl) charCountEl.textContent = '0文字';
    if (copyBtn) copyBtn.disabled = true;

    if (emptyMsg) {
      if (selectedKeys.length === 0) {
        emptyMsg.textContent = 'AIに埋めさせたい項目を1つ以上選択してください。';
      } else if (appState.aiExportScope === 'selected') {
        emptyMsg.textContent = '選択中の株がありません。対象を「未設定がある株」や「すべての株」に切り替えてください。';
      } else if (appState.aiExportScope === 'missing') {
        emptyMsg.textContent = '選択した項目はすべて設定済みのため対象がありません。「すべての株」に切り替えると既存株も出力できます。';
      } else {
        emptyMsg.textContent = '出力できる株がありません。絞り込み条件を変更するか、株を追加してください。';
      }
    }
    return;
  }

  emptyState?.classList.add('hidden');
  previewWrap?.classList.remove('hidden');

  const payload = buildAiExportPayload(targets, selectedKeys, appState.aiExportScope);
  const outputText = appState.aiExportIncludePrompt
    ? buildAiPromptText(payload, selectedKeys)
    : JSON.stringify(payload, null, 2);

  if (textarea) textarea.value = outputText;
  if (charCountEl) charCountEl.textContent = `${outputText.length.toLocaleString()}文字`;
  if (copyBtn) copyBtn.disabled = false;
}

async function copyAiExportText() {
  const textarea = document.getElementById('aiExportTextarea');
  const text = textarea?.value || '';
  if (!text) {
    showToast('コピーできるテキストがありません');
    return;
  }

  let copied = false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch (err) {
      copied = false;
    }
  }

  if (!copied && textarea) {
    try {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      copied = document.execCommand('copy');
    } catch (err) {
      copied = false;
    }
  }

  if (copied) {
    showToast('AI用テキストをクリップボードにコピーしました');
  } else {
    showToast('自動コピーできないため、テキスト欄を選択して手動でコピーしてください', true);
  }
}

function extractJsonFromAiText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('JSONが入力されていません');
  }
  if (rawText.length > MAX_AI_IMPORT_CHARS) {
    throw new Error('入力テキストが大きすぎます（上限5MB）');
  }

  const trimmed = rawText.trim();
  const blocks = [];
  let searchFrom = 0;
  while (searchFrom < trimmed.length) {
    const startFence = trimmed.indexOf('```', searchFrom);
    if (startFence === -1) break;
    const lineBreak = trimmed.indexOf('\n', startFence + 3);
    if (lineBreak === -1) break;
    const endFence = trimmed.indexOf('```', lineBreak + 1);
    if (endFence === -1) break;
    const candidate = trimmed.slice(lineBreak + 1, endFence).trim();
    if (candidate) blocks.push(candidate);
    searchFrom = endFence + 3;
  }

  if (blocks.length > 0) {
    let lastErr = null;
    for (const block of blocks) {
      try {
        return JSON.parse(block);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new SyntaxError('コードブロック内のJSONを解析できません');
  }

  return JSON.parse(trimmed);
}

function buildPatchedPlantClone(plant, patch) {
  const next = { ...plant };
  Object.entries(patch).forEach(([key, val]) => {
    if (key === 'careCalendar') {
      next.careCalendar = normalizeCareCalendarObject(val, false);
    } else {
      next[key] = val;
    }
  });
  return next;
}

function parseAndPlanAiImport(rawText, onlyEmpty) {
  const result = {
    errors: [],
    updates: [],
    unchangedCount: 0,
    unknownEntries: [],
    ignoredKeys: [],
    totalChangedFields: 0
  };

  let parsed;
  try {
    parsed = extractJsonFromAiText(rawText);
  } catch (err) {
    result.errors.push(
      err instanceof SyntaxError
        ? `JSONの形式が正しくありません: ${err.message}`
        : err.message
    );
    return result;
  }

  if (!Array.isArray(parsed) && parsed && typeof parsed === 'object' && parsed.appName === APP_NAME) {
    result.errors.push('これは全データバックアップJSONです。設定の「インポート」から全データを復元してください');
    return result;
  }

  const records = Array.isArray(parsed)
    ? parsed
    : (parsed && typeof parsed === 'object' && Array.isArray(parsed.plants) ? parsed.plants : null);

  if (!records) {
    result.errors.push('植物データの配列、または plants 配列を含むJSONオブジェクトを指定してください');
    return result;
  }
  if (records.length === 0) {
    result.errors.push('インポートする植物データが含まれていません');
    return result;
  }

  const plantById = new Map(appState.plants.map(p => [p.id, p]));
  const seenIds = new Set();
  const allowedMetaKeys = new Set(['id', 'name', 'category']);
  const ignoredKeysSet = new Set();
  const candidateUpdatedPlants = [];

  records.forEach((item, idx) => {
    const labelPrefix = `${idx + 1}件目`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      result.errors.push(`${labelPrefix}のデータがオブジェクトではありません`);
      return;
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      result.errors.push(`${labelPrefix}に有効な id がありません`);
      return;
    }
    const id = item.id.trim();
    if (seenIds.has(id)) {
      result.errors.push(`id「${id}」が重複しています`);
      return;
    }
    seenIds.add(id);

    const plant = plantById.get(id);
    if (!plant) {
      result.unknownEntries.push({
        id,
        name: typeof item.name === 'string' ? item.name.trim() : ''
      });
      return;
    }

    Object.keys(item).forEach(k => {
      if (!allowedMetaKeys.has(k) && !Object.prototype.hasOwnProperty.call(AI_ASSIST_FIELD_MAP, k)) {
        ignoredKeysSet.add(k);
      }
    });

    const patch = {};
    const changes = [];
    const preservedFields = [];

    AI_ASSIST_FIELDS.forEach(def => {
      const key = def.key;
      if (!Object.prototype.hasOwnProperty.call(item, key)) return;
      const rawVal = item[key];
      if (rawVal === null || rawVal === undefined) return;

      let hasValue = false;
      let nextValue = null;
      let isSameAsCurrent = false;

      if (key === 'careCalendar') {
        if (typeof rawVal !== 'object' || Array.isArray(rawVal)) {
          result.errors.push(`「${plant.name}」の定期作業(careCalendar)がオブジェクトではありません`);
          return;
        }
        const calOut = {};
        let calValid = true;
        for (const [taskKey, months] of Object.entries(rawVal)) {
          if (!Object.prototype.hasOwnProperty.call(CALENDAR_TASK_DEFS, taskKey)) {
            result.errors.push(`「${plant.name}」の定期作業に未対応の作業キー(${taskKey})が含まれています`);
            calValid = false;
            continue;
          }
          if (!Array.isArray(months)) {
            result.errors.push(`「${plant.name}」の定期作業(${taskKey})が配列ではありません`);
            calValid = false;
            continue;
          }
          const validMonths = [];
          let monthOk = true;
          for (const m of months) {
            if (typeof m !== 'number' || !Number.isInteger(m) || m < 1 || m > 12) {
              result.errors.push(`「${plant.name}」の定期作業(${taskKey})に1〜12以外の月指定が含まれています`);
              monthOk = false;
              calValid = false;
              break;
            }
            if (!validMonths.includes(m)) validMonths.push(m);
          }
          if (monthOk && validMonths.length > 0) {
            calOut[taskKey] = validMonths.sort((a, b) => a - b);
          }
        }
        if (!calValid) return;
        if (Object.keys(calOut).length > 0) {
          hasValue = true;
          nextValue = calOut;
          isSameAsCurrent = areCareCalendarsEqual(plant.careCalendar, nextValue);
        }
      } else if (key === 'waterIntervalDays') {
        if (rawVal === '') return;
        if (typeof rawVal !== 'number' || !Number.isInteger(rawVal) || rawVal < 1 || rawVal > 90) {
          result.errors.push(`「${plant.name}」の水やり目安(waterIntervalDays)は1〜90の整数にしてください`);
          return;
        }
        hasValue = true;
        nextValue = rawVal;
        isSameAsCurrent = plant.waterIntervalDays === nextValue;
      } else if (key === 'waterMethod') {
        if (rawVal === '') return;
        if (typeof rawVal !== 'string') {
          result.errors.push(`「${plant.name}」の水やり方法(waterMethod)が文字列ではありません`);
          return;
        }
        const trimmedVal = rawVal.trim();
        if (!trimmedVal) return;
        if (!WATER_METHOD_OPTIONS.includes(trimmedVal)) {
          result.errors.push(`「${plant.name}」の水やり方法(waterMethod)は次のいずれかにしてください: ${WATER_METHOD_OPTIONS.join(' / ')}`);
          return;
        }
        hasValue = true;
        nextValue = trimmedVal;
        isSameAsCurrent = (plant.waterMethod || '').trim() === nextValue;
      } else {
        const maxMap = {
          growthType: 100,
          lightLevel: 300,
          humidity: 300,
          airflow: 300,
          temperature: 300,
          soil: 300,
          notes: 5000
        };
        const maxLen = maxMap[key] || 300;
        if (typeof rawVal !== 'string') {
          result.errors.push(`「${plant.name}」の${def.label}(${key})が文字列ではありません`);
          return;
        }
        const trimmedVal = rawVal.trim();
        if (!trimmedVal) return;
        if (trimmedVal.length > maxLen) {
          result.errors.push(`「${plant.name}」の${def.label}(${key})は${maxLen.toLocaleString()}文字以内にしてください`);
          return;
        }
        hasValue = true;
        nextValue = trimmedVal;
        isSameAsCurrent = (plant[key] || '').trim() === nextValue;
      }

      if (!hasValue) return;
      if (onlyEmpty && !def.isEmpty(plant)) {
        if (!isSameAsCurrent) preservedFields.push(def.label);
        return;
      }
      if (isSameAsCurrent) return;

      patch[key] = nextValue;
      changes.push({
        key,
        label: def.label,
        beforeText: def.formatValue(plant),
        afterText: def.formatRawValue(nextValue),
        nextValue
      });
    });

    if (changes.length > 0) {
      result.updates.push({
        plantId: plant.id,
        plantName: plant.name,
        patch,
        changes,
        preservedFields
      });
      result.totalChangedFields += changes.length;
      candidateUpdatedPlants.push(buildPatchedPlantClone(plant, patch));
    } else {
      result.unchangedCount++;
    }
  });

  result.ignoredKeys = Array.from(ignoredKeysSet);

  if (result.errors.length === 0 && candidateUpdatedPlants.length > 0) {
    try {
      validatePlantRecords(candidateUpdatedPlants);
    } catch (err) {
      result.errors.push(`データ形式チェックに失敗しました: ${err.message}`);
    }
  }

  return result;
}

function renderAiImportPreview(plan) {
  const area = document.getElementById('aiImportPreviewArea');
  const applyBtn = document.getElementById('applyAiImportBtn');
  if (!area) return;
  area.replaceChildren();

  if (!plan) {
    const infoBox = createElement('div', 'ui-notice');
    infoBox.textContent = 'JSONを貼り付けて「内容を確認」を押すと、変更される項目を株ごとに確認できます。';
    area.appendChild(infoBox);
    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.textContent = '適用';
    }
    return;
  }

  if (plan.errors.length > 0) {
    const errBox = createElement('div', 'ui-notice is-danger is-stack');
    errBox.appendChild(createElement('p', 'text-xs font-bold', `入力エラーが ${plan.errors.length}件 あります`));
    const ul = createElement('ul', 'list-disc pl-4 space-y-1');
    plan.errors.forEach(msg => {
      ul.appendChild(createElement('li', '', msg));
    });
    errBox.appendChild(ul);
    area.appendChild(errBox);
  }

  if (plan.unknownEntries.length > 0 || plan.ignoredKeys.length > 0) {
    const warnBox = createElement('div', 'ui-notice is-alert is-stack');
    if (plan.unknownEntries.length > 0) {
      const names = plan.unknownEntries
        .slice(0, 5)
        .map(item => (item.name ? `${item.name} (${item.id})` : item.id))
        .join('、');
      const extra = plan.unknownEntries.length > 5 ? ` ほか${plan.unknownEntries.length - 5}件` : '';
      warnBox.appendChild(createElement('p', '', `アプリ内に見つからないIDの株が ${plan.unknownEntries.length}件 ありスキップされました: ${names}${extra}`));
    }
    if (plan.ignoredKeys.length > 0) {
      warnBox.appendChild(createElement('p', '', `基礎情報以外の項目（${plan.ignoredKeys.join(', ')}）は既存データ保護のため無視されます。`));
    }
    area.appendChild(warnBox);
  }

  if (plan.errors.length === 0 && plan.updates.length === 0) {
    const noChangeBox = createElement('div', 'ui-notice is-stack');
    noChangeBox.appendChild(createElement('p', 'font-bold text-charcoal', '反映できる変更はありませんでした'));
    noChangeBox.appendChild(createElement('p', '', appState.aiImportOnlyEmpty
      ? 'すべての項目がすでに設定済みか、既存の値と同じ内容でした（既存の値を上書きしたい場合は上のチェックを外して再確認してください）。'
      : 'すべての項目が既存の値と同じか、空の内容でした。'));
    area.appendChild(noChangeBox);
  }

  if (plan.updates.length > 0) {
    const summaryBox = createElement('div', 'bg-sage-50 rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-2');
    summaryBox.append(
      createElement('span', 'text-xs font-bold text-sage-800', `更新対象: ${plan.updates.length}株（${plan.totalChangedFields}項目）`),
      createElement('span', 'ui-subtext is-sage is-tight whitespace-nowrap tabular-nums shrink-0', plan.unchangedCount > 0 ? `変更なし ${plan.unchangedCount}株` : 'すべて有効')
    );
    area.appendChild(summaryBox);

    plan.updates.forEach(upd => {
      const card = createElement('div', 'bg-canvas rounded-2xl p-3 sm:p-4 flex flex-col gap-2');
      const titleRow = createElement('div', 'ui-card-head');
      titleRow.append(
        createElement('p', 'ui-item-title truncate', upd.plantName),
        createElement('span', 'ui-chip ui-xs is-medium is-sage shrink-0 tabular-nums', `${upd.changes.length}項目`)
      );
      card.appendChild(titleRow);

      const list = createElement('div', 'flex flex-col gap-1');
      upd.changes.forEach(ch => {
        const item = createElement('div', 'bg-surface rounded-xl px-3 py-2 flex flex-col gap-0.5');
        item.appendChild(createElement('p', 'ui-subtext is-medium is-tight truncate', ch.label));
        const diffLine = createElement('p', 'ui-subtext break-words');
        diffLine.append(
          createElement('span', 'text-charcoal/50', truncatePreviewText(ch.beforeText)),
          createElement('span', 'mx-1.5 text-sage-600 font-bold', '→'),
          createElement('span', 'text-charcoal font-medium', truncatePreviewText(ch.afterText))
        );
        item.appendChild(diffLine);
        list.appendChild(item);
      });
      card.appendChild(list);

      if (upd.preservedFields.length > 0) {
        card.appendChild(createElement('p', 'ui-subtext is-xs is-muted', `既存値を維持: ${upd.preservedFields.join('・')}`));
      }
      area.appendChild(card);
    });
  }

  const canApply = !appState.dbLoadError && plan.errors.length === 0 && plan.updates.length > 0;
  if (applyBtn) {
    applyBtn.disabled = !canApply;
    applyBtn.textContent = canApply ? `${plan.updates.length}株に適用` : '適用';
  }
}

function previewAiImport() {
  const rawText = document.getElementById('aiImportTextarea')?.value || '';
  const onlyEmpty = Boolean(document.getElementById('aiImportOnlyEmpty')?.checked);
  appState.aiImportOnlyEmpty = onlyEmpty;
  const plan = parseAndPlanAiImport(rawText, onlyEmpty);
  appState.aiImportPlan = plan;
  renderAiImportPreview(plan);
}

async function applyAiImport() {
  if (!canEditData()) return;
  const applyBtn = document.getElementById('applyAiImportBtn');
  await runWithButtonDisabled(applyBtn, async () => {
    const rawText = document.getElementById('aiImportTextarea')?.value || '';
    const onlyEmpty = Boolean(document.getElementById('aiImportOnlyEmpty')?.checked);
    appState.aiImportOnlyEmpty = onlyEmpty;

    const plan = parseAndPlanAiImport(rawText, onlyEmpty);
    appState.aiImportPlan = plan;
    if (plan.errors.length > 0 || plan.updates.length === 0) {
      renderAiImportPreview(plan);
      return;
    }

    const patchMap = new Map(plan.updates.map(u => [u.plantId, u.patch]));
    const nextPlants = appState.plants.map(p => (
      patchMap.has(p.id) ? buildPatchedPlantClone(p, patchMap.get(p.id)) : p
    ));

    try {
      validatePlantRecords(nextPlants.filter(p => patchMap.has(p.id)));
      await saveToDB(nextPlants);
    } catch (err) {
      if (!appState.dbLoadError && !String(err?.message || '').includes('保存できません')) {
        showToast(`適用できませんでした: ${err.message}`, true);
      }
      renderAiImportPreview(plan);
      return;
    }

    appState.plants = nextPlants;
    appState.aiExportSelectedFields.clear();
  appState.aiImportPlan = null;
    const importTextarea = document.getElementById('aiImportTextarea');
    if (importTextarea) importTextarea.value = '';

    closeBatchEditModal();
    if (appState.batchMode === 'edit') {
      setBatchMode(false);
    } else {
      renderApp();
    }
    if (appState.activeDetailPlantId && patchMap.has(appState.activeDetailPlantId)) {
      populateDetailModal(appState.activeDetailPlantId);
    }
    showToast(`${plan.updates.length}株の植物基礎情報（${plan.totalChangedFields}項目）を適用しました`);
  });
}

function clearAiImportInput() {
  const textarea = document.getElementById('aiImportTextarea');
  if (textarea) textarea.value = '';
  appState.aiExportSelectedFields.clear();
  appState.aiImportPlan = null;
  renderAiImportPreview(null);
}

function switchAiAssistTab(tab) {
  appState.activeAiAssistTab = tab === 'import' ? 'import' : 'export';
  const isExport = appState.activeAiAssistTab === 'export';
  const isAiTabActive = appState.activeBatchEditTab === 'ai';

  document.getElementById('aiAssistTabExport')?.classList.toggle('hidden', !isExport);
  document.getElementById('aiAssistTabImport')?.classList.toggle('hidden', isExport);
  document.getElementById('batchEditFooterAiExport')?.classList.toggle('hidden', !(isAiTabActive && isExport));
  document.getElementById('batchEditFooterAiImport')?.classList.toggle('hidden', !(isAiTabActive && !isExport));
  resetModalScroll('batchEditModal');

  const exportBtn = document.getElementById('aiAssistTabBtnExport');
  const importBtn = document.getElementById('aiAssistTabBtnImport');
  if (exportBtn) {
    exportBtn.setAttribute('aria-selected', String(isExport));
    exportBtn.className = isExport ? 'ui-btn ui-md ui-primary w-full' : 'ui-btn ui-md w-full';
  }
  if (importBtn) {
    importBtn.setAttribute('aria-selected', String(!isExport));
    importBtn.className = !isExport ? 'ui-btn ui-md ui-primary w-full' : 'ui-btn ui-md w-full';
  }

  if (isExport) {
    renderAiExportTab();
  } else {
    document.getElementById('aiImportProtectionNotice')?.classList.toggle('hidden', !appState.dbLoadError);
    renderAiImportPreview(appState.aiImportPlan);
  }
}

function updateActiveFilterDot() {
  const filterDot = document.getElementById('activeFilterDot');
  if (filterDot) {
    const searchVal = (document.getElementById('searchInput')?.value || '').trim();
    const isFilterActive =
      appState.selectedSvgTypes.size > 0 ||
      appState.selectedLocations.size > 0 ||
      appState.selectedStatuses.size > 0 ||
      appState.selectedCalendarTasks.size > 0 ||
      appState.onlyNeedsWater ||
      Boolean(searchVal);
    filterDot.classList.toggle('hidden', !isFilterActive);
  }
  const sortDot = document.getElementById('activeSortDot');
  if (sortDot) {
    sortDot.classList.toggle('hidden', appState.selectedSort === 'water_priority');
  }
}

function applyQuickLogAutoNote(nextAutoNote) {
  const noteInput = document.getElementById('quickLogNoteInput');
  if (!noteInput) return;
  const current = noteInput.value.trim();
  if (!current || current === appState.quickLogAutoNote) {
    noteInput.value = nextAutoNote;
    appState.quickLogAutoNote = nextAutoNote;
  }
}

function renderQuickLogTagButtons() {
  const container = document.getElementById('quickLogTagButtons');
  if (!container) return;
  const activeTag = document.getElementById('quickLogTagInput')?.value || '';
  container.replaceChildren();

  Object.entries(LOG_TAGS).forEach(([key, info]) => {
    if (info.legacy && key !== activeTag) return;
    const isActive = activeTag === key;
    const btn = createElement('button', 'ui-select-tile is-canvas');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => selectQuickLogTag(key));
    const iconWrap = createElement('span', 'ui-illust');
    appendBotanicalSvg(iconWrap, LOG_TAG_SVGS[key] || LOG_TAG_SVGS.growth);
    btn.append(
      iconWrap,
      createElement('span', '', info.label)
    );
    container.appendChild(btn);
  });
}

function renderQuickLogMaterials(plant, tagKey = document.getElementById('quickLogTagInput')?.value || '') {
  const container = document.getElementById('quickLogMaterialsContainer');
  if (!container || !plant) return;
  container.replaceChildren();

  const titleEl = document.getElementById('quickLogMaterialsTitle');
  if (titleEl) {
    if (tagKey === 'chemical') titleEl.textContent = '使用した薬剤を選択（複数可）';
    else if (tagKey === 'material') titleEl.textContent = '使用した肥料・薬剤を選択（複数可）';
    else titleEl.textContent = '使用した肥料を選択（複数可）';
  }

  const matLogs = plant.materialLogs || {};
  const autoList = Array.isArray(plant.materialAutoLog) ? plant.materialAutoLog : [];
  const todayStr = getTodayStr();

  const groups = [
    { key: 'water', title: '水やり兼用（最終水やり日も更新）' },
    {
      key: 'solid',
      title: tagKey === 'chemical'
        ? '薬剤（水やり日とは独立）'
        : (tagKey === 'material' ? '固形肥料・薬剤（水やり日とは独立）' : '固形肥料（水やり日とは独立）')
    }
  ];

  groups.forEach(grp => {
    const entries = Object.entries(MATERIAL_DEFS).filter(([, def]) => {
      if (def.group !== grp.key) return false;
      if (tagKey === 'fertilizer' || tagKey === 'chemical') return def.logTag === tagKey;
      return true;
    });
    if (!entries.length) return;
    const section = createElement('div', 'flex flex-col gap-1');
    section.appendChild(createElement('p', 'ui-subtext is-muted', grp.title));
    const grid = createElement('div', 'grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-1.5');

    entries.forEach(([code, def]) => {
      const lastDate = matLogs[code];
      const days = lastDate ? calcDaysBetween(lastDate) : null;
      const isToday = lastDate === todayStr;
      const dateLabel = isToday ? '今日済' : (lastDate ? (formatRelativeDaysText(days) || formatDisplayDate(lastDate)) : '未記録');
      const isAuto = autoList.includes(code);
      const selected = appState.quickLogSelectedMaterials.has(code);

      const itemBtn = createElement('button', 'ui-material-item');
      itemBtn.type = 'button';
      itemBtn.setAttribute('aria-pressed', String(selected));
      itemBtn.title = `${def.label}を選択${isAuto ? '（自動ログ対象）' : ''}`;

      const left = createElement('span', 'flex items-center gap-1.5 min-w-0');
      if (selected) {
        left.appendChild(createLucideIcon('check', 'text-sage-700'));
      } else if (isAuto) {
        left.appendChild(createLucideIcon('file-check', 'text-sage-600'));
      }
      left.appendChild(createElement('span', 'truncate', def.label));

      const right = createElement(
        'span',
        isToday ? 'ui-material-date is-today' : 'ui-material-date',
        dateLabel
      );

      itemBtn.append(left, right);
      itemBtn.addEventListener('click', () => {
        if (appState.quickLogSelectedMaterials.has(code)) {
          appState.quickLogSelectedMaterials.delete(code);
        } else {
          appState.quickLogSelectedMaterials.add(code);
        }
        const selectedLabels = Object.entries(MATERIAL_DEFS)
          .filter(([c]) => appState.quickLogSelectedMaterials.has(c))
          .map(([, d]) => d.label);
        applyQuickLogAutoNote(selectedLabels.length > 0 ? `${selectedLabels.join('・')}を使用` : '');
        renderQuickLogMaterials(plant, tagKey);
      });
      grid.appendChild(itemBtn);
    });

    section.appendChild(grid);
    container.appendChild(section);
  });
}

function selectQuickLogTag(tagKey, { preserveNote = false } = {}) {
  const nextTag = LOG_TAGS[tagKey] ? tagKey : 'growth';
  const tagInput = document.getElementById('quickLogTagInput');
  if (!preserveNote && tagInput && tagInput.value === nextTag) return;
  if (tagInput) tagInput.value = nextTag;
  if (!preserveNote) {
    const noteInput = document.getElementById('quickLogNoteInput');
    if (noteInput && appState.quickLogAutoNote && noteInput.value.trim() === appState.quickLogAutoNote) {
      noteInput.value = '';
    }
    appState.quickLogAutoNote = '';
    appState.quickLogSelectedMaterials.clear();
  } else {
    Array.from(appState.quickLogSelectedMaterials).forEach(code => {
      const def = MATERIAL_DEFS[code];
      const allowed = nextTag === 'material' || (def && def.logTag === nextTag);
      if (!allowed) appState.quickLogSelectedMaterials.delete(code);
    });
  }
  renderQuickLogTagButtons();
  updateQuickLogTagFormUI();
}

function updateQuickLogTagFormUI() {
  const tagKey = document.getElementById('quickLogTagInput')?.value || '';
  const matWrap = document.getElementById('quickLogMaterialsWrap');
  const dynamicBox = document.getElementById('quickLogTagDynamicBox');
  const plant = appState.plants.find(p => p.id === appState.activeQuickLogPlantId);

  const showMaterials = (tagKey === 'fertilizer' || tagKey === 'chemical' || tagKey === 'material') && Boolean(plant);
  matWrap?.classList.toggle('hidden', !showMaterials);
  if (showMaterials) {
    renderQuickLogMaterials(plant, tagKey);
  }

  if (!dynamicBox) return;
  dynamicBox.replaceChildren();

  if (!plant || showMaterials) {
    dynamicBox.classList.add('hidden');
    return;
  }

  if (tagKey === 'repot') {
    const currentSoil = plant.soil || '';
    dynamicBox.classList.remove('hidden');
    const soilLabel = createElement('label', 'ui-field-label');
    soilLabel.append(
      createIllustSpan(SPEC_ICON_SVGS.soil),
      createElement('span', '', '新しい用土・鉢（変更すると基本情報にも反映）')
    );
    soilLabel.htmlFor = 'quickLogRepotSoilSelect';

    const selectWrap = createElement('div', 'ui-select-wrap ui-md');
    const select = createElement('select', 'ui-field ui-surface');
    select.id = 'quickLogRepotSoilSelect';
    const emptyOpt = createElement('option', '', '-- 未設定 --');
    emptyOpt.value = '';
    select.appendChild(emptyOpt);

    const soilOptions = getAllSoilOptions();
    soilOptions.forEach(soil => {
      const opt = createElement('option', '', soil);
      opt.value = soil;
      select.appendChild(opt);
    });
    const customOpt = createElement('option', '', '＋ 新しく用土を入力...');
    customOpt.value = '__custom__';
    select.appendChild(customOpt);
    select.value = currentSoil && soilOptions.includes(currentSoil) ? currentSoil : '';

    const customInput = createElement('input', 'hidden ui-field ui-md ui-surface');
    customInput.type = 'text';
    customInput.id = 'quickLogRepotSoilInput';
    customInput.maxLength = 300;
    customInput.placeholder = '新しい用土・鉢を入力（例: 無機質土・スリット鉢）';

    const syncSoilNote = () => {
      const nextSoil = select.value === '__custom__' ? customInput.value.trim() : select.value;
      if (nextSoil !== currentSoil) {
        applyQuickLogAutoNote(`用土: ${currentSoil || '未設定'} → ${nextSoil || '未設定'}`);
      } else {
        applyQuickLogAutoNote('');
      }
    };

    select.addEventListener('change', () => {
      const isCustom = select.value === '__custom__';
      customInput.classList.toggle('hidden', !isCustom);
      if (isCustom) customInput.focus();
      syncSoilNote();
    });
    customInput.addEventListener('input', syncSoilNote);

    selectWrap.append(select, createLucideIcon('chevron-down', 'ui-select-chevron'));
    const fieldGroup = createElement('div', 'flex flex-col gap-1');
    fieldGroup.append(soilLabel, selectWrap);
    dynamicBox.append(fieldGroup, customInput);
    return;
  }

  dynamicBox.classList.add('hidden');
}

function applyMaterialDatesFromLog(plant, codes, dateVal, logId) {
  if (!codes || codes.length === 0) return;
  const today = getTodayStr();
  if (!plant.materialLogs || typeof plant.materialLogs !== 'object') plant.materialLogs = {};

  codes.forEach(code => {
    const def = MATERIAL_DEFS[code];
    if (!def) return;
    const careField = getMaterialCareField(code);
    if (dateVal === today) {
      const undo = getTodayCareUndo(plant, today);
      if (!undo.materials[code]) {
        undo.materials[code] = { previous: plant.materialLogs[code] || '', logId: logId || '' };
      }
      plant.materialLogs[code] = today;
      addCareSource(plant, careField, `material:${code}`, today);
      if (def.updatesWatered) addCareSource(plant, 'lastWatered', `material:${code}`, today);
    } else {
      if (!plant.materialLogs[code] || dateVal > plant.materialLogs[code]) {
        plant.materialLogs[code] = dateVal;
      }
      if (!plant[careField] || dateVal > plant[careField]) {
        plant[careField] = dateVal;
      }
      if (def.updatesWatered && (!plant.lastWatered || dateVal > plant.lastWatered)) {
        plant.lastWatered = dateVal;
      }
    }
  });
}

function openQuickLogModal(plantId, { initialTag = '', editLogId = '', returnToCalendar = false } = {}) {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant) return;

  appState.activeQuickLogPlantId = plantId;
  appState.quickLogReturnToCalendar = Boolean(returnToCalendar);
  appState.quickLogSelectedMaterials.clear();
  appState.quickLogAutoNote = '';
  clearQuickLogPhoto();

  const editIdInput = document.getElementById('quickLogEditLogId');
  const tagInput = document.getElementById('quickLogTagInput');
  const dateInput = document.getElementById('quickLogDateInput');
  const noteInput = document.getElementById('quickLogNoteInput');
  const submitBtn = document.getElementById('submitQuickLogBtn');
  const titleEl = document.getElementById('quickLogPlantName');

  let targetTag = initialTag && LOG_TAGS[initialTag] ? initialTag : '';
  if (editLogId && Array.isArray(plant.growthLogs)) {
    const log = plant.growthLogs.find(g => g.id === editLogId);
    if (!log) return;
    targetTag = LOG_TAGS[log.tag] ? log.tag : 'growth';
    if (editIdInput) editIdInput.value = log.id;
    if (dateInput) dateInput.value = log.date || getTodayStr();
    if (noteInput) noteInput.value = log.note || '';
    appState.tempQuickLogPhotos = [...getLogPhotos(log)];
    if ((targetTag === 'fertilizer' || targetTag === 'chemical' || targetTag === 'material') && log.note) {
      Object.entries(MATERIAL_DEFS).forEach(([code, def]) => {
        if (targetTag !== 'material' && def.logTag !== targetTag) return;
        if (log.note.includes(def.label)) {
          appState.quickLogSelectedMaterials.add(code);
        }
      });
    }
    if (submitBtn) submitBtn.textContent = '更新';
    if (titleEl) titleEl.textContent = `${plant.name}（編集）`;
  } else {
    if (editIdInput) editIdInput.value = '';
    if (dateInput) dateInput.value = getTodayStr();
    if (noteInput) noteInput.value = '';
    if (submitBtn) submitBtn.textContent = '追加';
    if (titleEl) titleEl.textContent = plant.name;
  }

  if (tagInput) tagInput.value = targetTag;
  updateQuickLogPhotoPreviewUI();
  renderQuickLogTagButtons();
  updateQuickLogTagFormUI();
  openNativeDialog('quickLogModal');
}

function resetQuickLogModalState() {
  appState.activeQuickLogPlantId = null;
  appState.quickLogReturnToCalendar = false;
  appState.quickLogSelectedMaterials.clear();
  appState.quickLogAutoNote = '';
  const editIdInput = document.getElementById('quickLogEditLogId');
  if (editIdInput) editIdInput.value = '';
  clearQuickLogPhoto();
}

function closeQuickLogModal() {
  resetQuickLogModalState();
  closeNativeDialog('quickLogModal');
}

async function previewQuickLogPhoto(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  if (!files.length) return;

  const wasEmpty = appState.tempQuickLogPhotos.length === 0;
  const result = await appendCompressedPhotos(files, appState.tempQuickLogPhotos, {
    getSelectionId: () => appState.quickLogPhotoSelectionId,
    needDate: wasEmpty
  });
  if (result.cancelled) return;

  const isEditing = Boolean(document.getElementById('quickLogEditLogId')?.value);
  if (wasEmpty && result.detectedDateInfo && !isEditing) {
    const dateInput = document.getElementById('quickLogDateInput');
    const hintEl = document.getElementById('quickLogDateHint');
    if (dateInput && (!dateInput.value || dateInput.value === getTodayStr() || dateInput.value === appState.quickLogAutoDetectedDate)) {
      dateInput.value = result.detectedDateInfo.date;
      appState.quickLogAutoDetectedDate = result.detectedDateInfo.date;
      if (hintEl) {
        const srcLabel = result.detectedDateInfo.source === 'exif' ? '撮影日' : 'ファイル日時';
        hintEl.replaceChildren(
          createLucideIcon('calendar', 'text-sage-600'),
          createElement('span', '', `写真の${srcLabel}（${formatDisplayDate(result.detectedDateInfo.date)}）を日付に自動反映しました`)
        );
        hintEl.classList.remove('hidden');
      }
    }
  }
  updateQuickLogPhotoPreviewUI();
}

function clearQuickLogPhoto() {
  appState.quickLogPhotoSelectionId++;
  appState.tempQuickLogPhotos = [];
  const input = document.getElementById('quickLogPhotoInput');
  if (input) input.value = '';
  const cameraInput = document.getElementById('quickLogPhotoCameraInput');
  if (cameraInput) cameraInput.value = '';
  const dateInput = document.getElementById('quickLogDateInput');
  if (dateInput && appState.quickLogAutoDetectedDate && dateInput.value === appState.quickLogAutoDetectedDate) {
    dateInput.value = getTodayStr();
  }
  appState.quickLogAutoDetectedDate = null;
  document.getElementById('quickLogDateHint')?.classList.add('hidden');
  updateQuickLogPhotoPreviewUI();
}

async function submitQuickLog() {
  if (!canEditData()) return;
  const submitBtn = document.getElementById('submitQuickLogBtn');
  await runWithButtonDisabled(submitBtn, async () => {
    const plantId = appState.activeQuickLogPlantId;
    const plant = appState.plants.find(p => p.id === plantId);
    if (!plant) return;

    const tagVal = document.getElementById('quickLogTagInput')?.value || '';
    if (!tagVal || !LOG_TAGS[tagVal]) {
      showToast('分類を選択してください');
      return;
    }
    const dateVal = document.getElementById('quickLogDateInput')?.value || getTodayStr();
    let noteVal = (document.getElementById('quickLogNoteInput')?.value || '').trim();
    const editLogId = document.getElementById('quickLogEditLogId')?.value || '';
    const selectedMaterials = Array.from(appState.quickLogSelectedMaterials);

    if (tagVal === 'repot') {
      const soilSelect = document.getElementById('quickLogRepotSoilSelect');
      const soilInput = document.getElementById('quickLogRepotSoilInput');
      if (soilSelect) {
        if (soilSelect.value === '__custom__' && !soilInput?.value.trim()) {
          showToast('新しい用土・鉢を入力してください');
          return;
        }
        const prevSoil = plant.soil || '';
        const nextSoil = soilSelect.value === '__custom__'
          ? soilInput.value.trim()
          : soilSelect.value;
        if (nextSoil !== prevSoil) {
          plant.soil = nextSoil;
          if (!noteVal) {
            noteVal = `用土: ${prevSoil || '未設定'} → ${nextSoil || '未設定'}`.slice(0, 1000);
          }
        }
      }
      if (!editLogId && !noteVal && appState.tempQuickLogPhotos.length === 0) {
        noteVal = '植替えを実施';
      }
    } else if (tagVal === 'water') {
      if (!editLogId && !noteVal && appState.tempQuickLogPhotos.length === 0) {
        noteVal = '水やりを実施';
      }
    } else if (tagVal === 'fertilizer' || tagVal === 'chemical' || tagVal === 'material') {
      if (selectedMaterials.length > 0 && !noteVal) {
        const labels = selectedMaterials.map(c => MATERIAL_DEFS[c]?.label).filter(Boolean);
        if (labels.length > 0) {
          noteVal = `${labels.join('・')}を使用`;
        }
      }
    }

    const isMaterialTag = tagVal === 'fertilizer' || tagVal === 'chemical' || tagVal === 'material';
    if (appState.tempQuickLogPhotos.length === 0 && !noteVal) {
      showToast('写真またはメモを入力してください');
      return;
    }

    if (!Array.isArray(plant.growthLogs)) plant.growthLogs = [];

    let targetLogId = editLogId;
    let successMessage;
    if (editLogId) {
      const logIndex = plant.growthLogs.findIndex(g => g.id === editLogId);
      if (logIndex === -1) {
        showToast('更新する育成ログが見つかりません');
        return;
      }
      plant.growthLogs[logIndex] = {
        id: editLogId,
        tag: tagVal,
        date: dateVal,
        photos: [...appState.tempQuickLogPhotos],
        photoDataUrl: '',
        note: noteVal
      };
      successMessage = '育成ログを更新しました';
    } else {
      targetLogId = createId('g');
      plant.growthLogs.push({
        id: targetLogId,
        tag: tagVal,
        date: dateVal,
        photos: [...appState.tempQuickLogPhotos],
        photoDataUrl: '',
        note: noteVal
      });
      successMessage = `「${plant.name}」に記録を追加しました`;
    }

    if (tagVal === 'repot') updateRepottedFromLog(plant, dateVal);
    if (tagVal === 'water') updateWateredFromLog(plant, dateVal);
    if (isMaterialTag) {
      if (selectedMaterials.length > 0) {
        applyMaterialDatesFromLog(plant, selectedMaterials, dateVal, targetLogId);
      } else if (tagVal === 'chemical') {
        updateChemicalFromLog(plant, dateVal);
      } else {
        updateFertilizedFromLog(plant, dateVal);
      }
    }

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      if (appState.activeDetailPlantId === plantId) populateDetailModal(plantId);
      return;
    }

    closeQuickLogModal();
    if (appState.activeDetailPlantId === plantId) {
      populateDetailModal(plantId);
    }
    renderApp();
    showToast(successMessage);
  });
}

async function deleteGrowthLogEntry(plantId, logId) {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant || !Array.isArray(plant.growthLogs)) return;

  openConfirmDialog('育成ログの削除', 'この育成ログを削除しますか？', async () => {
    if (!canEditData()) return;
    plant.growthLogs = plant.growthLogs.filter(g => g.id !== logId);
    try {
      await saveToDB();
    } catch (err) {
      populateDetailModal(plantId);
      renderApp();
      return;
    }
    populateDetailModal(plantId);
    renderApp();
    showToast('育成ログを削除しました');
  }, { confirmLabel: '削除', danger: true });
}

/********************************************************************
- 8. ADD / EDIT PLANT FORM MODAL
 ********************************************************************/
function renderSvgSelector() {
  const grid = document.getElementById('svgSelectorGrid');
  const buttons = Object.entries(BOTANICAL_SVGS).map(([key, item]) => {
    const active = appState.selectedFormSvgType === key;
    const button = createElement('button', 'ui-select-tile is-canvas');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(active));
    button.addEventListener('click', () => selectFormSvg(key));
    const illustration = createElement('span', 'ui-illust');
    appendBotanicalSvg(illustration, item.svg);
    button.append(illustration, createElement('span', '', item.label));
    return button;
  });
  grid.replaceChildren(...buttons);
}

function selectFormSvg(typeKey) {
  appState.selectedFormSvgType = typeKey;
  renderSvgSelector();
}

function renderFormMaterialAutoLogGrid(selectedCodes = []) {
  const grid = document.getElementById('formMaterialAutoLogGrid');
  if (!grid) return;
  const selectedSet = new Set(selectedCodes);
  grid.replaceChildren();
  Object.entries(MATERIAL_DEFS).forEach(([code, def]) => {
    const isChecked = selectedSet.has(code);
    const label = createElement('label', isChecked ? 'ui-btn ui-sm ui-primary select-none' : 'ui-btn ui-sm select-none');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = code;
    cb.name = 'materialAutoLog';
    cb.checked = isChecked;
    cb.className = 'sr-only';
    const checkIcon = createLucideIcon('check', isChecked ? 'text-white' : 'hidden text-white');
    cb.addEventListener('change', () => {
      const active = cb.checked;
      label.className = active ? 'ui-btn ui-sm ui-primary select-none' : 'ui-btn ui-sm select-none';
      checkIcon.classList.toggle('hidden', !active);
    });
    label.append(cb, checkIcon, createElement('span', '', def.label));
    grid.appendChild(label);
  });
}

function renderCalendarEditorGrid(containerId, careCalendar = {}) {
  const grid = document.getElementById(containerId);
  if (!grid) return;
  grid.replaceChildren();

  Object.entries(CALENDAR_TASK_DEFS).forEach(([taskKey, def]) => {
    const selectedMonths = new Set(Array.isArray(careCalendar?.[taskKey]) ? careCalendar[taskKey] : []);
    const row = createElement('div', 'flex flex-col gap-1');
    const taskLabel = createElement('p', 'ui-field-label');
    taskLabel.append(
      createIllustSpan(LOG_TAG_SVGS[def.svgKey] || LOG_TAG_SVGS.growth),
      createElement('span', '', def.label)
    );
    row.appendChild(taskLabel);

    const btnGrid = createElement('div', 'grid grid-cols-6 sm:grid-cols-12 gap-1');
    for (let m = 1; m <= 12; m++) {
      const active = selectedMonths.has(m);
      const btn = createElement(
        'button',
        `ui-cal-month-btn ${active ? `is-active ${def.btnActiveClass}` : ''}`,
        `${m}月`
      );
      btn.type = 'button';
      btn.dataset.calTask = taskKey;
      btn.dataset.calMonth = String(m);
      btn.dataset.active = active ? '1' : '0';
      btn.setAttribute('aria-pressed', String(active));
      btn.addEventListener('click', () => {
        const nextActive = btn.dataset.active !== '1';
        btn.dataset.active = nextActive ? '1' : '0';
        btn.setAttribute('aria-pressed', String(nextActive));
        btn.className = `ui-cal-month-btn ${nextActive ? `is-active ${def.btnActiveClass}` : ''}`;
      });
      btnGrid.appendChild(btn);
    }
    row.appendChild(btnGrid);
    grid.appendChild(row);
  });
}

function readCalendarEditorData(containerId) {
  const result = {};
  Object.keys(CALENDAR_TASK_DEFS).forEach(key => { result[key] = []; });
  document.querySelectorAll(`#${containerId} button[data-cal-task][data-active="1"]`).forEach(btn => {
    const task = btn.dataset.calTask;
    const month = Number(btn.dataset.calMonth);
    if (result[task] && month >= 1 && month <= 12 && !result[task].includes(month)) {
      result[task].push(month);
    }
  });
  Object.keys(result).forEach(key => result[key].sort((a, b) => a - b));
  return result;
}

function renderFormCalendarGrid(careCalendar = {}) {
  renderCalendarEditorGrid('formCalendarGrid', careCalendar);
}

function readFormCalendarData() {
  return readCalendarEditorData('formCalendarGrid');
}

function renderFieldSuggestions(containerId, inputId, options, useSurface = false) {
  const container = document.getElementById(containerId);
  const input = document.getElementById(inputId);
  if (!container || !input) return;
  container.replaceChildren();
  if (!options.length) {
    container.classList.add('hidden');
    return;
  }
  container.classList.remove('hidden');
  const btnClass = useSurface ? 'ui-btn ui-sm ui-surface max-w-full min-w-0' : 'ui-btn ui-sm max-w-full min-w-0';
  options.forEach(val => {
    const chip = createElement('button', btnClass);
    chip.type = 'button';
    chip.appendChild(createElement('span', 'truncate', val));
    chip.addEventListener('click', () => {
      input.value = val;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
    container.appendChild(chip);
  });
}

function setFormGeneralDetailsOpen(isOpen) {
  const details = document.getElementById('formGeneralDetails');
  if (details) details.open = Boolean(isOpen);
}

function countFormGeneralFilledFields() {
  const fieldIds = [
    'formGrowthType',
    'formLight',
    'formWaterInterval',
    'formWaterMethod',
    'formHumidity',
    'formAirflow',
    'formTemperature',
    'formSoil',
    'formNotes'
  ];
  let count = 0;
  fieldIds.forEach(id => {
    const val = document.getElementById(id)?.value || '';
    if (val.trim() !== '') count++;
  });
  const hasCalendar = Boolean(document.querySelector('#formCalendarGrid button[data-cal-task][data-active="1"]'));
  if (hasCalendar) count++;
  return count;
}

function updateFormGeneralFilledBadge() {
  const badge = document.getElementById('formGeneralFilledBadge');
  if (!badge) return;
  const count = countFormGeneralFilledFields();
  if (count === 0) {
    badge.className = 'ui-chip ui-xs is-medium is-neutral tabular-nums';
    badge.textContent = '未入力';
  } else {
    badge.className = 'ui-chip ui-xs is-medium is-sage tabular-nums';
    badge.textContent = `${count}/10項目`;
  }
}

function syncFormParentSelects(changedSelectId = null) {
  const sel1 = document.getElementById('formParent1');
  const sel2 = document.getElementById('formParent2');
  if (!sel1 || !sel2) return;

  if (sel1.value && sel1.value === sel2.value) {
    if (changedSelectId === 'formParent1') sel2.value = '';
    else sel1.value = '';
  }

  const val1 = sel1.value;
  const val2 = sel2.value;
  Array.from(sel1.options).forEach(opt => {
    opt.disabled = Boolean(opt.value && opt.value === val2);
  });
  Array.from(sel2.options).forEach(opt => {
    opt.disabled = Boolean(opt.value && opt.value === val1);
  });
}

function renderFormParentSelects(editPlantId = null, selectedParentIds = []) {
  const sel1 = document.getElementById('formParent1');
  const sel2 = document.getElementById('formParent2');
  if (!sel1 || !sel2) return;

  const excludedIds = editPlantId
    ? new Set([editPlantId, ...getDescendantPlantIds(editPlantId)])
    : new Set();

  const candidates = appState.plants
    .filter(p => !excludedIds.has(p.id))
    .sort((a, b) => {
      const aEnded = isEndedPlant(a) ? 1 : 0;
      const bEnded = isEndedPlant(b) ? 1 : 0;
      if (aEnded !== bEnded) return aEnded - bEnded;
      return (a.name || '').localeCompare(b.name || '', 'ja');
    });

  [sel1, sel2].forEach(sel => {
    sel.replaceChildren();
    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = '-- 未設定 --';
    sel.appendChild(emptyOpt);

    candidates.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = isEndedPlant(p) ? `${p.name}（育成終了）` : p.name;
      sel.appendChild(opt);
    });
  });

  const validCandidateIds = new Set(candidates.map(p => p.id));
  const [p1 = '', p2 = ''] = (Array.isArray(selectedParentIds) ? selectedParentIds : []).filter(id => validCandidateIds.has(id));
  sel1.value = p1;
  sel2.value = p2 && p2 !== p1 ? p2 : '';
  syncFormParentSelects();
}

function finalizePlantFormOpen() {
  renderFieldSuggestions('formLocationSuggestions', 'formLocation', getAllLocationOptions(), false);
  renderFieldSuggestions('formSoilSuggestions', 'formSoil', getAllSoilOptions(), true);
  renderFieldSuggestions('formLightSuggestions', 'formLight', getAllLightOptions(), true);
  renderFieldSuggestions('formGrowthTypeSuggestions', 'formGrowthType', getAllGrowthTypeOptions(), true);
  renderFieldSuggestions('formHumiditySuggestions', 'formHumidity', getAllHumidityOptions(), true);
  renderFieldSuggestions('formAirflowSuggestions', 'formAirflow', getAllAirflowOptions(), true);
  renderFieldSuggestions('formTemperatureSuggestions', 'formTemperature', getAllTemperatureOptions(), true);
  renderSvgSelector();
  updateFormGeneralFilledBadge();
  openNativeDialog('formModal');
}

function applyTemplateFieldsToForm(plant) {
  appState.selectedFormSvgType = Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, plant.svgType) ? plant.svgType : 'agave';
  document.getElementById('formLocation').value = plant.location && plant.location !== '未設定' ? plant.location : '';
  document.getElementById('formSoil').value = plant.soil || '';
  document.getElementById('formLight').value = plant.lightLevel || '';
  document.getElementById('formGrowthType').value = plant.growthType || '';
  document.getElementById('formHumidity').value = plant.humidity || '';
  document.getElementById('formAirflow').value = plant.airflow || '';
  document.getElementById('formTemperature').value = plant.temperature || '';
  document.getElementById('formWaterInterval').value = plant.waterIntervalDays || '';
  document.getElementById('formWaterMethod').value = plant.waterMethod || '';
  document.getElementById('formShop').value = plant.shop || '';
  document.getElementById('formNotes').value = plant.notes || '';
  document.getElementById('formStatus').value = PLANT_STATUSES[plant.status] ? plant.status : 'normal';
  document.getElementById('formMaterialAutoLogWrap')?.classList.remove('hidden');
  renderFormMaterialAutoLogGrid(Array.isArray(plant.materialAutoLog) ? plant.materialAutoLog : []);
  renderFormCalendarGrid(plant.careCalendar || {});
}

function openPlantFormModal(editPlantId = null) {
  const form = document.getElementById('plantForm');
  form.reset();
  clearFormPhoto();

  const isEdit = typeof editPlantId === 'string' && editPlantId.length > 0;
  if (isEdit) {
    const p = appState.plants.find(x => x.id === editPlantId);
    if (!p) return;
    setPlantFormTitle('pencil', `「${p.name}」を編集`);
    document.getElementById('formPlantId').value = p.id;
    document.getElementById('formName').value = p.name || '';
    applyTemplateFieldsToForm(p);
    renderFormParentSelects(p.id, getPlantParentIds(p));
    document.getElementById('formPurchaseDate').value = p.purchaseDate || '';
    document.getElementById('formPrice').value = p.price ?? '';
  } else {
    setPlantFormTitle('sprout', '株を追加');
    document.getElementById('formPlantId').value = '';
    appState.selectedFormSvgType = '';
    document.getElementById('formWaterMethod').value = '';
    document.getElementById('formPurchaseDate').value = getTodayStr();
    document.getElementById('formStatus').value = 'normal';
    document.getElementById('formMaterialAutoLogWrap')?.classList.add('hidden');
    renderFormMaterialAutoLogGrid([]);
    renderFormCalendarGrid({});
    renderFormParentSelects(null, []);
    if (appState.selectedLocations.size === 1) {
      const [onlyLoc] = Array.from(appState.selectedLocations);
      if (onlyLoc && onlyLoc !== '未設定') {
        document.getElementById('formLocation').value = onlyLoc;
      }
    }
  }

  setFormGeneralDetailsOpen(false);
  finalizePlantFormOpen();
}

function openDuplicatePlantFormModal(sourcePlantId) {
  if (!canEditData()) return;
  const src = appState.plants.find(x => x.id === sourcePlantId);
  if (!src) return;

  const form = document.getElementById('plantForm');
  form.reset();
  clearFormPhoto();

  setPlantFormTitle('copy', `「${src.name}」を複製して追加`);
  document.getElementById('formPlantId').value = '';
  const nameInput = document.getElementById('formName');
  nameInput.value = `${src.name} (コピー)`;
  applyTemplateFieldsToForm(src);
  renderFormParentSelects(null, []);
  if (isEndedPlant(src)) {
    document.getElementById('formStatus').value = 'normal';
  }
  document.getElementById('formPurchaseDate').value = getTodayStr();
  document.getElementById('formPrice').value = '';

  setFormGeneralDetailsOpen(false);
  finalizePlantFormOpen();
  nameInput.focus();
  nameInput.select();
}

function openAddChildPlantFormModal(parentPlantId) {
  if (!canEditData()) return;
  const src = appState.plants.find(x => x.id === parentPlantId);
  if (!src) return;

  const form = document.getElementById('plantForm');
  form.reset();
  clearFormPhoto();

  setPlantFormTitle('plant-plus', `「${src.name}」の子株を追加`);
  document.getElementById('formPlantId').value = '';
  const nameInput = document.getElementById('formName');
  nameInput.value = `${src.name} (子株)`;
  applyTemplateFieldsToForm(src);
  renderFormParentSelects(null, [src.id]);
  document.getElementById('formStatus').value = 'normal';
  document.getElementById('formPurchaseDate').value = getTodayStr();
  document.getElementById('formPrice').value = '';
  document.getElementById('formShop').value = '';

  setFormGeneralDetailsOpen(false);
  finalizePlantFormOpen();
  nameInput.focus();
  nameInput.select();
}

function setPlantFormTitle(iconName, title) {
  const heading = document.getElementById('formModalTitle');
  heading.replaceChildren(
    createLucideIcon(iconName),
    createElement('span', 'truncate', title)
  );
}

function handlePlantFormClosed() {
  clearFormPhoto();
  const returnId = appState.returnToDetailPlantId;
  appState.returnToDetailPlantId = null;
  if (returnId && appState.plants.some(p => p.id === returnId)) {
    openDetailModal(returnId, appState.activeDetailTab || 'log');
  }
}

function closePlantFormModal() {
  const modal = document.getElementById('formModal');
  if (modal?.open) {
    closeNativeDialog(modal);
  } else {
    handlePlantFormClosed();
  }
}

function updateFormPhotoPreviewUI() {
  const photos = appState.tempFormPhotos;
  const wrap = document.getElementById('formPhotoPreviewWrap');
  const list = document.getElementById('formPhotoPreviewList');
  const count = document.getElementById('formPhotoCount');

  syncPhotoPickerControls({
    count: photos.length,
    pickerLabelEl: document.getElementById('formPhotoLabel'),
    pickerTextEl: document.getElementById('formPhotoLabelText'),
    pickerInputEl: document.getElementById('formPhotoInput'),
    cameraLabelEl: document.getElementById('formPhotoCameraLabel'),
    cameraInputEl: document.getElementById('formPhotoCameraInput')
  });

  if (photos.length === 0) {
    wrap?.classList.add('hidden');
    list?.replaceChildren();
    return;
  }

  wrap?.classList.remove('hidden');
  if (count) count.textContent = `${photos.length} / ${MAX_PHOTOS_PER_LOG}枚 選択中（軽量化済）`;
  if (list) {
    renderPhotoPreviewList(list, photos, idx => {
      appState.tempFormPhotos.splice(idx, 1);
      if (appState.tempFormPhotos.length === 0) {
        clearFormPhoto();
      } else {
        updateFormPhotoPreviewUI();
      }
    });
  }
}

async function handleFormPhotoSelect(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  if (!files.length) return;

  const wasEmpty = appState.tempFormPhotos.length === 0;
  const result = await appendCompressedPhotos(files, appState.tempFormPhotos, {
    getSelectionId: () => appState.formPhotoSelectionId,
    needDate: wasEmpty && !appState.tempFormPhotoDate
  });
  if (result.cancelled) return;

  if (result.detectedDateInfo && !appState.tempFormPhotoDate) {
    appState.tempFormPhotoDate = result.detectedDateInfo.date;
    const hintWrap = document.getElementById('formPhotoDateHintWrap');
    const hintText = document.getElementById('formPhotoDateHintText');
    const applyBtn = document.getElementById('applyFormPhotoDateBtn');
    if (hintWrap && hintText) {
      const srcLabel = result.detectedDateInfo.source === 'exif' ? '撮影日' : 'ファイル日時';
      const isNew = !document.getElementById('formPlantId').value;
      const purchaseInput = document.getElementById('formPurchaseDate');
      if (isNew && purchaseInput && (!purchaseInput.value || purchaseInput.value === getTodayStr() || purchaseInput.value === appState.formPhotoAutoDetectedDate)) {
        purchaseInput.value = result.detectedDateInfo.date;
        appState.formPhotoAutoDetectedDate = result.detectedDateInfo.date;
        hintText.replaceChildren(
          createLucideIcon('calendar', 'text-sage-600'),
          createElement('span', '', `写真の${srcLabel}（${formatDisplayDate(result.detectedDateInfo.date)}）をお迎え日に自動反映しました`)
        );
        applyBtn?.classList.add('hidden');
      } else {
        hintText.replaceChildren(
          createLucideIcon('calendar', 'text-sage-600'),
          createElement('span', '', `写真の${srcLabel}: ${formatDisplayDate(result.detectedDateInfo.date)}`)
        );
        applyBtn?.classList.remove('hidden');
      }
      hintWrap.classList.remove('hidden');
    }
  }
  updateFormPhotoPreviewUI();
}

function applyFormPhotoDate() {
  if (!appState.tempFormPhotoDate) return;
  const purchaseInput = document.getElementById('formPurchaseDate');
  if (purchaseInput) {
    purchaseInput.value = appState.tempFormPhotoDate;
    showToast(`お迎え日を ${formatDisplayDate(appState.tempFormPhotoDate)} に設定しました`);
  }
}

function clearFormPhoto() {
  appState.formPhotoSelectionId++;
  appState.tempFormPhotos = [];
  appState.tempFormPhotoDate = null;
  const input = document.getElementById('formPhotoInput');
  if (input) input.value = '';
  const cameraInput = document.getElementById('formPhotoCameraInput');
  if (cameraInput) cameraInput.value = '';
  const isNew = !document.getElementById('formPlantId')?.value;
  const purchaseInput = document.getElementById('formPurchaseDate');
  if (isNew && purchaseInput && appState.formPhotoAutoDetectedDate && purchaseInput.value === appState.formPhotoAutoDetectedDate) {
    purchaseInput.value = getTodayStr();
  }
  appState.formPhotoAutoDetectedDate = null;
  document.getElementById('formPhotoDateHintWrap')?.classList.add('hidden');
  updateFormPhotoPreviewUI();
}

async function savePlantForm(event) {
  event.preventDefault();
  if (!canEditData()) return;
  const submitBtn = event.submitter || event.target.querySelector('button[type="submit"]');

  await runWithButtonDisabled(submitBtn, async () => {
    const id = document.getElementById('formPlantId').value;
    const name = document.getElementById('formName').value.trim();
    if (!name) return;
    if (!appState.selectedFormSvgType || !Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, appState.selectedFormSvgType)) {
      showToast('種類を選択してください');
      document.getElementById('svgSelectorGrid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const location = document.getElementById('formLocation').value.trim() || '未設定';
    const soil = document.getElementById('formSoil').value.trim();
    const lightLevel = document.getElementById('formLight').value.trim();
    const growthType = document.getElementById('formGrowthType').value.trim();
    const humidity = document.getElementById('formHumidity').value.trim();
    const airflow = document.getElementById('formAirflow').value.trim();
    const temperature = document.getElementById('formTemperature').value.trim();
    const waterIntervalDays = document.getElementById('formWaterInterval').value
      ? Number(document.getElementById('formWaterInterval').value)
      : null;
    const waterMethod = document.getElementById('formWaterMethod').value;
    const purchaseDate = document.getElementById('formPurchaseDate').value;
    const price = document.getElementById('formPrice').value ? Number(document.getElementById('formPrice').value) : null;
    const shop = document.getElementById('formShop').value.trim();
    const notes = document.getElementById('formNotes').value.trim();
    const status = PLANT_STATUSES[document.getElementById('formStatus').value]
      ? document.getElementById('formStatus').value
      : 'normal';
    const materialAutoLog = Array.from(document.querySelectorAll('input[name="materialAutoLog"]:checked'))
      .map(el => el.value)
      .filter(code => Object.prototype.hasOwnProperty.call(MATERIAL_DEFS, code));
    const careCalendar = readFormCalendarData();
    const parentPlantIds = normalizeParentSelection(
      document.getElementById('formParent1')?.value,
      document.getElementById('formParent2')?.value,
      id || null
    );

    if (id) {
      const plant = appState.plants.find(p => p.id === id);
      if (!plant) {
        showToast('更新する株が見つかりません');
        return;
      }
      const prevSoil = plant.soil || '';
      const isSoilChanged = prevSoil !== soil;

      Object.assign(plant, {
        name,
        svgType: appState.selectedFormSvgType,
        location,
        soil,
        lightLevel,
        growthType,
        humidity,
        airflow,
        temperature,
        waterIntervalDays,
        waterMethod,
        purchaseDate,
        price,
        shop,
        notes,
        status,
        parentPlantIds,
        materialAutoLog,
        careCalendar
      });
      if (!Array.isArray(plant.growthLogs)) plant.growthLogs = [];
      if (isSoilChanged) {
        const today = getTodayStr();
        plant.growthLogs.push({
          id: createId('g'),
          tag: 'repot',
          date: today,
          photos: [],
          photoDataUrl: '',
          note: `用土: ${prevSoil || '未設定'} → ${soil || '未設定'}`.slice(0, 1000)
        });
        updateRepottedFromLog(plant, today);
      }
      if (appState.tempFormPhotos.length > 0) {
        plant.growthLogs.push({
          id: createId('g'),
          tag: 'growth',
          date: appState.tempFormPhotoDate || getTodayStr(),
          photos: [...appState.tempFormPhotos],
          photoDataUrl: '',
          note: '写真追加'
        });
      }
    } else {
      const newPlant = {
        id: createId('p'),
        name,
        svgType: appState.selectedFormSvgType,
        location,
        soil,
        lightLevel,
        growthType,
        humidity,
        airflow,
        temperature,
        waterIntervalDays,
        waterMethod,
        purchaseDate,
        price,
        shop,
        notes,
        status,
        parentPlantIds,
        materialLogs: {},
        materialAutoLog,
        careCalendar,
        lastWatered: null,
        lastFertilized: null,
        lastChemical: null,
        lastRepotted: purchaseDate || getTodayStr(),
        growthLogs: []
      };
      if (appState.tempFormPhotos.length > 0) {
        newPlant.growthLogs.push({
          id: createId('g'),
          tag: 'growth',
          date: purchaseDate || appState.tempFormPhotoDate || getTodayStr(),
          photos: [...appState.tempFormPhotos],
          photoDataUrl: '',
          note: 'お迎え・初回記録'
        });
      }
      appState.plants.unshift(newPlant);
      document.getElementById('formPlantId').value = newPlant.id;
    }

    if (appState.tempFormPhotos.length > 0) clearFormPhoto();

    try {
      await saveToDB();
    } catch (err) {
      renderApp();
      return;
    }

    closePlantFormModal();
    renderApp();
    showToast(id ? `「${name}」の情報を更新しました` : `「${name}」をコレクションに追加しました`);
  });
}

function confirmDeletePlant(plantId) {
  if (!canEditData()) return;
  const plant = appState.plants.find(p => p.id === plantId);
  if (!plant) return;
  const children = getChildPlants(plantId);
  const childNotice = children.length > 0 ? `（子株 ${children.length}株 の親株設定も解除されます）` : '';
  openConfirmDialog(
    '株データの削除',
    `「${plant.name}」と、その育成ログ・写真をすべて削除しますか？${childNotice}`,
    async () => {
      if (!canEditData()) return;
      appState.plants = appState.plants
        .filter(p => p.id !== plantId)
        .map(p => (Array.isArray(p.parentPlantIds) && p.parentPlantIds.includes(plantId)
          ? { ...p, parentPlantIds: p.parentPlantIds.filter(pid => pid !== plantId) }
          : p));
      try {
        await saveToDB();
      } catch (err) {
        closeDetailModal();
        renderApp();
        return;
      }
      closeDetailModal();
      renderApp();
      showToast(`「${plant.name}」を削除しました`);
    },
    { confirmLabel: '削除', danger: true }
  );
}

/********************************************************************
- 9. JSON EXPORT & IMPORT (SIMPLE VALIDATION)
 ********************************************************************/
function createExportJSON(plants) {
  const validPlants = validatePlantRecords(plants, { pruneUnknownParents: true });
  return JSON.stringify({
    appName: APP_NAME,
    version: '1.0',
    exportedAt: new Date().toISOString(),
    plantCount: validPlants.length,
    plants: validPlants
  }, null, 2);
}

function exportData() {
  if (appState.dbLoadError) {
    showToast('保存データを読み込めなかったためJSONにエクスポートできません', true);
    return;
  }
  let jsonStr;
  try {
    jsonStr = createExportJSON(appState.plants);
  } catch (err) {
    showToast(`JSONをエクスポートできません: ${err.message}`, true);
    return;
  }
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `verdure_plants_${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  saveBackupMeta({ lastExportedAt: new Date().toISOString() }).then(() => {
    if (appState.activeView === 'summary') {
      renderSummaryView();
    }
    if (document.getElementById('settingsModal')?.open) {
      renderSettingsBackupStatus();
    }
  });
  showToast('写真を含む全データをJSONにエクスポートしました');
}

function triggerImport() {
  document.getElementById('importFileInput').value = '';
  document.getElementById('importFileInput').click();
}

function handleImportFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) {
    showToast('JSONファイルが大きすぎます（上限1GB）');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!Array.isArray(parsed) && parsed?.appName != null && parsed.appName !== APP_NAME) {
        throw new Error('VERDUREのバックアップではありません');
      }
      const importedPlants = validatePlantRecords(Array.isArray(parsed) ? parsed : parsed?.plants, { pruneUnknownParents: true });
      openConfirmDialog(
        'データのインポート',
        `JSONファイルから ${importedPlants.length}株 のデータ（写真を含む）をインポートし、現在のデータを上書きしますか？`,
        async () => {
          const importBtn = document.querySelector('[data-action="triggerImport"]');
          await runWithButtonDisabled(importBtn, async () => {
            try {
              await saveToDB(importedPlants, true);
            } catch (err) {
              return;
            }
            appState.plants = importedPlants;
            appState.selectedSvgTypes.clear();
            appState.selectedLocations.clear();
            appState.selectedStatuses.clear();
            appState.selectedCalendarTasks.clear();
            appState.onlyNeedsWater = false;
            appState.dbLoadError = false;
            const nowIso = new Date().toISOString();
            await saveBackupMeta({ lastExportedAt: nowIso, lastModifiedAt: nowIso });
            saveUIPrefs();
            setBatchMode(false);
            showToast(`${importedPlants.length}株のデータをインポートしました`);
          });
        },
        { confirmLabel: '上書きインポート', danger: true }
      );
    } catch (err) {
      showToast(err instanceof SyntaxError
        ? `JSONの形式が正しくありません: ${err.message}`
        : `JSONをインポートできません: ${err.message}`, true);
    }
  };
  reader.onerror = () => showToast(`JSONファイルをインポートできませんでした: ${reader.error?.message || 'インポートエラー'}`, true);
  reader.readAsText(file);
}

function validatePlantRecords(records, options = {}) {
  const { pruneUnknownParents = false } = options;
  if (!Array.isArray(records)) {
    throw new Error('植物データが配列形式ではありません');
  }

  const readStr = (val, label, max) => {
    if (val == null) return '';
    if (typeof val !== 'string' || val.length > max) {
      throw new Error(`${label}は${max}文字以内の文字列にしてください`);
    }
    return val;
  };
  const readDate = (val, label) => {
    const str = readStr(val, label, 10);
    if (str && !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      throw new Error(`${label}はYYYY-MM-DD形式の日付にしてください`);
    }
    return str;
  };
  const readNum = (val, label) => {
    if (val === undefined || val === null || val === '') return null;
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      throw new Error(`${label}は0以上の数値にしてください`);
    }
    return val;
  };
  const readCareUndo = (value, name) => {
    if (value == null) return null;
    const invalid = () => { throw new Error(`${name}のケア取消情報が不正です`); };
    const isObject = val => val && typeof val === 'object' && !Array.isArray(val);
    if (!isObject(value) || !isObject(value.fields) || !isObject(value.materials)) invalid();
    const date = readDate(value.date, `${name}のケア取消情報の日付`);
    if (!date) invalid();
    const fields = {};
    for (const [field, entry] of Object.entries(value.fields)) {
      if (!['lastWatered', 'lastFertilized', 'lastChemical', 'lastRepotted'].includes(field) ||
          !isObject(entry) || !Array.isArray(entry.sources) || entry.sources.length === 0) invalid();
      const sources = entry.sources.map(source => {
        if (source === 'direct' && field !== 'lastFertilized' && field !== 'lastChemical') return source;
        if (typeof source !== 'string' || !source.startsWith('material:')) invalid();
        const code = source.slice('material:'.length);
        if (!Object.prototype.hasOwnProperty.call(MATERIAL_DEFS, code) ||
            field === 'lastRepotted' ||
            (field === 'lastWatered' && !MATERIAL_DEFS[code].updatesWatered) ||
            (field === 'lastChemical' && MATERIAL_DEFS[code].logTag !== 'chemical')) invalid();
        return source;
      });
      if (new Set(sources).size !== sources.length) invalid();
      fields[field] = { previous: readDate(entry.previous, `${name}のケア取消前の日付`), sources };
    }
    const materials = {};
    for (const [code, entry] of Object.entries(value.materials)) {
      if (!Object.prototype.hasOwnProperty.call(MATERIAL_DEFS, code) || !isObject(entry)) invalid();
      materials[code] = {
        previous: readDate(entry.previous, `${name}の肥料・薬剤取消前の日付`),
        logId: readStr(entry.logId, `${name}の肥料・薬剤取消対象ログID`, 200)
      };
    }
    return { date, fields, materials };
  };

  const validated = records.map((record, i) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new Error(`${i + 1}株目のデータが不正です`);
    }
    const name = readStr(record.name, `${i + 1}株目の植物名`, 200);
    if (!name.trim()) throw new Error(`${i + 1}株目の植物名がありません`);
    const normalizedId = typeof record.id === 'string' && record.id ? record.id : createId(`p_${i}`);

    const logs = record.growthLogs == null ? [] : record.growthLogs;
    if (!Array.isArray(logs)) throw new Error(`${name}の育成ログが配列ではありません`);

    const validatedMaterialLogs = (() => {
      if (record.materialLogs == null) return {};
      if (typeof record.materialLogs !== 'object' || Array.isArray(record.materialLogs)) {
        throw new Error(`${name}の肥料・薬剤記録が不正です`);
      }
      const out = {};
      Object.entries(record.materialLogs).forEach(([k, v]) => {
        if (!Object.prototype.hasOwnProperty.call(MATERIAL_DEFS, k)) {
          throw new Error(`${name}の肥料・薬剤コード(${k})が不正です`);
        }
        if (v !== null && v !== undefined && v !== '') {
          out[k] = readDate(v, `${name}の肥料・薬剤(${k})使用日`);
        }
      });
      return out;
    })();

    const validatedGrowthLogs = logs.map((entry, j) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new Error(`${name}の育成ログ${j + 1}件目が不正です`);
      }
      const rawPhotos = Array.isArray(entry.photos)
        ? entry.photos
        : (entry.photoDataUrl ? [entry.photoDataUrl] : []);
      if (rawPhotos.length > MAX_PHOTOS_PER_LOG) {
        throw new Error(`${name}の育成ログ${j + 1}件目の写真枚数が上限(${MAX_PHOTOS_PER_LOG}枚)を超えています`);
      }
      const photos = rawPhotos.map((src, k) => {
        if (typeof src !== 'string' || !/^data:image\/(?:webp|jpeg|png);base64,/.test(src)) {
          throw new Error(`${name}の育成ログ${j + 1}件目の写真${k + 1}枚目の形式が不正です`);
        }
        return src;
      });
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : createId(`g_${j}`),
        tag: typeof entry.tag === 'string' && Object.prototype.hasOwnProperty.call(LOG_TAGS, entry.tag) ? entry.tag : 'growth',
        date: readDate(entry.date, `${name}の育成ログ${j + 1}件目の日付`),
        photos,
        photoDataUrl: '',
        note: readStr(entry.note, `${name}の育成ログ${j + 1}件目のメモ`, 1000)
      };
    });

    const hasLastChemicalProp = Object.prototype.hasOwnProperty.call(record, 'lastChemical');
    let lastChemical = '';
    if (hasLastChemicalProp) {
      lastChemical = readDate(record.lastChemical, `${name}の薬剤の日`);
    } else {
      Object.entries(validatedMaterialLogs).forEach(([k, dateStr]) => {
        if (MATERIAL_DEFS[k]?.logTag === 'chemical' && dateStr && dateStr > lastChemical) {
          lastChemical = dateStr;
        }
      });
      validatedGrowthLogs.forEach(g => {
        if (g.tag === 'chemical' && g.date && g.date > lastChemical) {
          lastChemical = g.date;
        }
      });
    }

    const parentPlantIds = (() => {
      if (record.parentPlantIds == null) return [];
      if (!Array.isArray(record.parentPlantIds)) {
        throw new Error(`${name}の親株設定が配列ではありません`);
      }
      if (record.parentPlantIds.length > 2) {
        throw new Error(`${name}の親株は2株まで指定してください`);
      }
      const out = [];
      record.parentPlantIds.forEach((pid, idx) => {
        if (typeof pid !== 'string' || !pid.trim() || pid.length > 200) {
          throw new Error(`${name}の親株(${idx + 1}件目)のIDが不正です`);
        }
        const trimmedPid = pid.trim();
        if (trimmedPid !== normalizedId && !out.includes(trimmedPid)) {
          out.push(trimmedPid);
        }
      });
      return out;
    })();

    return {
      id: normalizedId,
      name,
      svgType: typeof record.svgType === 'string' && Object.prototype.hasOwnProperty.call(BOTANICAL_SVGS, record.svgType)
        ? record.svgType
        : 'agave',
      location: readStr(record.location, `${name}の置き場所`, 200),
      soil: readStr(record.soil, `${name}の用土`, 300),
      lightLevel: readStr(record.lightLevel, `${name}の光量`, 300),
      growthType: readStr(record.growthType, `${name}の生育型`, 100),
      humidity: readStr(record.humidity, `${name}の湿度・葉水`, 300),
      airflow: readStr(record.airflow, `${name}の風通し・送風`, 300),
      temperature: readStr(record.temperature, `${name}の耐寒・適温`, 300),
      waterIntervalDays: readNum(record.waterIntervalDays, `${name}の水やり頻度`),
      waterMethod: readStr(record.waterMethod, `${name}の水やり方法`, 100),
      purchaseDate: readDate(record.purchaseDate, `${name}の購入日`),
      price: readNum(record.price, `${name}の価格`),
      shop: readStr(record.shop, `${name}の購入店`, 300),
      lastWatered: readDate(record.lastWatered, `${name}の水やり日`),
      lastFertilized: readDate(record.lastFertilized, `${name}の肥料の日`),
      lastChemical,
      lastRepotted: readDate(record.lastRepotted, `${name}の植替え日`),
      notes: readStr(record.notes, `${name}の育成メモ`, 5000),
      status: (() => {
        if (record.status == null || record.status === '') return 'normal';
        if (typeof record.status !== 'string' || !Object.prototype.hasOwnProperty.call(PLANT_STATUSES, record.status)) {
          throw new Error(`${name}の育成ステータス(${record.status})が不正です`);
        }
        return record.status;
      })(),
      materialLogs: validatedMaterialLogs,
      materialAutoLog: (() => {
        if (record.materialAutoLog == null) return [];
        if (!Array.isArray(record.materialAutoLog)) {
          throw new Error(`${name}の肥料・薬剤自動記録設定が配列ではありません`);
        }
        const out = [];
        record.materialAutoLog.forEach((code, idx) => {
          if (typeof code !== 'string' || !Object.prototype.hasOwnProperty.call(MATERIAL_DEFS, code)) {
            throw new Error(`${name}の肥料・薬剤自動記録設定(${idx + 1}件目: ${code})が不正です`);
          }
          if (!out.includes(code)) out.push(code);
        });
        return out;
      })(),
      careCalendar: (() => {
        if (record.careCalendar == null) return {};
        if (typeof record.careCalendar !== 'object' || Array.isArray(record.careCalendar)) {
          throw new Error(`${name}の定期作業が不正です`);
        }
        const out = {};
        Object.entries(record.careCalendar).forEach(([taskKey, months]) => {
          if (!Object.prototype.hasOwnProperty.call(CALENDAR_TASK_DEFS, taskKey)) return;
          if (!Array.isArray(months)) {
            throw new Error(`${name}の定期作業(${taskKey})が配列ではありません`);
          }
          const validMonths = [];
          months.forEach(m => {
            if (typeof m !== 'number' || !Number.isInteger(m) || m < 1 || m > 12) {
              throw new Error(`${name}の定期作業(${taskKey})の月指定が不正です`);
            }
            if (!validMonths.includes(m)) validMonths.push(m);
          });
          if (validMonths.length > 0) {
            out[taskKey] = validMonths.sort((a, b) => a - b);
          }
        });
        return out;
      })(),
      careUndo: readCareUndo(record.careUndo, name),
      parentPlantIds,
      growthLogs: validatedGrowthLogs
    };
  });

  if (pruneUnknownParents) {
    const validIds = new Set(validated.map(p => p.id));
    validated.forEach(p => {
      p.parentPlantIds = p.parentPlantIds.filter(pid => validIds.has(pid));
    });
  }
  return validated;
}

/********************************************************************
- 10. FULLSCREEN IMAGE VIEWER (ZOOM & PAN ENGINE)
 ********************************************************************/
const IMAGE_VIEWER_SLIDE_MS = 240;

const imageViewerState = {
  scale: 1,
  minScale: 1,
  maxScale: 5,
  translateX: 0,
  translateY: 0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  initialPinchDistance: 0,
  initialPinchScale: 1,
  items: [],
  currentIndex: -1,
  swipeStartX: 0,
  swipeStartY: 0,
  swipeStartTime: 0,
  swipeActive: false,
  swipeLocked: null,
  swipeOffsetX: 0,
  displayedChromeIndex: -1,
  isSliding: false,
  pendingSlideDelta: 0,
  slideTimer: null,
  plantId: null,
  galleryScope: '',
  canSetCompare: false
};

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function clearViewerSlideTimer() {
  if (imageViewerState.slideTimer !== null) {
    clearTimeout(imageViewerState.slideTimer);
    imageViewerState.slideTimer = null;
  }
}

function applyTrackOffset(offsetX, animate = false) {
  const track = document.getElementById('imageViewerTrack');
  if (!track) return;
  track.style.transition = animate
    ? `transform ${IMAGE_VIEWER_SLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : 'none';
  track.style.transform = `translate3d(${offsetX}px, 0, 0)`;
}

function finishViewerSlide() {
  if (!imageViewerState.isSliding) return;
  clearViewerSlideTimer();
  const delta = imageViewerState.pendingSlideDelta;
  imageViewerState.isSliding = false;
  imageViewerState.pendingSlideDelta = 0;
  imageViewerState.swipeOffsetX = 0;
  applyTrackOffset(0, false);

  if (delta !== 0) {
    const nextIdx = imageViewerState.currentIndex + delta;
    if (nextIdx >= 0 && nextIdx < imageViewerState.items.length) {
      imageViewerState.currentIndex = nextIdx;
      renderViewerCurrentImage();
    }
  }
}

function updateViewerChrome(idx, force = false) {
  if (!force && imageViewerState.displayedChromeIndex === idx) return;
  imageViewerState.displayedChromeIndex = idx;

  const item = imageViewerState.items[idx];
  const captionEl = document.getElementById('imageViewerCaption');
  const counterEl = document.getElementById('imageViewerCounter');
  const prevBtn = document.getElementById('imageViewerPrevBtn');
  const nextBtn = document.getElementById('imageViewerNextBtn');
  const total = imageViewerState.items.length;

  if (captionEl) {
    captionEl.replaceChildren();
    let hasContent = false;
    const hasStructured = Boolean(item && (item.prefix || item.plantName || item.date || item.tagKey || item.note));
    if (hasStructured) {
      const metaRow = createElement('div', 'ui-viewer-caption-meta');
      if (item.prefix) {
        metaRow.appendChild(createElement('span', '', item.prefix));
      }
      const titleText = [item.plantName, formatDisplayDate(item.date)].filter(Boolean).join(' / ');
      if (titleText) {
        metaRow.appendChild(createElement('span', 'tabular-nums', titleText));
      }
      if (item.photoCount > 1) {
        metaRow.appendChild(createElement('span', 'tabular-nums', `(${item.photoIdx + 1}/${item.photoCount})`));
      }
      if (item.tagKey && LOG_TAGS[item.tagKey]) {
        metaRow.appendChild(createElement('span', 'ui-chip ui-ss is-overlay', LOG_TAGS[item.tagKey].label));
      }
      if (metaRow.childNodes.length > 0) {
        captionEl.appendChild(metaRow);
      }
      if (item.note) {
        captionEl.appendChild(createElement('p', 'ui-viewer-caption-note', item.note));
      }
      hasContent = captionEl.childNodes.length > 0;
    } else if (item?.caption) {
      captionEl.appendChild(createElement('p', 'ui-viewer-caption-note', item.caption));
      hasContent = true;
    }
    captionEl.classList.toggle('hidden', !hasContent);
  }

  if (counterEl) {
    if (total > 1) {
      counterEl.textContent = `${idx + 1} / ${total}`;
      counterEl.classList.remove('hidden');
    } else {
      counterEl.classList.add('hidden');
    }
  }
  prevBtn?.classList.toggle('hidden', total <= 1 || idx <= 0);
  nextBtn?.classList.toggle('hidden', total <= 1 || idx >= total - 1);
  updateViewerCompareButtons(idx);
}

function updateViewerCompareButtons(idx) {
  const actionsEl = document.getElementById('imageViewerCompareActions');
  const beforeBtn = document.getElementById('imageViewerSetBeforeBtn');
  const nowBtn = document.getElementById('imageViewerSetNowBtn');
  if (!actionsEl || !beforeBtn || !nowBtn) return;

  if (!imageViewerState.canSetCompare) {
    actionsEl.classList.add('hidden');
    return;
  }

  actionsEl.classList.remove('hidden');
  const isBefore = idx === appState.compareBeforeIdx;
  const isNow = idx === appState.compareNowIdx;

  beforeBtn.className = isBefore
    ? 'ui-btn ui-md ui-selected is-pill is-compact-label'
    : 'ui-btn ui-md ui-ghost is-pill is-compact-label';
  beforeBtn.setAttribute('aria-pressed', String(isBefore));
  beforeBtn.replaceChildren();
  if (isBefore) {
    beforeBtn.append(createLucideIcon('check'), createElement('span', '', 'BEFORE設定中'));
  } else {
    beforeBtn.textContent = 'BEFOREに設定';
  }

  nowBtn.className = isNow
    ? 'ui-btn ui-md ui-selected is-pill is-compact-label'
    : 'ui-btn ui-md ui-ghost is-pill is-compact-label';
  nowBtn.setAttribute('aria-pressed', String(isNow));
  nowBtn.replaceChildren();
  if (isNow) {
    nowBtn.append(createLucideIcon('check'), createElement('span', '', 'NOW設定中'));
  } else {
    nowBtn.textContent = 'NOWに設定';
  }
}

function setViewerComparePhoto(slot) {
  if (imageViewerState.isSliding) {
    finishViewerSlide();
  }
  if (!imageViewerState.canSetCompare) return;
  const idx = imageViewerState.currentIndex;
  if (!Number.isInteger(idx) || idx < 0 || idx >= imageViewerState.items.length) return;
  selectComparePhoto(slot, idx, { closePicker: false });
  updateViewerCompareButtons(idx);
}

function animateViewerTrackTo(targetX, pendingDelta) {
  const track = document.getElementById('imageViewerTrack');
  if (!track || prefersReducedMotion()) {
    clearViewerSlideTimer();
    imageViewerState.isSliding = false;
    imageViewerState.pendingSlideDelta = 0;
    imageViewerState.swipeOffsetX = 0;
    applyTrackOffset(0, false);
    if (pendingDelta !== 0) {
      const nextIdx = imageViewerState.currentIndex + pendingDelta;
      if (nextIdx >= 0 && nextIdx < imageViewerState.items.length) {
        imageViewerState.currentIndex = nextIdx;
        renderViewerCurrentImage();
      }
    }
    return;
  }

  clearViewerSlideTimer();
  if (imageViewerState.swipeOffsetX === 0 && targetX !== 0) {
    applyTrackOffset(0, false);
    void track.offsetWidth;
  }
  if (pendingDelta !== 0) {
    const targetIdx = imageViewerState.currentIndex + pendingDelta;
    if (targetIdx >= 0 && targetIdx < imageViewerState.items.length) {
      updateViewerChrome(targetIdx);
    }
  } else {
    updateViewerChrome(imageViewerState.currentIndex);
  }
  imageViewerState.isSliding = true;
  imageViewerState.pendingSlideDelta = pendingDelta;
  imageViewerState.swipeOffsetX = targetX;
  applyTrackOffset(targetX, true);
  imageViewerState.slideTimer = setTimeout(finishViewerSlide, IMAGE_VIEWER_SLIDE_MS + 60);
}

function applyImageTransform(animate = false) {
  const img = document.getElementById('imageViewerImg');
  const stage = document.getElementById('imageViewerStage');
  const zoomLabel = document.getElementById('imageZoomLevel');
  if (!img || !stage) return;

  if (imageViewerState.scale <= 1) {
    imageViewerState.scale = 1;
    imageViewerState.translateX = 0;
    imageViewerState.translateY = 0;
  }

  img.style.transition = animate ? 'transform 0.18s ease-out' : 'none';
  img.style.transform = `translate3d(${imageViewerState.translateX}px, ${imageViewerState.translateY}px, 0) scale(${imageViewerState.scale})`;
  stage.style.cursor = imageViewerState.scale > 1
    ? (imageViewerState.isDragging ? 'grabbing' : 'grab')
    : 'zoom-in';

  if (zoomLabel) {
    zoomLabel.textContent = `${Math.round(imageViewerState.scale * 100)}%`;
  }
}

function setImageZoom(nextScale, animate = true) {
  imageViewerState.scale = Math.min(
    imageViewerState.maxScale,
    Math.max(imageViewerState.minScale, nextScale)
  );
  applyImageTransform(animate);
}

function resetImageZoom(animate = true) {
  imageViewerState.scale = 1;
  imageViewerState.translateX = 0;
  imageViewerState.translateY = 0;
  imageViewerState.isDragging = false;
  applyImageTransform(animate);
}

function renderViewerCurrentImage() {
  const item = imageViewerState.items[imageViewerState.currentIndex];
  if (!item) return;

  const viewerImg = document.getElementById('imageViewerImg');
  const prevImg = document.getElementById('imageViewerPrevImg');
  const nextImg = document.getElementById('imageViewerNextImg');

  const total = imageViewerState.items.length;
  const idx = imageViewerState.currentIndex;

  viewerImg.src = item.src;
  if (prevImg) {
    const prevItem = idx > 0 ? imageViewerState.items[idx - 1] : null;
    if (prevItem) {
      prevImg.src = prevItem.src;
      prevImg.classList.remove('hidden');
    } else {
      prevImg.removeAttribute('src');
      prevImg.classList.add('hidden');
    }
  }
  if (nextImg) {
    const nextItem = idx < total - 1 ? imageViewerState.items[idx + 1] : null;
    if (nextItem) {
      nextImg.src = nextItem.src;
      nextImg.classList.remove('hidden');
    } else {
      nextImg.removeAttribute('src');
      nextImg.classList.add('hidden');
    }
  }

  updateViewerChrome(idx, true);

  imageViewerState.swipeOffsetX = 0;
  applyTrackOffset(0, false);
  resetImageZoom(false);
}

function stepViewerImage(delta) {
  if (imageViewerState.isSliding) {
    finishViewerSlide();
  }
  const nextIdx = imageViewerState.currentIndex + delta;
  if (nextIdx < 0 || nextIdx >= imageViewerState.items.length) return;
  if (imageViewerState.scale > 1) {
    resetImageZoom(false);
  }
  const stage = document.getElementById('imageViewerStage');
  const stepDistance = stage?.clientWidth || window.innerWidth || 360;
  animateViewerTrackTo(delta > 0 ? -stepDistance : stepDistance, delta);
}

function viewImageFullscreen(event) {
  const target = event?.target?.closest?.('[data-action="viewImageFullscreen"]') || event?.target;
  const imgSrc = target?.src;
  if (!imgSrc) return;

  clearViewerSlideTimer();
  imageViewerState.isSliding = false;
  imageViewerState.pendingSlideDelta = 0;

  const galleryScope = target.dataset?.galleryScope || '';
  const plantId = target.dataset?.plantId || null;

  let gallery = [];
  if (galleryScope === 'timeline' && appState.timelineGalleryItems.length > 0) {
    gallery = appState.timelineGalleryItems;
  } else if (galleryScope === 'compare' && appState.compareGalleryItems.length > 0) {
    gallery = appState.compareGalleryItems;
  } else {
    const plant = plantId ? appState.plants.find(p => p.id === plantId) : null;
    gallery = plant ? getPlantPhotoGallery(plant) : [];
  }

  imageViewerState.galleryScope = galleryScope;
  imageViewerState.plantId = plantId;
  imageViewerState.canSetCompare = Boolean(
    galleryScope === 'detail' &&
    plantId &&
    plantId === appState.activeDetailPlantId &&
    gallery.length >= 2
  );

  if (gallery.length > 0) {
    const requestedIdx = Number(target.dataset?.photoIndex);
    imageViewerState.items = gallery;
    imageViewerState.currentIndex =
      Number.isInteger(requestedIdx) && requestedIdx >= 0 && requestedIdx < gallery.length
        ? requestedIdx
        : Math.max(0, gallery.findIndex(item => item.src === imgSrc));
  } else {
    imageViewerState.items = [{ src: imgSrc, caption: target.dataset?.caption || '', tagKey: target.dataset?.tagKey || '' }];
    imageViewerState.currentIndex = 0;
  }

  renderViewerCurrentImage();
  openNativeDialog('imageViewerModal');
}

function resetImageViewerState() {
  clearViewerSlideTimer();
  imageViewerState.isSliding = false;
  imageViewerState.pendingSlideDelta = 0;
  imageViewerState.swipeActive = false;
  imageViewerState.swipeLocked = null;
  imageViewerState.swipeOffsetX = 0;
  imageViewerState.displayedChromeIndex = -1;
  imageViewerState.plantId = null;
  imageViewerState.galleryScope = '';
  imageViewerState.canSetCompare = false;
  document.getElementById('imageViewerCompareActions')?.classList.add('hidden');
  applyTrackOffset(0, false);
  document.getElementById('imageViewerImg')?.removeAttribute('src');
  const prevImg = document.getElementById('imageViewerPrevImg');
  if (prevImg) {
    prevImg.removeAttribute('src');
    prevImg.classList.add('hidden');
  }
  const nextImg = document.getElementById('imageViewerNextImg');
  if (nextImg) {
    nextImg.removeAttribute('src');
    nextImg.classList.add('hidden');
  }
  imageViewerState.items = [];
  imageViewerState.currentIndex = -1;
  resetImageZoom(false);
}

function closeImageViewer() {
  resetImageViewerState();
  closeNativeDialog('imageViewerModal');
}

function initializeImageViewerEvents() {
  const stage = document.getElementById('imageViewerStage');
  const track = document.getElementById('imageViewerTrack');
  if (!stage) return;

  track?.addEventListener('transitionend', (e) => {
    if (e.target !== track || e.propertyName !== 'transform') return;
    if (imageViewerState.isSliding) {
      finishViewerSlide();
    }
  });

  stage.addEventListener('dblclick', (e) => {
    e.preventDefault();
    if (imageViewerState.isSliding) {
      finishViewerSlide();
    }
    if (imageViewerState.scale > 1) {
      resetImageZoom(true);
    } else {
      setImageZoom(2.5, true);
    }
  });

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setImageZoom(imageViewerState.scale + delta, false);
  }, { passive: false });

  stage.addEventListener('mousedown', (e) => {
    if (imageViewerState.scale <= 1) return;
    e.preventDefault();
    imageViewerState.isDragging = true;
    imageViewerState.dragStartX = e.clientX - imageViewerState.translateX;
    imageViewerState.dragStartY = e.clientY - imageViewerState.translateY;
    applyImageTransform(false);
  });

  window.addEventListener('mousemove', (e) => {
    if (!imageViewerState.isDragging) return;
    imageViewerState.translateX = e.clientX - imageViewerState.dragStartX;
    imageViewerState.translateY = e.clientY - imageViewerState.dragStartY;
    applyImageTransform(false);
  });

  window.addEventListener('mouseup', () => {
    if (!imageViewerState.isDragging) return;
    imageViewerState.isDragging = false;
    applyImageTransform(false);
  });

  stage.addEventListener('touchstart', (e) => {
    if (imageViewerState.isSliding) {
      finishViewerSlide();
    }
    if (e.touches.length === 2) {
      if (imageViewerState.swipeOffsetX !== 0) {
        imageViewerState.swipeOffsetX = 0;
        applyTrackOffset(0, false);
        updateViewerChrome(imageViewerState.currentIndex);
      }
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      imageViewerState.initialPinchDistance = Math.hypot(dx, dy);
      imageViewerState.initialPinchScale = imageViewerState.scale;
      imageViewerState.isDragging = false;
      imageViewerState.swipeActive = false;
      imageViewerState.swipeLocked = null;
    } else if (e.touches.length === 1) {
      if (imageViewerState.scale > 1) {
        imageViewerState.isDragging = true;
        imageViewerState.swipeActive = false;
        imageViewerState.swipeLocked = null;
        imageViewerState.dragStartX = e.touches[0].clientX - imageViewerState.translateX;
        imageViewerState.dragStartY = e.touches[0].clientY - imageViewerState.translateY;
      } else if (imageViewerState.items.length > 1) {
        imageViewerState.swipeActive = true;
        imageViewerState.swipeLocked = null;
        imageViewerState.swipeStartX = e.touches[0].clientX;
        imageViewerState.swipeStartY = e.touches[0].clientY;
        imageViewerState.swipeStartTime = Date.now();
        imageViewerState.swipeOffsetX = 0;
      }
    }
  }, { passive: true });

  stage.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && imageViewerState.initialPinchDistance > 0) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDistance = Math.hypot(dx, dy);
      const ratio = currentDistance / imageViewerState.initialPinchDistance;
      setImageZoom(imageViewerState.initialPinchScale * ratio, false);
    } else if (e.touches.length === 1 && imageViewerState.isDragging) {
      e.preventDefault();
      imageViewerState.translateX = e.touches[0].clientX - imageViewerState.dragStartX;
      imageViewerState.translateY = e.touches[0].clientY - imageViewerState.dragStartY;
      applyImageTransform(false);
    } else if (e.touches.length === 1 && imageViewerState.swipeActive && imageViewerState.scale <= 1) {
      const dx = e.touches[0].clientX - imageViewerState.swipeStartX;
      const dy = e.touches[0].clientY - imageViewerState.swipeStartY;
      if (imageViewerState.swipeLocked === null) {
        if (Math.hypot(dx, dy) < 8) return;
        imageViewerState.swipeLocked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'horizontal' : 'vertical';
      }
      if (imageViewerState.swipeLocked !== 'horizontal') return;
      e.preventDefault();
      const atStart = imageViewerState.currentIndex <= 0 && dx > 0;
      const atEnd = imageViewerState.currentIndex >= imageViewerState.items.length - 1 && dx < 0;
      const offsetX = (atStart || atEnd) ? dx * 0.22 : dx;
      imageViewerState.swipeOffsetX = offsetX;
      applyTrackOffset(offsetX, false);

      const stageWidth = stage.clientWidth || window.innerWidth || 360;
      let previewIdx = imageViewerState.currentIndex;
      if (offsetX <= -stageWidth / 2 && imageViewerState.currentIndex < imageViewerState.items.length - 1) {
        previewIdx = imageViewerState.currentIndex + 1;
      } else if (offsetX >= stageWidth / 2 && imageViewerState.currentIndex > 0) {
        previewIdx = imageViewerState.currentIndex - 1;
      }
      updateViewerChrome(previewIdx);
    }
  }, { passive: false });

  stage.addEventListener('touchend', (e) => {
    if (imageViewerState.swipeActive && e.changedTouches.length === 1 && imageViewerState.scale <= 1) {
      const dx = e.changedTouches[0].clientX - imageViewerState.swipeStartX;
      const elapsed = Date.now() - imageViewerState.swipeStartTime;
      const stageWidth = stage.clientWidth || window.innerWidth || 360;
      const distanceThreshold = Math.min(80, stageWidth * 0.18);
      const isFlick = Math.abs(dx) >= 24 && elapsed < 260;

      if (imageViewerState.swipeLocked === 'horizontal') {
        const delta = dx < 0 ? 1 : -1;
        const canStep =
          (delta > 0 && imageViewerState.currentIndex < imageViewerState.items.length - 1) ||
          (delta < 0 && imageViewerState.currentIndex > 0);
        if (canStep && (Math.abs(dx) >= distanceThreshold || isFlick)) {
          animateViewerTrackTo(delta > 0 ? -stageWidth : stageWidth, delta);
        } else if (imageViewerState.swipeOffsetX !== 0) {
          animateViewerTrackTo(0, 0);
        }
      }
    }
    imageViewerState.swipeActive = false;
    imageViewerState.swipeLocked = null;
    imageViewerState.initialPinchDistance = 0;
    imageViewerState.isDragging = e.touches.length === 1 && imageViewerState.scale > 1;
    if (imageViewerState.isDragging) {
      imageViewerState.dragStartX = e.touches[0].clientX - imageViewerState.translateX;
      imageViewerState.dragStartY = e.touches[0].clientY - imageViewerState.translateY;
    }
    applyImageTransform(false);
  });

  stage.addEventListener('touchcancel', () => {
    if (imageViewerState.swipeLocked === 'horizontal' && imageViewerState.swipeOffsetX !== 0) {
      animateViewerTrackTo(0, 0);
    }
    imageViewerState.swipeActive = false;
    imageViewerState.swipeLocked = null;
    imageViewerState.initialPinchDistance = 0;
    imageViewerState.isDragging = false;
    applyImageTransform(false);
  });
}

/********************************************************************
- 11. FILTER HELPERS, DIALOG, TOAST & EVENT INITIALIZATION
 ********************************************************************/
function toggleNeedsWaterFilter() {
  appState.onlyNeedsWater = !appState.onlyNeedsWater;
  saveUIPrefs();
  renderApp();
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  renderApp();
}

function showEndedPlants() {
  appState.selectedStatuses.clear();
  appState.selectedStatuses.add('ended');
  saveUIPrefs();
  renderApp();
}

function openEndedPlantsView() {
  appState.selectedSvgTypes.clear();
  appState.selectedLocations.clear();
  appState.selectedCalendarTasks.clear();
  appState.onlyNeedsWater = false;
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';
  appState.selectedStatuses.clear();
  appState.selectedStatuses.add('ended');
  saveUIPrefs();
  switchMainView('plants');
  renderApp();
}

function resetFilters() {
  appState.selectedSvgTypes.clear();
  appState.selectedLocations.clear();
  appState.selectedStatuses.clear();
  appState.selectedCalendarTasks.clear();
  appState.onlyNeedsWater = false;
  document.getElementById('searchInput').value = '';
  saveUIPrefs();
  renderApp();
}

function closeConfirmDialog() {
  if (activeConfirmCleanup) activeConfirmCleanup();
}

function openConfirmDialog(title, message, onConfirm, { confirmLabel = '実行', danger = false } = {}) {
  closeConfirmDialog();
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  const dialog = document.getElementById('confirmDialog');
  const cancelBtn = document.getElementById('confirmCancelBtn');
  const okBtn = document.getElementById('confirmOkBtn');
  okBtn.textContent = confirmLabel;
  okBtn.className = danger
    ? 'ui-btn ui-md ui-danger-solid'
    : 'ui-btn ui-md ui-primary';
  const controller = new AbortController();

  const cleanup = () => {
    controller.abort();
    if (dialog.open) dialog.close();
    if (activeConfirmCleanup === cleanup) activeConfirmCleanup = null;
  };
  activeConfirmCleanup = cleanup;

  dialog.addEventListener('close', cleanup, { signal: controller.signal });
  cancelBtn.addEventListener('click', cleanup, { signal: controller.signal });
  okBtn.addEventListener('click', () => {
    cleanup();
    onConfirm();
  }, { signal: controller.signal });
  openNativeDialog(dialog);
}

function showToast(message, persistent = false) {
  const container = document.getElementById('toastContainer');
  const toast = createElement(
    'div',
    `px-4 py-2.5 rounded-2xl ${persistent ? 'bg-charcoal' : 'bg-sage-600'} text-white text-xs font-medium ui-float-pill flex items-center gap-2 animate-fade-in transition-opacity duration-200`,
    message
  );
  container.appendChild(toast);
  if (typeof container.showPopover === 'function') {
    if (container.matches(':popover-open')) container.hidePopover();
    container.showPopover();
  }
  const removeToast = () => {
    if (!toast.isConnected) return;
    toast.remove();
    if (container.childElementCount === 0 && typeof container.hidePopover === 'function' && container.matches(':popover-open')) {
      container.hidePopover();
    }
  };
  if (persistent) {
    toast.setAttribute('role', 'alert');
    toast.classList.remove('pointer-events-none');
    toast.classList.add('pointer-events-auto', 'cursor-pointer');
    toast.title = 'クリックして閉じる';
    toast.addEventListener('click', removeToast);
    return;
  }
  setTimeout(() => {
    toast.classList.add('opacity-0');
    setTimeout(removeToast, 250);
  }, 2600);
}

let isSubHeaderPinned = false;

function syncSubHeaderPlaceholderHeight() {
  const placeholder = document.getElementById('subHeaderPlaceholder');
  const subHeader = document.getElementById('subHeaderSection');
  if (!placeholder || !subHeader) return;
  if (isSubHeaderPinned) {
    const h = subHeader.offsetHeight;
    if (h > 0) placeholder.style.height = `${h}px`;
  } else {
    placeholder.style.height = '';
  }
}

function updatePinnedSubHeader() {
  const placeholder = document.getElementById('subHeaderPlaceholder');
  const subHeader = document.getElementById('subHeaderSection');
  if (!subHeader) return;
  const headerHeight = document.getElementById('mainHeader')?.offsetHeight || 48;
  const shouldPin = window.scrollY >= headerHeight;
  if (shouldPin !== isSubHeaderPinned) {
    if (shouldPin && placeholder) {
      const h = subHeader.offsetHeight;
      if (h > 0) placeholder.style.height = `${h}px`;
    }
    isSubHeaderPinned = shouldPin;
    subHeader.classList.toggle('fixed', shouldPin);
    subHeader.classList.toggle('top-0', shouldPin);
    subHeader.classList.toggle('inset-x-0', shouldPin);
    subHeader.classList.toggle('z-30', shouldPin);
    if (!shouldPin && placeholder) {
      placeholder.style.height = '';
    }
  } else if (shouldPin) {
    syncSubHeaderPlaceholderHeight();
  }
}

function updateScrollToTopButton() {
  const btn = document.getElementById('scrollToTopBtn');
  if (!btn) return;
  const show = window.scrollY > 240;
  btn.classList.toggle('hidden', !show);
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initializeUIEvents() {
  const actions = {
    switchMainView: (event) => {
      const btn = event?.target?.closest('[data-view]');
      if (btn) switchMainView(btn.dataset.view);
    },
    stepCalendarViewMonth: (event) => {
      const btn = event?.target?.closest('[data-step]');
      if (btn) stepCalendarViewMonth(btn.dataset.step);
    },
    resetCalendarViewMonth,
    openSettingsModal,
    closeSettingsModal,
    scrollToTop,
    startBatchCare: () => {
      closeSettingsModal();
      setBatchMode('care');
    },
    startBatchEdit: () => {
      closeSettingsModal();
      setBatchMode('edit');
    },
    openBatchEditAiDirect: () => {
      closeSettingsModal();
      openBatchEditModal('ai');
    },
    toggleBatchMode,
    exportData,
    triggerImport,
    openPlantFormModal: () => openPlantFormModal(null),
    selectAllVisibleInBatch,
    clearBatchSelection,
    executeBatchWater: () => executeBatchCare(['lastWatered'], '{count}株の一括水やりを記録しました'),
    executeBatchMaterial,
    openBatchMaterialModal,
    closeBatchMaterialModal,
    openBatchEditModal,
    closeBatchEditModal,
    submitBatchLocation,
    clearBatchCalendarGrid,
    submitBatchCalendar,
    switchDetailTab: (event) => {
      const btn = event?.target?.closest('[data-tab]');
      if (btn) switchDetailTab(btn.dataset.tab);
    },
    duplicateActivePlant: () => {
      if (!appState.activeDetailPlantId) return;
      const targetId = appState.activeDetailPlantId;
      appState.returnToDetailPlantId = null;
      closeDetailModal();
      openDuplicatePlantFormModal(targetId);
    },
    addChildFromActivePlant: () => {
      if (!canEditData() || !appState.activeDetailPlantId) return;
      const targetId = appState.activeDetailPlantId;
      appState.returnToDetailPlantId = targetId;
      closeDetailModal();
      openAddChildPlantFormModal(targetId);
    },
    editActivePlant: () => {
      if (!appState.activeDetailPlantId) return;
      const targetId = appState.activeDetailPlantId;
      appState.returnToDetailPlantId = targetId;
      closeDetailModal();
      openPlantFormModal(targetId);
    },
    deleteActivePlant: () => {
      if (!appState.activeDetailPlantId) return;
      confirmDeletePlant(appState.activeDetailPlantId);
    },
    clearSearch,
    toggleNeedsWaterFilter,
    resortGrid: () => {
      renderApp();
      showToast('並び順を更新しました');
    },
    resetFilters,
    openFilterModal,
    closeFilterModal,
    openSortModal,
    closeSortModal,
    openQuickStatusModal,
    closeQuickStatusModal,
    showEndedPlants,
    openQuickLocationModal,
    closeQuickLocationModal,
    submitCustomQuickLocation,
    loadMoreTimeline,
    switchAiAssistTab: (event) => {
      const btn = event?.target?.closest('[data-tab]');
      if (btn) switchAiAssistTab(btn.dataset.tab);
    },
    copyAiExportText,
    clearAiImportInput,
    previewAiImport,
    applyAiImport,
    closeDetailModal,
    openComparePicker: (event) => {
      const btn = event?.target?.closest('[data-slot]');
      openComparePicker(btn?.dataset?.slot || 'before');
    },
    closeComparePicker,
    switchComparePickerSlot: (event) => {
      const btn = event?.target?.closest('[data-slot]');
      if (btn) switchComparePickerSlot(btn.dataset.slot);
    },
    toggleComparePickerOrder,
    openCompareExportModal,
    closeCompareExportModal,
    downloadCompareImage,
    shareCompareImage,
    openAddLogFromDetail: () => {
      if (!appState.activeDetailPlantId) return;
      openQuickLogModal(appState.activeDetailPlantId);
    },
    closeQuickLogModal,
    clearQuickLogPhoto,
    submitQuickLog,
    closePlantFormModal,
    clearFormPhoto,
    applyFormPhotoDate,
    viewImageFullscreen,
    closeImageViewer,
    prevViewerImage: () => stepViewerImage(-1),
    nextViewerImage: () => stepViewerImage(1),
    setViewerCompareBefore: () => setViewerComparePhoto('before'),
    setViewerCompareNow: () => setViewerComparePhoto('now'),
    zoomInImage: () => setImageZoom(imageViewerState.scale + 0.5, true),
    zoomOutImage: () => setImageZoom(imageViewerState.scale - 0.5, true),
    resetImageZoom: () => resetImageZoom(true)
  };

  function debounce(func, delay = 150) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  }

  let lastModalViewportHeight = null;
  function updateModalViewport() {
    const vv = window.visualViewport;
    const h = vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight;
    if (h === lastModalViewportHeight) return;
    lastModalViewportHeight = h;
    document.documentElement.style.setProperty('--modal-viewport-height', `${h}px`);
  }
  updateModalViewport();
  window.addEventListener('resize', updateModalViewport, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateModalViewport, { passive: true });
    window.visualViewport.addEventListener('scroll', updateModalViewport, { passive: true });
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const actionElement = event.target.closest('[data-action]');
    if (!actionElement) return;
    const actionName = actionElement.dataset.action;
    if (Object.prototype.hasOwnProperty.call(actions, actionName)) {
      actions[actionName](event);
    }
  });

  document.addEventListener('keydown', event => {
    const viewerOpen = Boolean(document.getElementById('imageViewerModal')?.open);
    if (viewerOpen && event.key === 'ArrowLeft') {
      event.preventDefault();
      stepViewerImage(-1);
      return;
    }
    if (viewerOpen && event.key === 'ArrowRight') {
      event.preventDefault();
      stepViewerImage(1);
      return;
    }
  });

  document.getElementById('searchInput').addEventListener('input', debounce(renderApp, 150));
  renderBatchMaterialChips();
  document.getElementById('plantForm').addEventListener('submit', savePlantForm);
  document.getElementById('importFileInput').addEventListener('change', handleImportFile);
  document.getElementById('formPhotoInput').addEventListener('change', handleFormPhotoSelect);
  document.getElementById('formPhotoCameraInput').addEventListener('change', handleFormPhotoSelect);
  document.getElementById('quickLogPhotoInput').addEventListener('change', previewQuickLogPhoto);
  document.getElementById('quickLogPhotoCameraInput').addEventListener('change', previewQuickLogPhoto);
  document.getElementById('detailModal')?.addEventListener('close', () => {
    appState.activeDetailPlantId = null;
    resetCompareSelection();
  });
  document.getElementById('formModal')?.addEventListener('close', handlePlantFormClosed);
  document.getElementById('quickLogModal')?.addEventListener('close', resetQuickLogModalState);
  document.getElementById('imageViewerModal')?.addEventListener('close', resetImageViewerState);
  bindDialogBackdropClose('settingsModal', closeSettingsModal);
  bindDialogBackdropClose('filterModal', closeFilterModal);
  document.getElementById('filterModal')?.addEventListener('close', updateActiveFilterDot);
  bindDialogBackdropClose('sortModal', closeSortModal);
  document.getElementById('sortModal')?.addEventListener('close', updateActiveFilterDot);
  bindDialogBackdropClose('quickStatusModal', closeQuickStatusModal);
  bindDialogBackdropClose('quickLocationModal', closeQuickLocationModal);
  bindDialogBackdropClose('comparePhotoPickerModal', closeComparePicker);
  bindDialogBackdropClose('compareExportModal', closeCompareExportModal);
  document.getElementById('compareExportModal')?.addEventListener('close', handleCompareExportClosed);
  document.getElementById('compareExportIncludeNotes')?.addEventListener('change', (e) => {
    appState.compareExportIncludeNotes = Boolean(e.target.checked);
    renderCompareExportPreview();
  });
  document.getElementById('formParent1')?.addEventListener('change', () => syncFormParentSelects('formParent1'));
  document.getElementById('formParent2')?.addEventListener('change', () => syncFormParentSelects('formParent2'));
  const formGeneralDetails = document.getElementById('formGeneralDetails');
  if (formGeneralDetails) {
    formGeneralDetails.addEventListener('input', updateFormGeneralFilledBadge);
    formGeneralDetails.addEventListener('change', updateFormGeneralFilledBadge);
    formGeneralDetails.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button[data-cal-task]')) {
        updateFormGeneralFilledBadge();
      }
    });
  }
  document.getElementById('plantForm')?.addEventListener('invalid', (e) => {
    const details = document.getElementById('formGeneralDetails');
    if (details && e.target instanceof Node && details.contains(e.target)) {
      details.open = true;
    }
  }, true);
  document.getElementById('quickLocationCustomInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCustomQuickLocation();
    }
  });
  document.getElementById('aiExportIncludePrompt')?.addEventListener('change', (e) => {
    appState.aiExportIncludePrompt = Boolean(e.target.checked);
    renderAiExportTab();
  });
  document.getElementById('aiImportTextarea')?.addEventListener('input', () => {
    appState.aiExportSelectedFields.clear();
  appState.aiImportPlan = null;
    renderAiImportPreview(null);
  });
  document.getElementById('aiImportOnlyEmpty')?.addEventListener('change', (e) => {
    appState.aiImportOnlyEmpty = Boolean(e.target.checked);
    const hasText = Boolean(document.getElementById('aiImportTextarea')?.value.trim());
    if (hasText && appState.aiImportPlan) {
      previewAiImport();
    }
  });
  document.getElementById('batchEditLocationSelect')?.addEventListener('change', (e) => {
    const input = document.getElementById('batchEditLocationInput');
    if (!input) return;
    const isCustom = e.target.value === '__custom__';
    input.classList.toggle('hidden', !isCustom);
    if (isCustom) input.focus();
  });
  document.getElementById('batchEditCalendarCopySelect')?.addEventListener('change', (e) => {
    const srcId = e.target.value;
    if (!srcId) return;
    const srcPlant = appState.plants.find(p => p.id === srcId);
    if (srcPlant) {
      renderCalendarEditorGrid('batchEditCalendarGrid', srcPlant.careCalendar || {});
    }
  });

  initializeImageViewerEvents();
  initializeIconPlaceholders();
  const handleWindowScroll = () => {
    updateScrollToTopButton();
    updatePinnedSubHeader();
  };
  window.addEventListener('scroll', handleWindowScroll, { passive: true });
  window.addEventListener('resize', updatePinnedSubHeader, { passive: true });
  updateScrollToTopButton();
  updatePinnedSubHeader();
}

/********************************************************************
- 12. INITIALIZATION
 ********************************************************************/
window.addEventListener('DOMContentLoaded', async () => {
  initializeUIEvents();
  try {
    const stored = await loadFromDB();
    if (stored !== null) {
      appState.plants = stored;
      appState.dbLoadError = false;
    } else {
      appState.plants = getInitialSamplePlants();
      appState.dbLoadError = false;
      await saveToDB();
    }
    await loadUIPrefs();
    await loadBackupMeta();
  } catch (err) {
    console.error('Stored plant data load/validation failed:', err);
    appState.dbLoadError = true;
    appState.plants = [];
    showToast(`保存データを読み込めません: ${err.message || err.name}。既存データは上書きしません`, true);
  }
  renderApp();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch((err) => {
      console.warn('Service Worker registration skipped:', err);
    });
  }
});