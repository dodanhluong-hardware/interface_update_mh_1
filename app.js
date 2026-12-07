const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');
const btnSave = document.getElementById('btn-save');
const btnBleToggle = document.getElementById('btn-ble-toggle');
const bleLinkState = document.getElementById('ble-link-state');
const connState = document.getElementById('conn-state');
const txState = document.getElementById('tx-state');
const eqPresetSel = document.getElementById('system-eq-preset');
const btNameInput = document.getElementById('bt-name');
const bleNameInput = document.getElementById('ble-name');
const kcModeSelect = document.getElementById('kc-mode');
const btnResetDefaults = document.getElementById('btn-reset-defaults');
const userModeSelect = document.getElementById('user-mode-select');
const btnModeSave = document.getElementById('btn-mode-save');
const btnModeApply = document.getElementById('btn-mode-apply');
const userModeStatus = document.getElementById('user-mode-status');
const startupAuxLevel = document.getElementById('startup-aux-level');
const startupMicLevel = document.getElementById('startup-mic-level');
const btnStartupLevelSave = document.getElementById('btn-startup-level-save');
const startupLevelStatus = document.getElementById('startup-level-status');
const powerVoltage = document.getElementById('power-voltage');
const powerState = document.getElementById('power-state');
const chipDevice = document.getElementById('chip-device');
const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
const btnSidebarClose = document.getElementById('btn-sidebar-close');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const topbarPanelTitle = document.getElementById('topbar-panel-title');
const connectGate = document.getElementById('connect-gate');
const topbarBleState = document.getElementById('topbar-ble-state');
const btnBleDisconnectTop = document.getElementById('btn-ble-disconnect-top');
const pwaBar = document.getElementById('pwa-bar');
const btnPwaInstall = document.getElementById('btn-pwa-install');
const btnPwaClose = document.getElementById('btn-pwa-close');
const rxLogBox = document.getElementById('rx-log-box');
const btnLogClear = document.getElementById('btn-log-clear');
const PWA_BAR_CLOSED_KEY = 'pwa_bar_closed';
const BLE_AUTO_RECONNECT_KEY = 'ble_auto_reconnect';
const BLE_DEVICE_ID_KEY = 'ble_device_id';
const BLE_RECONNECT_DELAYS_MS = [0, 1000, 2500, 5000];
// Allow the controller/host stack to finish tearing down the old GATT link
// before attempting a new connection. Immediate reconnects are unreliable on
// some Android/Chrome combinations and can report a false connect failure.
const BLE_RECONNECT_MIN_DELAY_MS = 350;
const DSP_CMD_SAVE_CONFIG = 0x08;
const DSP_CMD_GET_CONFIG = 0x09;
const DSP_CMD_LEGACY_SUB_PHASE = 0x0a;
const DSP_CMD_SET_BT_NAME = 0x0b;
const DSP_CMD_SET_BLE_NAME = 0x0c;
const DSP_CMD_SET_KC_MODE = 0x0d;
const DSP_CMD_RESET_DEFAULTS = 0x0e;
const DSP_CMD_MODE_SAVE = 0x0f;
const DSP_CMD_MODE_APPLY = 0x10;
const DSP_CMD_SET_STARTUP_LEVELS = 0x11;
const DSP_CMD_GET_CAPABILITIES = 0x12;
const DSP_CMD_SET_TOPOLOGY = 0x13;
const DSP_CMD_SET_OUTPUT_SOURCE = 0x14;
/* Keep reset requests at least this far apart so the MCU can finish its
 * reset/ACK/config snapshot sequence even if the user taps repeatedly. */
const RESET_MIN_INTERVAL_MS = 2000;
/* Mức nhạc L/R/Sub sau RESET mặc định (khớp PROJECT_DEFAULT_MUSIC_LEVEL_PERCENT). */
const RESET_MUSIC_LEVEL_PERCENT = 40;
// FF01 uses a single ATT packet: 2-byte header + at most 17 UTF-8 bytes.
const DSP_DEVICE_NAME_MAX_BYTES = 17;
const DSP_EVENT_CONFIG_BEGIN = 0x82;
const DSP_EVENT_CONFIG_ITEM = 0x83;
const DSP_EVENT_CONFIG_END = 0x84;
const DSP_EVENT_POWER_STATUS = 0x85;
const DSP_EVENT_READY = 0x86;
const DSP_EVENT_AUDIO_METER = 0x87;
const DSP_EVENT_CAPABILITIES = 0x88;
const DSP_CAP_TOPOLOGY_SELECT = 1 << 3;
const DSP_CAP_OUTPUT_SOURCE_SELECT = 1 << 5;
const BLE_READY_TIMEOUT_MS = 900;
const BLE_SETUP_RETRY_DELAYS_MS = [150, 350, 800];
const CONFIG_SYNC_INACTIVITY_MS = 3000;
const CONFIG_SYNC_OVERALL_MS = 18000;
const CONFIG_SYNC_MAX_ATTEMPTS = 3;
const CONFIG_SYNC_REQUIRED_ITEMS = 67;

/* Chế độ firmware dùng 3 biến trở A20/A21/A22 để điều khiển âm lượng.
 * Các slider tương ứng chỉ hiển thị giá trị MCU gửi về, không phát lệnh BLE. */
const ADC_VOLUME_MODE = false;
const ADC_OWNED_CONTROL_IDS = [
  'l-gain', 'r-gain', 'sub-gain', 'mic-output-gain',
  'echo-mix', 'rv-mix',
];

function applyHardwareVolumeOwnership() {
  ADC_OWNED_CONTROL_IDS.forEach((id) => {
    const control = document.getElementById(id);
    if (!control) return;
    const host = control.closest('label') || control.parentElement;
    control.disabled = ADC_VOLUME_MODE;
    control.setAttribute('aria-disabled', ADC_VOLUME_MODE ? 'true' : 'false');
    control.title = ADC_VOLUME_MODE ? 'Đang điều khiển bằng biến trở trên thiết bị' : '';
    host?.classList.toggle('hardware-owned-control', ADC_VOLUME_MODE);
    if (ADC_VOLUME_MODE && host && !host.querySelector('.hardware-owned-note')) {
      const note = document.createElement('small');
      note.className = 'hardware-owned-note';
      note.textContent = 'Biến trở thiết bị';
      host.appendChild(note);
    }
  });
  const topology = document.getElementById('topology-mode');
  if (topology) topology.disabled =
    (firmwareCapabilities & DSP_CAP_TOPOLOGY_SELECT) === 0
      || pendingTopologyMode != null;
  document.querySelectorAll('[data-output-index]').forEach((control) => {
    control.disabled =
      currentTopologyMode !== 1
      || (firmwareCapabilities & DSP_CAP_OUTPUT_SOURCE_SELECT) === 0;
  });
}

const preampBandChipsL = document.querySelectorAll('#ch-l .band-chip[data-band]');
const preampBandChipsR = document.querySelectorAll('#ch-r .band-chip[data-band]');
const preampBandChipsSub = document.querySelectorAll('#ch-sub .band-chip[data-band]');
const preampBandChipsMic1 = document.querySelectorAll('#mic1-band-chip-row .band-chip[data-band]');
const preampBandChipsMic2 = document.querySelectorAll('#mic2-band-chip-row .band-chip[data-band]');
const preampTableBodyL = document.getElementById('eq-table-body-l');
const preampTableBodyR = document.getElementById('eq-table-body-r');
const preampTableBodySub = document.getElementById('eq-table-body-sub');
const preampTableBodyMic1 = document.getElementById('eq-table-body-mic1');
const preampTableBodyMic2 = document.getElementById('eq-table-body-mic2');
const eqSvgL = document.querySelector('#eq-path-l')?.ownerSVGElement || null;
const eqSvgR = document.querySelector('#eq-path-r')?.ownerSVGElement || null;
const eqSvgSub = document.querySelector('#eq-path-sub')?.ownerSVGElement || null;
const eqSvgMic1 = document.querySelector('#eq-path-mic1')?.ownerSVGElement || null;
const eqSvgMic2 = document.querySelector('#eq-path-mic2')?.ownerSVGElement || null;
const subModeToggle = document.getElementById('sub-mode-toggle');
const subModeState = document.getElementById('sub-mode-state');
const micAfbToggle = document.getElementById('mic-afb-toggle');
const dynEqToggle = document.getElementById('dyn-eq-toggle');
const drcToggle = document.getElementById('drc-toggle');
const drcCurve = document.getElementById('drc-curve');
const dynamicEqParams = [
  'dyn-low-freq',
  'dyn-high-freq',
  'dyn-low-bass',
  'dyn-low-treble',
  'dyn-high-bass',
  'dyn-high-treble',
  'dyn-th-low',
  'dyn-th-normal',
  'dyn-th-high',
  'dyn-attack',
  'dyn-release',
].map((id) => document.getElementById(id)).filter(Boolean);
const drcParams = [
  'drc-pregain',
  'drc-threshold',
  'drc-ratio',
  'drc-attack',
  'drc-release',
].map((id) => document.getElementById(id)).filter(Boolean);

let connected = false;
let bleTraceSession = 0;
let bleTracePhase = 'idle';
let lastTxSignature = '';
const txQueue = [];
const txScheduleTimers = new Map();
let txWorkerRunning = false;
let lastPacketError = '';
let deferredInstallPrompt = null;
let pwaBarClosedByUser = localStorage.getItem(PWA_BAR_CLOSED_KEY) === '1';
let bleDevice = null;
let bleServer = null;
let bleConnecting = false;
let bleRxCharacteristic = null;
let bleTxCharacteristic = null;
let bleManualDisconnect = false;
let bleReconnectTimer = null;
let bleReconnectAttempt = 0;
let bleDisconnectWait = Promise.resolve();
const bleServiceCache = new Map();
let bleConnectionGeneration = 0;
let firmwareReadySeen = false;
let firmwareReadyResolve = null;
let firmwareReadyTimer = null;
let firmwareCapabilities = 0;
let capabilityResolve = null;
let capabilityTimer = null;
let pendingTopologyMode = null;
let currentTopologyMode = 0;

function traceBlePhase(phase, detail = '') {
  bleTracePhase = phase;
  const suffix = detail ? ` ${detail}` : '';
  console.debug(`[BLE_TRACE] #${bleTraceSession} ${phase}${suffix}`);
}
let configSyncResolve = null;
let configSyncTimer = null;
let configSyncOverallTimer = null;
let configSyncExpectedItems = 0;
let configSyncReceivedItems = 0;
let configSyncRevision = 0;
let configSyncItemKeys = new Set();
let saveAckTimer = null;
let resetAckTimer = null;
let resetLastRequestAt = 0;
let modeAckTimer = null;
let pendingUserMode = null;
let activeUserModeSlot = null;
let startupLevelAckTimer = null;
let startupLevelSaving = false;
const rxLogLines = [];
let lastFriendlySystemStatus = '';
let lastAudioMeterOverload = '';
const AUDIO_SIGNAL_CONFIRM_SAMPLES = 2;
const AUDIO_SIGNAL_MISSING_CONFIRM_SAMPLES = 3;
let audioSignalDiagnostics = createAudioSignalDiagnostics();
const DB_MIN = -18;
const DB_MAX = 18; // firmware nhận tối đa ±18 dB mỗi dải
const CHART_H = 30;
const EQ_MIN_FREQ = 50;
const EQ_MAX_FREQ_HARD = 20000;
const EQ_DEFAULT_FS = 48000;

const preampBands = [
  { id: 0, active: true, type: 'PK', fc: 80, gain: 0.0, q: 0.707 },
  { id: 1, active: true, type: 'PK', fc: 1000, gain: 0.0, q: 0.707 },
  { id: 2, active: true, type: 'PK', fc: 10000, gain: 0.0, q: 0.707 },
  { id: 3, active: false, type: 'PK', fc: 160, gain: 0.0, q: 0.707 },
  { id: 4, active: false, type: 'PK', fc: 315, gain: 0.0, q: 0.707 },
  { id: 5, active: false, type: 'PK', fc: 630, gain: 0.0, q: 0.707 },
  { id: 6, active: false, type: 'PK', fc: 2000, gain: 0.0, q: 0.707 },
  { id: 7, active: false, type: 'PK', fc: 5000, gain: 0.0, q: 0.707 },
  { id: 8, active: false, type: 'PK', fc: 12000, gain: 0.0, q: 0.707 },
];
const preampBandsR = preampBands.map((b) => ({ ...b }));
const preampBandsSub = [
  { id: 0, active: true, type: 'LP', fc: 120, gain: 0.0, q: 1.000 },
  { id: 1, active: true, type: 'PK', fc: 35, gain: 0.0, q: 1.000 },
  { id: 2, active: true, type: 'PK', fc: 45, gain: 0.0, q: 1.000 },
  { id: 3, active: true, type: 'PK', fc: 55, gain: 0.0, q: 1.000 },
  { id: 4, active: true, type: 'PK', fc: 70, gain: 0.0, q: 1.000 },
  { id: 5, active: true, type: 'PK', fc: 85, gain: 0.0, q: 1.000 },
  { id: 6, active: true, type: 'PK', fc: 100, gain: 0.0, q: 1.000 },
  { id: 7, active: true, type: 'PK', fc: 120, gain: 0.0, q: 1.000 },
  { id: 8, active: true, type: 'HP', fc: 25, gain: 0.0, q: 1.000 },
];
// Đủ 9 dải như EQ mic trong firmware (mặc định giống audio_pipeline.c).
const preampBandsMic1 = [
  { id: 0, active: true, type: 'HP', fc: 80, gain: 0.0, q: 1.000 },
  { id: 1, active: true, type: 'PK', fc: 160, gain: 0.0, q: 1.000 },
  { id: 2, active: true, type: 'PK', fc: 315, gain: 0.0, q: 1.000 },
  { id: 3, active: true, type: 'PK', fc: 630, gain: 0.0, q: 1.000 },
  { id: 4, active: true, type: 'PK', fc: 1000, gain: 0.0, q: 1.000 },
  { id: 5, active: true, type: 'PK', fc: 2000, gain: 0.0, q: 1.000 },
  { id: 6, active: true, type: 'PK', fc: 4000, gain: 0.0, q: 1.000 },
  { id: 7, active: true, type: 'PK', fc: 8000, gain: 0.0, q: 1.000 },
  { id: 8, active: true, type: 'HS', fc: 10000, gain: 0.0, q: 1.000 },
];
const preampBandsMic2 = preampBandsMic1.map((b) => ({ ...b }));

/* Preset EQ nhạc: chỉ thay đổi Music L/R, dùng đúng 9 band và gói EQ hiện có.
 * Giá trị gain tính theo dB, giữ trong khoảng an toàn để tránh clipping. */
const MUSIC_EQ_PRESETS = {
  eq1: { name: 'Flat - Trung tính', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
  eq2: { name: 'Pop - Sáng, rõ vocal', gains: [-1, 1, 2, 1, 2, 3, 2, 2, 1] },
  eq3: { name: 'Rock - Mạnh và sáng', gains: [4, 3, 2, 0, 1, 3, 4, 4, 3] },
  eq4: { name: 'Dance/EDM - Bass mạnh', gains: [5, 4, 2, 0, 1, 3, 5, 4, 3] },
  eq5: { name: 'Vocal - Nổi giọng hát', gains: [-2, -1, 1, 3, 4, 3, 1, 0, -1] },
  eq6: { name: 'Jazz - Ấm, tự nhiên', gains: [2, 1, 0, 1, 2, 2, 1, 1, 2] },
  eq7: { name: 'Classical - Cân bằng rộng', gains: [3, 2, 1, 0, 1, 2, 3, 3, 2] },
  eq8: { name: 'Bass Boost - Tăng dải trầm', gains: [6, 5, 3, 1, 0, -1, -1, 0, 1] },
  eq9: { name: 'Acoustic - Chi tiết', gains: [1, 0, 0, 2, 3, 3, 4, 4, 3] },
};
let draggingBandId = null;
let isDragging = false;
let draggingSide = null;

function getPreampBands(side) {
  if (side === 'r') return preampBandsR;
  if (side === 'sub') return preampBandsSub;
  if (side === 'mic1') return preampBandsMic1;
  if (side === 'mic2') return preampBandsMic2;
  return preampBands;
}

function resetEqChartsToFirmwareDefaults() {
  const defaults = {
    l: {
      frequencies: [63, 125, 250, 500, 1000, 2000, 4000, 8000, 12000],
      types: ['LS', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'HS'],
    },
    r: {
      frequencies: [63, 125, 250, 500, 1000, 2000, 4000, 8000, 12000],
      types: ['LS', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'HS'],
    },
    sub: {
      frequencies: [120, 35, 45, 55, 70, 85, 100, 120, 25],
      types: ['LP', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'HP'],
    },
    mic1: {
      frequencies: [80, 160, 315, 630, 1000, 2000, 4000, 8000, 10000],
      types: ['HP', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'HS'],
    },
    mic2: {
      frequencies: [80, 160, 315, 630, 1000, 2000, 4000, 8000, 10000],
      types: ['HP', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'PK', 'HS'],
    },
  };

  Object.entries(defaults).forEach(([side, config]) => {
    getPreampBands(side).forEach((band, index) => {
      band.active = true;
      band.type = config.types[index];
      band.fc = config.frequencies[index];
      band.gain = 0;
      band.q = 1;
    });
    syncBandChipUI(side);
    renderPreampRows(side);
    renderEqLine(side);
  });
}
function getPreampTableBody(side) {
  if (side === 'r') return preampTableBodyR;
  if (side === 'sub') return preampTableBodySub;
  if (side === 'mic1') return preampTableBodyMic1;
  if (side === 'mic2') return preampTableBodyMic2;
  return preampTableBodyL;
}
function getPreampBandChips(side) {
  if (side === 'r') return preampBandChipsR;
  if (side === 'sub') return preampBandChipsSub;
  if (side === 'mic1') return preampBandChipsMic1;
  if (side === 'mic2') return preampBandChipsMic2;
  return preampBandChipsL;
}
function getEqSvg(side) {
  if (side === 'r') return eqSvgR;
  if (side === 'sub') return eqSvgSub;
  if (side === 'mic1') return eqSvgMic1;
  if (side === 'mic2') return eqSvgMic2;
  return eqSvgL;
}
function getSideTxPrefix(side) {
  if (side === 'r') return 'r_';
  if (side === 'sub') return 'sub_';
  if (side === 'mic1') return 'mic1_';
  if (side === 'mic2') return 'mic2_';
  return '';
}
function setDragScrollLock(locked) {
  if (locked) {
    document.body.classList.add('drag-scroll-lock');
  } else {
    document.body.classList.remove('drag-scroll-lock');
  }
}
function setSidebarOpen(open) {
  document.body.classList.toggle('sidebar-open', open);
}

function showConnectScreen() {
  document.body.classList.remove('preview-mode');
  document.body.classList.add('connection-gate-active');
  setSidebarOpen(false);
  if (connectGate) connectGate.setAttribute('aria-hidden', 'false');
}

function showDspScreen() {
  if (!connected || !bleTxCharacteristic) {
    showConnectScreen();
    return false;
  }
  document.body.classList.remove('preview-mode');
  document.body.classList.remove('connection-gate-active');
  if (connectGate) connectGate.setAttribute('aria-hidden', 'true');
  return true;
}

function syncTopbarPanelTitle(tabEl) {
  if (!topbarPanelTitle || !tabEl) return;
  topbarPanelTitle.textContent = tabEl.textContent?.trim() || '';
}

if (btnSidebarToggle) {
  btnSidebarToggle.addEventListener('click', () => {
    const next = !document.body.classList.contains('sidebar-open');
    setSidebarOpen(next);
  });
}
if (sidebarBackdrop) {
  sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false));
}
if (btnSidebarClose) {
  btnSidebarClose.addEventListener('click', () => setSidebarOpen(false));
}


tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.panel;
    tabs.forEach((t) => t.classList.remove('active'));
    panels.forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    const panel = document.getElementById(target);
    if (panel) panel.classList.add('active');
    syncTopbarPanelTitle(tab);
    setSidebarOpen(false);
  });
});

syncTopbarPanelTitle(document.querySelector('.tab.active'));

function setConnUI() {
  if (connState) {
    connState.textContent = connected ? 'Đã kết nối' : 'Chưa kết nối';
    connState.classList.remove('ok', 'bad');
    connState.classList.add(connected ? 'ok' : 'bad');
  }
  if (topbarBleState) {
    topbarBleState.textContent = connected ? 'BLE: Đã kết nối' : 'BLE: Chưa kết nối';
    topbarBleState.classList.toggle('ok', connected);
  }
  setStartupLevelBusy(startupLevelSaving);
}

function setBleLinkState(text, mode = 'normal') {
  if (!bleLinkState) return;
  bleLinkState.textContent = `Trạng thái kết nối: ${text}`;
  bleLinkState.classList.remove('ok', 'bad');
  if (mode === 'ok') bleLinkState.classList.add('ok');
  if (mode === 'bad') bleLinkState.classList.add('bad');
}

function setBleToggleUI() {
  if (!btnBleToggle) return;
  if (bleConnecting) {
    btnBleToggle.textContent = 'Đang kết nối...';
    btnBleToggle.disabled = true;
    btnBleToggle.classList.remove('danger');
    return;
  }
  btnBleToggle.disabled = false;
  if (connected) {
    btnBleToggle.textContent = 'Ngắt kết nối';
    btnBleToggle.classList.add('danger');
  } else {
    btnBleToggle.textContent = 'Kết nối';
    btnBleToggle.classList.remove('danger');
  }
  if (btnBleDisconnectTop) {
    btnBleDisconnectTop.disabled = bleConnecting || !connected;
  }
}

function applyBleDisconnectedState(text = 'Chưa kết nối BLE Web') {
  if (rejectResyncTimer) clearTimeout(rejectResyncTimer);
  rejectResyncTimer = null;
  if (configSyncResolve) finishDspConfigSync(false, 'CONFIG sync cancelled: BLE disconnected');
  finishFirmwareReadyWait(false);
  finishCapabilityWait(false);
  pendingTopologyMode = null;
  if (saveAckTimer) clearTimeout(saveAckTimer);
  saveAckTimer = null;
  if (resetAckTimer) clearTimeout(resetAckTimer);
  resetAckTimer = null;
  if (modeAckTimer) clearTimeout(modeAckTimer);
  modeAckTimer = null;
  pendingUserMode = null;
  if (startupLevelAckTimer) clearTimeout(startupLevelAckTimer);
  startupLevelAckTimer = null;
  startupLevelSaving = false;
  if (btnSave) btnSave.disabled = false;
  if (btnResetDefaults) btnResetDefaults.disabled = false;
  connected = false;
  setUserModeBusy(false);
  setStartupLevelStatus('Chưa đồng bộ');
  activeUserModeSlot = null;
  setUserModeStatus('Chưa chọn mode');
  resetPowerStatus();
  resetAudioSignalDiagnostics();
  bleServer = null;
  bleServiceCache.clear();
  bleTxCharacteristic = null;
  lastTxSignature = '';
  clearTxPipeline();
  setConnUI();
  setBleToggleUI();
  setBleLinkState(text, 'bad');
  showConnectScreen();
}

function clearBleReconnectTimer() {
  if (bleReconnectTimer == null) return;
  clearTimeout(bleReconnectTimer);
  bleReconnectTimer = null;
}

function attachBleDevice(device) {
  if (!device) return;
  if (bleDevice && bleDevice !== device) {
    bleDevice.removeEventListener('gattserverdisconnected', handleBleDisconnected);
  }
  bleDevice = device;
  bleDevice.removeEventListener('gattserverdisconnected', handleBleDisconnected);
  bleDevice.addEventListener('gattserverdisconnected', handleBleDisconnected);
}

function finishFirmwareReadyWait(ready) {
  if (firmwareReadyTimer) {
    clearTimeout(firmwareReadyTimer);
    firmwareReadyTimer = null;
  }
  const resolve = firmwareReadyResolve;
  firmwareReadyResolve = null;
  if (ready) firmwareReadySeen = true;
  if (resolve) resolve(ready);
}

function waitForFirmwareReady() {
  if (firmwareReadySeen) return Promise.resolve(true);
  finishFirmwareReadyWait(false);
  return new Promise((resolve) => {
    firmwareReadyResolve = resolve;
    firmwareReadyTimer = setTimeout(() => {
      firmwareReadyTimer = null;
      firmwareReadyResolve = null;
      resolve(false);
    }, BLE_READY_TIMEOUT_MS);
  });
}

function finishCapabilityWait(supported) {
  if (capabilityTimer) {
    clearTimeout(capabilityTimer);
    capabilityTimer = null;
  }
  const resolve = capabilityResolve;
  capabilityResolve = null;
  if (!supported) {
    firmwareCapabilities = 0;
    applyHardwareVolumeOwnership();
  }
  if (resolve) resolve(supported);
}

async function requestFirmwareCapabilities() {
  finishCapabilityWait(false);
  const completion = new Promise((resolve) => {
    capabilityResolve = resolve;
    capabilityTimer = setTimeout(() => {
      capabilityTimer = null;
      capabilityResolve = null;
      firmwareCapabilities = 0;
      applyHardwareVolumeOwnership();
      resolve(false);
    }, 700);
  });
  const sent = await sendTx('capabilities-get');
  if (!sent) finishCapabilityWait(false);
  return completion;
}

function rememberBleDevice(device) {
  localStorage.setItem(BLE_AUTO_RECONNECT_KEY, '1');
  if (device?.id) localStorage.setItem(BLE_DEVICE_ID_KEY, device.id);
}

async function restorePermittedBleDevice() {
  if (bleDevice || localStorage.getItem(BLE_AUTO_RECONNECT_KEY) !== '1') return bleDevice;
  if (typeof navigator.bluetooth?.getDevices !== 'function') return null;
  try {
    const devices = await navigator.bluetooth.getDevices();
    const rememberedId = localStorage.getItem(BLE_DEVICE_ID_KEY);
    const device = devices.find((item) => item.id === rememberedId) || devices[0] || null;
    if (device) {
      attachBleDevice(device);
      appendRxLog(`BLE permission restored: ${device.name || 'known device'}`);
    }
    return device;
  } catch (error) {
    appendRxLog(`Không thể khôi phục quyền BLE: ${error?.message || 'không rõ lỗi'}`);
    return null;
  }
}

async function establishBleConnection(device, reason) {
  if (!device?.gatt) throw new Error('Selected device has no GATT server');
  const connectionGeneration = ++bleConnectionGeneration;
  connected = false;
  traceBlePhase('GATT_CONNECT_START', `reason=${reason}`);
  attachBleDevice(device);
  let setupReady = false;
  let setupError = null;

  for (let attempt = 0; attempt < BLE_SETUP_RETRY_DELAYS_MS.length; attempt += 1) {
    if (connectionGeneration !== bleConnectionGeneration || bleManualDisconnect) {
      throw new Error('Quá trình kết nối đã bị hủy');
    }
    try {
      bleServer = device.gatt.connected ? device.gatt : await device.gatt.connect();
      if (connectionGeneration !== bleConnectionGeneration) {
        throw new Error('Phiên kết nối đã thay đổi');
      }
      traceBlePhase('GATT_CONNECTED', `name=${device.name || 'unknown'} setup=${attempt + 1}`);
      bleServiceCache.clear();
      firmwareReadySeen = false;
      finishFirmwareReadyWait(false);
      await new Promise((resolve) => setTimeout(resolve, BLE_SETUP_RETRY_DELAYS_MS[attempt]));
      traceBlePhase('SERVICE_DISCOVERY_START', `attempt=${attempt + 1}`);
      await bindBleProductChannel();
      const firmwareReady = await waitForFirmwareReady();
      if (!firmwareReady) {
        traceBlePhase('MCU_READY_TIMEOUT', 'continuing_with_config_probe=1');
      }
      setupReady = true;
      break;
    } catch (error) {
      setupError = error;
      finishFirmwareReadyWait(false);
      firmwareReadySeen = false;
      detachBleRxNotifications();
      detachBleTxCharacteristic();
      bleServiceCache.clear();
      traceBlePhase('CHANNEL_SETUP_RETRY',
        `attempt=${attempt + 1} name=${error?.name || 'Error'}`);
      if (attempt + 1 < BLE_SETUP_RETRY_DELAYS_MS.length) {
        appendRxLog('Thiết bị chưa phản hồi đầy đủ, đang tự thử lại kết nối');
      }
    }
  }

  if (!setupReady) {
    throw setupError || new Error('Không khởi tạo được kênh điều khiển');
  }
  traceBlePhase('CHARACTERISTICS_READY',
    `rx=1 tx=1 ready=${firmwareReadySeen ? 1 : 0}`);
  traceBlePhase('CONFIG_SYNC_START');
  const configSyncOk = await requestDspConfigFromChip();
  if (connectionGeneration !== bleConnectionGeneration || !device.gatt.connected) {
    throw new Error('BLE link dropped during DSP configuration read');
  }
  if (!configSyncOk) {
    throw new Error('Không nhận đủ thông số từ thiết bị');
  }
  const capabilityOk = await requestFirmwareCapabilities();
  traceBlePhase('CAPABILITY_RESULT',
    `supported=${capabilityOk ? 1 : 0} flags=0x${firmwareCapabilities.toString(16)}`);
  connected = true;
  setUserModeBusy(false);
  bleReconnectAttempt = 0;
  rememberBleDevice(device);
  setConnUI();
  setBleToggleUI();
  const name = device.name || bleNameInput?.value || 'Unknown';
  setBleLinkState(`Đã kết nối BLE: ${name}`, 'ok');
  setTxStatus('link up', 'ok');
  appendRxLog(`Đã kết nối và tải xong thông số: ${name}`);
  traceBlePhase('READY', 'config_sync=1');
  showDspScreen();
}

function scheduleBleReconnect(reason, immediate = false) {
  if (bleManualDisconnect || document.hidden || connected || bleConnecting) return;
  if (!bleDevice) return;
  clearBleReconnectTimer();
  if (bleReconnectAttempt >= BLE_RECONNECT_DELAYS_MS.length) {
    setBleLinkState('Tự kết nối lại tạm dừng; chạm Kết nối để thử lại', 'bad');
    appendRxLog('BLE auto-reconnect paused after bounded retries');
    return;
  }
  const requestedDelay = immediate ? 0 : BLE_RECONNECT_DELAYS_MS[bleReconnectAttempt];
  const delay = Math.max(BLE_RECONNECT_MIN_DELAY_MS, requestedDelay);
  setBleLinkState(`Sẽ thử kết nối lại sau ${delay} ms`);
  bleReconnectTimer = setTimeout(() => {
    bleReconnectTimer = null;
    reconnectKnownBleDevice(reason);
  }, delay);
}

async function reconnectKnownBleDevice(reason = 'reconnected') {
  if (bleManualDisconnect || document.hidden || connected || bleConnecting) return false;
  if (!bleDevice) await restorePermittedBleDevice();
  if (!bleDevice) return false;

  bleConnecting = true;
  bleTraceSession += 1;
  traceBlePhase('RETRY_START', `reason=${reason} attempt=${bleReconnectAttempt + 1}`);
  setBleToggleUI();
  setBleLinkState(`Đang kết nối lại (${bleReconnectAttempt + 1}/${BLE_RECONNECT_DELAYS_MS.length})...`);
  setTxStatus('reconnecting...', 'warn');
  let success = false;
  try {
    await establishBleConnection(bleDevice, reason);
    success = true;
  } catch (error) {
    if (bleDevice?.gatt?.connected) {
      bleDevice.removeEventListener('gattserverdisconnected', handleBleDisconnected);
      try { bleDevice.gatt.disconnect(); } catch (_) { /* already down */ }
    }
    detachBleRxNotifications();
    detachBleTxCharacteristic();
    applyBleDisconnectedState('Kết nối lại BLE chưa thành công');
    bleReconnectAttempt += 1;
    console.warn('BLE reconnect failed', error);
    appendRxLog('Chưa thể kết nối lại với thiết bị; ứng dụng sẽ tự thử lại');
    traceBlePhase('RETRY_FAIL', `name=${error?.name || 'Error'}`);
  } finally {
    bleConnecting = false;
    setBleToggleUI();
  }
  if (!success) scheduleBleReconnect(reason);
  return success;
}

async function resumeBleConnection(reason) {
  if (document.hidden || bleManualDisconnect || connected || bleConnecting) return;
  if (!bleDevice) await restorePermittedBleDevice();
  if (!bleDevice) return;
  bleReconnectAttempt = 0;
  scheduleBleReconnect(reason, true);
}

function handleBleDisconnected(event) {
  if (event?.target && bleDevice && event.target !== bleDevice) return;
  // Chrome can deliver a stale disconnect event just after a fast reconnect.
  // Do not tear down the newly-established session in that case.
  if (event?.target?.gatt?.connected) {
    appendRxLog('Bỏ qua sự kiện BLE disconnect cũ (GATT đã nối lại)');
    return;
  }
  bleConnectionGeneration += 1;
  traceBlePhase('DISCONNECTED', `gatt_connected=0`);
  detachBleRxNotifications();
  detachBleTxCharacteristic();
  appendRxLog('BLE đã ngắt kết nối');
  applyBleDisconnectedState('Đã ngắt kết nối BLE Web');
  setTxStatus('link down', 'bad');
  if (!bleManualDisconnect) {
    bleReconnectAttempt = 0;
    scheduleBleReconnect('reconnected after link loss', true);
  }
}

function getWebBluetoothUnavailableReason() {
  if (location.protocol === 'file:') {
    return 'BLE bị khóa khi mở file trực tiếp. Hãy mở giao diện bằng HTTPS hoặc localhost.';
  }
  if (!window.isSecureContext) {
    return 'BLE bị khóa vì trang không dùng HTTPS. Hãy mở đúng địa chỉ HTTPS của giao diện.';
  }
  try {
    if (window.self !== window.top) {
      return 'BLE bị khóa trong cửa sổ xem trước. Hãy mở giao diện trực tiếp ở một tab mới.';
    }
  } catch (_) {
    return 'BLE bị khóa trong cửa sổ nhúng. Hãy mở giao diện trực tiếp ở một tab mới.';
  }
  try {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (policy?.allowsFeature && !policy.allowsFeature('bluetooth')) {
      return 'Trang đang bị chặn quyền Bluetooth bởi trình duyệt hoặc khung nhúng.';
    }
  } catch (_) {
    /* Older Chromium builds do not expose Bluetooth in Permissions Policy. */
  }
  if (!navigator.bluetooth ||
      typeof navigator.bluetooth.requestDevice !== 'function') {
    const isCocCoc = /coc_coc_browser|coccoc/i.test(navigator.userAgent || '');
    return isCocCoc
      ? 'Cốc Cốc hiện không cung cấp Web Bluetooth cho trang này. Hãy cập nhật Cốc Cốc và mở trực tiếp bằng HTTPS; nếu vẫn lỗi, dùng Chrome hoặc Edge.'
      : 'Trình duyệt hiện không cung cấp Web Bluetooth. Hãy dùng Chrome hoặc Edge trên trang HTTPS.';
  }
  return '';
}

async function connectBleWeb() {
  const unavailableReason = getWebBluetoothUnavailableReason();
  if (unavailableReason) {
    setBleLinkState(unavailableReason, 'bad');
    setTxStatus('BLE Web chưa sẵn sàng', 'bad');
    appendRxLog(unavailableReason);
    return;
  }
  bleManualDisconnect = false;
  bleTraceSession += 1;
  traceBlePhase('REQUEST_DEVICE');
  clearBleReconnectTimer();
  bleReconnectAttempt = 0;
  bleConnecting = true;
  setBleToggleUI();
  setBleLinkState('Đang kết nối BLE Web...');
  setTxStatus('connecting...', 'warn');
  let selectedDevice = null;
  let connectStage = 'REQUEST_DEVICE';
  try {
    const optionalServices = [
      '0000ff00-0000-1000-8000-00805f9b34fb',
      '0000ab00-0000-1000-8000-00805f9b34fb',
    ];
    selectedDevice = await navigator.bluetooth.requestDevice({
      // Chỉ quét thiết bị MCU có tên BLE cố định của sản phẩm.
      filters: [{ name: 'SoundProgramming' }],
      optionalServices,
    });
    if (!selectedDevice) throw new Error('No BLE device selected');
    await bleDisconnectWait;
    bleDisconnectWait = Promise.resolve();

    connectStage = 'GATT/SERVICE_SETUP';
    await establishBleConnection(selectedDevice, 'connected');
  } catch (error) {
    bleConnectionGeneration += 1;
    const isCancelled = error?.name === 'NotFoundError';
    const gattStillConnected = !!selectedDevice?.gatt?.connected;
    clearBleReconnectTimer();
    if (selectedDevice) {
      selectedDevice.removeEventListener('gattserverdisconnected', handleBleDisconnected);
      if (bleDevice === selectedDevice) bleDevice = null;
    }
    if (gattStillConnected) {
      try { selectedDevice.gatt.disconnect(); } catch (_) { /* already down */ }
    }
    detachBleRxNotifications();
    detachBleTxCharacteristic();
    // A BLE link may be up while GATT discovery/FF01-FF02 setup fails.
    // Keep this distinct from a radio-level connection failure in the UI/log.
    if (gattStillConnected && !isCancelled) {
      applyBleDisconnectedState('BLE đã nối nhưng kênh DSP chưa sẵn sàng');
      setTxStatus('BLE link up / DSP channel lỗi', 'bad');
      appendRxLog('Thiết bị chưa gửi đủ dữ liệu. Hãy giữ thiết bị ở gần rồi kết nối lại.');
      traceBlePhase('LINK_UP_INIT_FAIL', `stage=${connectStage} name=${error?.name || 'Error'}`);
    } else {
      applyBleDisconnectedState(isCancelled ? 'Bạn chưa chọn thiết bị BLE' : 'Kết nối BLE thất bại');
      setTxStatus(isCancelled ? 'cancel connect' : 'connect fail', isCancelled ? 'warn' : 'bad');
      if (!isCancelled) {
        appendRxLog('Chưa kết nối được thiết bị. Hãy kiểm tra nguồn, khoảng cách rồi thử lại.');
      }
      traceBlePhase('FAIL', `stage=${connectStage} name=${error?.name || 'Error'}`);
    }
    console.warn('BLE connect failed', { connectStage, error });
  } finally {
    bleConnecting = false;
    setBleToggleUI();
  }
}

function disconnectBleWeb() {
  bleManualDisconnect = true;
  bleConnectionGeneration += 1;
  clearBleReconnectTimer();
  localStorage.removeItem(BLE_AUTO_RECONNECT_KEY);
  localStorage.removeItem(BLE_DEVICE_ID_KEY);
  const device = bleDevice;
  if (device && device.gatt?.connected) {
    appendRxLog('Disconnect requested');
    device.removeEventListener('gattserverdisconnected', handleBleDisconnected);
    bleDevice = null;
    bleDisconnectWait = new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        device.removeEventListener('gattserverdisconnected', finish);
        resolve();
      };
      device.addEventListener('gattserverdisconnected', finish);
      setTimeout(finish, 500);
      try { device.gatt.disconnect(); } catch (_) { finish(); }
    });
    detachBleRxNotifications();
    detachBleTxCharacteristic();
    applyBleDisconnectedState('Đã ngắt kết nối BLE Web');
    setTxStatus('link down', 'bad');
    return;
  }
  if (device) {
    device.removeEventListener('gattserverdisconnected', handleBleDisconnected);
    bleDevice = null;
  }
  detachBleRxNotifications();
  detachBleTxCharacteristic();
  applyBleDisconnectedState();
  setTxStatus('link down', 'bad');
}

function setTxStatus(text, mode = 'normal') {
  if (!txState) return;
  const vi = {
    'link up': 'đã kết nối',
    'link down': 'đã ngắt kết nối',
    'reconnecting...': 'đang kết nối lại...',
    'blocked (not connected)': 'chưa kết nối',
    'blocked (TX not ready)': 'kênh gửi chưa sẵn sàng',
    'TX OK': 'đã gửi',
    'TX failed': 'gửi thất bại',
    'SKIPDUP': 'giá trị không đổi',
  };
  txState.textContent = `Gửi: ${vi[text] || text}`;
  txState.classList.remove('ok', 'warn', 'bad');
  if (mode === 'ok') txState.classList.add('ok');
  if (mode === 'warn') txState.classList.add('warn');
  if (mode === 'bad') txState.classList.add('bad');
}

function formatLogTime() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function appendRxLog(message) {
  if (!rxLogBox) return;
  if (/^\[BLE_TRACE\]/.test(message) || /^STATUS #/.test(message) ||
      /^RX ACK cmd=/.test(message) || /^CONFIG (begin|end)/.test(message) ||
      /^(RX characteristic found|TX write ready|RX fallback characteristic|TX fallback write ready)/.test(message)) return;
  if (/^(RX candidate|TX candidate|RX startNotifications failed|RX service enumeration|TX service enumeration)/.test(message)) {
    message = 'Không khởi tạo được một kênh BLE, đang thử phương án dự phòng';
  }
  if (/^RX notify unavailable/.test(message)) message = 'Thiết bị chưa sẵn sàng nhận trạng thái BLE';
  if (/^RX \S+/.test(message)) return;
  rxLogLines.push(`[${formatLogTime()}] ${message}`);
  if (rxLogLines.length > 500) rxLogLines.shift();
  rxLogBox.textContent = rxLogLines.join('\n');
  rxLogBox.scrollTop = rxLogBox.scrollHeight;
}

function clearRxLog() {
  rxLogLines.length = 0;
  lastFriendlySystemStatus = '';
  resetAudioSignalDiagnostics();
  if (!rxLogBox) return;
  rxLogBox.textContent = '[đã xóa]';
}

function decodeRxValue(dataView) {
  if (!dataView || !dataView.byteLength) return '';
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
  let text = '';
  try {
    text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\0/g, '').trim();
  } catch (_) {
    text = '';
  }
  if (text) return text;
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(' ');
}

function formatBleSampleRate(sampleRate) {
  if (!sampleRate) return 'không rõ';
  if (sampleRate % 1000 === 0) return `${sampleRate / 1000}kHz`;
  return `${(sampleRate / 1000).toFixed(1)}kHz`;
}

function decodeBleStatus(value, bytes) {
  if (bytes.length < 15 || bytes[2] !== 1) return null;
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const a2dpStates = ['chờ', 'đang kết nối', 'đã kết nối', 'đang phát'];
  const features = bytes[8];
  const dsp = bytes[9];
  const microphones = [];
  const eq = [];
  const effects = [];
  const musicDsp = [];

  if (ADC_VOLUME_MODE) {
    setControlValueFromMcu('l-gain', bytes[10]);
    setControlValueFromMcu('r-gain', bytes[11]);
    setControlValueFromMcu('sub-gain', bytes[12]);
    setControlValueFromMcu('mic-output-gain', bytes[13]);
  }

  if (features & (1 << 1)) microphones.push('1');
  if (features & (1 << 2)) microphones.push('2');
  if (dsp & (1 << 0)) eq.push('L');
  if (dsp & (1 << 1)) eq.push('R');
  if (dsp & (1 << 2)) eq.push('X');
  if (dsp & (1 << 3)) eq.push('M1');
  if (dsp & (1 << 4)) eq.push('M2');
  if (dsp & (1 << 5)) effects.push('echo');
  if (dsp & (1 << 6)) effects.push('reverb');
  if (dsp & (1 << 7)) effects.push('anti-feedback');
  if (features & (1 << 6)) musicDsp.push('EQ động');
  if (features & (1 << 7)) musicDsp.push('DRC');

  return [
    `Nhạc Bluetooth: ${a2dpStates[bytes[3]] || 'đang kiểm tra'}`,
    `Đường tiếng: ${features & 1 ? 'sẵn sàng' : 'chưa sẵn sàng'}`,
    `Micro: ${microphones.length ? microphones.join(' và ') : 'tắt'}`,
    `Hiệu ứng: ${effects.length ? effects.join(', ') : 'tắt'}`,
  ].join(' · ');
}

function appendFriendlySystemStatus(message) {
  if (!message || message === lastFriendlySystemStatus) return;
  lastFriendlySystemStatus = message;
  appendRxLog(`Trạng thái hệ thống: ${message}`);
}

function createAudioSignalDiagnostics() {
  return {
    aux: { candidate: '', count: 0, reported: '' },
    mic: { candidate: '', count: 0, reported: '' },
  };
}

function resetAudioSignalDiagnostics() {
  audioSignalDiagnostics = createAudioSignalDiagnostics();
  lastAudioMeterOverload = '';
}

function audioMeterDbfs(rms) {
  if (!rms) return null;
  return 20 * Math.log10(rms / 32768);
}

function audioMeterLabel(rms) {
  if (rms < 80) return 'không có tín hiệu';
  if (rms < 600) return 'yếu';
  if (rms < 12000) return 'tốt';
  return 'lớn';
}

function formatAudioMeterChannel(name, rms, valid) {
  if (!valid) return `${name} chưa sẵn sàng`;
  const dbfs = audioMeterDbfs(rms);
  if (dbfs == null) return `${name} không có tín hiệu`;
  return `${name} ${dbfs.toFixed(1)} dBFS (${audioMeterLabel(rms)})`;
}

function handleAudioMeter(value, bytes) {
  if (bytes.length !== 20 || bytes[2] !== 1) return false;
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const flags = bytes[3];
  const auxValid = Boolean(flags & (1 << 0));
  const micValid = Boolean(flags & (1 << 1));
  const vocalLimiterActive = Boolean(flags & (1 << 2));
  const vocalFxNearLimit = Boolean(flags & (1 << 3));
  const vocalCompressorActive = Boolean(flags & (1 << 4));
  const rms = [
    view.getUint16(4, true),
    view.getUint16(6, true),
    view.getUint16(8, true),
    view.getUint16(10, true),
  ];
  const peaks = [
    view.getUint16(12, true),
    view.getUint16(14, true),
    view.getUint16(16, true),
    view.getUint16(18, true),
  ];

  appendRxLog([
    'Mức tín hiệu đầu vào:',
    formatAudioMeterChannel('AUX trái', rms[0], auxValid),
    formatAudioMeterChannel('AUX phải', rms[1], auxValid),
    formatAudioMeterChannel('Mic 1', rms[2], micValid),
    formatAudioMeterChannel('Mic 2', rms[3], micValid),
  ].join(' · '));

  const names = ['AUX trái', 'AUX phải', 'Mic 1', 'Mic 2'];
  const overloaded = names.filter((_, index) =>
    peaks[index] >= 32000 && (index < 2 ? auxValid : micValid));
  const micInputOverloaded = micValid && (peaks[2] >= 32000 || peaks[3] >= 32000);
  const warnings = [];
  if (overloaded.length) {
    warnings.push(`${overloaded.join(' và ')} đang nhận tín hiệu quá lớn; hãy giảm mức phát để tránh rè.`);
  }
  if (vocalLimiterActive && !micInputOverloaded) {
    warnings.push('Giọng hát đang vượt mức an toàn; hãy đưa micro xa miệng hoặc giảm âm lượng micro một chút.');
  }
  if (vocalFxNearLimit) {
    warnings.push('Hiệu ứng micro đang đặt quá mạnh; hãy giảm Echo hoặc Reverb để tiếng sạch hơn.');
  }
  if (vocalCompressorActive && !vocalLimiterActive && !micInputOverloaded) {
    warnings.push('Thiết bị đang tự cân bằng giọng hát lớn.');
  }
  const overloadKey = warnings.join('|');
  if (overloadKey && overloadKey !== lastAudioMeterOverload) {
    warnings.forEach((warning) => appendRxLog(warning));
  }
  lastAudioMeterOverload = overloadKey;
  return true;
}

function decodeAudioSignalStatus(bytes, features) {
  if (bytes.length !== 20 || (bytes[19] & 0xf0) !== 0xa0) return null;
  const levels = Array.from(bytes.slice(15, 19));
  if (levels.some((level) => level > 4)) return null;
  return {
    auxLeft: levels[0],
    auxRight: levels[1],
    mic1: levels[2],
    mic2: levels[3],
    auxValid: Boolean(bytes[19] & (1 << 0)),
    micValid: Boolean(bytes[19] & (1 << 1)),
    auxActive: Boolean(bytes[19] & (1 << 2)),
    mic1Enabled: Boolean(features & (1 << 1)),
    mic2Enabled: Boolean(features & (1 << 2)),
  };
}

function settleAudioSignalDiagnostic(groupName, code, message, recoveryMessage = '') {
  const state = audioSignalDiagnostics[groupName];
  if (!state || !code) return;
  if (state.candidate === code) {
    state.count += 1;
  } else {
    state.candidate = code;
    state.count = 1;
  }

  const confirmations = code === 'overload'
    ? 1
    : (code.startsWith('missing') ? AUDIO_SIGNAL_MISSING_CONFIRM_SAMPLES
      : AUDIO_SIGNAL_CONFIRM_SAMPLES);
  if (state.count < confirmations || state.reported === code) return;

  const previousWasWarning = state.reported && state.reported !== 'normal';
  state.reported = code;
  if (code === 'normal' && !previousWasWarning) return;
  appendRxLog(code === 'normal' && previousWasWarning && recoveryMessage
    ? recoveryMessage
    : message);
}

function classifyAuxSignal(signal) {
  const left = signal.auxLeft;
  const right = signal.auxRight;
  if (left === 4 || right === 4) {
    return {
      code: 'overload',
      message: 'Tín hiệu AUX quá lớn và có thể bị rè. Hãy giảm âm lượng trên thiết bị phát.',
    };
  }
  if (left === 0 && right === 0) {
    return {
      code: 'missing',
      message: 'Chưa phát hiện tín hiệu AUX. Nếu đang phát nhạc, hãy kiểm tra dây và âm lượng của thiết bị phát.',
    };
  }
  if (left === 0) {
    return {
      code: 'missing-left',
      message: 'AUX chỉ nhận được kênh phải. Hãy kiểm tra dây hoặc chân tín hiệu bên trái.',
    };
  }
  if (right === 0) {
    return {
      code: 'missing-right',
      message: 'AUX chỉ nhận được kênh trái. Hãy kiểm tra dây hoặc chân tín hiệu bên phải.',
    };
  }
  if (left === 1 || right === 1) {
    return {
      code: 'weak',
      message: 'Tín hiệu AUX đang yếu. Hãy tăng âm lượng trên thiết bị phát hoặc kiểm tra lại dây.',
    };
  }
  return {
    code: 'normal',
    message: 'Tín hiệu AUX đang được nhận bình thường.',
    recovery: 'Tín hiệu AUX đã trở lại bình thường.',
  };
}

function classifyMicSignal(signal) {
  const active = [];
  if (signal.mic1Enabled) active.push({ number: 1, level: signal.mic1 });
  if (signal.mic2Enabled) active.push({ number: 2, level: signal.mic2 });
  if (!active.length) return null;

  const overloaded = active.filter((mic) => mic.level === 4).map((mic) => mic.number);
  if (overloaded.length) {
    return {
      code: 'overload',
      message: `${overloaded.length > 1 ? 'Tín hiệu micro' : `Tín hiệu Micro ${overloaded[0]}`} quá lớn, có thể gây rè hoặc hú. Hãy giảm âm lượng trên bộ thu micro.`,
    };
  }

  const missing = active.filter((mic) => mic.level === 0).map((mic) => mic.number);
  if (missing.length === active.length) {
    return {
      code: 'missing',
      message: 'Chưa phát hiện tiếng micro. Khi kiểm tra, hãy nói vào micro; nếu vẫn im lặng, hãy kiểm tra nguồn và dây tín hiệu.',
    };
  }
  if (missing.length) {
    const receiving = active.filter((mic) => mic.level > 0).map((mic) => mic.number);
    return {
      code: `missing-${missing.join('-')}`,
      message: `Micro ${receiving.join(' và ')} đang có tín hiệu; chưa phát hiện tiếng từ Micro ${missing.join(' và ')}. Hãy kiểm tra khi đang nói thử.`,
    };
  }

  const weak = active.filter((mic) => mic.level === 1).map((mic) => mic.number);
  if (weak.length) {
    return {
      code: `weak-${weak.join('-')}`,
      message: `${weak.length > 1 ? 'Tín hiệu micro' : `Tín hiệu Micro ${weak[0]}`} đang yếu. Hãy kiểm tra âm lượng trên bộ thu micro.`,
    };
  }
  return {
    code: 'normal',
    message: 'Tín hiệu micro đang được nhận bình thường.',
    recovery: 'Tín hiệu micro đã trở lại bình thường.',
  };
}

function handleAudioSignalStatus(bytes, features) {
  const signal = decodeAudioSignalStatus(bytes, features);
  if (!signal) return;

  if (signal.auxValid && signal.auxActive) {
    const aux = classifyAuxSignal(signal);
    settleAudioSignalDiagnostic('aux', aux.code, aux.message, aux.recovery);
  } else {
    audioSignalDiagnostics.aux.candidate = '';
    audioSignalDiagnostics.aux.count = 0;
  }

  if (signal.micValid) {
    const mic = classifyMicSignal(signal);
    if (mic) settleAudioSignalDiagnostic('mic', mic.code, mic.message, mic.recovery);
  } else {
    audioSignalDiagnostics.mic.candidate = '';
    audioSignalDiagnostics.mic.count = 0;
  }
}

function setControlValueFromMcu(id, value) {
  const control = document.getElementById(id);
  if (!control) return;
  const min = Number(control.min);
  const max = Number(control.max);
  let next = Number(value);
  if (Number.isFinite(min)) next = Math.max(min, next);
  if (Number.isFinite(max)) next = Math.min(max, next);
  control.value = String(next);
  if (control._valueEl) control._valueEl.textContent = formatRangeValue(control);
}

function applyTopologyUi(mode) {
  const threeWay = Number(mode) === 1;
  const labels = threeWay
    ? { 'ch-l': 'Kênh 1', 'ch-r': 'Kênh 2', 'ch-sub': 'Kênh 3' }
    : { 'ch-l': 'Kênh Trái (L)', 'ch-r': 'Kênh Phải (R)', 'ch-sub': 'Kênh Sub' };

  currentTopologyMode = threeWay ? 1 : 0;
  Object.entries(labels).forEach(([panelId, label]) => {
    const tab = document.querySelector(`.tab[data-panel="${panelId}"]`);
    const heading = document.querySelector(`#${panelId} > h2`);
    if (tab) tab.textContent = label;
    if (heading) heading.textContent = label;
  });
  document.querySelectorAll('[data-output-index]').forEach((control) => {
    const host = control.closest('label');
    if (host) host.hidden = !threeWay;
  });
  syncTopbarPanelTitle(document.querySelector('.tab.active'));
  applyHardwareVolumeOwnership();
}

function setTopologyStatus(mode, message = '', commitUi = true) {
  const topology = document.getElementById('topology-mode');
  const status = document.getElementById('topology-status');
  const normalizedMode = Number(mode) === 1 ? 1 : 0;
  if (topology) topology.value = String(normalizedMode);
  if (commitUi) applyTopologyUi(normalizedMode);
  if (status) {
    status.textContent = message || (normalizedMode
      ? 'Đang dùng ba kênh đầu ra độc lập. Bấm Lưu để giữ sau khi tắt nguồn.'
      : 'Đang dùng hệ thống 2.1. Bấm Lưu để giữ sau khi tắt nguồn.');
  }
}

async function applyTopologySelection(control) {
  if (!control || pendingTopologyMode != null) return;
  const requestedMode = Number(control.value) === 1 ? 1 : 0;
  pendingTopologyMode = requestedMode;
  applyHardwareVolumeOwnership();
  setTopologyStatus(requestedMode, requestedMode
    ? 'Đang chuyển sang ba kênh đầu ra độc lập...'
    : 'Đang chuyển về hệ thống 2.1...', false);
  const sent = await sendTx(`topology-mode:${requestedMode}`);
  if (!sent) {
    pendingTopologyMode = null;
    setTopologyStatus(currentTopologyMode,
      'Không gửi được yêu cầu đổi kiểu đường tiếng.');
  }
}

function setUserModeBusy(busy) {
  const disabled = busy || !connected;
  if (userModeSelect) userModeSelect.disabled = busy;
  if (btnModeSave) btnModeSave.disabled = disabled;
  if (btnModeApply) btnModeApply.disabled = disabled;
}

function setUserModeStatus(message, state = '') {
  if (!userModeStatus) return;
  userModeStatus.textContent = message;
  userModeStatus.dataset.state = state;
}

function setStartupLevelStatus(message, state = '') {
  if (!startupLevelStatus) return;
  startupLevelStatus.textContent = ADC_VOLUME_MODE ? 'Dùng núm vật lý' : message;
  startupLevelStatus.dataset.state = ADC_VOLUME_MODE ? '' : state;
}

function setStartupLevelBusy(busy) {
  const unavailable = ADC_VOLUME_MODE;
  if (startupAuxLevel) startupAuxLevel.disabled = unavailable || busy;
  if (startupMicLevel) startupMicLevel.disabled = unavailable || busy;
  if (btnStartupLevelSave) btnStartupLevelSave.disabled = unavailable || busy || !connected;
  document.querySelector('.startup-level-card')?.classList.toggle('is-hardware-owned', unavailable);
}

function renderActiveUserMode() {
  if (userModeSelect && Number.isInteger(activeUserModeSlot)) {
    userModeSelect.value = String(activeUserModeSlot);
  }
}

function handleUserModeAck(command, status) {
  const pending = pendingUserMode;
  if (!pending || pending.command !== command) {
    console.debug('[MODE_ACK_IGNORED]', command);
    return;
  }
  if (modeAckTimer) clearTimeout(modeAckTimer);
  modeAckTimer = null;
  pendingUserMode = null;
  setUserModeBusy(false);

  const slot = pending?.slot;
  const modeNumber = Number.isInteger(slot) ? slot + 1 : '?';
  if (status !== 0) {
    const reason = status === 4 && command === DSP_CMD_MODE_APPLY
      ? 'mode chưa được lưu'
      : `mã lỗi ${status}`;
    setUserModeStatus(`Không thể ${command === DSP_CMD_MODE_SAVE ? 'lưu' : 'áp dụng'} Mode ${modeNumber}: ${reason}`, 'bad');
    setTxStatus(`mode lỗi ${status}`, 'bad');
    return;
  }

  if (command === DSP_CMD_MODE_SAVE) {
    setUserModeStatus(`Đã lưu cấu hình hiện tại vào Mode ${modeNumber}`, 'ok');
    setTxStatus(`đã lưu Mode ${modeNumber}`, 'ok');
    return;
  }

  activeUserModeSlot = slot;
  renderActiveUserMode();
  setUserModeStatus(`Đang dùng Mode ${modeNumber}`, 'ok');
  setTxStatus(`đã áp dụng Mode ${modeNumber}`, 'ok');
  syncAfterOutputEqBankChange('Đang cập nhật topology và EQ của Mode...')
    .catch(() => {});
}

function applyPowerStatus(value, bytes) {
  if (bytes.length !== 8 || bytes[2] !== 1) return false;
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const millivolts = view.getUint16(3, true);
  const raw = view.getUint16(5, true);
  const flags = bytes[7];
  if (powerVoltage) powerVoltage.textContent = `${(millivolts / 1000).toFixed(2)} V`;
  if (powerState) {
    const dropLatched = (flags & 2) !== 0;
    const ampEnabled = (flags & 1) !== 0;
    powerState.textContent = dropLatched
      ? 'Đã kích hoạt bảo vệ sụt áp'
      : (ampEnabled ? 'Nguồn ổn định' : 'Đầu ra công suất đang tắt');
    powerState.dataset.state = dropLatched ? 'bad' : (ampEnabled ? 'ok' : 'off');
  }
  console.debug('[POWER_STATUS]', { millivolts, raw, flags });
  return true;
}

function resetPowerStatus() {
  if (powerVoltage) powerVoltage.textContent = '--.-- V';
  if (powerState) {
    powerState.textContent = 'Chưa có dữ liệu';
    powerState.dataset.state = 'off';
  }
}

function setToggleFromMcu(toggle, enabled) {
  if (!toggle) return;
  toggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
}

function finishDspConfigSync(ok, message) {
  if (configSyncTimer) {
    clearTimeout(configSyncTimer);
    configSyncTimer = null;
  }
  if (configSyncOverallTimer) {
    clearTimeout(configSyncOverallTimer);
    configSyncOverallTimer = null;
  }
  const resolve = configSyncResolve;
  configSyncResolve = null;
  document.body.classList.remove('ble-config-syncing');
  if (message) appendRxLog(message);
  traceBlePhase(ok ? 'CONFIG_SYNC_DONE' : 'CONFIG_SYNC_FAIL', `ok=${ok ? 1 : 0}`);
  if (resolve) resolve(ok);
}

function armConfigSyncInactivityTimer() {
  if (!configSyncResolve) return;
  if (configSyncTimer) clearTimeout(configSyncTimer);
  configSyncTimer = setTimeout(() => {
    finishDspConfigSync(false, 'Thiết bị phản hồi chưa đầy đủ, đang thử lại');
  }, CONFIG_SYNC_INACTIVITY_MS);
}

function touchConfigSyncProgress() {
  armConfigSyncInactivityTimer();
}

function getConfigItemKey(bytes) {
  if (bytes.length < 3) return '';
  const command = bytes[2];
  if (command === 0x01 && bytes.length === 5) return `volume:${bytes[3]}`;
  if (command === 0x02 && bytes.length === 13) return `eq:${bytes[3]}:${bytes[4]}`;
  if ((command === 0x03 || command === 0x04) && bytes.length === 6) {
    return `effect:${command}:${bytes[3]}`;
  }
  if ([0x05, 0x06, 0x07, DSP_CMD_LEGACY_SUB_PHASE, DSP_CMD_SET_OUTPUT_SOURCE, DSP_CMD_SET_BT_NAME,
    DSP_CMD_SET_BLE_NAME, DSP_CMD_SET_KC_MODE, DSP_CMD_SET_STARTUP_LEVELS].includes(command)) {
    return `single:${command}`;
  }
  return '';
}

function renderMcuConfigOnInterface() {
  ['l', 'r', 'sub', 'mic1', 'mic2'].forEach((side) => {
    syncBandChipUI(side);
    renderPreampRows(side);
    renderEqLine(side);
  });
  syncDynamicEqThresholdLimits();
  updateDrcCurve();
  document.querySelectorAll('input[type="range"]').forEach((control) => {
    if (control._valueEl) control._valueEl.textContent = formatRangeValue(control);
  });
}

function applyMcuConfigItem(value, bytes) {
  if (bytes.length < 3) return false;
  const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
  const command = bytes[2];

  if ((command === DSP_CMD_SET_BT_NAME || command === DSP_CMD_SET_BLE_NAME)
      && bytes.length >= 4) {
    const name = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(3));
    const input = command === DSP_CMD_SET_BT_NAME ? btNameInput : bleNameInput;
    if (input) input.value = name;
    if (command === DSP_CMD_SET_BT_NAME && chipDevice) chipDevice.textContent = name;
    return true;
  }

  if (command === 0x01 && bytes.length === 5) {
    const volumeIds = ['l-gain', 'r-gain', 'sub-gain', 'mic-output-gain'];
    if (volumeIds[bytes[3]]) setControlValueFromMcu(volumeIds[bytes[3]], bytes[4]);
    return true;
  }

  if (command === DSP_CMD_SET_OUTPUT_SOURCE && bytes.length === 6) {
    [0, 1, 2].forEach((output) => {
      const control = document.getElementById(`output-source-${output + 1}`);
      if (control) control.value = String(Math.min(2, bytes[3 + output]));
    });
    return true;
  }

  // Firmware cũ gửi phase tại vị trí snapshot này. Chỉ tính mục để hoàn tất
  // đồng bộ; giao diện mới không hiển thị hoặc gửi lại tính năng phase.
  if (command === DSP_CMD_LEGACY_SUB_PHASE && bytes.length === 4) return true;

  if (command === DSP_CMD_SET_KC_MODE && bytes.length === 4) {
    if (kcModeSelect) kcModeSelect.value = String(Math.min(2, bytes[3]));
    return true;
  }

  if (command === DSP_CMD_SET_STARTUP_LEVELS && bytes.length === 5) {
    const auxLevel = Math.min(7, bytes[3]);
    const micLevel = Math.min(7, bytes[4]);
    if (startupAuxLevel) startupAuxLevel.value = String(auxLevel);
    if (startupMicLevel) startupMicLevel.value = String(micLevel);
    setStartupLevelStatus('Đã đồng bộ', 'ok');
    return true;
  }

  if (command === 0x02 && bytes.length === 13) {
    const sides = ['l', 'r', 'sub', 'mic1', 'mic2'];
    const types = ['PK', 'LS', 'HS', 'LP', 'HP', 'BP', 'NOTCH', 'LP', 'HP'];
    const side = sides[bytes[3]];
    const band = side ? getPreampBands(side)[bytes[4]] : null;
    if (band) {
      band.active = bytes[5] !== 0;
      band.type = types[bytes[6]] || 'PK';
      band.fc = view.getUint16(7, true);
      band.gain = view.getInt16(9, true) / 256;
      band.q = view.getUint16(11, true) / 1024;
    }
    return true;
  }

  if ((command === 0x03 || command === 0x04) && bytes.length === 6) {
    const effectIds = command === 0x03
      ? ['echo-level', 'echo-delay', 'echo-repeat', 'echo-mix']
      : ['rv-level', 'rv-pre-delay', 'rv-decay', 'rv-mix', 'rv-room', 'rv-damping'];
    const id = effectIds[bytes[3]];
    let effectValue = view.getUint16(4, true);
    if (id) setControlValueFromMcu(id, effectValue);
    return true;
  }

  if (command === 0x05 && bytes.length === 6) {
    setToggleFromMcu(micAfbToggle, bytes[3] !== 0);
    setControlValueFromMcu('mic-afb-freq', view.getInt16(4, true) / 100);
    return true;
  }

  if (command === 0x06 && bytes.length === 19) {
    setToggleFromMcu(dynEqToggle, bytes[3] !== 0);
    setControlValueFromMcu('dyn-low-freq', view.getUint16(4, true));
    setControlValueFromMcu('dyn-high-freq', view.getUint16(6, true));
    setControlValueFromMcu('dyn-low-bass', view.getInt8(8) / 2);
    setControlValueFromMcu('dyn-low-treble', view.getInt8(9) / 2);
    setControlValueFromMcu('dyn-high-bass', view.getInt8(10) / 2);
    setControlValueFromMcu('dyn-high-treble', view.getInt8(11) / 2);
    setControlValueFromMcu('dyn-th-low', view.getInt8(12));
    setControlValueFromMcu('dyn-th-normal', view.getInt8(13));
    setControlValueFromMcu('dyn-th-high', view.getInt8(14));
    setControlValueFromMcu('dyn-attack', view.getUint16(15, true));
    setControlValueFromMcu('dyn-release', view.getUint16(17, true));
    return true;
  }

  if (command === 0x07 && bytes.length === 11) {
    setToggleFromMcu(drcToggle, bytes[3] !== 0);
    setControlValueFromMcu('drc-pregain', view.getInt8(4));
    setControlValueFromMcu('drc-threshold', view.getInt8(5));
    setControlValueFromMcu('drc-ratio', bytes[6]);
    setControlValueFromMcu('drc-attack', view.getUint16(7, true));
    setControlValueFromMcu('drc-release', view.getUint16(9, true));
    return true;
  }

  return false;
}

function handleBleRxNotification(event) {
  const value = event?.target?.value;
  if (value?.byteLength >= 2) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_READY && bytes.length >= 3) {
      finishFirmwareReadyWait(true);
      traceBlePhase('MCU_READY', `protocol=${bytes[2]}`);
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_CAPABILITIES
        && bytes.length >= 15) {
      invalidateTxDedupe();
      firmwareCapabilities = bytes[3] | (bytes[4] << 8);
      setControlValueFromMcu('l-gain', bytes[5]);
      setControlValueFromMcu('r-gain', bytes[6]);
      setControlValueFromMcu('sub-gain', bytes[7]);
      setControlValueFromMcu('mic-output-gain', bytes[8]);
      setControlValueFromMcu('mic1-gain', bytes[9]);
      setControlValueFromMcu('mic2-gain', bytes[10]);
      setControlValueFromMcu('oled-music-master', bytes[11]);
      setTopologyStatus(bytes[14]);
      if (bytes.length >= 18) {
        [0, 1, 2].forEach((output) => {
          const control = document.getElementById(`output-source-${output + 1}`);
          if (control) control.value = String(Math.min(2, bytes[15 + output]));
        });
      }
      applyHardwareVolumeOwnership();
      finishCapabilityWait(true);
      traceBlePhase('CAPABILITIES',
        `flags=0x${firmwareCapabilities.toString(16)} musicMaster=${bytes[11]} topology=${bytes[14]}`);
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === 0x80 && bytes.length >= 4) {
      const ok = bytes[3] === 0;
      const command = bytes[2];
      if (!ok) invalidateTxDedupe();
      if (command === DSP_CMD_SAVE_CONFIG) {
        if (saveAckTimer) clearTimeout(saveAckTimer);
        saveAckTimer = null;
        if (btnSave) btnSave.disabled = false;
        setTxStatus(ok ? 'đã lưu MCU' : `lưu lỗi ${bytes[3]}`, ok ? 'ok' : 'bad');
      } else if (command === DSP_CMD_RESET_DEFAULTS) {
        if (resetAckTimer) clearTimeout(resetAckTimer);
        resetAckTimer = null;
        if (btnResetDefaults) btnResetDefaults.disabled = false;
        setTxStatus(ok ? 'đã khôi phục mặc định' : `reset lỗi ${bytes[3]}`, ok ? 'ok' : 'bad');
        // Sau ACK, nhận lại toàn bộ cấu hình để mọi slider, EQ, effect và
        // toggle trên giao diện phản ánh đúng giá trị MCU vừa đặt.
        if (ok) {
          // Một số trạng thái giao diện (preset chọn, chế độ SUB) không nằm
          // trong gói snapshot cấu hình; đưa chúng về mặc định ngay lập tức.
          if (eqPresetSel) eqPresetSel.value = 'eq1';
          resetEqChartsToFirmwareDefaults();
          syncSubModeUI('mono');
          [1, 2, 3].forEach((channel, output) => {
            const control = document.getElementById(`output-source-${channel}`);
            if (control) control.value = String([1, 2, 0][output]);
          });
          if (kcModeSelect) kcModeSelect.value = '0';
          activeUserModeSlot = null;
          renderActiveUserMode();
          setUserModeStatus('Chưa chọn mode');
          // Âm lượng L/R/Sub lấy từ snapshot MCU gửi ngay sau ACK; không tự
          // đặt trước ở đây để giao diện không hiển thị giá trị chưa xác nhận.
          appendRxLog('Đã khôi phục mặc định; đang cập nhật lại giao diện');
          // Firmware tự gửi một snapshot đầy đủ ngay sau ACK reset. Bắt đầu
          // chờ ngay để không bỏ lỡ CONFIG_BEGIN và không tạo snapshot thứ hai.
          syncAfterResetDefaults().catch(() => {});
        }
      } else if (command === DSP_CMD_MODE_SAVE || command === DSP_CMD_MODE_APPLY) {
        handleUserModeAck(command, bytes[3]);
      } else if (command === DSP_CMD_SET_STARTUP_LEVELS) {
        if (startupLevelAckTimer) clearTimeout(startupLevelAckTimer);
        startupLevelAckTimer = null;
        startupLevelSaving = false;
        setStartupLevelBusy(false);
        setStartupLevelStatus(ok ? 'Đã lưu' : 'Không lưu được', ok ? 'ok' : 'bad');
        setTxStatus(ok ? 'đã lưu mức khởi động' : `lưu mức khởi động lỗi ${bytes[3]}`,
          ok ? 'ok' : 'bad');
        appendRxLog(ok ? 'Đã lưu mức âm lượng khởi động' : 'Không lưu được mức âm lượng khởi động');
      } else if (command === DSP_CMD_GET_CAPABILITIES) {
        if (!ok) finishCapabilityWait(false);
      } else if (command === DSP_CMD_SET_TOPOLOGY) {
        const requestedMode = pendingTopologyMode;
        pendingTopologyMode = null;
        if (ok) {
          const confirmedMode = requestedMode == null
            ? currentTopologyMode : requestedMode;
          setTopologyStatus(confirmedMode,
            confirmedMode === 1
              ? 'Đã chuyển sang ba kênh đầu ra độc lập. Bấm Lưu để giữ sau khi tắt nguồn.'
              : 'Đã chuyển về hệ thống 2.1. Bấm Lưu để giữ sau khi tắt nguồn.');
          setTxStatus('đã đổi kiểu đường tiếng', 'ok');
          syncAfterOutputEqBankChange('Đang tải bank EQ của chế độ mới...')
            .catch(() => {});
        } else {
          setTxStatus(`đổi kiểu đường tiếng lỗi ${bytes[3]}`, 'bad');
          setTopologyStatus(currentTopologyMode,
            'Không đổi được kiểu đường tiếng; đang đọc lại trạng thái thiết bị.');
          requestFirmwareCapabilities().catch(() => {});
        }
      } else if (command === DSP_CMD_SET_OUTPUT_SOURCE) {
        setTxStatus(ok ? 'đã đổi nguồn tín hiệu' : `đổi nguồn tín hiệu lỗi ${bytes[3]}`,
          ok ? 'ok' : 'bad');
        requestFirmwareCapabilities().catch(() => {});
      } else {
        setTxStatus(ok ? 'đã xác nhận' : `xác nhận lỗi ${bytes[3]}`, ok ? 'ok' : 'bad');
        if (!ok && VALUE_SET_COMMANDS.has(command)) scheduleResyncAfterReject();
      }
      if (command === DSP_CMD_GET_CONFIG && !ok) {
        finishDspConfigSync(false, `MCU từ chối đọc cấu hình, mã lỗi=${bytes[3]}`);
      }
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === 0x81) {
      const status = decodeBleStatus(value, bytes);
      appendFriendlySystemStatus(status);
      handleAudioSignalStatus(bytes, bytes[8]);
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_CONFIG_BEGIN && bytes.length === 8) {
      const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
      configSyncExpectedItems = bytes[3];
      configSyncReceivedItems = 0;
      configSyncRevision = view.getUint32(4, true);
      configSyncItemKeys = new Set();
      invalidateTxDedupe();
      touchConfigSyncProgress();
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_CONFIG_ITEM) {
      invalidateTxDedupe();
      const itemKey = getConfigItemKey(bytes);
      if (applyMcuConfigItem(value, bytes) && itemKey && !configSyncItemKeys.has(itemKey)) {
        configSyncItemKeys.add(itemKey);
        configSyncReceivedItems = configSyncItemKeys.size;
      }
      touchConfigSyncProgress();
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_CONFIG_END && bytes.length === 7) {
      const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
      const status = bytes[2];
      const revision = view.getUint32(3, true);
      const complete = status === 0
        && configSyncExpectedItems === CONFIG_SYNC_REQUIRED_ITEMS
        && configSyncItemKeys.size === CONFIG_SYNC_REQUIRED_ITEMS
        && revision === configSyncRevision;
      touchConfigSyncProgress();
      if (complete) renderMcuConfigOnInterface();
      setTxStatus(complete ? 'đồng bộ MCU' : 'đồng bộ chưa đầy đủ', complete ? 'ok' : 'bad');
      finishDspConfigSync(complete, complete
        ? 'Đã đồng bộ thông số với thiết bị'
        : `Dữ liệu đồng bộ chưa đầy đủ (${configSyncReceivedItems}/${configSyncExpectedItems})`);
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_POWER_STATUS) {
      applyPowerStatus(value, bytes);
      return;
    }
    if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_AUDIO_METER) {
      handleAudioMeter(value, bytes);
      return;
    }
  }
  const payload = decodeRxValue(value);
  console.debug('[BLE_RX_UNHANDLED]', payload || '(empty)');
}

function detachBleRxNotifications() {
  if (!bleRxCharacteristic) return;
  try {
    bleRxCharacteristic.removeEventListener('characteristicvaluechanged', handleBleRxNotification);
    bleRxCharacteristic.stopNotifications().catch(() => {});
  } catch (_) {
    // no-op
  }
  bleRxCharacteristic = null;
}

function detachBleTxCharacteristic() {
  bleTxCharacteristic = null;
}

async function getBlePrimaryService(uuid) {
  const key = String(uuid).toLowerCase();
  if (bleServiceCache.has(key)) return bleServiceCache.get(key);
  if (!bleServer) throw new Error('BLE server unavailable');
  const service = await bleServer.getPrimaryService(uuid);
  bleServiceCache.set(key, service);
  return service;
}

async function bindBleProductChannel() {
  if (!bleServer) throw new Error('BLE server unavailable');

  const previousRx = bleRxCharacteristic;
  bleRxCharacteristic = null;
  bleTxCharacteristic = null;
  if (previousRx) {
    previousRx.removeEventListener('characteristicvaluechanged', handleBleRxNotification);
    try { await previousRx.stopNotifications(); } catch (_) { /* already stopped */ }
  }

  const profiles = [
    {
      service: '0000ff00-0000-1000-8000-00805f9b34fb',
      tx: '0000ff01-0000-1000-8000-00805f9b34fb',
      rx: '0000ff02-0000-1000-8000-00805f9b34fb',
    },
    {
      service: '0000ab00-0000-1000-8000-00805f9b34fb',
      tx: '0000ab01-0000-1000-8000-00805f9b34fb',
      rx: '0000ab02-0000-1000-8000-00805f9b34fb',
    },
  ];
  let lastError = null;

  for (const profile of profiles) {
    let rx = null;
    try {
      const service = await getBlePrimaryService(profile.service);
      const [tx, rxCandidate] = await Promise.all([
        service.getCharacteristic(profile.tx),
        service.getCharacteristic(profile.rx),
      ]);
      rx = rxCandidate;
      rx.addEventListener('characteristicvaluechanged', handleBleRxNotification);
      await rx.startNotifications();
      bleTxCharacteristic = tx;
      bleRxCharacteristic = rx;
      traceBlePhase('DATA_CHANNEL_READY', `service=${profile.service.slice(4, 8)}`);
      return true;
    } catch (error) {
      lastError = error;
      traceBlePhase('DATA_CHANNEL_FAIL',
        `service=${profile.service.slice(4, 8)} name=${error?.name || 'Error'}`);
      if (rx) {
        rx.removeEventListener('characteristicvaluechanged', handleBleRxNotification);
        try { await rx.stopNotifications(); } catch (_) { /* already stopped */ }
      }
    }
  }
  throw lastError || new Error('Không tìm thấy kênh điều khiển của thiết bị');
}

function buildEqPacket(side, bandId) {
  const targetMap = { l: 0, r: 1, sub: 2, mic1: 3, mic2: 4 };
  const typeMap = { PK: 0, LS: 1, HS: 2, LP: 3, HP: 4, BP: 5, NOTCH: 6 };
  const band = getPreampBands(side)[bandId];
  if (!band || targetMap[side] == null || typeMap[band.type] == null) return null;
  const packet = new Uint8Array(12);
  const view = new DataView(packet.buffer);
  packet[0] = 0xa5;
  packet[1] = 0x02;
  packet[2] = targetMap[side];
  packet[3] = bandId;
  packet[4] = band.active ? 1 : 0;
  packet[5] = typeMap[band.type];
  view.setUint16(6, Math.max(20, Math.min(20000, Math.round(band.fc))), true);
  view.setInt16(8, Math.round(Math.max(-18, Math.min(18, band.gain)) * 256), true);
  view.setUint16(10, Math.round(Math.max(0.1, Math.min(10, band.q)) * 1024), true);
  return packet;
}

function buildEffectPacket(tag) {
  const specs = {
    'echo-level':     { command: 0x03, param: 0, scale: 1, min: 0, max: 100 },
    'echo-delay':     { command: 0x03, param: 1, scale: 1, min: 1, max: 300 },
    'echo-repeat':    { command: 0x03, param: 2, scale: 1, min: 0, max: 100 },
    'echo-mix':       { command: 0x03, param: 3, scale: 1, min: 0, max: 100 },
    'rv-level':       { command: 0x04, param: 0, scale: 1, min: 0, max: 100 },
    'rv-pre-delay':   { command: 0x04, param: 1, scale: 1, min: 0, max: 100 },
    'rv-decay':       { command: 0x04, param: 2, scale: 1, min: 0, max: 100 },
    'rv-mix':         { command: 0x04, param: 3, scale: 1, min: 0, max: 100 },
    'rv-room':        { command: 0x04, param: 4, scale: 1, min: 0, max: 100 },
    'rv-damping':     { command: 0x04, param: 5, scale: 1, min: 0, max: 100 },
  };
  const match = tag.match(/^([^:]+):(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const spec = specs[match[1]];
  const input = Number(match[2]);
  if (!spec || !Number.isFinite(input)) return null;

  let value = Math.max(spec.min, Math.min(spec.max, Math.round(input * spec.scale)));
  // Firmware minimum decay is 0.1 s (protocol value 1); UI still exposes
  // the intuitive relative range 0–100% and maps 0% to that safe minimum.
  if (match[1] === 'rv-decay' && value < 1) value = 1;
  const packet = new Uint8Array(5);
  packet[0] = 0xa5;
  packet[1] = spec.command;
  packet[2] = spec.param;
  new DataView(packet.buffer).setUint16(3, value, true);
  return packet;
}

function readControlNumber(id, min, max, fallback) {
  const control = document.getElementById(id);
  let value = Number(control?.value);
  if (!Number.isFinite(value)) value = fallback;
  value = Math.max(min, Math.min(max, value));
  if (control) control.value = String(value);
  return value;
}

function isToggleOn(toggle) {
  return toggle?.getAttribute('aria-pressed') === 'true';
}

function buildAntiFeedbackPacket() {
  const shiftCentiHz = Math.round(readControlNumber('mic-afb-freq', 0, 10, 5) * 100);
  const packet = new Uint8Array(5);
  packet[0] = 0xa5;
  packet[1] = 0x05;
  packet[2] = isToggleOn(micAfbToggle) ? 1 : 0;
  new DataView(packet.buffer).setInt16(3, shiftCentiHz, true);
  return packet;
}

function buildDynamicEqPacket() {
  syncDynamicEqThresholdLimits();
  const lowFreq = Math.round(readControlNumber('dyn-low-freq', 50, 500, 100));
  const highFreq = Math.round(readControlNumber('dyn-high-freq', 2000, 12000, 8000));
  const lowBassX2 = Math.round(readControlNumber('dyn-low-bass', -18, 18, 3) * 2);
  const lowTrebleX2 = Math.round(readControlNumber('dyn-low-treble', -18, 18, 2) * 2);
  const highBassX2 = Math.round(readControlNumber('dyn-high-bass', -18, 18, -1) * 2);
  const highTrebleX2 = Math.round(readControlNumber('dyn-high-treble', -18, 18, -2) * 2);
  const thresholdLow = Math.round(readControlNumber('dyn-th-low', -90, 0, -45));
  const thresholdNormal = Math.round(readControlNumber('dyn-th-normal', -90, 0, -24));
  const thresholdHigh = Math.round(readControlNumber('dyn-th-high', -90, 0, -8));
  const attackMs = Math.round(readControlNumber('dyn-attack', 1, 500, 80));
  const releaseMs = Math.round(readControlNumber('dyn-release', 10, 2000, 500));

  if (lowFreq >= highFreq || thresholdLow > thresholdNormal ||
      thresholdNormal > thresholdHigh || thresholdLow >= thresholdHigh) {
    lastPacketError = 'Dynamic EQ cần Low threshold ≤ Normal threshold ≤ High threshold';
    return null;
  }

  const packet = new Uint8Array(18);
  const view = new DataView(packet.buffer);
  packet[0] = 0xa5;
  packet[1] = 0x06;
  packet[2] = isToggleOn(dynEqToggle) ? 1 : 0;
  view.setUint16(3, lowFreq, true);
  view.setUint16(5, highFreq, true);
  packet[7] = lowBassX2 & 0xff;
  packet[8] = lowTrebleX2 & 0xff;
  packet[9] = highBassX2 & 0xff;
  packet[10] = highTrebleX2 & 0xff;
  packet[11] = thresholdLow & 0xff;
  packet[12] = thresholdNormal & 0xff;
  packet[13] = thresholdHigh & 0xff;
  view.setUint16(14, attackMs, true);
  view.setUint16(16, releaseMs, true);
  return packet;
}

function buildDrcPacket() {
  const pregainDb = Math.round(readControlNumber('drc-pregain', -12, 12, 0));
  const thresholdDb = Math.round(readControlNumber('drc-threshold', -90, 0, -6));
  const ratio = Math.round(readControlNumber('drc-ratio', 1, 20, 4));
  const attackMs = Math.round(readControlNumber('drc-attack', 1, 500, 10));
  const releaseMs = Math.round(readControlNumber('drc-release', 10, 2000, 250));
  const packet = new Uint8Array(10);
  const view = new DataView(packet.buffer);
  packet[0] = 0xa5;
  packet[1] = 0x07;
  packet[2] = isToggleOn(drcToggle) ? 1 : 0;
  packet[3] = pregainDb & 0xff;
  packet[4] = thresholdDb & 0xff;
  packet[5] = ratio;
  view.setUint16(6, attackMs, true);
  view.setUint16(8, releaseMs, true);
  return packet;
}

function buildBlePacket(tag) {
  lastPacketError = '';
  if (tag === 'save') return Uint8Array.of(0xa5, DSP_CMD_SAVE_CONFIG);
  if (tag === 'config-get') return Uint8Array.of(0xa5, DSP_CMD_GET_CONFIG);
  if (tag === 'capabilities-get') return Uint8Array.of(0xa5, DSP_CMD_GET_CAPABILITIES);
  const topologyMatch = tag.match(/^topology-mode:([01])$/);
  if (topologyMatch) return Uint8Array.of(0xa5, DSP_CMD_SET_TOPOLOGY,
    Number(topologyMatch[1]));
  const outputSourceMatch = tag.match(/^output-source:([0-2]):([0-2])$/);
  if (outputSourceMatch) {
    return Uint8Array.of(0xa5, DSP_CMD_SET_OUTPUT_SOURCE,
      Number(outputSourceMatch[1]), Number(outputSourceMatch[2]));
  }
  if (tag === 'reset-defaults') return Uint8Array.of(0xa5, DSP_CMD_RESET_DEFAULTS);
  const startupLevelsMatch = tag.match(/^startup-levels_([0-7])_([0-7])$/);
  if (startupLevelsMatch) {
    return Uint8Array.of(0xa5, DSP_CMD_SET_STARTUP_LEVELS,
      Number(startupLevelsMatch[1]), Number(startupLevelsMatch[2]));
  }
  const userModeMatch = tag.match(/^mode-(save|apply)_([0-4])$/);
  if (userModeMatch) {
    return Uint8Array.of(0xa5,
      userModeMatch[1] === 'save' ? DSP_CMD_MODE_SAVE : DSP_CMD_MODE_APPLY,
      Number(userModeMatch[2]));
  }
  const kcModeMatch = tag.match(/^kc-mode_([0-2])$/);
  if (kcModeMatch) {
    return Uint8Array.of(0xa5, DSP_CMD_SET_KC_MODE, Number(kcModeMatch[1]));
  }
  const nameCommand = tag.startsWith('bt_name_') ? DSP_CMD_SET_BT_NAME
    : (tag.startsWith('ble_name_') ? DSP_CMD_SET_BLE_NAME : null);
  if (nameCommand != null) {
    const prefix = nameCommand === DSP_CMD_SET_BT_NAME ? 'bt_name_' : 'ble_name_';
    if (nameCommand === DSP_CMD_SET_BLE_NAME) {
      lastPacketError = 'Tên BLE là thương hiệu cố định, không thể thay đổi';
      return null;
    }
    const name = tag.slice(prefix.length).trim();
    if (!name) {
      lastPacketError = 'Tên Bluetooth không được để trống';
      return null;
    }
    const nameBytes = new TextEncoder().encode(name);
    if (nameBytes.length > DSP_DEVICE_NAME_MAX_BYTES) {
      lastPacketError = `Tên Bluetooth tối đa ${DSP_DEVICE_NAME_MAX_BYTES} byte UTF-8`;
      return null;
    }
    // Reject control characters; UTF-8 Vietnamese/emoji remains valid.
    if ([...name].some((character) => {
      const code = character.codePointAt(0);
      return code < 0x20 || code === 0x7f;
    })) {
      lastPacketError = 'Tên Bluetooth không được chứa ký tự điều khiển';
      return null;
    }
    return Uint8Array.from([0xa5, nameCommand, ...nameBytes]);
  }
  const volumeTargets = {
    'l-gain': 0, 'r-gain': 1, 'sub-gain': 2, 'mic-output-gain': 3,
    'mic1-gain': 4, 'mic2-gain': 5,
  };
  const volumeMatch = tag.match(/^([^:]+):(\d+(?:\.\d+)?)$/);
  if (volumeMatch && volumeTargets[volumeMatch[1]] != null) {
    return Uint8Array.of(0xa5, 0x01, volumeTargets[volumeMatch[1]], Math.max(0, Math.min(100, Math.round(Number(volumeMatch[2])))));
  }

  const eqMatch = tag.match(/^(?:band|drag)_(?:(r|sub|mic1|mic2)_)?F(\d+)_/);
  if (eqMatch) {
    return buildEqPacket(eqMatch[1] || 'l', Number(eqMatch[2]));
  }
  if (tag === 'afb-sync' || tag.startsWith('mic_afb_') || tag.startsWith('mic-afb-freq:')) {
    return buildAntiFeedbackPacket();
  }
  if (tag === 'dyn-sync' || tag.startsWith('dyn-')) {
    return buildDynamicEqPacket();
  }
  if (tag === 'drc-sync' || tag.startsWith('drc-')) {
    return buildDrcPacket();
  }
  return buildEffectPacket(tag);
}

function syncDynamicEqThresholdLimits(changedControl = null) {
  const lowControl = document.getElementById('dyn-th-low');
  const normalControl = document.getElementById('dyn-th-normal');
  const highControl = document.getElementById('dyn-th-high');
  if (!lowControl || !normalControl || !highControl) return;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let low = clamp(Number(lowControl.value), -90, 0);
  let normal = clamp(Number(normalControl.value), -90, 0);
  let high = clamp(Number(highControl.value), -90, 0);

  if (changedControl === lowControl) {
    low = Math.min(low, -1);
    if (normal < low) normal = low;
    if (high <= low) high = Math.min(0, low + 1);
  } else if (changedControl === highControl) {
    high = Math.max(high, -89);
    if (normal > high) normal = high;
    if (low >= high) low = Math.max(-90, high - 1);
  } else if (changedControl === normalControl) {
    normal = clamp(normal, low, high);
  } else {
    if (low >= high) high = Math.min(0, low + 1);
    if (low >= high) low = Math.max(-90, high - 1);
    normal = clamp(normal, low, high);
  }

  lowControl.value = String(low);
  normalControl.value = String(normal);
  highControl.value = String(high);
  lowControl.max = String(Math.min(normal, high - 1));
  normalControl.min = String(low);
  normalControl.max = String(high);
  highControl.min = String(Math.max(normal, low + 1));

  [lowControl, normalControl, highControl].forEach((control) => {
    if (control._valueEl) control._valueEl.textContent = formatRangeValue(control);
  });
  refreshControlHints();
}

function prepareDspConfigSync(message = '') {
  if (configSyncResolve) finishDspConfigSync(false, 'Đang bắt đầu lại quá trình đồng bộ');
  configSyncExpectedItems = 0;
  configSyncReceivedItems = 0;
  configSyncRevision = 0;
  configSyncItemKeys = new Set();
  if (message) appendRxLog(message);
  document.body.classList.add('ble-config-syncing');

  const completion = new Promise((resolve) => {
    configSyncResolve = resolve;
    armConfigSyncInactivityTimer();
    configSyncOverallTimer = setTimeout(() => {
      finishDspConfigSync(false, 'Thiết bị mất quá nhiều thời gian để gửi dữ liệu');
    }, CONFIG_SYNC_OVERALL_MS);
  });
  return completion;
}

async function requestDspConfigFromChip() {
  for (let attempt = 1; attempt <= CONFIG_SYNC_MAX_ATTEMPTS; attempt += 1) {
    const completion = prepareDspConfigSync(attempt === 1
      ? 'Đang tải thông số thiết bị...'
      : 'Đang thử tải lại thông số thiết bị...');
    const sent = await sendTx('config-get');
    if (!sent) {
      finishDspConfigSync(false, 'Chưa gửi được yêu cầu đọc thông số');
    }
    const synced = await completion;
    if (synced) return true;
    if (!bleDevice?.gatt?.connected || !bleRxCharacteristic || !bleTxCharacteristic) return false;
    if (attempt < CONFIG_SYNC_MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    }
  }
  return false;
}

async function syncAfterOutputEqBankChange(message) {
  /* Firmware queues one complete snapshot after the ACK. Arm the receiver
   * immediately so the first CONFIG_BEGIN cannot be missed. */
  let synced = await prepareDspConfigSync(message);
  if (!synced) {
    appendRxLog('Đang yêu cầu gửi lại bank EQ từ thiết bị');
    synced = await requestDspConfigFromChip();
  }
  if (!synced) {
    appendRxLog('Không cập nhật được bank EQ của chế độ mới');
    return false;
  }
  await requestFirmwareCapabilities();
  renderMcuConfigOnInterface();
  return true;
}

async function syncAfterResetDefaults() {
  // Lệnh reset hiện tại tự xếp lịch snapshot sau ACK. Chỉ gửi CONFIG_GET nếu
  // snapshot tự động bị thiếu hoặc không tới, tránh hai luồng 67 gói chồng nhau.
  let synced = await prepareDspConfigSync();
  if (!synced) {
    appendRxLog('Đang thử tải lại thông số sau khi khôi phục');
    synced = await requestDspConfigFromChip();
    if (!synced) {
      appendRxLog('Không cập nhật được giao diện sau khi khôi phục');
      return;
    }
  }
  // Bản OLED/EC11: mức nhạc an toàn sau reset là 40% cho CẢ BA kênh. Firmware
  // -132 trở đi tự reset về 40% nên không phải gửi gì; firmware cũ (75%) thì
  // chỉ bù những kênh còn lệch. Bản 3 pot bỏ qua vì mức do biến trở quyết định.
  if (!ADC_VOLUME_MODE) {
    const corrected = [];
    for (const id of ['l-gain', 'r-gain', 'sub-gain']) {
      const current = Number(document.getElementById(id)?.value);
      if (current !== RESET_MUSIC_LEVEL_PERCENT && await sendTx(`${id}:${RESET_MUSIC_LEVEL_PERCENT}`)) {
        setControlValueFromMcu(id, RESET_MUSIC_LEVEL_PERCENT);
        corrected.push(id);
      }
    }
    appendRxLog(corrected.length
      ? `Âm lượng nhạc sau RESET được đặt an toàn ở ${RESET_MUSIC_LEVEL_PERCENT}% cho cả 3 kênh`
      : `Âm lượng nhạc sau RESET: ${RESET_MUSIC_LEVEL_PERCENT}% cho cả 3 kênh`);
  }
  await requestFirmwareCapabilities();
  renderMcuConfigOnInterface();
}

/* Gói trùng chỉ được bỏ qua khi MCU chắc chắn vẫn giữ đúng giá trị đó. Khi MCU
 * tự báo trạng thái (snapshot/capabilities sau khi chỉnh bằng núm/EC11/OLED,
 * Reset, Mode) hoặc từ chối một lệnh, giá trị trên MCU có thể đã khác lần gửi
 * trước; xoá dấu để lần chỉnh tiếp theo luôn được gửi. */
function invalidateTxDedupe() {
  lastTxSignature = '';
}

/* Volume, EQ, Echo, Reverb, AFB, Dynamic EQ, DRC, KC mode: lệnh bị từ chối để
 * lại thanh trượt ở giá trị MCU không nhận, nên đọc lại cấu hình thật. Chờ
 * một chút để gộp nhiều lần từ chối liên tiếp thành một lần đọc. */
const VALUE_SET_COMMANDS = new Set([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, DSP_CMD_SET_KC_MODE]);
let rejectResyncTimer = null;

function scheduleResyncAfterReject() {
  if (rejectResyncTimer || configSyncResolve) return;
  rejectResyncTimer = setTimeout(() => {
    rejectResyncTimer = null;
    if (!connected || configSyncResolve) return;
    appendRxLog('Thiết bị từ chối một giá trị; đang đọc lại thông số thật');
    requestDspConfigFromChip().catch(() => {});
  }, 400);
}

function packetSignature(packet) {
  return Array.from(packet).map((value) => value.toString(16).padStart(2, '0')).join('');
}

// Application-level CRC-16/CCITT-FALSE.  BLE already checks radio frames,
// but this prevents a malformed command from being committed by the MCU.
// Keep the legacy UTF-8 name packet unchanged (17-byte name limit); all other
// packets are small enough to carry the two CRC bytes within the 20-byte ATT
// payload.  Dynamic EQ is exactly 18 bytes before CRC, therefore 20 bytes.
function appendBlePacketCrc(packet) {
  if (!(packet instanceof Uint8Array) || packet.length < 2) return packet;
  if (packet[1] === DSP_CMD_SET_BT_NAME || packet[1] === DSP_CMD_SET_BLE_NAME) {
    return packet;
  }
  if (packet.length + 2 > 20) return packet;
  let crc = 0xffff;
  for (let i = 1; i < packet.length; i += 1) {
    crc ^= packet[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xffff;
    }
  }
  const framed = new Uint8Array(packet.length + 2);
  framed.set(packet);
  framed[packet.length] = crc & 0xff;
  framed[packet.length + 1] = (crc >>> 8) & 0xff;
  return framed;
}

async function performTx(tag) {
  const bootstrapConfigRead = (tag === 'config-get' || tag === 'capabilities-get' || tag === 'ext-get')
    && bleDevice?.gatt?.connected
    && bleRxCharacteristic
    && bleTxCharacteristic;
  if (!connected && !bootstrapConfigRead) {
    setTxStatus('blocked (not connected)', 'bad');
    return false;
  }
  if (!bleTxCharacteristic) {
    setTxStatus('blocked (TX not ready)', 'bad');
    return false;
  }
  const basePacket = buildBlePacket(tag);
  if (!basePacket) {
    const message = lastPacketError || 'unsupported control';
    setTxStatus(message, 'warn');
    if (lastPacketError) appendRxLog(`TX blocked: ${lastPacketError}`);
    return false;
  }
  const packet = appendBlePacketCrc(basePacket);
  const signature = packetSignature(packet);
  const repeatableCommand = packet[1] === DSP_CMD_SAVE_CONFIG
    || packet[1] === DSP_CMD_GET_CONFIG
    || packet[1] === DSP_CMD_RESET_DEFAULTS
    || packet[1] === DSP_CMD_MODE_SAVE
    || packet[1] === DSP_CMD_MODE_APPLY
    || packet[1] === DSP_CMD_SET_STARTUP_LEVELS
    || packet[1] === DSP_CMD_GET_CAPABILITIES
    || packet[1] === DSP_CMD_SET_TOPOLOGY
    || packet[1] === 0x15 // SET_EXT_PARAM: keepalive gửi lặp lại
    || packet[1] === 0x16; // GET_EXT
  if (!repeatableCommand && lastTxSignature === signature) {
    setTxStatus('SKIPDUP', 'warn');
    return true;
  }
  try {
    if (typeof bleTxCharacteristic.writeValueWithResponse === 'function') {
      await bleTxCharacteristic.writeValueWithResponse(packet);
    } else {
      await bleTxCharacteristic.writeValue(packet);
    }
    lastTxSignature = signature;
    setTxStatus('TX OK', 'ok');
    if (!tag.startsWith('startup-levels_') && !tag.startsWith('ext-meter:')) appendRxLog(`TX ${tag}`);
    return true;
  } catch (error) {
    setTxStatus('TX failed', 'bad');
    appendRxLog(`TX failed: ${error?.name || 'Error'}: ${error?.message || 'unknown error'}`);
    return false;
  }
}

function clearTxPipeline() {
  txScheduleTimers.forEach((timer) => clearTimeout(timer));
  txScheduleTimers.clear();
  while (txQueue.length) {
    const job = txQueue.shift();
    job.resolve(false);
  }
}

async function runTxWorker() {
  if (txWorkerRunning) return;
  txWorkerRunning = true;
  try {
    while (txQueue.length) {
      const job = txQueue.shift();
      const ok = await performTx(job.tag);
      job.resolve(ok);
    }
  } finally {
    txWorkerRunning = false;
    if (txQueue.length) runTxWorker();
  }
}

function sendTx(tag, options = {}) {
  const coalesceKey = options.coalesceKey || '';
  if (coalesceKey) {
    const pending = txQueue.find((job) => job.coalesceKey === coalesceKey);
    if (pending) {
      pending.tag = tag;
      return pending.promise;
    }
  }

  let resolveJob;
  const promise = new Promise((resolve) => {
    resolveJob = resolve;
  });
  txQueue.push({ tag, coalesceKey, resolve: resolveJob, promise });
  runTxWorker();
  return promise;
}

function scheduleControlTx(tag, coalesceKey, delayMs) {
  const previous = txScheduleTimers.get(coalesceKey);
  if (previous) clearTimeout(previous);
  const timer = setTimeout(() => {
    txScheduleTimers.delete(coalesceKey);
    sendTx(tag, { coalesceKey });
  }, delayMs);
  txScheduleTimers.set(coalesceKey, timer);
}

function flushControlTx(tag, coalesceKey) {
  const timer = txScheduleTimers.get(coalesceKey);
  if (timer) clearTimeout(timer);
  txScheduleTimers.delete(coalesceKey);
  return sendTx(tag, { coalesceKey });
}

function getControlTxProfile(control) {
  const id = control?.id || '';
  if (['l-gain', 'r-gain', 'sub-gain', 'mic-output-gain',
    'mic1-gain', 'mic2-gain'].includes(id)) {
    return { key: `volume:${id}`, delay: 55 };
  }
  if (id.startsWith('echo-') || id.startsWith('rv-')) {
    return { key: `effect:${id}`, delay: 80 };
  }
  if (id.startsWith('dyn-')) return { key: 'dynamic-eq', delay: 110 };
  if (id.startsWith('drc-')) return { key: 'drc', delay: 110 };
  if (id.startsWith('mic-afb-')) return { key: 'anti-feedback', delay: 90 };
  return { key: `control:${id}`, delay: 80 };
}

function hidePwaBar() {
  if (!pwaBar) return;
  pwaBar.hidden = true;
  pwaBar.classList.add('is-hidden');
}

function isRunningAsInstalledApp() {
  const mm = (q) => window.matchMedia && window.matchMedia(q).matches;
  const iosStandalone = typeof navigator.standalone === 'boolean' ? navigator.standalone : false;
  return (
    mm('(display-mode: standalone)') ||
    mm('(display-mode: window-controls-overlay)') ||
    mm('(display-mode: fullscreen)') ||
    mm('(display-mode: minimal-ui)') ||
    iosStandalone ||
    document.referrer.startsWith('android-app://')
  );
}

function showPwaBar() {
  if (!pwaBar) return;
  if (pwaBarClosedByUser) return;
  if (!deferredInstallPrompt) return;
  if (isRunningAsInstalledApp()) return;
  if (location.protocol === 'file:') return;
  pwaBar.classList.remove('is-hidden');
  pwaBar.hidden = false;
}

function inferRangeUnit(rangeEl) {
  const id = rangeEl.id || '';
  if (id.includes('freq') || id.includes('lpf') || id.includes('hpf')) return 'Hz';
  if (id.includes('atk') || id.includes('attack') || id.includes('rel') || id.includes('release')) return 'ms';
  if (id.includes('thr') || id.includes('threshold') || id.includes('depth')) return 'dB';
  if (id.includes('gain') || id.includes('fx-send') || id.includes('noise') || id.includes('mic') ||
      id.includes('level') || id.includes('mix') || id.includes('repeat') || id.includes('room') ||
      id.includes('damping') || id.includes('decay')) return '%';
  if (Number(rangeEl.min) === 0 && Number(rangeEl.max) === 100) return '%';
  return '';
}

function formatRangeValue(rangeEl) {
  const raw = Number(rangeEl.value);
  const step = Number(rangeEl.step || '1');
  const unit = rangeEl.dataset.unit || inferRangeUnit(rangeEl);
  const valueText = Number.isFinite(step) && step < 1 ? raw.toFixed(1) : String(Math.round(raw));
  return unit ? `${valueText} ${unit}` : valueText;
}

function ensureRangeValueEl(rangeEl) {
  let valueEl = rangeEl._valueEl;
  if (valueEl) return valueEl;

  valueEl = document.createElement('span');
  valueEl.className = 'range-live-value';

  const dynFader = rangeEl.closest('.dyn-fader');
  if (dynFader) {
    valueEl.classList.add('dyn-fader-value');
    dynFader.appendChild(valueEl);
  } else {
    const host = rangeEl.closest('label') || rangeEl.parentElement;
    if (host) host.appendChild(valueEl);
  }

  rangeEl._valueEl = valueEl;
  return valueEl;
}

function initRangeLiveValues() {
  const ranges = document.querySelectorAll('input[type="range"]');
  ranges.forEach((rangeEl) => {
    const valueEl = ensureRangeValueEl(rangeEl);
    const render = () => {
      valueEl.textContent = formatRangeValue(rangeEl);
    };
    render();
    rangeEl.addEventListener('input', render);
    rangeEl.addEventListener('change', render);
  });
}

function controlHintUnit(control) {
  if (control.dataset.unit) return ` ${control.dataset.unit}`;
  const id = String(control.id || '').toLowerCase();
  const label = String(control.closest('label')?.textContent || '').toLowerCase();
  const field = String(control.dataset.field || '').toLowerCase();
  if (field === 'fc') return ' Hz';
  if (field === 'gain') return ' dB';
  if (id === 'l-gain' || id === 'r-gain' || id === 'sub-gain' || id === 'mic-output-gain') return '%';
  if (id.includes('ratio') || label.includes('tỷ lệ nén')) return ':1';
  if (id.includes('freq') || id === 'dyn-low-freq' || id === 'dyn-high-freq' || id === 'mic-afb-freq' || label.includes('tần số')) return ' Hz';
  if (id.includes('delay') || id.includes('attack') || id.includes('release') || label.includes('(ms)') || label.includes('trễ')) return ' ms';
  if (id.includes('gain') || id.includes('threshold') || id.includes('pregain') || id.includes('bass') || id.includes('treble') || label.includes('db')) return ' dB';
  if (id === 'rv-decay') return '%';
  if (control.type === 'range' && (Number(control.min) >= 0 && Number(control.max) <= 100)) return '%';
  return '';
}

function formatHintNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value ?? '');
  return Number.isInteger(n) ? String(n) : String(n).replace(/\.0+$/, '');
}

function refreshControlHints(root = document) {
  root.querySelectorAll('input[type="range"], input[type="number"]').forEach((control) => {
    const min = control.getAttribute('min');
    const max = control.getAttribute('max');
    if (min == null || max == null) return;
    const host = control.closest('.eq-cell') || control.closest('label') || control.parentElement;
    if (!host) return;
    let hint = host.querySelector(':scope > .control-range-hint');
    if (!hint) {
      hint = document.createElement('small');
      hint.className = 'control-range-hint';
      host.appendChild(hint);
    }
    const unit = controlHintUnit(control);
    hint.textContent = control.id === 'rv-decay'
      ? 'Phạm vi: 0 – 100% (0% ≈ mức tối thiểu 0,1 s)'
      : `Phạm vi: ${formatHintNumber(min)} – ${formatHintNumber(max)}${unit}`;
    hint.title = 'Giá trị tối thiểu và tối đa được firmware hỗ trợ';
  });
}

function renderEqLine(target) {
  const line = (target === 'l' || target === 'r' || target === 'sub' || target === 'mic1' || target === 'mic2')
    ? document.getElementById(`eq-path-${target}`)
    : document.getElementById(`eq-line-${target}`);
  const pointsGroup = document.getElementById(`eq-points-${target}`);
  const labelsGroup = document.getElementById(`eq-labels-${target}`);
  if (!line) return;

  let mapped = [];
  if (target === 'l' || target === 'r' || target === 'sub' || target === 'mic1' || target === 'mic2') {
    renderFreqAxis(target);
    const bands = getPreampBands(target);
    const activeBands = bands.filter((b) => b.active);
    if (!activeBands.length) {
      line.setAttribute('d', 'M 0 15 L 100 15');
      if (pointsGroup) pointsGroup.innerHTML = '';
      if (labelsGroup) labelsGroup.innerHTML = '';
      return;
    }
    mapped = activeBands.map((b) => {
      const x = freqToLogX(b.fc);
      const y = dbToY(b.gain);
      return { x, y, label: `F${b.id}`, bandId: b.id };
    });
    line.setAttribute('d', buildEqResponsePath(activeBands));
  } else {
    const sliders = document.querySelectorAll(`.eq-band[data-eq-target="${target}"]`);
    if (!sliders.length) return;
    const values = Array.from(sliders).map((s) => Number(s.value));
    const step = 100 / (values.length - 1);
    mapped = values.map((v, i) => {
      const x = i * step;
      const y = 15 - (v * 0.9);
      return { x, y };
    });
  }

  mapped.sort((a, b) => a.x - b.x);
  if (target !== 'l' && target !== 'r' && target !== 'sub' && target !== 'mic1' && target !== 'mic2') {
    const points = mapped.map((p) => `${p.x},${p.y}`).join(' ');
    line.setAttribute('points', points);
  }
  if (pointsGroup) {
    pointsGroup.innerHTML = mapped.map((p) => `
      <circle class="eq-point-hit" cx="${p.x}" cy="${p.y}" r="2.8" data-band="${p.bandId ?? ''}"></circle>
      <circle class="eq-point-core" cx="${p.x}" cy="${p.y}" r="1.45" data-band="${p.bandId ?? ''}" pointer-events="none"></circle>
    `).join('');
  }
  if (labelsGroup && (target === 'l' || target === 'r' || target === 'sub' || target === 'mic1' || target === 'mic2')) {
    const bands = getPreampBands(target);
    const labelAnchors = new Map();
    if (mapped.length) {
      const leftBound = 6;
      const rightBound = 94;
      const span = rightBound - leftBound;
      const slots = mapped.map((p) => Math.max(leftBound, Math.min(rightBound, p.x)));
      const minGap = Math.min(12, Math.max(8, span / Math.max(1, mapped.length - 1)));

      for (let i = 1; i < slots.length; i += 1) {
        slots[i] = Math.max(slots[i], slots[i - 1] + minGap);
      }
      if (slots.length) {
        slots[slots.length - 1] = Math.min(slots[slots.length - 1], rightBound);
      }
      for (let i = slots.length - 2; i >= 0; i -= 1) {
        slots[i] = Math.min(slots[i], slots[i + 1] - minGap);
      }
      mapped.forEach((p, i) => {
        labelAnchors.set(p.bandId, slots[i]);
      });
    }

    labelsGroup.innerHTML = mapped.map((p, idx) => {
      const band = bands[p.bandId];
      const typeText = String(band?.type || 'PK').toUpperCase();
      const freqText = formatFreq(band?.fc ?? 0);
      const gainText = `${(band?.gain ?? 0).toFixed(1)} dB`;
      const labelX = labelAnchors.get(p.bandId) ?? Math.max(7, Math.min(93, p.x));
      const yOffset = idx % 2 === 0 ? 4.2 : 5.3;
      const yTop = Math.max(2.2, p.y - yOffset);
      const yBottom = yTop + 2.15;
      return `
        <text class="eq-point-tag eq-point-tag-title" x="${labelX}" y="${yTop}" text-anchor="middle">F${p.bandId} | ${freqText}</text>
        <text class="eq-point-tag eq-point-tag-sub" x="${labelX}" y="${yBottom}" text-anchor="middle">${typeText} | ${gainText}</text>
      `;
    }).join('');
  }
}

function freqToLogX(fc) {
  const minF = EQ_MIN_FREQ;
  const maxF = getEqMaxFreq();
  const f = Math.max(minF, Math.min(maxF, Number(fc) || minF));
  const ratio = (Math.log10(f) - Math.log10(minF)) / (Math.log10(maxF) - Math.log10(minF));
  return Math.max(0, Math.min(100, ratio * 100));
}

function xToFreq(x) {
  const minF = EQ_MIN_FREQ;
  const maxF = getEqMaxFreq();
  const ratio = Math.max(0, Math.min(1, x / 100));
  const freq = 10 ** (Math.log10(minF) + ratio * (Math.log10(maxF) - Math.log10(minF)));
  return Math.round(freq);
}

function getEqSampleRate() {
  const fromWin = Number(window.EQ_FS);
  const fromQuery = Number(new URLSearchParams(window.location.search).get('fs'));
  const fs = Number.isFinite(fromWin) && fromWin > 2000
    ? fromWin
    : (Number.isFinite(fromQuery) && fromQuery > 2000 ? fromQuery : EQ_DEFAULT_FS);
  return Math.max(8000, Math.min(192000, fs));
}

function getEqMaxFreq() {
  const nyquist = getEqSampleRate() * 0.5;
  return Math.max(EQ_MIN_FREQ * 2, Math.min(EQ_MAX_FREQ_HARD, nyquist));
}

function parseTickTextToFreq(text) {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return null;
  if (s.endsWith('k')) return Number(s.slice(0, -1)) * 1000;
  return Number(s);
}

function formatTickFreq(freq) {
  if (freq >= 1000) {
    const k = freq / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `${Math.round(freq)}`;
}

function renderFreqAxis(side = 'l') {
  const row = document.querySelector(`.freq-row[data-side="${side}"]`) || document.querySelector(`#ch-${side} .freq-row`);
  if (!row) return;
  const ticks = Array.from(row.querySelectorAll('span'));
  if (!ticks.length) return;

  row.style.position = 'relative';
  row.style.height = '16px';

  const maxF = getEqMaxFreq();
  ticks.forEach((tick) => {
    const f = parseTickTextToFreq(tick.dataset.freq || tick.textContent);
    if (!Number.isFinite(f) || f < EQ_MIN_FREQ || f > maxF) {
      tick.style.display = 'none';
      return;
    }
    tick.style.display = 'block';
    tick.style.position = 'absolute';
    tick.style.left = `${freqToLogX(f)}%`;
    tick.style.transform = 'translateX(-50%)';
    tick.textContent = formatTickFreq(f);
  });

  // Keep edge labels inside viewport on narrow screens.
  const first = ticks[0];
  if (first) {
    first.style.left = '0%';
    first.style.transform = 'translateX(0)';
  }

  // Ensure right-most Nyquist tick always visible when Fs < 40k.
  const last = ticks[ticks.length - 1];
  if (maxF < EQ_MAX_FREQ_HARD && last) {
    last.style.display = 'block';
    last.style.position = 'absolute';
    last.style.left = '100%';
    last.style.transform = 'translateX(-100%)';
    last.textContent = formatTickFreq(maxF);
  }
}

function yToGain(y) {
  const gain = DB_MAX - (Math.max(0, Math.min(CHART_H, y)) / CHART_H) * (DB_MAX - DB_MIN);
  return Math.max(DB_MIN, Math.min(DB_MAX, Math.round(gain * 10) / 10));
}

function qToTension(q) {
  const qSafe = Math.max(0.1, Math.min(10, q || 0.707));
  return Math.max(0.08, Math.min(0.40, 0.40 - ((qSafe - 0.1) / 9.9) * 0.30));
}

function buildSmoothPathByQ(points) {
  if (!points.length) return 'M 0 15 L 100 15';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y} L ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const b0 = preampBands[p0.bandId];
    const b1 = preampBands[p1.bandId];
    const qAvg = ((b0?.q ?? 0.707) + (b1?.q ?? 0.707)) * 0.5;
    const t = qToTension(qAvg);
    const dx = p1.x - p0.x;
    const cp1x = p0.x + dx * t;
    const cp1y = p0.y;
    const cp2x = p1.x - dx * t;
    const cp2y = p1.y;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function buildEqResponsePath(activeBands) {
  const samples = 170;
  let d = '';
  for (let i = 0; i <= samples; i += 1) {
    const x = (i / samples) * 100;
    const freq = xToFreq(x);
    let gainSum = 0;
    activeBands.forEach((band) => {
      gainSum += bandResponseDb(band, freq);
    });
    const gainClamped = Math.max(DB_MIN, Math.min(DB_MAX, gainSum));
    const y = dbToY(gainClamped);
    d += i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
  }
  return d;
}

function dbToY(db) {
  const c = Math.max(DB_MIN, Math.min(DB_MAX, db));
  return ((DB_MAX - c) / (DB_MAX - DB_MIN)) * CHART_H;
}

function formatFreq(fc) {
  if (!fc) return '0Hz';
  if (fc >= 1000) {
    const k = fc / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}kHz`;
  }
  return `${Math.round(fc)}Hz`;
}

function updateDrcCurve() {
  const curve = drcCurve;
  if (!curve) return;
  const threshold = Number(document.getElementById('drc-threshold')?.value ?? -6);
  const ratio = Math.max(1, Number(document.getElementById('drc-ratio')?.value ?? 4));

  const inMin = -80;
  const inMax = 0;
  const outMin = -80;
  const outMax = 12;
  const n = 90;
  let pts = '';

  for (let i = 0; i <= n; i += 1) {
    const xDb = inMin + (i / n) * (inMax - inMin);
    const yDb = xDb <= threshold ? xDb : threshold + (xDb - threshold) / ratio;

    const px = 10 + ((xDb - inMin) / (inMax - inMin)) * 82;
    const py = 90 - ((yDb - outMin) / (outMax - outMin)) * 80;
    pts += i === 0 ? `${px},${py}` : ` ${px},${py}`;
  }

  curve.setAttribute('points', pts);
}

function sigmoid(v) {
  return 1 / (1 + Math.exp(-v));
}

function bandResponseDb(band, freq) {
  const type = String(band.type || 'PK').toUpperCase();
  const fs = getEqSampleRate();
  const maxFc = Math.min(getEqMaxFreq(), fs * 0.49);
  const fc = Math.max(20, Math.min(maxFc, Number(band.fc) || 1000));
  const q = Math.max(0.1, Math.min(10, Number(band.q) || 0.707));
  const gain = Math.max(DB_MIN, Math.min(DB_MAX, Number(band.gain) || 0));
  const w0 = (2 * Math.PI * fc) / fs;
  const cosw0 = Math.cos(w0);
  const sinw0 = Math.sin(w0);
  const alpha = sinw0 / (2 * q);
  const A = 10 ** (gain / 40);
  const sqrtA = Math.sqrt(A);

  let b0; let b1; let b2; let a0; let a1; let a2;
  switch (type) {
    case 'LP':
      b0 = (1 - cosw0) * 0.5; b1 = 1 - cosw0; b2 = (1 - cosw0) * 0.5;
      a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
      break;
    case 'HP':
      b0 = (1 + cosw0) * 0.5; b1 = -(1 + cosw0); b2 = (1 + cosw0) * 0.5;
      a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
      break;
    case 'BP':
      // RBJ BPF with constant 0 dB peak gain.
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
      break;
    case 'NOTCH':
      b0 = 1; b1 = -2 * cosw0; b2 = 1;
      a0 = 1 + alpha; a1 = -2 * cosw0; a2 = 1 - alpha;
      break;
    case 'LS':
      b0 = A * ((A + 1) - (A - 1) * cosw0 + 2 * sqrtA * alpha);
      b1 = 2 * A * ((A - 1) - (A + 1) * cosw0);
      b2 = A * ((A + 1) - (A - 1) * cosw0 - 2 * sqrtA * alpha);
      a0 = (A + 1) + (A - 1) * cosw0 + 2 * sqrtA * alpha;
      a1 = -2 * ((A - 1) + (A + 1) * cosw0);
      a2 = (A + 1) + (A - 1) * cosw0 - 2 * sqrtA * alpha;
      break;
    case 'HS':
      b0 = A * ((A + 1) + (A - 1) * cosw0 + 2 * sqrtA * alpha);
      b1 = -2 * A * ((A - 1) + (A + 1) * cosw0);
      b2 = A * ((A + 1) + (A - 1) * cosw0 - 2 * sqrtA * alpha);
      a0 = (A + 1) - (A - 1) * cosw0 + 2 * sqrtA * alpha;
      a1 = 2 * ((A - 1) - (A + 1) * cosw0);
      a2 = (A + 1) - (A - 1) * cosw0 - 2 * sqrtA * alpha;
      break;
    case 'PK':
    default:
      b0 = 1 + alpha * A; b1 = -2 * cosw0; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cosw0; a2 = 1 - alpha / A;
      break;
  }

  const w = (2 * Math.PI * freq) / fs;
  const c1 = Math.cos(w); const s1 = Math.sin(w);
  const c2 = Math.cos(2 * w); const s2 = Math.sin(2 * w);

  const numRe = b0 + b1 * c1 + b2 * c2;
  const numIm = -(b1 * s1 + b2 * s2);
  const denRe = a0 + a1 * c1 + a2 * c2;
  const denIm = -(a1 * s1 + a2 * s2);

  const num2 = numRe * numRe + numIm * numIm;
  const den2 = denRe * denRe + denIm * denIm;
  const mag = Math.sqrt(num2 / Math.max(1e-20, den2));
  return 20 * Math.log10(Math.max(1e-8, mag));
}

function typeUsesGain(type) {
  const t = String(type || 'PK').toUpperCase();
  return t === 'PK' || t === 'LS' || t === 'HS';
}

function renderPreampRows(side = 'l') {
  const tableBody = getPreampTableBody(side);
  const bands = getPreampBands(side);
  if (!tableBody) return;
  const rows = bands
    .filter((b) => b.active)
    .map((b) => `
      <div class="eq-table-row" data-row-band="${b.id}">
        <div class="eq-cell eq-cell-band">
          <span class="eq-cell-label">Band</span>
          <span class="eq-cell-value">F${b.id}</span>
        </div>
        <label class="eq-cell">
          <span class="eq-cell-label">Type</span>
          <select data-field="type" data-band="${b.id}">
            <option value="LP" ${b.type === 'LP' ? 'selected' : ''}>LP</option>
            <option value="HP" ${b.type === 'HP' ? 'selected' : ''}>HP</option>
            <option value="BP" ${b.type === 'BP' ? 'selected' : ''}>BP</option>
            <option value="NOTCH" ${b.type === 'NOTCH' ? 'selected' : ''}>NOTCH</option>
            <option value="PK" ${b.type === 'PK' ? 'selected' : ''}>PK</option>
            <option value="LS" ${b.type === 'LS' ? 'selected' : ''}>LS</option>
            <option value="HS" ${b.type === 'HS' ? 'selected' : ''}>HS</option>
          </select>
        </label>
        <label class="eq-cell">
          <span class="eq-cell-label">Fc</span>
          <input data-field="fc" data-band="${b.id}" type="number" min="20" max="20000" value="${b.fc}">
        </label>
        <label class="eq-cell">
          <span class="eq-cell-label">Gain</span>
          <input data-field="gain" data-band="${b.id}" type="number" step="0.1" min="-18" max="18" value="${b.gain.toFixed(1)}" ${typeUsesGain(b.type) ? '' : 'disabled'}>
        </label>
        <label class="eq-cell">
          <span class="eq-cell-label">Q</span>
          <input data-field="q" data-band="${b.id}" type="number" step="0.001" min="0.100" max="10.000" value="${b.q.toFixed(3)}">
        </label>
      </div>
    `).join('');
  tableBody.innerHTML = rows;
  refreshControlHints(tableBody);
}

function syncBandChipUI(side = 'l') {
  const chips = getPreampBandChips(side);
  const bands = getPreampBands(side);
  chips.forEach((chip) => {
    const idx = Number(chip.dataset.band);
    const band = bands[idx];
    chip.classList.toggle('active', !!band?.active);
  });
}

function updatePreampRowFields(side, bandId) {
  const tableBody = getPreampTableBody(side);
  const bands = getPreampBands(side);
  if (!tableBody) return;
  const band = bands[bandId];
  if (!band) return;
  const fcInput = tableBody.querySelector(`input[data-field="fc"][data-band="${bandId}"]`);
  const gainInput = tableBody.querySelector(`input[data-field="gain"][data-band="${bandId}"]`);
  if (fcInput) fcInput.value = String(band.fc);
  if (gainInput) gainInput.value = String(band.gain.toFixed(1));
}

async function requestUserMode(action, slot) {
  if (!connected || pendingUserMode || !Number.isInteger(slot) || slot < 0 || slot > 4) {
    setTxStatus(connected ? 'đang chờ mode trước' : 'chưa kết nối', connected ? 'warn' : 'bad');
    return;
  }
  if (action === 'save') {
    const accepted = window.confirm(`Ghi đè cấu hình DSP hiện tại vào Mode ${slot + 1}?`);
    if (!accepted) return;
  }

  const command = action === 'save' ? DSP_CMD_MODE_SAVE : DSP_CMD_MODE_APPLY;
  pendingUserMode = { command, slot };
  setUserModeBusy(true);
  setUserModeStatus(`${action === 'save' ? 'Đang lưu' : 'Đang áp dụng'} Mode ${slot + 1}...`, 'pending');
  setTxStatus('đang chờ xác nhận mode...', 'warn');
  if (modeAckTimer) clearTimeout(modeAckTimer);
  modeAckTimer = setTimeout(() => {
    modeAckTimer = null;
    pendingUserMode = null;
    setUserModeBusy(false);
    setUserModeStatus(`Không nhận được xác nhận cho Mode ${slot + 1}`, 'bad');
    setTxStatus('mode timeout', 'bad');
  }, 5000);
  await sendTx(`mode-${action}_${slot}`);
}

if (btnModeApply) {
  btnModeApply.addEventListener('click', () => {
    requestUserMode('apply', Number(userModeSelect?.value));
  });
}
if (btnModeSave) {
  btnModeSave.addEventListener('click', () => {
    requestUserMode('save', Number(userModeSelect?.value));
  });
}
setUserModeBusy(false);

if (btnStartupLevelSave) {
  btnStartupLevelSave.addEventListener('click', async () => {
    const auxLevel = Number(startupAuxLevel?.value);
    const micLevel = Number(startupMicLevel?.value);
    if (!connected || ADC_VOLUME_MODE || startupLevelSaving ||
        !Number.isInteger(auxLevel) || auxLevel < 0 || auxLevel > 7 ||
        !Number.isInteger(micLevel) || micLevel < 0 || micLevel > 7) return;
    startupLevelSaving = true;
    setStartupLevelBusy(true);
    setStartupLevelStatus('Đang lưu...', 'pending');
    if (startupLevelAckTimer) clearTimeout(startupLevelAckTimer);
    startupLevelAckTimer = setTimeout(() => {
      startupLevelAckTimer = null;
      startupLevelSaving = false;
      setStartupLevelBusy(false);
      setStartupLevelStatus('Không nhận được xác nhận', 'bad');
    }, 5000);
    await sendTx(`startup-levels_${auxLevel}_${micLevel}`);
  });
}
[startupAuxLevel, startupMicLevel].forEach((select) => {
  select?.addEventListener('change', () => setStartupLevelStatus('Chưa lưu', 'pending'));
});

if (btnSave) {
  btnSave.addEventListener('click', async () => {
    if (!connected || btnSave.disabled) return;
    btnSave.disabled = true;
    setTxStatus('đang lưu MCU...', 'warn');
    appendRxLog('SAVE_CONFIG requested by user');
    if (saveAckTimer) clearTimeout(saveAckTimer);
    saveAckTimer = setTimeout(() => {
      saveAckTimer = null;
      btnSave.disabled = false;
      setTxStatus('lưu timeout', 'bad');
      appendRxLog('SAVE_CONFIG timeout: no MCU ACK');
    }, 5000);
    await sendTx('save');
  });
}

if (btnBleToggle) {
  btnBleToggle.addEventListener('click', async () => {
    if (bleConnecting) return;
    if (connected) {
      disconnectBleWeb();
      return;
    }
    await connectBleWeb();
  });
}

if (btnBleDisconnectTop) {
  btnBleDisconnectTop.addEventListener('click', () => {
    if (!bleConnecting && connected) disconnectBleWeb();
  });
}

if (btnLogClear) {
  btnLogClear.addEventListener('click', () => {
    clearRxLog();
    appendRxLog('Người dùng đã xóa nhật ký');
  });
}

if (kcModeSelect) {
  kcModeSelect.addEventListener('change', () => {
    const mode = Math.max(0, Math.min(2, Number(kcModeSelect.value) || 0));
    sendTx(`kc-mode_${mode}`);
  });
}

if (btnResetDefaults) {
  btnResetDefaults.addEventListener('click', async () => {
    if (!connected || btnResetDefaults.disabled) {
      setTxStatus('chưa kết nối', 'bad');
      return;
    }
    const accepted = window.confirm(
      'Đưa toàn bộ thông số DSP và chế độ KC về mặc định? Tên thiết bị sẽ được giữ nguyên.'
    );
    if (!accepted) return;

    const now = Date.now();
    if ((now - resetLastRequestAt) < RESET_MIN_INTERVAL_MS) {
      setTxStatus('vui lòng chờ trước khi reset lại', 'warn');
      appendRxLog('Bỏ qua RESET liên tiếp quá nhanh');
      return;
    }
    resetLastRequestAt = now;

    btnResetDefaults.disabled = true;
    setTxStatus('đang khôi phục mặc định...', 'warn');
    appendRxLog('Yêu cầu khôi phục cấu hình DSP mặc định');
    if (resetAckTimer) clearTimeout(resetAckTimer);
    resetAckTimer = setTimeout(() => {
      resetAckTimer = null;
      btnResetDefaults.disabled = false;
      setTxStatus('reset quá thời gian chờ', 'bad');
      appendRxLog('Không nhận được ACK cho lệnh khôi phục mặc định');
    }, 5000);
    await sendTx('reset-defaults');
  });
}

window.pushChipRxLog = (payload) => {
  if (payload == null) {
    appendRxLog('RX (null)');
    return;
  }
  if (typeof payload === 'string') {
    appendRxLog(`RX ${payload}`);
    return;
  }
  try {
    appendRxLog(`RX ${JSON.stringify(payload)}`);
  } catch (_) {
    appendRxLog('RX [unserializable payload]');
  }
};

window.clearChipRxLog = () => clearRxLog();

async function applyMusicEqPreset(presetId) {
  const preset = MUSIC_EQ_PRESETS[presetId];
  if (!preset) return;
  if (eqPresetSel) eqPresetSel.disabled = true;
  const frequencies = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 12000];
  const updateSide = (bands) => {
    bands.forEach((band, index) => {
      band.active = true;
      band.type = index === 0 ? 'LS' : (index === 8 ? 'HS' : 'PK');
      band.fc = frequencies[index];
      band.gain = preset.gains[index];
      band.q = 0.707;
    });
  };

  updateSide(preampBands);
  updateSide(preampBandsR);
  ['l', 'r'].forEach((side) => {
    syncBandChipUI(side);
    renderPreampRows(side);
    renderEqLine(side);
  });

  appendRxLog(`Preset EQ: ${preset.name}`);
  if (!connected) {
    if (eqPresetSel) eqPresetSel.disabled = false;
    setTxStatus('preset đã chọn, chưa kết nối', 'warn');
    return;
  }

  setTxStatus('đang áp dụng preset...', 'warn');
  /* sendTx tự nối hàng đợi BLE, nên 18 gói không bị ghi chồng lên nhau. */
  try {
    for (const side of ['l', 'r']) {
      for (let band = 0; band < 9; band += 1) {
        const prefix = side === 'l' ? '' : 'r_';
        await sendTx(`band_${prefix}F${band}_preset`);
      }
    }
    setTxStatus('preset EQ đã áp dụng', 'ok');
  } finally {
    if (eqPresetSel) eqPresetSel.disabled = false;
  }
}

if (eqPresetSel) {
  eqPresetSel.addEventListener('change', () => {
    applyMusicEqPreset(eqPresetSel.value);
  });
}

function bindPreampChipEvents(side, chips) {
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const idx = Number(chip.dataset.band);
      const bands = getPreampBands(side);
      const band = bands[idx];
      if (!band) return;
      band.active = !band.active;
      syncBandChipUI(side);
      renderPreampRows(side);
      renderEqLine(side);
      sendTx(`band_${getSideTxPrefix(side)}F${idx}_${band.active ? 'on' : 'off'}`);
    });
  });
}

bindPreampChipEvents('l', preampBandChipsL);
bindPreampChipEvents('r', preampBandChipsR);
bindPreampChipEvents('sub', preampBandChipsSub);
bindPreampChipEvents('mic1', preampBandChipsMic1);
bindPreampChipEvents('mic2', preampBandChipsMic2);

function bindPreampTableEvents(side, tableBody) {
  if (!tableBody) return;
  tableBody.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const bandId = Number(target.getAttribute('data-band'));
    const field = target.getAttribute('data-field');
    const bands = getPreampBands(side);
    const band = bands[bandId];
    if (!band || !field) return;

    if (field === 'type' && target instanceof HTMLSelectElement) {
      band.type = target.value;
      if (!typeUsesGain(band.type)) band.gain = 0;
    }
    if (field === 'fc' && target instanceof HTMLInputElement) {
      const v = Number(String(target.value).replace(',', '.'));
      if (!Number.isNaN(v)) band.fc = Math.max(20, Math.min(20000, Math.round(v)));
    }
    if (field === 'gain' && target instanceof HTMLInputElement) {
      if (!typeUsesGain(band.type)) {
        band.gain = 0;
      } else {
      const v = Number(String(target.value).replace(',', '.'));
      if (!Number.isNaN(v)) band.gain = Math.max(DB_MIN, Math.min(DB_MAX, v));
      }
    }
    if (field === 'q' && target instanceof HTMLInputElement) {
      const v = Number(String(target.value).replace(',', '.'));
      if (!Number.isNaN(v)) band.q = Math.max(0.1, Math.min(10, v));
    }

    renderEqLine(side);
    renderPreampRows(side);
    updatePreampRowFields(side, bandId);
    sendTx(`band_${getSideTxPrefix(side)}F${bandId}_${field}_${target.value}`);
  });
}

bindPreampTableEvents('l', preampTableBodyL);
bindPreampTableEvents('r', preampTableBodyR);
bindPreampTableEvents('sub', preampTableBodySub);
bindPreampTableEvents('mic1', preampTableBodyMic1);
bindPreampTableEvents('mic2', preampTableBodyMic2);

const onEqDragMove = (event) => {
  if (!isDragging || draggingBandId === null || !draggingSide) return;
  const svg = getEqSvg(draggingSide);
  if (!svg) return;
  const bands = getPreampBands(draggingSide);
  const band = bands[draggingBandId];
  if (!band || !band.active) return;
  const rect = svg.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 30;
  band.fc = xToFreq(x);
  if (typeUsesGain(band.type)) {
    band.gain = yToGain(y);
  } else {
    band.gain = 0;
  }
  renderEqLine(draggingSide);
  updatePreampRowFields(draggingSide, draggingBandId);
  scheduleControlTx(
    `drag_${getSideTxPrefix(draggingSide)}F${draggingBandId}_live`,
    `eq-drag:${draggingSide}:${draggingBandId}`,
    120
  );
  setTxStatus('DRAG EQ', 'ok');
  event.preventDefault();
};

const stopEqDrag = () => {
  if (!isDragging || draggingBandId === null || !draggingSide) return;
  flushControlTx(
    `drag_${getSideTxPrefix(draggingSide)}F${draggingBandId}_ok`,
    `eq-drag:${draggingSide}:${draggingBandId}`
  );
  const side = draggingSide;
  draggingBandId = null;
  draggingSide = null;
  isDragging = false;
  setDragScrollLock(false);
  document.querySelectorAll(`#eq-points-${side} circle.dragging`).forEach((c) => c.classList.remove('dragging'));
};

function bindEqDrag(side, svg) {
  if (!svg) return;
  svg.addEventListener('pointerdown', (event) => {
    const target = event.target;
    if (!(target instanceof SVGCircleElement)) return;
    const bandId = Number(target.getAttribute('data-band'));
    if (Number.isNaN(bandId)) return;
    draggingBandId = bandId;
    draggingSide = side;
    isDragging = true;
    target.classList.add('dragging');
    setDragScrollLock(true);
    if (typeof target.setPointerCapture === 'function') {
      target.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
  });
}

bindEqDrag('l', eqSvgL);
bindEqDrag('r', eqSvgR);
bindEqDrag('sub', eqSvgSub);
bindEqDrag('mic1', eqSvgMic1);
bindEqDrag('mic2', eqSvgMic2);
window.addEventListener('pointermove', onEqDragMove, { passive: false });
window.addEventListener('pointerup', stopEqDrag);
window.addEventListener('pointercancel', stopEqDrag);

document.querySelectorAll('input[type="range"]').forEach((slider) => {
  slider.addEventListener('pointerdown', () => setDragScrollLock(true));
  slider.addEventListener('pointerup', () => setDragScrollLock(false));
  slider.addEventListener('pointercancel', () => setDragScrollLock(false));
});
window.addEventListener('pointerup', () => {
  if (!isDragging) setDragScrollLock(false);
});
window.addEventListener('pointercancel', () => {
  if (!isDragging) setDragScrollLock(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    setDragScrollLock(false);
    clearBleReconnectTimer();
    return;
  }
  if (bleDevice?.gatt?.connected && connected && bleTxCharacteristic) {
    appendRxLog('BLE link still active after app resume');
    return;
  }
  resumeBleConnection('reconnected after app resume');
});

if (btNameInput) {
  btNameInput.addEventListener('change', () => {
    const name = btNameInput.value.trim();
    btNameInput.value = name;
    sendTx(`bt_name_${name}`);
    if (chipDevice && name) chipDevice.textContent = name;
  });
}

if (bleNameInput) {
  // BLE branding is firmware-owned; keep the field visible but never transmit it.
  bleNameInput.readOnly = true;
  bleNameInput.value = 'SoundProgramming';
}

document.querySelectorAll('.eq-band').forEach((el) => {
  el.addEventListener('input', () => {
    renderEqLine(el.dataset.eqTarget);
    scheduleControlTx(
      `eq_${el.dataset.eqTarget}_${el.value}`,
      `graphic-eq:${el.dataset.eqTarget}`,
      100
    );
  });
  el.addEventListener('change', () => {
    flushControlTx(
      `eq_${el.dataset.eqTarget}_${el.value}`,
      `graphic-eq:${el.dataset.eqTarget}`
    );
  });
});

const dynamicEqThresholdControls = [
  document.getElementById('dyn-th-low'),
  document.getElementById('dyn-th-normal'),
  document.getElementById('dyn-th-high'),
].filter(Boolean);
syncDynamicEqThresholdLimits();
dynamicEqThresholdControls.forEach((control) => {
  control.addEventListener('input', () => syncDynamicEqThresholdLimits(control));
  control.addEventListener('change', () => syncDynamicEqThresholdLimits(control));
});

document.querySelectorAll('input[type="range"]:not(.eq-band), select').forEach((el) => {
  if (el.matches('input[type="range"]')) {
    el.addEventListener('input', () => {
      if (el.disabled || (ADC_VOLUME_MODE && ADC_OWNED_CONTROL_IDS.includes(el.id))) return;
      const profile = getControlTxProfile(el);
      scheduleControlTx(`${el.id}:${el.value}`, profile.key, profile.delay);
    });
  }
  el.addEventListener('change', () => {
    if (el.disabled || (ADC_VOLUME_MODE && ADC_OWNED_CONTROL_IDS.includes(el.id))) return;
    if (el.id === 'topology-mode') {
      applyTopologySelection(el);
      return;
    }
    if (el.matches('[data-output-index]')) {
      sendTx(`output-source:${el.dataset.outputIndex}:${el.value}`);
      return;
    }
    // Các select còn lại (KC, preset EQ, Mode, mức khởi động) có bộ xử lý riêng
    // hoặc không có lệnh; gửi ở đây chỉ làm thanh trạng thái báo "unsupported control".
    if (!el.matches('input[type="range"]')) return;
    const profile = getControlTxProfile(el);
    flushControlTx(`${el.id}:${el.value}`, profile.key);
  });
});

function syncSubModeUI(mode) {
  if (!subModeToggle) return;
  const isMono = String(mode).toLowerCase() === 'mono';
  subModeToggle.dataset.mode = isMono ? 'mono' : 'stereo';
  subModeToggle.setAttribute('aria-pressed', isMono ? 'true' : 'false');
  subModeToggle.querySelector('.mode-label-stereo')?.classList.toggle('is-active', !isMono);
  subModeToggle.querySelector('.mode-label-mono')?.classList.toggle('is-active', isMono);
  if (subModeState) subModeState.textContent = `Hiện tại: ${isMono ? 'MONO' : 'STEREO'}`;
}

if (subModeToggle) {
  syncSubModeUI(subModeToggle.dataset.mode || 'mono');
  subModeToggle.addEventListener('click', () => {
    const current = String(subModeToggle.dataset.mode || 'mono').toLowerCase();
    const next = current === 'mono' ? 'stereo' : 'mono';
    syncSubModeUI(next);
    sendTx(`sub_mode_${next}`);
  });
}

if (micAfbToggle) {
  micAfbToggle.addEventListener('click', () => {
    const nextOn = micAfbToggle.getAttribute('aria-pressed') !== 'true';
    micAfbToggle.setAttribute('aria-pressed', nextOn ? 'true' : 'false');
    sendTx('afb-sync');
  });
}

if (dynEqToggle) {
  dynEqToggle.addEventListener('click', () => {
    const nextOn = dynEqToggle.getAttribute('aria-pressed') !== 'true';
    dynEqToggle.setAttribute('aria-pressed', nextOn ? 'true' : 'false');
    sendTx('dyn-sync');
  });
}

if (drcToggle) {
  drcToggle.addEventListener('click', () => {
    const nextOn = drcToggle.getAttribute('aria-pressed') !== 'true';
    drcToggle.setAttribute('aria-pressed', nextOn ? 'true' : 'false');
    sendTx('drc-sync');
  });
}

function bindDrcEvents(params) {
  params.forEach((el) => {
    el.addEventListener('input', () => {
      updateDrcCurve();
    });
    el.addEventListener('change', () => {
      updateDrcCurve();
    });
  });
}

bindDrcEvents(drcParams);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  if (isRunningAsInstalledApp()) {
    hidePwaBar();
    return;
  }
  deferredInstallPrompt = event;
  pwaBarClosedByUser = false;
  localStorage.removeItem(PWA_BAR_CLOSED_KEY);
  showPwaBar();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  hidePwaBar();
});

if (btnPwaInstall) {
  btnPwaInstall.addEventListener('click', async () => {
    if (!deferredInstallPrompt) {
      const secure = window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      if (!secure) {
        alert('PWA chi ho tro tren HTTPS hoac localhost.');
      } else {
        alert('Trinh duyet chua cho phep Install Prompt. Thu reload trang, hoac vao menu trinh duyet -> Save and share -> Install page as app.');
      }
      return;
    }
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch (_) {
      // no-op
    }
    deferredInstallPrompt = null;
    hidePwaBar();
  });
}

if (btnPwaClose) {
  btnPwaClose.addEventListener('click', () => {
    pwaBarClosedByUser = true;
    localStorage.setItem(PWA_BAR_CLOSED_KEY, '1');
    hidePwaBar();
  });
}

if (isRunningAsInstalledApp()) {
  hidePwaBar();
}
window.addEventListener('pageshow', () => {
  if (isRunningAsInstalledApp()) hidePwaBar();
  resumeBleConnection('reconnected after page resume');
});

renderEqLine('l');
renderEqLine('r');
renderEqLine('sub');
renderEqLine('mic1');
renderEqLine('mic2');
renderPreampRows('l');
renderPreampRows('r');
renderPreampRows('sub');
renderPreampRows('mic1');
renderPreampRows('mic2');
syncBandChipUI('l');
syncBandChipUI('r');
syncBandChipUI('sub');
syncBandChipUI('mic1');
syncBandChipUI('mic2');
updateDrcCurve();
setConnUI();
setBleToggleUI();
setBleLinkState('Chưa kết nối BLE Web', 'bad');
applyTopologyUi(0);
showConnectScreen();
appendRxLog('Giao diện đã sẵn sàng. Đang chờ dữ liệu BLE từ thiết bị...');
initRangeLiveValues();
refreshControlHints();
applyHardwareVolumeOwnership();
renderFreqAxis('l');
renderFreqAxis('r');
renderFreqAxis('sub');
renderFreqAxis('mic1');
renderFreqAxis('mic2');
renderEqLine('l');
renderEqLine('r');
renderEqLine('sub');
renderEqLine('mic1');
renderEqLine('mic2');
renderPreampRows('l');
renderPreampRows('r');
renderPreampRows('sub');
renderPreampRows('mic1');
renderPreampRows('mic2');

/* Chế độ xem thử: nhập mã để xem giao diện khi không có mạch.
 * Không gửi được lệnh vì performTx() chặn khi chưa kết nối. Mã nằm trong file nên chỉ dùng để xem, không phải bảo mật. */
const PREVIEW_CODE = 'SP2026'; // đổi mã xem thử tại đây
const previewForm = document.getElementById('preview-form');
const previewInput = document.getElementById('preview-code');
const previewMsg = document.getElementById('preview-msg');
const btnPreviewExit = document.getElementById('btn-preview-exit');
if (previewForm && previewInput) {
  previewForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (previewInput.value.trim().toUpperCase() !== PREVIEW_CODE.toUpperCase()) {
      if (previewMsg) previewMsg.textContent = 'Mã không đúng.';
      return;
    }
    if (previewMsg) previewMsg.textContent = '';
    previewInput.value = '';
    previewInput.blur();
    document.body.classList.add('preview-mode');
    document.body.classList.remove('connection-gate-active');
    if (connectGate) connectGate.setAttribute('aria-hidden', 'true');
  });
}
if (btnPreviewExit) btnPreviewExit.addEventListener('click', showConnectScreen);


/* ===== 20261129: EQ 9 cột, mã kích hoạt, núm Bass/Mid/Treble.
 * Chỉ dùng gói EQ 9 dải sẵn có (tag band_*_preset), không đổi firmware. ===== */

/* --- Mã kích hoạt (khóa mềm phía App) --- */
const EXT_CODE_HASH = 0xc9b6fbec; // đổi mã: mở App, Console gõ extCodeHash('MÃ MỚI') rồi thay số này
const EXT_STORE_KEY = 'spExtUnlocked';
const extCodeInput = document.getElementById('ext-code');
const extMsg = document.getElementById('ext-msg');

function extCodeHash(text) {
  let hash = 0x811c9dc5;
  new TextEncoder().encode(String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[\s\-_]/g, '').toUpperCase()).forEach((byte) => {
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  });
  return hash;
}

function setExtUnlocked(on) {
  const toneTab = document.getElementById('tab-tone');
  const tonePanel = document.getElementById('tone');
  if (!on && toneTab && toneTab.classList.contains('active')) {
    document.querySelector('.tab[data-panel="ch-l"]')?.click();
  }
  if (toneTab) toneTab.hidden = !on;
  if (tonePanel) tonePanel.hidden = !on;
  const entry = document.getElementById('ext-entry');
  const unlocked = document.getElementById('ext-unlocked');
  if (entry) entry.hidden = on;
  if (unlocked) unlocked.hidden = !on;
  try {
    if (on) localStorage.setItem(EXT_STORE_KEY, '1'); else localStorage.removeItem(EXT_STORE_KEY);
  } catch (_) { /* bộ nhớ trình duyệt bị chặn: chỉ mở trong phiên này */ }
  if (on) refreshTone();
}

function tryExtUnlock() {
  if (!extCodeInput) return;
  if (fxTryCode(extCodeInput.value) || gainTryCode(extCodeInput.value) || cfgTryCode(extCodeInput.value)) return;
  const ok = extCodeHash(extCodeInput.value) === EXT_CODE_HASH;
  if (extMsg) {
    extMsg.hidden = ok;
    extMsg.textContent = ok ? '' : 'Mã không đúng.';
  }
  if (ok) {
    extCodeInput.value = '';
    setExtUnlocked(true);
  }
}

document.getElementById('btn-ext-unlock')?.addEventListener('click', tryExtUnlock);
extCodeInput?.addEventListener('keydown', (event) => { if (event.key === 'Enter') tryExtUnlock(); });
document.getElementById('btn-ext-lock')?.addEventListener('click', () => setExtUnlocked(false));

/* --- Gửi một dải EQ xuống mạch cho các kênh đã đổi --- */
function eqBandTag(side, band) {
  return `band_${side === 'l' ? '' : `${side}_`}F${band}_preset`;
}

async function pushEqBands(sides, bandList) {
  sides.forEach((side) => {
    syncBandChipUI(side);
    renderPreampRows(side);
    renderEqLine(side);
  });
  if (!connected) {
    setTxStatus('chưa kết nối, chỉ đổi trên App', 'warn');
    return;
  }
  for (const side of sides) {
    for (const band of bandList) await sendTx(eqBandTag(side, band));
  }
}

/* --- EQ 9 cột: 9 dải Peak tần số cố định, Q cố định, chỉ chỉnh gain --- */
const GEQ_FREQS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const GEQ_Q = 1.41; // độ rộng 1 quãng tám, chuẩn EQ 9 cột
const GEQ_SIDES = ['l', 'r', 'sub', 'mic1', 'mic2'];
const geqUi = {};

function geqFreq(index) {
  return Math.min(GEQ_FREQS[index], Math.floor(getEqMaxFreq()) - 1);
}

function geqActive(side) {
  const bands = getPreampBands(side);
  return bands.length === 9 && bands.every((band, i) => band.active
    && band.type === 'PK'
    && Math.round(band.fc) === geqFreq(i)
    && Math.abs(band.q - GEQ_Q) < 0.01);
}

function formatGeqFreq(freq) {
  return freq >= 1000 ? `${freq / 1000}k` : String(freq);
}

function setEqView(side, view) {
  const ui = geqUi[side];
  if (!ui) return;
  const cols = view === 'cols';
  ui.card.classList.toggle('geq-mode', cols);
  ui.toggle.querySelectorAll('button').forEach((btn) => btn.classList.toggle('active', (btn.dataset.view === 'cols') === cols));
  try { localStorage.setItem(`eqView:${side}`, cols ? 'cols' : 'graph'); } catch (_) { /* bỏ qua */ }
  refreshGeq(side);
}

function refreshGeq(side) {
  const ui = geqUi[side];
  if (!ui) return;
  const active = geqActive(side);
  const bands = getPreampBands(side);
  ui.off.hidden = active;
  ui.cols.classList.toggle('geq-disabled', !active);
  ui.inputs.forEach((input, i) => {
    input.disabled = !active;
    const gain = active ? bands[i].gain : 0;
    input.value = String(gain);
    ui.values[i].textContent = `${gain > 0 ? '+' : ''}${Number(gain).toFixed(1).replace(/\.0$/, '')}`;
    ui.freqs[i].textContent = formatGeqFreq(geqFreq(i));
  });
}

async function convertToGeq(side) {
  getPreampBands(side).forEach((band, i) => {
    band.active = true;
    band.type = 'PK';
    band.fc = geqFreq(i);
    band.q = GEQ_Q;
    band.gain = 0;
  });
  // Mic: 9 cột thay mất bộ lọc HP 80 Hz chống ù / tiếng phụt, nên hạ sẵn cột 63 Hz.
  if (/^mic/.test(side)) getPreampBands(side)[0].gain = -12;
  await pushEqBands([side], [0, 1, 2, 3, 4, 5, 6, 7, 8]);
}

function buildGeq(side) {
  const eqPanel = document.getElementById(`eq-path-${side}`)?.closest('.eq-panel');
  const card = eqPanel?.closest('.card');
  if (!eqPanel || !card) return;

  const toggle = document.createElement('div');
  toggle.className = 'eq-view-toggle';
  toggle.innerHTML = '<button type="button" data-view="graph">Đồ thị</button><button type="button" data-view="cols">9 cột</button>';

  const wrap = document.createElement('div');
  wrap.className = 'geq';
  wrap.innerHTML = `<div class="geq-off" hidden>
      <p>EQ kênh này đang chỉnh tự do (tần số, Q, loại lọc khác nhau). Chế độ 9 cột cần đặt lại 9 dải về dạng Peak cố định 63 Hz – 16 kHz, Q ${GEQ_Q}, mức về 0 dB.${/^mic/.test(side) ? ' Với mic, cột 63 Hz đặt sẵn −12 dB để vẫn cắt tiếng ù.' : ''}</p>
      <button type="button" class="geq-convert">Chuyển kênh này sang 9 cột</button>
    </div>
    <div class="geq-cols"></div>
    <p class="system-note">Kéo cột lên để tăng, xuống để giảm (−18 … +18 dB). Mỗi cột là một vùng tần số cố định.</p>`;
  const cols = wrap.querySelector('.geq-cols');
  const inputs = [];
  const values = [];
  const freqs = [];
  for (let i = 0; i < 9; i += 1) {
    const col = document.createElement('div');
    col.className = 'geq-col';
    col.innerHTML = `<span class="geq-val">0</span>
      <div class="geq-track"><input type="range" min="-18" max="18" step="0.5" value="0" data-local="1" aria-label="EQ ${formatGeqFreq(GEQ_FREQS[i])}Hz" /></div>
      <span class="geq-f"></span>`;
    const input = col.querySelector('input');
    const valueEl = col.querySelector('.geq-val');
    input.addEventListener('input', () => {
      const gain = Number(input.value);
      getPreampBands(side)[i].gain = gain;
      valueEl.textContent = `${gain > 0 ? '+' : ''}${gain.toFixed(1).replace(/\.0$/, '')}`;
    });
    input.addEventListener('change', () => {
      getPreampBands(side)[i].gain = Number(input.value);
      pushEqBands([side], [i]);
    });
    inputs.push(input);
    values.push(valueEl);
    freqs.push(col.querySelector('.geq-f'));
    cols.appendChild(col);
  }

  eqPanel.before(toggle, wrap);
  geqUi[side] = { card, toggle, cols, inputs, values, freqs, off: wrap.querySelector('.geq-off') };
  toggle.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => setEqView(side, btn.dataset.view)));
  wrap.querySelector('.geq-convert').addEventListener('click', () => convertToGeq(side));

  let saved = 'graph';
  try { saved = localStorage.getItem(`eqView:${side}`) || 'graph'; } catch (_) { saved = 'graph'; }
  setEqView(side, saved);
}

/* --- 3 núm Bass / Mid / Treble (v3): mỗi núm điều khiển nhiều dải theo "công thức",
 * dùng cả 9 dải EQ của kênh; núm 0–10 (5 = giữa). Mỗi kênh chỉnh riêng.
 * Vị trí núm được suy ra từ EQ đang có trong mạch, nên đổi máy / đổi Mode vẫn đúng. --- */
const TONE_NAMES = ['Bass', 'Mid', 'Treble'];
const TONE_MAIN = [0, 4, 7]; // dải chính của từng núm: tần số và Q đổi theo núm
const TONE_STEP = 0.5;
const TONE_STORE_KEY = 'spToneCal3';
const TONE_LINK_KEY = 'spToneLinkLR';
const TONE_TYPES_ALLOWED = ['LS', 'PK', 'HS'];
const tonePt = (fc, q) => ({ fc, q });
/* Bảng mặc định cho mọi khách. Dán kết quả nút "Xuất bảng" vào đây để đổi. */
const TONE_DEFAULT_CAL = {
  layout: [
    { type: 'LS', fc: 60, q: 0.7, gain: 0 }, { type: 'PK', fc: 120, q: 1, gain: 0 },
    { type: 'PK', fc: 300, q: 1, gain: 0 }, { type: 'PK', fc: 600, q: 1, gain: 0 },
    { type: 'PK', fc: 1200, q: 0.9, gain: 0 }, { type: 'PK', fc: 2500, q: 1, gain: 0 },
    { type: 'PK', fc: 4500, q: 1, gain: 0 }, { type: 'HS', fc: 8000, q: 0.7, gain: 0 },
    { type: 'HS', fc: 14000, q: 0.7, gain: 0 },
  ],
  boost: [[10, 8, -3, -1, 0, 0, 0, 0, 0], [0, -3, 0, 5, 10, 7, 0, -3, 0], [0, 0, -2, 0, 0, 0, 5, 9, 7]],
  cut: [[-10, -8, -2, 0, 0, 0, 0, 0, 0], [0, 0, 0, -5, -10, -6, 0, 0, 0], [0, 0, 0, 0, 0, 0, -4, -9, -8]],
  curve: [
    { boost: [tonePt(58, 0.75), tonePt(56, 0.8), tonePt(54, 0.85), tonePt(52, 0.9), tonePt(50, 1)],
      cut: [tonePt(60, 0.7), tonePt(60, 0.7), tonePt(60, 0.7), tonePt(60, 0.7), tonePt(60, 0.7)] },
    { boost: [tonePt(1200, 1), tonePt(1200, 1.2), tonePt(1200, 1.4), tonePt(1200, 1.6), tonePt(1200, 1.8)],
      cut: [tonePt(1200, 0.85), tonePt(1200, 0.8), tonePt(1200, 0.8), tonePt(1200, 0.75), tonePt(1200, 0.7)] },
    { boost: [tonePt(8300, 0.75), tonePt(8700, 0.8), tonePt(9000, 0.85), tonePt(9500, 0.9), tonePt(10000, 1)],
      cut: [tonePt(8000, 0.7), tonePt(8000, 0.7), tonePt(8000, 0.7), tonePt(8000, 0.7), tonePt(8000, 0.7)] },
  ],
};

/* Bảng núm mặc định cho Mic 1 / Mic 2. F0 là bộ lọc cắt trầm (HP) cố định vì mic hay lợi bass;
 * các dải dồn dưới 5 kHz (giọng hát ít năng lượng trên đó). Dải chính: Bass F1, Mid F5, Treble F8.
 * Mức tối đa vừa phải (±6–8 dB) để đỡ hú. Mỗi mic có bảng riêng, lưu trên điện thoại. */
const toneFlat = (fc, q) => Array.from({ length: 5 }, () => tonePt(fc, q));
const TONE_MIC_CAL = {
  main: [1, 5, 8],
  layout: [
    { type: 'HP', fc: 100, q: 0.7, gain: 0 }, { type: 'LS', fc: 150, q: 0.7, gain: 0 },
    { type: 'PK', fc: 250, q: 1, gain: 0 }, { type: 'PK', fc: 400, q: 1, gain: 0 },
    { type: 'PK', fc: 700, q: 1, gain: 0 }, { type: 'PK', fc: 1200, q: 1, gain: 0 },
    { type: 'PK', fc: 2000, q: 1, gain: 0 }, { type: 'PK', fc: 3200, q: 1, gain: 0 },
    { type: 'HS', fc: 5000, q: 0.7, gain: 0 },
  ],
  boost: [[0, 6, 3, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 2, 6, 3, 0, 0], [0, 0, 0, 0, 0, 0, 0, 3, 7]],
  cut: [[0, -8, -4, -1, 0, 0, 0, 0, 0], [0, 0, 0, -1, -3, -6, -3, 0, 0], [0, 0, 0, 0, 0, 0, -1, -3, -7]],
  curve: [
    { boost: toneFlat(150, 0.7), cut: toneFlat(150, 0.7) },
    { boost: toneFlat(1200, 1), cut: toneFlat(1200, 1) },
    { boost: toneFlat(5000, 0.7), cut: toneFlat(5000, 0.7) },
  ],
};
const TONE_MIC_STORE = { mic1: 'spToneCalMic1', mic2: 'spToneCalMic2' };

/* Bảng 'music' dùng chung cho Trái / Phải / Sub; 'mic1', 'mic2' mỗi mic một bảng. */
function toneCalKey(side) {
  return /^mic/.test(side) ? side : 'music';
}
function toneCalDefault(key) {
  return key === 'music' ? TONE_DEFAULT_CAL : TONE_MIC_CAL;
}
function toneCalOf(key) {
  return key === 'music' ? toneCal : toneMicCal[key];
}
function toneCalSides(key) {
  return key === 'music' ? ['l', 'r', 'sub'] : [key];
}
function toneCalFor(side) {
  return toneCalOf(toneCalKey(side));
}
// Dải HP (cắt trầm của mic) khóa loại, không có gain, núm không tác động.
function toneTypesAt(D, i) {
  return D.layout[i].type === 'HP' ? ['HP'] : TONE_TYPES_ALLOWED;
}

function toneNum(value, lo, hi, fallback, decimals) {
  const n = Number(value);
  if (value === '' || value == null || !Number.isFinite(n)) return fallback;
  const f = 10 ** decimals;
  return Math.round(Math.max(lo, Math.min(hi, n)) * f) / f;
}

/* Bảng đọc từ bộ nhớ điện thoại được kiểm tra từng ô; ô hỏng lấy giá trị mặc định. */
function sanitizeToneCal(raw, D = TONE_DEFAULT_CAL) {
  const point = (r, d) => ({ fc: toneNum(r?.fc, 20, 20000, d.fc, 0), q: toneNum(r?.q, 0.1, 10, d.q, 2) });
  const hp = (i) => D.layout[i].type === 'HP';
  return {
    ...(D.main ? { main: D.main.slice() } : {}),
    layout: D.layout.map((d, i) => {
      const r = raw?.layout?.[i] || {};
      return {
        type: toneTypesAt(D, i).includes(r.type) ? r.type : d.type,
        ...point(r, d),
        gain: hp(i) ? 0 : toneNum(r.gain, -18, 18, d.gain, 1),
      };
    }),
    boost: D.boost.map((row, k) => row.map((d, i) => (hp(i) ? 0 : toneNum(raw?.boost?.[k]?.[i], -18, 18, d, 1)))),
    cut: D.cut.map((row, k) => row.map((d, i) => (hp(i) ? 0 : toneNum(raw?.cut?.[k]?.[i], -18, 18, d, 1)))),
    curve: D.curve.map((c, k) => ({
      boost: c.boost.map((d, i) => point(raw?.curve?.[k]?.boost?.[i], d)),
      cut: c.cut.map((d, i) => point(raw?.curve?.[k]?.cut?.[i], d)),
    })),
  };
}

function loadToneCal(storeKey = TONE_STORE_KEY, D = TONE_DEFAULT_CAL) {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (raw) return sanitizeToneCal(raw, D);
  } catch (_) { /* dữ liệu hỏng: dùng mặc định */ }
  return sanitizeToneCal(D, D);
}

let toneCal = loadToneCal();
const toneMicCal = {
  mic1: loadToneCal(TONE_MIC_STORE.mic1, TONE_MIC_CAL),
  mic2: loadToneCal(TONE_MIC_STORE.mic2, TONE_MIC_CAL),
};
let toneCalVersion = 0;
let toneSide = 'l';
let toneLinked = true;
try { toneLinked = localStorage.getItem(TONE_LINK_KEY) !== '0'; } catch (_) { toneLinked = true; }
let toneLinkedMic = true;
try { toneLinkedMic = localStorage.getItem('spToneLinkMic') !== '0'; } catch (_) { toneLinkedMic = true; }
const toneValues = {};
const toneInferCache = {};
const toneUi = [];
let toneDragging = false;

function setToneCalOf(key, cal) {
  if (key === 'music') toneCal = cal;
  else toneMicCal[key] = cal;
  toneCalVersion += 1;
  try { localStorage.setItem(key === 'music' ? TONE_STORE_KEY : TONE_MIC_STORE[key], JSON.stringify(cal)); } catch (_) { /* bỏ qua */ }
}

/* Tần số / Q của dải chính theo số nấc lệch khỏi giữa (0..5); Hz nội suy log, Q tuyến tính. */
function toneMainParams(k, n, cal = toneCalFor(toneSide)) {
  const lay = cal.layout[(cal.main || TONE_MAIN)[k]];
  const off = Math.min(5, Math.abs(n - 5));
  const pts = [{ fc: lay.fc, q: lay.q }, ...(n >= 5 ? cal.curve[k].boost : cal.curve[k].cut)];
  const i = Math.min(4, Math.floor(off));
  const t = off - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { fc: Math.round(a.fc * Math.pow(b.fc / a.fc, t)), q: Math.round((a.q + (b.q - a.q) * t) * 100) / 100 };
}

/* 9 dải đích cho 3 vị trí núm: gain nền + tổng công thức của các núm, giới hạn ±18 dB. */
function toneTarget(values, cal = toneCal) {
  const maxFc = Math.floor(getEqMaxFreq()) - 1;
  const main = cal.main || TONE_MAIN;
  return cal.layout.map((lay, i) => {
    let gain = lay.gain;
    let fc = lay.fc;
    let q = lay.q;
    values.forEach((n, k) => {
      const d = (n - 5) / 5;
      gain += d >= 0 ? d * cal.boost[k][i] : -d * cal.cut[k][i];
      if (main[k] === i) ({ fc, q } = toneMainParams(k, n, cal));
    });
    return { type: lay.type, fc: Math.min(maxFc, fc), q, gain: Math.round(Math.max(DB_MIN, Math.min(DB_MAX, gain)) * 100) / 100 };
  });
}

function toneMatches(bands, values, cal = toneCal) {
  return toneTarget(values, cal).every((t, i) => Math.abs(t.gain - bands[i].gain) < 0.03
    && Math.abs(t.q - bands[i].q) < 0.01
    && Math.abs(t.fc - Math.round(bands[i].fc)) <= 1);
}

/* Suy ra vị trí 3 núm từ EQ của kênh: thử vị trí đã biết trước, rồi dò hết 21³ tổ hợp. */
function inferTone(side) {
  const bands = getPreampBands(side);
  const cal = toneCalFor(side);
  const sig = `${toneCalVersion}#${bands.map((b) => `${b.active ? 1 : 0}${b.type}${Math.round(b.fc)}:${Number(b.q).toFixed(3)}:${Number(b.gain).toFixed(3)}`).join('|')}`;
  if (toneInferCache[side]?.sig === sig) return toneInferCache[side].result;
  let result = { state: 'off' };
  if (bands.length === 9 && bands.every((b, i) => b.active && b.type === cal.layout[i].type)) {
    result = { state: 'custom' };
    if (toneValues[side] && toneMatches(bands, toneValues[side], cal)) {
      result = { state: 'ok', values: toneValues[side].slice() };
    } else {
      const steps = [];
      for (let n = 0; n <= 10; n += TONE_STEP) steps.push(n);
      search: for (const a of steps) {
        for (const b of steps) {
          for (const c of steps) {
            if (toneMatches(bands, [a, b, c], cal)) { result = { state: 'ok', values: [a, b, c] }; break search; }
          }
        }
      }
    }
  }
  if (result.state === 'ok') toneValues[side] = result.values.slice();
  toneInferCache[side] = { sig, result };
  return result;
}

function toneSidesFor(side) {
  if (/^mic/.test(side)) return toneLinkedMic ? ['mic1', 'mic2'] : [side];
  return toneLinked && (side === 'l' || side === 'r') ? ['l', 'r'] : [side];
}

/* Ghi 9 dải đích vào kênh và gửi các dải đã đổi. live = đang xoay: gửi gộp, chưa vẽ lại bảng. */
function applyToneValues(sides, values, live) {
  sides.forEach((side) => {
    const target = toneTarget(values, toneCalFor(side));
    const bands = getPreampBands(side);
    const changed = [];
    target.forEach((t, i) => {
      const b = bands[i];
      if (!b.active || b.type !== t.type || Math.round(b.fc) !== t.fc
        || Math.abs(b.q - t.q) > 0.001 || Math.abs(b.gain - t.gain) > 0.001) {
        Object.assign(b, { active: true, type: t.type, fc: t.fc, q: t.q, gain: t.gain });
        changed.push(i);
      }
    });
    toneValues[side] = values.slice();
    if (connected) changed.forEach((i) => sendTx(eqBandTag(side, i), { coalesceKey: `tone:${side}:${i}` }));
  });
  if (!connected) setTxStatus('chưa kết nối, chỉ đổi trên App', 'warn');
  if (!live) {
    sides.forEach((side) => {
      syncBandChipUI(side);
      renderPreampRows(side);
      renderEqLine(side);
    });
  }
}

function currentToneValues() {
  return toneUi.map((ui) => ui.value);
}

/* ---- Núm xoay SVG: 0 ở −135°, 5 ở đỉnh, 10 ở +135° ---- */
function tonePolar(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [60 + r * Math.sin(rad), 60 - r * Math.cos(rad)];
}

function toneArc(r, fromDeg, toDeg) {
  const [x1, y1] = tonePolar(r, fromDeg);
  const [x2, y2] = tonePolar(r, toDeg);
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  const sweep = toDeg >= fromDeg ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function formatToneStep(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function setKnobUi(k, n) {
  const ui = toneUi[k];
  if (!ui) return;
  ui.value = n;
  const deg = -135 + n * 27;
  ui.arc.setAttribute('d', Math.abs(deg) < 0.01 ? '' : toneArc(52, 0, deg));
  ui.arc.classList.toggle('cut', n < 5);
  ui.pointer.setAttribute('transform', `rotate(${deg} 60 60)`);
  ui.svg.setAttribute('aria-valuenow', String(n));
  ui.label.textContent = formatToneStep(n);
  const p = toneMainParams(k, n);
  ui.detail.textContent = `${p.fc >= 1000 ? `${(p.fc / 1000).toFixed(p.fc % 1000 ? 1 : 0)} kHz` : `${p.fc} Hz`} · Q ${p.q.toFixed(2)}`;
}

function buildToneKnob(k) {
  const ticks = [];
  for (let n = 0; n <= 10; n += 1) {
    const deg = -135 + n * 27;
    const [x1, y1] = tonePolar(n % 5 === 0 ? 40 : 43, deg);
    const [x2, y2] = tonePolar(47, deg);
    ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="tk-tick${n % 5 === 0 ? ' major' : ''}"/>`);
  }
  const labels = [0, 5, 10].map((n) => {
    const [x, y] = tonePolar(57, -135 + n * 27);
    return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" class="tk-num">${n}</text>`;
  }).join('');
  const host = document.createElement('div');
  host.className = 'tk';
  host.innerHTML = `<svg viewBox="0 0 120 120" class="tk-svg" role="slider" tabindex="0" aria-label="${TONE_NAMES[k]}"
      aria-valuemin="0" aria-valuemax="10" aria-valuenow="5">
      <defs><radialGradient id="tk-grad-${k}" cx="38%" cy="32%" r="75%">
        <stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#d3d9dd"/><stop offset="1" stop-color="#8f9aa2"/></radialGradient></defs>
      <path d="${toneArc(52, -135, 135)}" class="tk-track"/>
      <path d="" class="tk-arc"/>
      ${ticks.join('')}${labels}
      <circle cx="60" cy="60" r="34" fill="url(#tk-grad-${k})" class="tk-cap"/>
      <line x1="60" y1="33" x2="60" y2="46" class="tk-pointer"/>
    </svg>
    <div class="tk-name">${TONE_NAMES[k].toUpperCase()}</div>
    <div class="tk-value">5</div>
    <div class="tk-detail"></div>
    <div class="tk-steps"><button type="button" data-step="-0.5" aria-label="Giảm ${TONE_NAMES[k]}">−</button><button type="button" data-step="0.5" aria-label="Tăng ${TONE_NAMES[k]}">+</button></div>`;
  const svg = host.querySelector('svg');
  const ui = {
    svg, arc: host.querySelector('.tk-arc'), pointer: host.querySelector('.tk-pointer'),
    label: host.querySelector('.tk-value'), detail: host.querySelector('.tk-detail'), value: 5, timer: null,
  };
  toneUi[k] = ui;

  const enabled = () => inferTone(toneSide).state === 'ok' || toneDragging;
  const clampStep = (n) => Math.max(0, Math.min(10, Math.round(n / TONE_STEP) * TONE_STEP));
  const commit = () => applyToneValues(toneSidesFor(toneSide), currentToneValues(), false);
  const commitLater = () => {
    clearTimeout(ui.timer);
    ui.timer = setTimeout(() => { ui.timer = null; commit(); }, 250);
  };
  const angleOf = (event) => {
    const r = svg.getBoundingClientRect();
    const x = event.clientX - (r.left + r.width / 2);
    const y = event.clientY - (r.top + r.height / 2);
    return { a: (Math.atan2(x, -y) * 180) / Math.PI, d: Math.hypot(x, y) / (r.width / 120) };
  };
  let drag = null;
  let liveTimer = null;
  svg.addEventListener('pointerdown', (event) => {
    if (!enabled()) return;
    event.preventDefault();
    const p = angleOf(event);
    drag = { last: p.a, acc: 0, start: ui.value, moved: false };
    toneDragging = true;
    try { svg.setPointerCapture(event.pointerId); } catch (_) { /* con trỏ đã nhả */ }
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const p = angleOf(event);
    if (p.d < 12) return; // quá gần tâm: góc không ổn định
    let delta = p.a - drag.last;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    drag.last = p.a;
    drag.acc += delta;
    const next = clampStep(drag.start + drag.acc / 27);
    if (next === ui.value) return;
    drag.moved = true;
    setKnobUi(k, next);
    if (!liveTimer) {
      liveTimer = setTimeout(() => {
        liveTimer = null;
        if (drag) applyToneValues(toneSidesFor(toneSide), currentToneValues(), true);
      }, 90);
    }
  });
  const endDrag = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    toneDragging = false;
    clearTimeout(liveTimer);
    liveTimer = null;
    if (moved) commit();
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('dblclick', () => { if (enabled()) { setKnobUi(k, 5); commit(); } });
  svg.addEventListener('wheel', (event) => {
    if (!enabled()) return;
    event.preventDefault();
    setKnobUi(k, clampStep(ui.value + (event.deltaY < 0 ? TONE_STEP : -TONE_STEP)));
    commitLater();
  }, { passive: false });
  svg.addEventListener('keydown', (event) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (!step || !enabled()) return;
    event.preventDefault();
    setKnobUi(k, clampStep(ui.value + step * TONE_STEP));
    commitLater();
  });
  host.querySelectorAll('.tk-steps button').forEach((btn) => btn.addEventListener('click', () => {
    if (!enabled()) return;
    setKnobUi(k, clampStep(ui.value + Number(btn.dataset.step)));
    commit();
  }));
  return host;
}

/* ---- Chọn kênh ---- */
function toneChannelLabels() {
  return currentTopologyMode === 1
    ? { l: 'Kênh 1', r: 'Kênh 2', sub: 'Kênh 3', mic1: 'Mic 1', mic2: 'Mic 2' }
    : { l: 'Trái (L)', r: 'Phải (R)', mic1: 'Mic 1', mic2: 'Mic 2' };
}

function renderToneChannelPicker() {
  const host = document.getElementById('tone-ch');
  if (!host) return;
  const labels = toneChannelLabels();
  if (!labels[toneSide]) toneSide = 'l';
  const pair = /^mic/.test(toneSide) ? ['mic1', 'mic2'] : ['l', 'r'];
  const linked = pair[0] === 'mic1' ? toneLinkedMic : toneLinked;
  const shownSide = linked && toneSide === pair[1] ? pair[0] : toneSide;
  host.querySelectorAll('button[data-side]').forEach((btn) => {
    const side = btn.dataset.side;
    btn.hidden = !labels[side];
    if (labels[side]) btn.textContent = labels[side];
    const on = side === shownSide || (linked && shownSide === pair[0] && side === pair[1]);
    btn.classList.toggle('active', on);
  });
  const link = document.getElementById('tone-link');
  if (link) link.checked = linked;
  const linkText = document.getElementById('tone-link-text');
  if (linkText) linkText.textContent = `${labels[pair[0]]} và ${labels[pair[1]]} chỉnh giống nhau`;
}

/* ---- Bảng hiệu chỉnh ---- */
function toneInput(attrs, value, step, extra = '') {
  const data = Object.entries(attrs).map(([key, v]) => `data-${key}="${v}"`).join(' ');
  return `<input type="number" inputmode="decimal" step="${step}" ${data} value="${value}"${extra} />`;
}

function buildToneCal() {
  const host = document.getElementById('tone-cal');
  if (!host) return;
  const key = toneCalKey(toneSide);
  const cal = toneCalOf(key);
  const D = toneCalDefault(key);
  const main = cal.main || TONE_MAIN;
  const off = (i) => (cal.layout[i].type === 'HP' ? ' disabled' : '');
  const summary = host.closest('details')?.querySelector('summary');
  if (summary) summary.textContent = key === 'music' ? 'Hiệu chỉnh núm' : `Hiệu chỉnh núm – ${key === 'mic1' ? 'Mic 1' : 'Mic 2'}`;
  const undo = document.getElementById('btn-tone-undo');
  if (undo) undo.hidden = toneUndoCal?.key !== key;
  const head = `<tr><th></th>${cal.layout.map((_, i) => `<th>F${i}</th>`).join('')}</tr>`;
  const layoutRows = [
    ['Loại', (i) => `<select data-t="layout" data-i="${i}" data-f="type"${off(i)}>${toneTypesAt(D, i).map((t) => `<option${cal.layout[i].type === t ? ' selected' : ''}>${t}</option>`).join('')}</select>`],
    ['Tần số (Hz)', (i) => toneInput({ t: 'layout', i, f: 'fc' }, cal.layout[i].fc, 1)],
    ['Q', (i) => toneInput({ t: 'layout', i, f: 'q' }, cal.layout[i].q, 0.05)],
    ['Gain nền (dB)', (i) => toneInput({ t: 'layout', i, f: 'gain' }, cal.layout[i].gain, 0.5, off(i))],
  ].map(([name, cell]) => `<tr><th>${name}</th>${cal.layout.map((_, i) => `<td>${cell(i)}</td>`).join('')}</tr>`).join('');
  const recipeRows = TONE_NAMES.map((name, k) => ['boost', 'cut'].map((dir) => `<tr><th>${name} ${dir === 'boost' ? 'tăng (nấc 10)' : 'giảm (nấc 0)'}</th>${
    cal[dir][k].map((v, i) => `<td class="${main[k] === i ? 'tone-main' : ''}">${toneInput({ t: dir, k, i }, v, 0.5, off(i))}</td>`).join('')}</tr>`).join('')).join('');
  const curveTables = TONE_NAMES.map((name, k) => {
    const rows = [['boost', 'fc', 'Tăng · Hz'], ['boost', 'q', 'Tăng · Q'], ['cut', 'fc', 'Giảm · Hz'], ['cut', 'q', 'Giảm · Q']]
      .map(([dir, f, label]) => `<tr><th>${label}</th><td class="tone-cal-same">${cal.layout[main[k]][f]}</td>${
        cal.curve[k][dir].map((p, i) => `<td>${toneInput({ t: 'curve', k, dir, i, f }, p[f], f === 'q' ? 0.05 : 1)}</td>`).join('')}</tr>`).join('');
    return `<div class="tone-cal-sub"><b>${name}</b> · dải chính F${main[k]}
      <div class="tone-cal-scroll"><table class="tone-cal-table">
        <tr><th>Nấc</th><th>5</th>${[1, 2, 3, 4, 5].map((o) => `<th>${5 + o} / ${5 - o}</th>`).join('')}</tr>${rows}
      </table></div></div>`;
  }).join('');
  const micNote = key === 'music' ? '' : '<p class="system-note">F0 là bộ lọc cắt trầm (HP) của mic: cắt bớt sub, bass, tiếng ù và tiếng phụt hơi. Tần số càng cao cắt càng nhiều (giọng nam thường 80–120 Hz, giọng nữ 120–180 Hz). Núm không tác động dải này. Bảng này chỉ dùng cho mic đang chọn.</p>';
  host.innerHTML = `<h4>1. Bố cục 9 dải (khi cả 3 núm ở nấc 5)</h4>
    <div class="tone-cal-scroll"><table class="tone-cal-table">${head}${layoutRows}</table></div>${micNote}
    <h4>2. Công thức núm: dB của từng dải khi xoay hết cỡ</h4>
    <div class="tone-cal-scroll"><table class="tone-cal-table">${head}${recipeRows}</table></div>
    <p class="system-note">Ô tô màu là dải chính của núm. Xoay giữa chừng thì các dải đổi theo tỉ lệ. Nhiều núm cùng tác động một dải thì cộng dồn, tối đa ±18 dB. Tăng trên +12 dB dễ rè, nên giảm âm lượng kênh để bù.</p>
    <h4>3. Tần số / Q của dải chính theo nấc</h4>${curveTables}
    <p class="system-note">Cột "6 / 4" nghĩa là: hàng Tăng dùng ở nấc 6, hàng Giảm dùng ở nấc 4. Giữa 2 nấc App tự chuyển mượt.</p>`;
  host.querySelectorAll('input, select').forEach((el) => el.addEventListener('change', () => onToneCalChange(el)));
}

/* Sửa bảng: giữ nguyên vị trí núm của các kênh đang dùng bảng này, tính lại EQ và gửi. */
function onToneCalChange(el) {
  const key = toneCalKey(toneSide);
  const keep = {};
  toneCalSides(key).forEach((side) => {
    const res = inferTone(side);
    if (res.state === 'ok') keep[side] = res.values;
  });
  const raw = JSON.parse(JSON.stringify(toneCalOf(key)));
  const { t, k, i, f, dir } = el.dataset;
  if (el.value.trim() !== '') {
    if (t === 'layout') raw.layout[i][f] = f === 'type' ? el.value : Number(el.value);
    else if (t === 'curve') raw.curve[k][dir][i][f] = Number(el.value);
    else raw[t][k][i] = Number(el.value);
  }
  setToneCalOf(key, sanitizeToneCal(raw, toneCalDefault(key)));
  Object.entries(keep).forEach(([side, values]) => applyToneValues([side], values, false));
  buildToneCal();
  refreshTone();
}

function refreshTone() {
  if (!toneUi.length) return;
  renderToneChannelPicker();
  const res = inferTone(toneSide);
  const ok = res.state === 'ok';
  const off = document.getElementById('tone-off');
  const offText = document.getElementById('tone-off-text');
  const enableBtn = document.getElementById('btn-tone-enable');
  if (off) off.hidden = ok;
  if (offText) offText.textContent = res.state === 'custom'
    ? 'EQ kênh này đã được chỉnh ở nơi khác nên không khớp với vị trí núm.'
    : `Kênh này chưa dùng 3 núm. Bật sẽ đặt lại cả 9 dải EQ của kênh theo bố cục 3 núm (phần chỉnh EQ hiện tại của kênh sẽ được thay)${/^mic/.test(toneSide) ? '; mic vẫn giữ bộ lọc cắt trầm (HP) ở F0' : ''}.`;
  if (enableBtn) enableBtn.textContent = res.state === 'custom' ? 'Đặt lại 3 núm về giữa' : 'Bật 3 núm cho kênh này';
  document.getElementById('tone-knobs')?.classList.toggle('tone-disabled', !ok);
  if (!toneDragging) {
    toneUi.forEach((ui, k) => {
      if (!ui.timer) setKnobUi(k, ok ? res.values[k] : 5);
      ui.svg.setAttribute('aria-disabled', ok ? 'false' : 'true');
    });
  }
}

function selectToneSide(side) {
  const changed = toneCalKey(side) !== toneCalKey(toneSide);
  toneSide = side;
  if (changed) {
    // Đổi sang bảng khác: đóng ô xuất / nhập của bảng cũ để khỏi dán nhầm.
    const box = document.getElementById('tone-export');
    if (box) box.hidden = true;
    showToneImportRow(false);
    setToneImportMsg('');
    buildToneCal();
  }
  refreshTone();
}

document.getElementById('tone-ch')?.querySelectorAll('button[data-side]').forEach((btn) => {
  btn.addEventListener('click', () => selectToneSide(btn.dataset.side));
});
document.getElementById('tone-link')?.addEventListener('change', (event) => {
  if (/^mic/.test(toneSide)) {
    toneLinkedMic = event.target.checked;
    try { localStorage.setItem('spToneLinkMic', toneLinkedMic ? '1' : '0'); } catch (_) { /* bỏ qua */ }
  } else {
    toneLinked = event.target.checked;
    try { localStorage.setItem(TONE_LINK_KEY, toneLinked ? '1' : '0'); } catch (_) { /* bỏ qua */ }
  }
  refreshTone();
});
document.getElementById('btn-tone-enable')?.addEventListener('click', () => {
  applyToneValues(toneSidesFor(toneSide), [5, 5, 5], false);
});
let toneUndoCal = null;

/* Đổi bảng núm nhưng giữ nguyên vị trí núm đang có trên từng kênh, rồi gửi EQ theo bảng mới. */
function replaceToneCal(next) {
  const key = toneCalKey(toneSide);
  const keep = {};
  toneCalSides(key).forEach((side) => {
    const res = inferTone(side);
    if (res.state === 'ok') keep[side] = res.values;
  });
  toneUndoCal = { key, cal: JSON.parse(JSON.stringify(toneCalOf(key))) };
  setToneCalOf(key, next);
  Object.entries(keep).forEach(([side, values]) => applyToneValues([side], values, false));
  buildToneCal();
  refreshTone();
  const undo = document.getElementById('btn-tone-undo');
  if (undo) undo.hidden = false;
}

/* Bảng dán vào: bỏ chữ thừa, sửa dấu nháy cong (Zalo/Notes), bắt buộc đủ cấu trúc
 * để không âm thầm lấy giá trị mặc định cho ô bị thiếu. */
function parseToneImport(text, key = 'music') {
  const s = String(text || '').replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('Không thấy bảng trong đoạn đã dán');
  let raw;
  try { raw = JSON.parse(s.slice(a, b + 1)); } catch (_) { throw new Error('Bảng không hợp lệ (bị thiếu hoặc sai ký tự)'); }
  const mic = key !== 'music';
  if (raw && typeof raw === 'object' && (raw.kind === (mic ? 'spTone' : 'spToneMic') || (mic && raw.kind === undefined))) {
    throw new Error(mic ? 'Đây là bảng núm nhạc, không nhập vào mic' : 'Đây là bảng núm mic, không nhập vào kênh nhạc');
  }
  if (!raw || typeof raw !== 'object' || (raw.kind !== undefined && raw.kind !== (mic ? 'spToneMic' : 'spTone'))) {
    throw new Error('Đây không phải bảng núm chỉnh âm');
  }
  const D = toneCalDefault(key);
  const num = (v) => v !== '' && v !== null && typeof v !== 'boolean' && Number.isFinite(Number(v));
  const pt = (p) => !!p && num(p.fc) && num(p.q);
  const list = (arr, n, ok) => Array.isArray(arr) && arr.length === n && arr.every(ok);
  const complete = list(raw.layout, D.layout.length, (l, i) => pt(l) && num(l.gain) && toneTypesAt(D, i).includes(l.type))
    && ['boost', 'cut'].every((key) => list(raw[key], D[key].length, (row, k) => list(row, D[key][k].length, num)))
    && list(raw.curve, D.curve.length, (c, k) => ['boost', 'cut'].every((key) => list(c?.[key], D.curve[k][key].length, pt)));
  if (!complete) throw new Error('Bảng thiếu dữ liệu, không nhập');
  let clamped = 0;
  const chk = (v, lo, hi) => { if (Number(v) < lo || Number(v) > hi) clamped += 1; };
  const chkPt = (p) => { chk(p.fc, 20, 20000); chk(p.q, 0.1, 10); };
  raw.layout.forEach((l) => { chkPt(l); chk(l.gain, -18, 18); });
  ['boost', 'cut'].forEach((key) => raw[key].forEach((row) => row.forEach((v) => chk(v, -18, 18))));
  raw.curve.forEach((c) => [...c.boost, ...c.cut].forEach(chkPt));
  return { cal: sanitizeToneCal(raw, D), clamped };
}

function setToneImportMsg(text, bad = false) {
  const msg = document.getElementById('tone-import-msg');
  if (!msg) return;
  msg.hidden = !text;
  msg.textContent = text;
  msg.classList.toggle('bad', bad);
}

function showToneImportRow(on) {
  const row = document.getElementById('tone-import-row');
  if (row) row.hidden = !on;
}

document.getElementById('btn-tone-cal-default')?.addEventListener('click', () => {
  const D = toneCalDefault(toneCalKey(toneSide));
  replaceToneCal(sanitizeToneCal(D, D));
  setToneImportMsg('Đã về bảng mặc định. Bấm Hoàn tác để quay lại bảng trước.');
});
/* ===== 20261204: nút Chép cho ô xuất (bảng núm, cấu hình) ===== */
const COPY_LABEL = '📋 Chép';
const COPY_FAIL_HINT = 'Không chép tự động được: giữ tay vào ô chữ rồi chọn Sao chép.';

// Chép cả ô. execCommand chạy đồng bộ trong lần bấm (WebView iPhone cần vậy);
// không được thì thử Clipboard API. Dù kết quả thế nào, ô vẫn được bôi đen sẵn.
async function copyBoxText(box) {
  const text = box.value;
  box.focus();
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  if (ok) return true;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Kết quả chép về chậm: chỉ báo nếu ô vẫn hiện đúng bảng vừa xuất (chưa sang Nhập / Áp dụng).
function stillShowing(box, text) {
  return !!box && !box.hidden && box.readOnly && box.value === text;
}

function copyMsgFor(boxId) {
  return boxId === 'cfg-text' ? cfgMsg : setToneImportMsg;
}

function flashCopied(boxId) {
  const btn = document.querySelector(`.btn-copy[data-copy="${boxId}"]`);
  if (!btn) return;
  btn.textContent = '✓ Đã chép';
  clearTimeout(btn.copyTimer);
  btn.copyTimer = setTimeout(() => { btn.textContent = COPY_LABEL; }, 2000);
}

async function copyExportBox(boxId) {
  const box = document.getElementById(boxId);
  if (!box || box.hidden || !box.value) return false;
  const ok = await copyBoxText(box);
  if (ok) flashCopied(boxId);
  return ok;
}

document.querySelectorAll('.btn-copy').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const boxId = btn.dataset.copy;
    const ok = await copyExportBox(boxId);
    if (ok) setTxStatus(boxId === 'cfg-text' ? 'đã chép cấu hình' : 'đã chép bảng núm', 'ok');
    else copyMsgFor(boxId)(COPY_FAIL_HINT, true);
  });
});

document.getElementById('btn-tone-export')?.addEventListener('click', () => {
  const box = document.getElementById('tone-export');
  const key = toneCalKey(toneSide);
  const text = JSON.stringify({ kind: key === 'music' ? 'spTone' : 'spToneMic', v: 3, ...toneCalOf(key) });
  showToneImportRow(false);
  setToneImportMsg('');
  if (box) {
    box.hidden = false;
    box.readOnly = true;
    box.value = text;
  }
  copyExportBox('tone-export').then((ok) => {
    if (!stillShowing(box, text)) return;
    if (ok) setTxStatus('đã chép bảng núm', 'ok');
    setToneImportMsg(ok ? 'Đã chép bảng vào bộ nhớ tạm.' : COPY_FAIL_HINT, !ok);
  });
});
document.getElementById('btn-tone-import')?.addEventListener('click', () => {
  const box = document.getElementById('tone-export');
  if (!box) return;
  box.hidden = false;
  box.readOnly = false;
  box.value = '';
  box.placeholder = 'Dán bảng đã xuất vào đây';
  showToneImportRow(true);
  setToneImportMsg('Nên giảm volume trước khi bấm Áp dụng: EQ mới được gửi xuống thiết bị ngay.');
  box.focus();
});
document.getElementById('btn-tone-apply')?.addEventListener('click', () => {
  const box = document.getElementById('tone-export');
  try {
    const { cal, clamped } = parseToneImport(box?.value, toneCalKey(toneSide));
    replaceToneCal(cal);
    showToneImportRow(false);
    if (box) box.hidden = true;
    let text = 'Đã nhập bảng núm.';
    if (clamped) text += ` Đã chỉnh ${clamped} ô vượt giới hạn.`;
    if (!connected) text += ' Chưa kết nối: bảng chỉ lưu trên App.';
    setToneImportMsg(text, clamped > 0);
    setTxStatus('đã nhập bảng núm', 'ok');
  } catch (error) {
    setToneImportMsg(`${error.message}. Bảng hiện tại giữ nguyên.`, true);
  }
});
document.getElementById('btn-tone-undo')?.addEventListener('click', (event) => {
  if (!toneUndoCal || toneUndoCal.key !== toneCalKey(toneSide)) return;
  const prev = toneUndoCal;
  replaceToneCal(sanitizeToneCal(prev.cal, toneCalDefault(prev.key)));
  toneUndoCal = null;
  event.currentTarget.hidden = true;
  setToneImportMsg('Đã quay lại bảng trước đó.');
});

/* --- Khởi tạo và đồng bộ khi EQ đổi ở bất kỳ đâu (kéo đồ thị, nhận cấu hình từ mạch) --- */
GEQ_SIDES.forEach(buildGeq);
const toneKnobsHost = document.getElementById('tone-knobs');
if (toneKnobsHost) TONE_NAMES.forEach((_, k) => toneKnobsHost.appendChild(buildToneKnob(k)));
buildToneCal();

/* EQ 9 cột của kênh Sub chỉ dùng ở chế độ 3 kênh (ở 2.1 kênh Sub cần bộ lọc cắt tần). */
function updateSubGeq() {
  const ui = geqUi.sub;
  if (!ui) return;
  const threeWay = currentTopologyMode === 1;
  ui.toggle.hidden = !threeWay;
  if (!threeWay) {
    ui.card.classList.remove('geq-mode');
    return;
  }
  let saved = 'graph';
  try { saved = localStorage.getItem('eqView:sub') || 'graph'; } catch (_) { saved = 'graph'; }
  setEqView('sub', saved);
}

const renderEqLineBase = renderEqLine;
renderEqLine = function renderEqLineWithViews(target) {
  renderEqLineBase(target);
  if (GEQ_SIDES.includes(target)) {
    refreshGeq(target);
    refreshTone();
  }
};

const applyTopologyUiBase = applyTopologyUi;
applyTopologyUi = function applyTopologyUiWithViews(mode) {
  applyTopologyUiBase(mode);
  updateSubGeq();
  refreshTone();
};

let extStartUnlocked = false;
try { extStartUnlocked = localStorage.getItem(EXT_STORE_KEY) === '1'; } catch (_) { extStartUnlocked = false; }
setExtUnlocked(extStartUnlocked);
updateSubGeq();
GEQ_SIDES.forEach(refreshGeq);
refreshTone();
/* ===== 20261129: Chép cấu hình âm thanh (ẩn sau Mã kích hoạt) =====
 * Chỉ EQ nhạc, Dynamic EQ, DRC, Echo/Reverb, EQ mic. Gửi bằng đúng các gói đang dùng. */
const CFG_DYN_IDS = ['dyn-low-freq', 'dyn-high-freq', 'dyn-low-bass', 'dyn-low-treble', 'dyn-high-bass',
  'dyn-high-treble', 'dyn-th-low', 'dyn-th-normal', 'dyn-th-high', 'dyn-attack', 'dyn-release'];
const CFG_DRC_IDS = ['drc-pregain', 'drc-threshold', 'drc-ratio', 'drc-attack', 'drc-release'];
const CFG_FX_IDS = ['echo-level', 'echo-delay', 'echo-repeat', 'echo-mix',
  'rv-level', 'rv-pre-delay', 'rv-decay', 'rv-mix', 'rv-room', 'rv-damping'];
const CFG_EQ_TYPES = ['PK', 'LS', 'HS', 'LP', 'HP', 'BP', 'NOTCH'];
const CFG_GROUP_NAMES = { eq: 'EQ nhạc', dyn: 'Dynamic EQ', drc: 'DRC', fx: 'Echo/Reverb', mic: 'EQ mic', mfx: '4 hiệu ứng nhạc' };
let cfgUndo = null;
let cfgBusy = false;

function cfgReadControls(ids) {
  const out = {};
  ids.forEach((id) => { const c = document.getElementById(id); if (c) out[id] = Number(c.value); });
  return out;
}

function cfgBands(side) {
  return getPreampBands(side).map((b) => [b.active ? 1 : 0, b.type, Math.round(b.fc),
    Math.round(b.gain * 100) / 100, Math.round(b.q * 1000) / 1000]);
}

function exportSoundConfig() {
  return {
    kind: 'spConfig', v: 1, topo: currentTopologyMode,
    eq: { l: cfgBands('l'), r: cfgBands('r'), sub: cfgBands('sub') },
    mic: { mic1: cfgBands('mic1'), mic2: cfgBands('mic2') },
    dyn: { on: isToggleOn(dynEqToggle) ? 1 : 0, ...cfgReadControls(CFG_DYN_IDS) },
    drc: { on: isToggleOn(drcToggle) ? 1 : 0, ...cfgReadControls(CFG_DRC_IDS) },
    fx: cfgReadControls(CFG_FX_IDS),
  };
}

/* Kiểm tra đoạn dán: thiếu dữ liệu ở nhóm đã chọn thì từ chối cả bảng; số vượt giới hạn thì kẹp và đếm. */
function parseSoundConfig(text, groups) {
  const s = String(text || '').replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('Không thấy cấu hình trong đoạn đã dán');
  let raw;
  try { raw = JSON.parse(s.slice(a, b + 1)); } catch (_) { throw new Error('Cấu hình không hợp lệ (bị thiếu hoặc sai ký tự)'); }
  if (!raw || raw.kind !== 'spConfig') throw new Error('Đây không phải cấu hình âm thanh (có thể là bảng núm)');
  const num = (v) => v !== '' && v !== null && typeof v !== 'boolean' && Number.isFinite(Number(v));
  let clamped = 0;
  const clamp = (v, lo, hi) => {
    const n = Number(v);
    if (n < lo || n > hi) clamped += 1;
    return Math.max(lo, Math.min(hi, n));
  };
  const bands = (list, side) => {
    const ref = getPreampBands(side);
    if (Array.isArray(list) && /^mic/.test(side) && list.length === 6 && ref.length === 9) list = list.concat(cfgBands(side).slice(6));
    if (!Array.isArray(list) || list.length !== ref.length) throw new Error('Cấu hình thiếu dữ liệu EQ, không nhập');
    return list.map((x) => {
      if (!Array.isArray(x) || x.length !== 5 || ![0, 1].includes(Number(x[0])) || !CFG_EQ_TYPES.includes(x[1])
        || !num(x[2]) || !num(x[3]) || !num(x[4])) throw new Error('Cấu hình thiếu dữ liệu EQ, không nhập');
      return { active: Number(x[0]) === 1, type: x[1], fc: Math.round(clamp(x[2], 20, 20000)),
        gain: clamp(x[3], -18, 18), q: clamp(x[4], 0.1, 10) };
    });
  };
  const controls = (obj, ids, name) => {
    if (!obj || typeof obj !== 'object') throw new Error(`Cấu hình thiếu dữ liệu ${name}, không nhập`);
    const out = {};
    ids.forEach((id) => {
      const c = document.getElementById(id);
      if (!c) return;
      if (!num(obj[id])) throw new Error(`Cấu hình thiếu dữ liệu ${name}, không nhập`);
      // Ngưỡng Dynamic EQ: thanh trượt có giới hạn động theo nhau, nên kẹp theo giới hạn cố định.
      const fixed = /^dyn-th-/.test(id) ? [-90, 0] : [Number(c.min), Number(c.max)];
      out[id] = clamp(obj[id], fixed[0], fixed[1]);
    });
    return out;
  };
  const res = { eq: null, mic: null, dyn: null, drc: null, fx: null, subSkipped: false, clamped: 0 };
  if (groups.includes('eq')) {
    res.eq = { l: bands(raw.eq?.l, 'l'), r: bands(raw.eq?.r, 'r') };
    if (Number(raw.topo) === currentTopologyMode) res.eq.sub = bands(raw.eq?.sub, 'sub');
    else res.subSkipped = true;
  }
  if (groups.includes('mic')) res.mic = { mic1: bands(raw.mic?.mic1, 'mic1'), mic2: bands(raw.mic?.mic2, 'mic2') };
  if (groups.includes('dyn')) {
    if (![0, 1].includes(Number(raw.dyn?.on))) throw new Error('Cấu hình thiếu dữ liệu Dynamic EQ, không nhập');
    const d = controls(raw.dyn, CFG_DYN_IDS, 'Dynamic EQ');
    if (d['dyn-low-freq'] >= d['dyn-high-freq'] || d['dyn-th-low'] > d['dyn-th-normal']
      || d['dyn-th-normal'] > d['dyn-th-high'] || d['dyn-th-low'] >= d['dyn-th-high']) {
      throw new Error('Dynamic EQ trong cấu hình sai thứ tự ngưỡng/tần số, không nhập');
    }
    res.dyn = { on: Number(raw.dyn.on) === 1, values: d };
  }
  if (groups.includes('drc')) {
    if (![0, 1].includes(Number(raw.drc?.on))) throw new Error('Cấu hình thiếu dữ liệu DRC, không nhập');
    res.drc = { on: Number(raw.drc.on) === 1, values: controls(raw.drc, CFG_DRC_IDS, 'DRC') };
  }
  if (groups.includes('fx')) res.fx = controls(raw.fx, CFG_FX_IDS, 'Echo/Reverb');
  res.clamped = clamped;
  return res;
}

function cfgMsg(text, bad = false) {
  const msg = document.getElementById('cfg-msg');
  if (!msg) return;
  msg.hidden = !text;
  msg.textContent = text;
  msg.classList.toggle('bad', bad);
}

function cfgSetBusy(on) {
  cfgBusy = on;
  document.body.classList.toggle('cfg-busy', on);
  ['btn-cfg-export', 'btn-cfg-import', 'btn-cfg-undo', 'btn-cfg-apply'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = on;
  });
}

/* Ghi vào App rồi gửi tuần tự; trả về số gói gửi lỗi. */
async function applySoundConfig(cfg) {
  const tags = [];
  const setBands = (side, list) => {
    const ref = getPreampBands(side);
    list.forEach((b, i) => { Object.assign(ref[i], b); tags.push(eqBandTag(side, i)); });
  };
  if (cfg.eq) Object.entries(cfg.eq).forEach(([side, list]) => setBands(side, list));
  if (cfg.mic) Object.entries(cfg.mic).forEach(([side, list]) => setBands(side, list));
  if (cfg.dyn) {
    setToggleFromMcu(dynEqToggle, cfg.dyn.on);
    ['dyn-th-low', 'dyn-th-normal', 'dyn-th-high'].forEach((id) => {
      const c = document.getElementById(id);
      if (c) { c.min = '-90'; c.max = '0'; }
    });
    Object.entries(cfg.dyn.values).forEach(([id, v]) => setControlValueFromMcu(id, v));
    tags.push('dyn-sync');
  }
  if (cfg.drc) {
    setToggleFromMcu(drcToggle, cfg.drc.on);
    Object.entries(cfg.drc.values).forEach(([id, v]) => setControlValueFromMcu(id, v));
    tags.push('drc-sync');
  }
  if (cfg.fx) {
    Object.entries(cfg.fx).forEach(([id, v]) => {
      setControlValueFromMcu(id, v);
      tags.push(`${id}:${document.getElementById(id).value}`);
    });
  }
  renderMcuConfigOnInterface();
  let failed = 0;
  for (let i = 0; i < tags.length; i += 1) {
    cfgMsg(`Đang gửi ${i + 1}/${tags.length}...`);
    if (!connected) { failed += tags.length - i; break; }
    if (!(await sendTx(tags[i]))) failed += 1;
  }
  return { total: tags.length, failed };
}

function cfgSelectedGroups() {
  return [...document.querySelectorAll('[data-cfg-group]')].filter((c) => c.checked).map((c) => c.dataset.cfgGroup);
}

document.getElementById('btn-cfg-export')?.addEventListener('click', () => {
  const box = document.getElementById('cfg-text');
  const text = JSON.stringify(exportSoundConfig());
  document.getElementById('cfg-import-row').hidden = true;
  if (box) { box.hidden = false; box.readOnly = true; box.value = text; }
  copyExportBox('cfg-text').then((ok) => {
    if (!stillShowing(box, text)) return;
    if (ok) setTxStatus('đã chép cấu hình', 'ok');
    const copied = ok ? 'Đã chép vào bộ nhớ tạm.' : COPY_FAIL_HINT;
    cfgMsg(connected ? `Đã tạo cấu hình. ${copied}`
      : `Chưa kết nối: đây là thông số App đang giữ, có thể khác thiết bị. ${copied}`, !connected || !ok);
  });
});
document.getElementById('btn-cfg-import')?.addEventListener('click', () => {
  const box = document.getElementById('cfg-text');
  box.hidden = false; box.readOnly = false; box.value = '';
  box.placeholder = 'Dán cấu hình đã xuất vào đây';
  document.getElementById('cfg-import-row').hidden = false;
  cfgMsg('Chọn nhóm cần nhập. Nên giảm volume trước khi bấm Áp dụng: thông số được gửi xuống thiết bị ngay.');
  box.focus();
});
document.getElementById('btn-cfg-apply')?.addEventListener('click', async () => {
  if (cfgBusy) return;
  if (!connected || configSyncResolve) {
    cfgMsg('Cần kết nối thiết bị và đồng bộ xong thông số (67/67) mới nhập được.', true);
    return;
  }
  const groups = cfgSelectedGroups();
  if (!groups.length) { cfgMsg('Chưa chọn nhóm nào để nhập.', true); return; }
  let cfg;
  try {
    cfg = parseSoundConfig(document.getElementById('cfg-text').value, groups);
  } catch (error) {
    cfgMsg(`${error.message}. Thiết bị giữ nguyên.`, true);
    return;
  }
  const before = parseSoundConfig(JSON.stringify(exportSoundConfig()), groups);
  cfgSetBusy(true);
  try {
    const r = await applySoundConfig(cfg);
    cfgUndo = before;
    document.getElementById('btn-cfg-undo').hidden = false;
    document.getElementById('cfg-import-row').hidden = true;
    document.getElementById('cfg-text').hidden = true;
    const notes = [`Đã nhập ${groups.map((g) => CFG_GROUP_NAMES[g]).join(', ')}.`];
    if (cfg.subSkipped) notes.push('Khác kiểu đường tiếng: giữ nguyên EQ Sub/Kênh 3.');
    if (cfg.mfxSkipped) notes.push(cfg.mfxSkipped);
    if (cfg.clamped) notes.push(`Đã chỉnh ${cfg.clamped} giá trị vượt giới hạn.`);
    if (r.failed) notes.push(`${r.failed}/${r.total} gói chưa gửi được: kiểm tra kết nối rồi bấm Hoàn tác hoặc nhập lại.`);
    else notes.push('Bấm Lưu để ghi vào bộ nhớ thiết bị.');
    cfgMsg(notes.join(' '), !!(r.failed || cfg.subSkipped || cfg.clamped || cfg.mfxSkipped));
  } finally {
    cfgSetBusy(false);
  }
});
document.getElementById('btn-cfg-undo')?.addEventListener('click', async (event) => {
  if (cfgBusy || !cfgUndo) return;
  if (!connected) { cfgMsg('Cần kết nối thiết bị để hoàn tác.', true); return; }
  const btn = event.currentTarget;
  cfgSetBusy(true);
  try {
    const r = await applySoundConfig(cfgUndo);
    if (r.failed) {
      cfgMsg(`${r.failed}/${r.total} gói chưa gửi được, bấm Hoàn tác lần nữa.`, true);
    } else {
      cfgUndo = null;
      btn.hidden = true;
      cfgMsg('Đã quay lại cấu hình trước khi nhập. Bấm Lưu để ghi vào bộ nhớ thiết bị.');
    }
  } finally {
    cfgSetBusy(false);
    if (cfgUndo) btn.hidden = false;
  }
});
/* ===== 20261130: Mức ra 3 kênh (firmware có AUDIO_BLE_CAP_OUTPUT_METER) =====
 * App bật luồng đo bằng SET_EXT_PARAM (0x15, id 1) mỗi 2 s khi khung đang mở;
 * firmware tự dừng sau 5 s không được nhắc. */
const DSP_CMD_SET_EXT_PARAM = 0x15;
const DSP_EVENT_OUTPUT_METER = 0x89;
const DSP_CAP_OUTPUT_METER = 1 << 6;
const METER_KEEPALIVE_MS = 2000;
const METER_STALE_MS = 1500;
const meterState = { levels: null, gains: null, levelsAt: 0, gainsAt: 0, streaming: false };

function meterDb(ratio) {
  return ratio > 0 ? 20 * Math.log10(ratio) : -Infinity;
}

function meterFmt(db, digits = 1) {
  if (!Number.isFinite(db)) return '−∞';
  const r = Number(db.toFixed(digits)) || 0; // tránh hiện "−0"
  return (r > 0 ? '+' : '') + r.toFixed(digits).replace('-', '−');
}

function parseOutputMeter(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[2] === 0 && bytes.length >= 17) {
    meterState.levels = {
      flags: bytes[3],
      peak: [0, 1, 2].map((i) => view.getUint16(4 + i * 2, true)),
      rms: [0, 1, 2].map((i) => view.getUint16(10 + i * 2, true)),
      topology: bytes[16],
      cpu: bytes.length >= 19 ? view.getUint16(17, true) / 10 : null,
    };
    meterState.levelsAt = Date.now();
    return true;
  }
  if (bytes[2] === 1 && bytes.length >= 20) {
    meterState.gains = {
      topology: bytes[3],
      master: view.getUint16(4, true),
      trims: [0, 1, 2].map((i) => view.getUint16(6 + i * 2, true)),
      boostCdb: view.getInt16(12, true),
      limiter: [0, 1, 2].map((i) => view.getUint16(14 + i * 2, true)),
    };
    meterState.gainsAt = Date.now();
    return true;
  }
  return false;
}

/* Mức đặt (dB) của từng kênh = nhạc tổng × trim × boost. */
function meterSetDb(gains, i) {
  return meterDb(gains.master / 32767) + meterDb(gains.trims[i] / 32767) + gains.boostCdb / 100;
}

function buildMeterRows() {
  const host = document.getElementById('meter-rows');
  if (!host || host.childElementCount) return;
  for (let i = 0; i < 3; i += 1) {
    const row = document.createElement('div');
    row.className = 'meter-row';
    row.innerHTML = `<div class="meter-head"><span class="meter-name"></span>`
      + `<span class="meter-set" title="Mức đặt">—</span></div>`
      + `<div class="meter-bar"><div class="meter-fill"></div><div class="meter-peak"></div></div>`
      + `<div class="meter-info"><span class="meter-out">Ra —</span><span class="meter-clip" title="Chạm trần 0 dBFS"></span>`
      + `<span class="meter-lim"></span></div>`;
    host.appendChild(row);
  }
}

/* Thanh đo: −60 dBFS ở mép trái, 0 dBFS ở mép phải. */
function meterPct(db) {
  if (!Number.isFinite(db)) return 0;
  return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
}

function renderOutputMeter() {
  buildMeterRows();
  const rows = document.querySelectorAll('#meter-rows .meter-row');
  const now = Date.now();
  const lv = now - meterState.levelsAt < METER_STALE_MS ? meterState.levels : null;
  const gn = now - meterState.gainsAt < METER_STALE_MS ? meterState.gains : null;
  const three = (gn?.topology ?? lv?.topology ?? currentTopologyMode) === 1;
  const names = three ? ['Kênh 1', 'Kênh 2', 'Kênh 3'] : ['Trái (L)', 'Phải (R)', 'Sub'];
  rows.forEach((row, i) => {
    row.querySelector('.meter-name').textContent = names[i];
    row.querySelector('.meter-set').textContent = gn ? `Mức đặt ${meterFmt(meterSetDb(gn, i))} dB` : 'Mức đặt —';
    const rmsDb = lv ? meterDb(lv.rms[i] / 32768) : -Infinity;
    const peakDb = lv ? meterDb(lv.peak[i] / 32768) : -Infinity;
    row.querySelector('.meter-fill').style.width = `${meterPct(rmsDb)}%`;
    row.querySelector('.meter-peak').style.left = `${meterPct(peakDb)}%`;
    row.querySelector('.meter-peak').hidden = !lv || !Number.isFinite(peakDb);
    row.querySelector('.meter-out').textContent = lv
      ? `Ra ${meterFmt(rmsDb, 0)} dB · đỉnh ${meterFmt(peakDb, 0)} dB` : 'Ra —';
    row.querySelector('.meter-clip').classList.toggle('on', !!lv && (lv.flags & (1 << i)) !== 0);
    const limDb = gn ? meterDb(gn.limiter[i] / 4096) : 0;
    row.querySelector('.meter-lim').textContent = gn && limDb < -0.05 ? `Limiter ${meterFmt(limDb)} dB` : '';
  });
  const note = document.getElementById('meter-note');
  if (note) {
    if (!connected) note.textContent = 'Kết nối thiết bị để xem mức ra.';
    else if (!(firmwareCapabilities & DSP_CAP_OUTPUT_METER)) note.textContent = 'Firmware trên máy này chưa hỗ trợ đo mức ra (cần bản VOL-METER-127 trở lên).';
    else if (!lv) note.textContent = 'Đang chờ số đo từ thiết bị...';
    else note.textContent = (lv.flags & 8) ? 'Đang đo (cập nhật vài lần mỗi giây).' : 'Đang đo: chưa có tín hiệu nhạc.';
  }
  const cpu = document.getElementById('meter-cpu');
  if (cpu) {
    cpu.hidden = !(lv && lv.cpu != null);
    if (lv && lv.cpu != null) cpu.textContent = `CPU xử lý âm thanh: ${lv.cpu.toFixed(1)} %`;
  }
}

function meterPanelActive() {
  const card = document.getElementById('meter-card');
  return !!card && !card.hidden && !document.hidden
    && document.getElementById('system')?.classList.contains('active');
}

function meterTick() {
  const want = connected && meterPanelActive() && !!(firmwareCapabilities & DSP_CAP_OUTPUT_METER);
  if (want) {
    sendTx('ext-meter:1', { coalesceKey: 'ext-meter' });
    meterState.streaming = true;
  } else if (meterState.streaming) {
    meterState.streaming = false;
    if (connected) sendTx('ext-meter:0', { coalesceKey: 'ext-meter' });
  }
  if (meterPanelActive()) renderOutputMeter();
}

{
  const baseRx = handleBleRxNotification;
  handleBleRxNotification = function (event) {
    const value = event?.target?.value;
    if (value?.byteLength >= 3) {
      const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_OUTPUT_METER) {
        if (parseOutputMeter(bytes) && meterPanelActive()) renderOutputMeter();
        return;
      }
    }
    baseRx(event);
  };
  const baseBuild = buildBlePacket;
  buildBlePacket = function (tag) {
    const m = /^ext-meter:([01])$/.exec(tag);
    if (m) {
      lastPacketError = '';
      return Uint8Array.of(0xa5, DSP_CMD_SET_EXT_PARAM, 0x01, Number(m[1]), 0x00);
    }
    return baseBuild(tag);
  };
}
setInterval(meterTick, METER_KEEPALIVE_MS);
document.querySelectorAll('.tab[data-panel="system"]').forEach((tab) => tab.addEventListener('click', () => setTimeout(meterTick, 0)));
/* ===== 20261130: Boost (nhạc 3 kênh, mic 1+2) + Nén mic chỉnh được =====
 * Firmware có AUDIO_BLE_CAP_EXT_CONFIG: đọc bằng GET_EXT (0x16) -> event 0x8A,
 * ghi bằng SET_EXT_PARAM (0x15). Thanh trượt tạo bằng JS để bộ xử lý chung
 * của các input range không gửi nhầm gói. */
const DSP_CMD_GET_EXT = 0x16;
const DSP_EVENT_EXT_SNAPSHOT = 0x8a;
const DSP_CAP_EXT_CONFIG = 1 << 7;
const FX_EXT_ID = {
  vbOn: 0x20, vbCut: 0x21, vbInt: 0x22, vbEnh: 0x23,
  excOn: 0x30, excCut: 0x31, excDry: 0x32, excWet: 0x33,
  llcOn: 0x40, llcThr: 0x41, llcGain: 0x42, llcAtk: 0x43, llcRel: 0x44,
  tdOn: 0x50, tdInt: 0x51,
};
const EXT_ID = { musicBoost: 2, micBoost: 3, compOn: 0x10, compThr: 0x11, compRatio: 0x12, compAtk: 0x13, compRel: 0x14, compPre: 0x15, ...FX_EXT_ID };
const MICCOMP_DEFAULT = { on: 1, thr: -1800, ratio: 6, atk: 1, rel: 220, pre: 194 };
let extState = null;
let extFxEarly = null;

function extSupported() {
  return !!(firmwareCapabilities & DSP_CAP_EXT_CONFIG);
}

function parseExtSnapshot(bytes) {
  if (bytes.length < 20) return false;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[3] === 1) {
    // Trang 1 tới trước trang 0: giữ riêng, trang 0 sẽ gộp vào.
    Object.assign(extState || (extFxEarly = {}), {
      fxOk: true,
      vbOn: bytes[4] & 1, vbEnh: (bytes[4] >> 1) & 1, excOn: (bytes[4] >> 2) & 1,
      llcOn: (bytes[4] >> 3) & 1, tdOn: (bytes[4] >> 4) & 1,
      vbInt: bytes[5], tdInt: bytes[6], excDry: bytes[7], excWet: bytes[8],
      vbCut: v.getUint16(9, true), excCut: bytes[11] * 100,
      llcThr: v.getInt16(12, true), llcGain: v.getInt16(14, true),
      llcAtk: v.getUint16(16, true), llcRel: v.getUint16(18, true),
    });
    return !!extState;
  }
  if (bytes[3] !== 0) return false;
  const fxKeep = extState && extState.fxOk ? Object.fromEntries(Object.keys(FX_EXT_ID).concat('fxOk').map((k) => [k, extState[k]])) : (extFxEarly || {});
  extFxEarly = null;
  extState = { ...fxKeep,
    musicBoost: v.getInt16(4, true), micBoost: v.getInt16(6, true),
    compOn: bytes[8], compRatio: bytes[9], compThr: v.getInt16(10, true),
    compAtk: v.getUint16(12, true), compRel: v.getUint16(14, true),
    compPre: v.getInt16(16, true), boostMax: v.getInt16(18, true) || 1200,
  };
  return true;
}

function sendExt(key, value, delay = 120) {
  if (extState) extState[key] = value;
  scheduleControlTx(`ext:${EXT_ID[key]}:${Math.round(value)}`, `ext:${key}`, delay);
}

function extSlider(host, opt) {
  const wrap = document.createElement('label');
  wrap.className = 'ext-slider';
  wrap.innerHTML = `<span class="ext-slider-name">${opt.label}</span><input type="range" min="${opt.min}" max="${opt.max}" step="${opt.step}" /><span class="ext-slider-val"></span>`;
  const input = wrap.querySelector('input');
  const val = wrap.querySelector('.ext-slider-val');
  const show = () => { val.textContent = opt.fmt(Number(input.value)); };
  input.addEventListener('input', () => { show(); opt.onInput(Number(input.value)); });
  host.appendChild(wrap);
  return { set: (x) => { input.value = String(x); show(); }, input };
}

const extUi = {};

function buildBoostBox() {
  const box = document.getElementById('boost-box');
  if (!box || box.childElementCount) return;
  box.innerHTML = '<h4>Boost âm lượng</h4><p class="system-note boost-off-note" hidden></p><div class="ext-sliders"></div>'
    + '<p class="system-note boost-warn" hidden></p>'
    + '<p class="system-note">Boost tăng độ to sau núm tổng; limiter ở cuối mỗi kênh chặn méo, nên mở càng cao tiếng càng bị nén. Bấm <strong>Lưu</strong> để giữ sau khi tắt nguồn.</p>';
  const host = box.querySelector('.ext-sliders');
  const fmtDb = (x) => `+${x.toFixed(1)} dB`;
  extUi.musicBoost = extSlider(host, { label: 'Nhạc (3 kênh)', min: 0, max: 12, step: 0.5, fmt: fmtDb,
    onInput: (x) => { sendExt('musicBoost', x * 100); renderBoostWarn(); } });
  extUi.micBoost = extSlider(host, { label: 'Mic 1 + Mic 2', min: 0, max: 12, step: 0.5, fmt: fmtDb,
    onInput: (x) => { sendExt('micBoost', x * 100); renderBoostWarn(); } });
}

function renderBoostWarn() {
  const warn = document.querySelector('#boost-box .boost-warn');
  if (!warn || !extState) return;
  const parts = [];
  if (extState.musicBoost > 0) parts.push(`Nhạc đang Boost +${(extState.musicBoost / 100).toFixed(1)} dB: loa và ampli chịu công suất cao hơn, nghe thử ở mức vừa trước khi mở to.`);
  if (extState.micBoost > 0) parts.push(`Mic đang Boost +${(extState.micBoost / 100).toFixed(1)} dB: dễ hú (rít) khi đứng gần loa; hạ Boost hoặc bật Chống hú nếu bị hú.`);
  warn.hidden = !parts.length;
  warn.textContent = parts.join(' ');
}

function buildMicCompCard() {
  const body = document.getElementById('miccomp-body');
  if (!body || body.childElementCount) return;
  body.innerHTML = '<label class="ext-check"><input type="checkbox" id="miccomp-on" /> Bật nén mic</label>'
    + '<div class="ext-sliders"></div>'
    + '<div class="tone-cal-actions"><button type="button" id="btn-miccomp-default">Về mặc định</button></div>'
    + '<p class="system-note">Nén làm giọng đều hơn: nói nhỏ vẫn rõ, hát to không bị vọt. Mặc định giống bản firmware cũ (−18 dB, 6:1, 1 ms, 220 ms, +1.94 dB). Bấm <strong>Lưu</strong> để giữ.</p>';
  const host = body.querySelector('.ext-sliders');
  extUi.compThr = extSlider(host, { label: 'Ngưỡng', min: -60, max: 0, step: 1, fmt: (x) => `${x} dB`.replace('-', '−'), onInput: (x) => sendExt('compThr', x * 100) });
  extUi.compRatio = extSlider(host, { label: 'Tỉ lệ', min: 1, max: 20, step: 1, fmt: (x) => `${x}:1`, onInput: (x) => sendExt('compRatio', x) });
  extUi.compAtk = extSlider(host, { label: 'Attack', min: 1, max: 500, step: 1, fmt: (x) => `${x} ms`, onInput: (x) => sendExt('compAtk', x) });
  extUi.compRel = extSlider(host, { label: 'Release', min: 10, max: 2000, step: 10, fmt: (x) => `${x} ms`, onInput: (x) => sendExt('compRel', x) });
  extUi.compPre = extSlider(host, { label: 'Pregain', min: -12, max: 12, step: 0.1, fmt: (x) => `${x > 0 ? '+' : ''}${x.toFixed(1)} dB`.replace('-', '−'), onInput: (x) => sendExt('compPre', x * 100) });
  document.getElementById('miccomp-on').addEventListener('change', (e) => sendExt('compOn', e.target.checked ? 1 : 0, 0));
  document.getElementById('btn-miccomp-default').addEventListener('click', () => {
    const d = MICCOMP_DEFAULT;
    [['compOn', d.on], ['compThr', d.thr], ['compRatio', d.ratio], ['compAtk', d.atk], ['compRel', d.rel], ['compPre', d.pre]]
      .forEach(([k, v]) => sendExt(k, v, 0));
    renderExtUi();
  });
}

/* Làm mờ và khóa các ô chỉnh khi chưa đọc được thông số từ mạch (không gửi nhầm giá trị). */
function extDim(el, off) {
  if (!el) return;
  el.classList.toggle('ext-off', off);
  el.querySelectorAll('input, button').forEach((c) => { c.disabled = off; });
  if (off) el.querySelectorAll('.ext-slider-val').forEach((v) => { v.textContent = '—'; });
}

function renderExtUi() {
  const unlocked = !document.getElementById('meter-card')?.hidden;
  const ok = extSupported() && !!extState; // extState bị xoá khi mất kết nối
  const box = document.getElementById('boost-box');
  const card = document.getElementById('miccomp-card');
  if (box) box.hidden = !unlocked; // chưa đọc được từ mạch: hiện mờ, không kéo được
  if (card) card.hidden = false; // nén mic mở sẵn cho mọi khách (20261202)
  buildBoostBox();
  buildMicCompCard();
  const body = document.getElementById('miccomp-body');
  let note = document.getElementById('miccomp-note');
  if (!note && card) {
    note = document.createElement('p');
    note.id = 'miccomp-note';
    note.className = 'system-note';
    card.insertBefore(note, body);
  }
  if (note) {
    note.hidden = ok;
    note.textContent = !connected ? 'Kết nối mạch để chỉnh nén mic.'
      : !extSupported() ? 'Firmware trên máy này chưa hỗ trợ chỉnh nén mic và Boost (cần bản VOL-BOOST-129 trở lên).'
        : 'Đang đọc thông số từ mạch...';
  }
  extDim(body, !ok);
  const boostNote = box?.querySelector('.boost-off-note');
  if (boostNote) {
    boostNote.hidden = ok;
    boostNote.textContent = !connected ? 'Kết nối mạch để chỉnh Boost.'
      : !extSupported() ? 'Firmware trên máy này chưa hỗ trợ Boost (cần bản VOL-BOOST-129 trở lên).'
        : 'Đang đọc mức Boost từ mạch...';
  }
  extDim(box?.querySelector('.ext-sliders'), !ok);
  if (!ok) { const warn = box?.querySelector('.boost-warn'); if (warn) warn.hidden = true; }
  if (!extState) return;
  extUi.musicBoost?.set(extState.musicBoost / 100);
  extUi.micBoost?.set(extState.micBoost / 100);
  extUi.compThr?.set(extState.compThr / 100);
  extUi.compRatio?.set(extState.compRatio);
  extUi.compAtk?.set(extState.compAtk);
  extUi.compRel?.set(extState.compRel);
  extUi.compPre?.set(extState.compPre / 100);
  const on = document.getElementById('miccomp-on');
  if (on) on.checked = !!extState.compOn;
  renderBoostWarn();
}

{
  const baseRx = handleBleRxNotification;
  handleBleRxNotification = function (event) {
    const value = event?.target?.value;
    if (value?.byteLength >= 4) {
      const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      if (bytes[0] === 0xa5 && bytes[1] === DSP_EVENT_EXT_SNAPSHOT) {
        if (parseExtSnapshot(bytes)) renderExtUi();
        return;
      }
      // Sau khi khôi phục mặc định, firmware đưa Boost / nén mic về mặc định: đọc lại.
      if (bytes[0] === 0xa5 && bytes[1] === 0x80 && bytes[2] === DSP_CMD_RESET_DEFAULTS && bytes[3] === 0 && extSupported()) {
        setTimeout(() => { if (connected) sendTx('ext-get'); }, 1500);
      }
    }
    baseRx(event);
  };
  const baseBuild = buildBlePacket;
  buildBlePacket = function (tag) {
    if (tag === 'ext-get') { lastPacketError = ''; return Uint8Array.of(0xa5, DSP_CMD_GET_EXT); }
    const m = /^ext:(\d+):(-?\d+)$/.exec(tag);
    if (m) {
      const v = Number(m[2]) & 0xffff;
      lastPacketError = '';
      return Uint8Array.of(0xa5, DSP_CMD_SET_EXT_PARAM, Number(m[1]), v & 0xff, v >> 8);
    }
    return baseBuild(tag);
  };
  const baseCaps = requestFirmwareCapabilities;
  requestFirmwareCapabilities = async function (...args) {
    const result = await baseCaps(...args);
    if (extSupported()) await sendTx('ext-get');
    else { extState = null; renderExtUi(); }
    return result;
  };
  const baseSetExt = setExtUnlocked;
  setExtUnlocked = function (on) {
    baseSetExt(on);
    renderExtUi();
  };
}
{
  const baseDisc = applyBleDisconnectedState;
  applyBleDisconnectedState = function (...args) {
    extState = null;
    extFxEarly = null;
    const r = baseDisc(...args);
    renderExtUi();
    return r;
  };
}
renderExtUi();
/* ===== 20261130: 4 hiệu ứng nhạc (Virtual Bass, Exciter, Low Level Compressor, 3D) =====
 * Firmware VOL-FX-130: ext id 0x20..0x51, đọc ở trang 1 của event 0x8A.
 * Mỗi hiệu ứng mở bằng mã riêng; mã "open-sp" mở cả 4 (không mở các mục SP8899).
 * Trong code chỉ có hash của mã (extCodeHash), không có chữ gốc. */
const FX_STORE_KEY = 'spFxUnlocked';
const FX_CODE_HASHES = {
  0x53ec213b: ['vb'], 0x8ccc5b77: ['exc'], 0xb023625d: ['llc'], 0x7a14aa3e: ['td'],
  0xce64e05a: ['vb', 'exc', 'llc', 'td'],
};
const pct = (x) => `${x}%`;
const FX_DEFS = [
  { id: 'llc', title: 'Low Level Compressor (nâng tiếng nhỏ)', on: 'llcOn',
    desc: 'Nâng các đoạn nhạc nhỏ dưới ngưỡng lên, tối đa bằng Mức nâng; đoạn to giữ nguyên. Nghe nhỏ vẫn rõ chi tiết.',
    sliders: [
      { key: 'llcThr', label: 'Ngưỡng', min: -96, max: 0, step: 1, scale: 100, fmt: (x) => `${x} dB`.replace('-', '−') },
      { key: 'llcGain', label: 'Mức nâng', min: 0, max: 48, step: 0.5, scale: 100, fmt: (x) => `+${x.toFixed(1)} dB` },
      { key: 'llcAtk', label: 'Attack', min: 1, max: 500, step: 1, fmt: (x) => `${x} ms` },
      { key: 'llcRel', label: 'Release', min: 10, max: 2000, step: 10, fmt: (x) => `${x} ms` }],
    defaults: { llcThr: -4000, llcGain: 1200, llcAtk: 10, llcRel: 200 } },
  { id: 'vb', title: 'Virtual Bass (bass ảo)', on: 'vbOn',
    desc: 'Tạo hài âm của dải bass sâu để loa nhỏ nghe như có bass sâu hơn. Tần số cắt: phần bass dưới mức này được "dựng lại" bằng hài âm.',
    checks: [{ key: 'vbEnh', label: 'Chế độ tăng cường' }],
    sliders: [
      { key: 'vbCut', label: 'Tần số cắt', min: 30, max: 300, step: 5, fmt: (x) => `${x} Hz` },
      { key: 'vbInt', label: 'Cường độ', min: 0, max: 100, step: 1, fmt: pct }],
    defaults: { vbEnh: 1, vbCut: 100, vbInt: 50 } },
  { id: 'exc', title: 'Exciter (làm sáng tiếng)', on: 'excOn',
    desc: 'Thêm hài âm cho dải cao phía trên tần số cắt, tiếng trong và "sáng" hơn. Mở Hài âm vừa phải để tránh chói.',
    sliders: [
      { key: 'excCut', label: 'Tần số cắt', min: 300, max: 10000, step: 100, fmt: (x) => (x >= 1000 ? `${(x / 1000).toFixed(1)} kHz` : `${x} Hz`) },
      { key: 'excDry', label: 'Tiếng gốc', min: 0, max: 100, step: 1, fmt: pct },
      { key: 'excWet', label: 'Hài âm', min: 0, max: 100, step: 1, fmt: pct }],
    defaults: { excCut: 3000, excDry: 100, excWet: 30 } },
  { id: 'td', title: '3D (mở rộng âm trường)', on: 'tdOn',
    desc: 'Mở rộng âm trường trái/phải cho nhạc stereo (không tác dụng với nguồn mono).',
    sliders: [{ key: 'tdInt', label: 'Cường độ', min: 0, max: 100, step: 1, fmt: pct }],
    defaults: { tdInt: 50 } },
];
const FX_NAMES = Object.fromEntries(FX_DEFS.map((d) => [d.id, d.title.replace(/ \(.*\)$/, '')]));
let fxUnlocked = new Set();
try { JSON.parse(localStorage.getItem(FX_STORE_KEY) || '[]').forEach((id) => { if (FX_NAMES[id]) fxUnlocked.add(id); }); } catch (_) { /* bỏ qua */ }
const fxUi = {};

function fxSave() {
  try {
    if (fxUnlocked.size) localStorage.setItem(FX_STORE_KEY, JSON.stringify([...fxUnlocked]));
    else localStorage.removeItem(FX_STORE_KEY);
  } catch (_) { /* chỉ mở trong phiên này */ }
}

const DSP_CAP_MUSIC_FX = 1 << 8;
let fxRetry = 0;
function fxSupported() {
  return !!(firmwareCapabilities & DSP_CAP_MUSIC_FX);
}

function fxTryCode(text) {
  const ids = FX_CODE_HASHES[extCodeHash(text)];
  if (!ids) return false;
  ids.forEach((id) => fxUnlocked.add(id));
  fxSave();
  if (extCodeInput) extCodeInput.value = '';
  if (extMsg) { extMsg.hidden = false; extMsg.textContent = `Đã mở: ${ids.map((id) => FX_NAMES[id]).join(', ')} (ở tab Xử lý nhạc).`; }
  renderFxUi();
  return true;
}

function buildFxCards() {
  const host = document.getElementById('fx-cards');
  if (!host || host.childElementCount) return;
  FX_DEFS.forEach((d) => {
    const card = document.createElement('details');
    card.className = 'card fx-card music-card';
    card.id = `fx-${d.id}-card`;
    card.hidden = true;
    card.innerHTML = `<summary><span class="music-title">${d.title}</span><span class="fx-badge" hidden>Đang bật</span>`
      + `<button type="button" class="tiny-toggle fx-on" aria-pressed="false" aria-label="Bật tắt ${FX_NAMES[d.id]}"><span class="tiny-toggle-knob" aria-hidden="true"></span></button></summary>`
      + `<p class="system-note fx-note"></p><div class="fx-body">`
      + `<p class="system-note fx-warn" hidden></p>`
      + (d.checks || []).map((c) => `<label class="ext-check"><input type="checkbox" data-fx-key="${c.key}" /> ${c.label}</label>`).join('')
      + '<div class="ext-sliders"></div>'
      + '<div class="tone-cal-actions"><button type="button" class="fx-default">Về mặc định</button></div>'
      + `<p class="system-note">${d.desc} Bật nhiều hiệu ứng cùng lúc tốn CPU hơn; nếu tiếng bị rè hoặc ngắt quãng hãy tắt bớt. Bấm <strong>Lưu</strong> để giữ sau khi tắt nguồn.</p></div>`;
    host.appendChild(card);
    const ui = { card, sliders: {}, checks: {} };
    const sliderHost = card.querySelector('.ext-sliders');
    d.sliders.forEach((o) => {
      const scale = o.scale || 1;
      ui.sliders[o.key] = { scale, ...extSlider(sliderHost, { ...o, onInput: (x) => sendExt(o.key, x * scale) }) };
    });
    ui.on = card.querySelector('.fx-on');
    ui.on.addEventListener('click', (e) => {
      e.preventDefault(); // công tắc nằm trên tiêu đề: bấm không gập/mở khung
      sendExt(d.on, ui.on.getAttribute('aria-pressed') === 'true' ? 0 : 1, 0);
      renderFxUi();
    });
    card.addEventListener('toggle', () => { if (card.open) renderFxUi(); });
    card.querySelectorAll('[data-fx-key]').forEach((box) => {
      ui.checks[box.dataset.fxKey] = box;
      box.addEventListener('change', (e) => sendExt(box.dataset.fxKey, e.target.checked ? 1 : 0, 0));
    });
    card.querySelector('.fx-default').addEventListener('click', () => {
      Object.entries(d.defaults).forEach(([k, v]) => sendExt(k, v, 0));
      renderFxUi();
    });
    fxUi[d.id] = ui;
  });
}

/* Kênh 1/2 ở chế độ 3 kênh đang lấy nguồn mono: 3D không mở rộng được. */
function fxMonoOutputs() {
  if (currentTopologyMode !== 1) return [];
  return [1, 2].filter((n) => document.getElementById(`output-source-${n}`)?.value === '0');
}

function renderFxUi() {
  buildFxCards();
  // Ô nhập mã luôn hiện để nhập thêm mã hiệu ứng sau khi đã mở SP8899.
  const entry = document.getElementById('ext-entry');
  if (entry) entry.hidden = false;
  let lockRow = document.getElementById('fx-lock-row');
  if (!lockRow && entry) {
    lockRow = document.createElement('div');
    lockRow.id = 'fx-lock-row';
    lockRow.innerHTML = '<p class="system-note" id="fx-lock-text"></p><button type="button" id="btn-fx-lock">Khóa hiệu ứng</button>';
    entry.parentNode.insertBefore(lockRow, document.getElementById('ext-unlocked'));
    lockRow.querySelector('button').addEventListener('click', () => { fxUnlocked.clear(); fxSave(); renderFxUi(); });
  }
  if (lockRow) {
    lockRow.hidden = true; // 20261201: 4 hiệu ứng luôn mở, không có gì để khóa
    lockRow.querySelector('#fx-lock-text').textContent = `Đã mở hiệu ứng: ${[...fxUnlocked].map((id) => FX_NAMES[id]).join(', ')} (ở tab Xử lý nhạc).`;
  }
  const ok = extSupported() && !!extState && !!extState.fxOk;
  const host = document.getElementById('fx-cards');
  if (host) host.hidden = false;
  const mono = fxMonoOutputs();
  const noteText = !connected ? 'Kết nối thiết bị để chỉnh hiệu ứng.'
    : !fxSupported() ? 'Firmware trên máy này chưa hỗ trợ hiệu ứng này (cần bản VOL-FX-131 trở lên).'
      : 'Đang đọc thông số hiệu ứng từ máy...';
  FX_DEFS.forEach((d) => {
    const ui = fxUi[d.id];
    if (!ui) return;
    ui.card.hidden = false; // 20261201: không cần mã open-*
    const note = ui.card.querySelector('.fx-note');
    note.hidden = ok;
    note.textContent = noteText;
    extDim(ui.card.querySelector('.fx-body'), !ok);
    const on = ok && !!extState[d.on];
    ui.on.disabled = !ok;
    ui.on.setAttribute('aria-pressed', String(on));
    ui.card.querySelector('.fx-badge').hidden = !on;
    const warn = ui.card.querySelector('.fx-warn');
    warn.hidden = d.id !== 'td' || !mono.length;
    if (!warn.hidden) warn.textContent = `Kênh ${mono.join(', ')} đang lấy nguồn mono (L+R) nên 3D không có tác dụng ở ${mono.length > 1 ? 'các kênh này' : 'kênh này'}.`;
    if (!ok) return;
    Object.entries(ui.checks).forEach(([k, box]) => { box.checked = !!extState[k]; });
    Object.entries(ui.sliders).forEach(([k, sl]) => sl.set(extState[k] / sl.scale));
  });
}

{
  const baseRenderExt = renderExtUi;
  renderExtUi = function (...args) {
    const r = baseRenderExt(...args);
    renderFxUi();
    return r;
  };
  const baseParse = parseExtSnapshot;
  parseExtSnapshot = function (bytes) {
    if (!extState) fxRetry = 0; // kết nối mới
    const r = baseParse(bytes);
    if (r && bytes[3] === 0 && fxSupported() && !extState.fxOk) {
      // Máy có hiệu ứng nhưng chưa thấy trang 1: hỏi lại (tối đa 3 lần).
      setTimeout(() => {
        if (connected && extState && !extState.fxOk && fxRetry < 3) { fxRetry++; sendTx('ext-get'); }
      }, 1000);
    }
    return r;
  };
  const baseSetExt2 = setExtUnlocked;
  setExtUnlocked = function (on) {
    baseSetExt2(on);
  };
}
renderFxUi();
/* ===== 20261130 UX: tab Xử lý nhạc, nhãn "Đang bật", cảnh báo CPU / chạm trần ===== */
document.querySelector('.tab[data-panel="music"]')?.addEventListener('click', () => renderFxUi());
[['dyn-eq-toggle', '.music-dyn'], ['drc-toggle', '.music-drc']].forEach(([id, sel]) => {
  const btn = document.getElementById(id);
  const badge = document.querySelector(`${sel} .fx-badge`);
  if (!btn || !badge) return;
  const sync = () => { badge.hidden = btn.getAttribute('aria-pressed') !== 'true'; };
  new MutationObserver(sync).observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
  sync();
});
const METER_CPU_WARN = 80;
const METER_CLIP_HOLD_MS = 3000;
let meterClipAt = 0;
let meterClipNames = '';
{
  const baseRenderMeter = renderOutputMeter;
  renderOutputMeter = function (...args) {
    const r = baseRenderMeter(...args);
    const warn = document.getElementById('meter-warn');
    if (!warn) return r;
    const now = Date.now();
    const lv = now - meterState.levelsAt < METER_STALE_MS ? meterState.levels : null;
    const msgs = [];
    if (lv && lv.cpu != null && lv.cpu > METER_CPU_WARN) {
      msgs.push('CPU cao: bật thêm hiệu ứng dễ gây rè hoặc ngắt tiếng, nên tắt bớt hiệu ứng ở tab Xử lý nhạc.');
    }
    if (lv && (lv.flags & 7)) {
      meterClipAt = now;
      meterClipNames = [...document.querySelectorAll('#meter-rows .meter-name')]
        .filter((_, i) => lv.flags & (1 << i)).map((e) => e.textContent).join(', ');
    }
    // giữ cảnh báo vài giây để kịp đọc, vì cờ chạm trần chỉ bật trong từng gói đo
    if (now - meterClipAt < METER_CLIP_HOLD_MS) {
      msgs.push(`${meterClipNames} chạm trần 0 dBFS (méo tiếng): giảm Boost, âm lượng hoặc EQ của kênh đó.`);
    }
    warn.hidden = !msgs.length;
    warn.textContent = msgs.join(' ');
    return r;
  };
}
/* ===== 20261130: mã open-gain mở Mức ra 3 kênh (Boost, CPU); Nén mic mở sẵn từ 20261202 ===== */
const GAIN_CODE_HASH = 0x398023f2; // extCodeHash('open-gain')
const GAIN_STORE_KEY = 'spGainUnlocked';

function setGainUnlocked(on) {
  const meterCard = document.getElementById('meter-card');
  if (meterCard) meterCard.hidden = !on;
  try {
    if (on) localStorage.setItem(GAIN_STORE_KEY, '1'); else localStorage.removeItem(GAIN_STORE_KEY);
  } catch (_) { /* chỉ mở trong phiên này */ }
  const entry = document.getElementById('ext-entry');
  let row = document.getElementById('gain-lock-row');
  if (!row && entry) {
    row = document.createElement('div');
    row.id = 'gain-lock-row';
    row.innerHTML = '<p class="system-note">Đã mở <strong>Mức ra 3 kênh</strong> (Boost, CPU) trong tab này.</p>'
      + '<button type="button" id="btn-gain-lock">Khóa Boost</button>';
    entry.parentNode.insertBefore(row, document.getElementById('ext-unlocked'));
    row.querySelector('button').addEventListener('click', () => setGainUnlocked(false));
  }
  if (row) row.hidden = !on;
  renderExtUi(); // ô Boost đi theo ô Mức ra 3 kênh
  meterTick();
}

function gainTryCode(text) {
  if (extCodeHash(text) !== GAIN_CODE_HASH) return false;
  if (extCodeInput) extCodeInput.value = '';
  if (extMsg) { extMsg.hidden = false; extMsg.textContent = 'Đã mở: Boost, Mức ra 3 kênh.'; }
  setGainUnlocked(true);
  return true;
}

{
  let start = false;
  try { start = localStorage.getItem(GAIN_STORE_KEY) === '1'; } catch (_) { /* bỏ qua */ }
  setGainUnlocked(start);
}
/* ===== 20261130 theme2: thanh trượt tô màu, nút −/+, gõ số, đồ thị minh hoạ ===== */
const RANGE_VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

/* --a/--b: đoạn tô màu trên thanh; thanh có cả âm và dương thì tô từ mốc 0. */
function rangeFill(el) {
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const span = max - min || 1;
  const pct = Math.max(0, Math.min(100, ((Number(RANGE_VALUE.get.call(el)) - min) / span) * 100));
  const zero = min < 0 && max > 0 ? (-min / span) * 100 : 0;
  el.style.setProperty('--a', `${Math.min(zero, pct)}%`);
  el.style.setProperty('--b', `${Math.max(zero, pct)}%`);
}

function rangeCommit(el, v) {
  if (el.disabled || !Number.isFinite(v)) return;
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const step = Number(el.step) || 1;
  const n = Number(Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min)).toFixed(4));
  if (Number(el.value) === n) return;
  el.value = String(n);
  // đi qua đúng đường gửi gói như khi kéo tay
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function rangeStepBtn(el, dir) {
  // span chứ không phải button: button nằm trong <label> sẽ thành "control" của label
  const b = document.createElement('span');
  b.className = 'range-step';
  b.setAttribute('role', 'button');
  b.tabIndex = 0;
  b.setAttribute('aria-label', dir < 0 ? 'Giảm một nấc' : 'Tăng một nấc');
  b.textContent = dir < 0 ? '−' : '+';
  const go = (e) => { e.preventDefault(); rangeCommit(el, Number(el.value) + dir * (Number(el.step) || 1)); };
  b.addEventListener('click', go);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
  return b;
}

function rangeHook(el) {
  if (el._rangeHook) return;
  el._rangeHook = true;
  // giá trị đặt từ code (đồng bộ từ mạch) cũng cập nhật phần tô màu và đồ thị
  Object.defineProperty(el, 'value', {
    configurable: true,
    get() { return RANGE_VALUE.get.call(this); },
    set(x) {
      RANGE_VALUE.set.call(this, x);
      rangeFill(this);
      this.dispatchEvent(new Event('rangesync', { bubbles: true }));
    },
  });
  el.addEventListener('input', () => rangeFill(el));
  rangeFill(el);
  if (el.closest('.dyn-fader, .geq-track, .range-row')) return; // fader dọc giữ nguyên kiểu bàn mixer
  const row = document.createElement('span');
  row.className = 'range-row';
  el.parentNode.insertBefore(row, el);
  row.append(rangeStepBtn(el, -1), el, rangeStepBtn(el, 1));
}

new MutationObserver((list) => {
  list.forEach((m) => {
    if (m.type === 'attributes') {
      if (m.target.matches?.('input[type="range"]')) rangeFill(m.target);
      return;
    }
    m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.matches('input[type="range"]')) rangeHook(n);
      n.querySelectorAll('input[type="range"]').forEach(rangeHook);
    });
  });
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['min', 'max'] });
document.querySelectorAll('input[type="range"]').forEach(rangeHook);

/* Chạm vào con số cạnh thanh trượt để gõ giá trị. */
document.addEventListener('click', (e) => {
  const chip = e.target.closest?.('.range-live-value, .ext-slider-val');
  if (!chip) return;
  if (chip.querySelector('.range-type-box')) {
    if (e.target.closest('.range-type-box')) e.preventDefault(); // không để <label> chuyển focus sang thanh
    return;
  }
  const el = chip.closest('label')?.querySelector('input[type="range"]');
  if (!el || el.disabled) return;
  e.preventDefault();
  const box = document.createElement('input');
  box.type = 'number';
  box.className = 'range-type-box';
  box.inputMode = 'decimal';
  box.min = el.min;
  box.max = el.max;
  box.step = el.step || '1';
  box.value = el.value;
  const old = chip.textContent;
  chip.textContent = '';
  chip.appendChild(box);
  box.focus();
  box.select();
  let done = false;
  const finish = (ok) => {
    if (done) return;
    done = true;
    const raw = box.value;
    box.remove();
    chip.textContent = old;
    if (ok && raw !== '') rangeCommit(el, Number(raw));
  };
  box.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
    if (ev.key === 'Escape') finish(false);
  });
  box.addEventListener('blur', () => finish(true));
});

/* EQ: điểm vừa kéo / hàng vừa chạm trong bảng được tô sáng cả hai phía. */
const eqSelected = {};
function eqMarkSelected(t) {
  const b = eqSelected[t];
  document.querySelectorAll(`#eq-points-${t} .eq-point-core`).forEach((c) => c.classList.toggle('selected', b != null && c.dataset.band === String(b)));
  document.querySelectorAll(`#eq-table-body-${t} .eq-table-row`).forEach((r) => r.classList.toggle('selected', b != null && r.dataset.rowBand === String(b)));
}
['l', 'r', 'sub', 'mic1', 'mic2'].forEach((t) => {
  document.getElementById(`eq-points-${t}`)?.closest('svg')?.addEventListener('pointerdown', (e) => {
    const hit = e.target.closest?.('.eq-point-hit');
    if (hit?.dataset.band) { eqSelected[t] = Number(hit.dataset.band); eqMarkSelected(t); }
  }, true);
  document.getElementById(`eq-table-body-${t}`)?.addEventListener('focusin', (e) => {
    const row = e.target.closest('.eq-table-row');
    if (row) { eqSelected[t] = Number(row.dataset.rowBand); eqMarkSelected(t); }
  });
});
{
  const baseLine = renderEqLine;
  renderEqLine = function (target, ...rest) {
    const r = baseLine(target, ...rest);
    eqMarkSelected(target);
    return r;
  };
  const baseRows = renderPreampRows;
  renderPreampRows = function (side, ...rest) {
    const r = baseRows(side, ...rest);
    eqMarkSelected(side ?? 'l');
    return r;
  };
  // nhãn tần số cuối (20k) không bị cắt ở mép phải
  const baseAxis = renderFreqAxis;
  renderFreqAxis = function (side = 'l') {
    baseAxis(side);
    const row = document.querySelector(`.freq-row[data-side="${side}"]`) || document.querySelector(`#ch-${side} .freq-row`);
    const shown = row ? [...row.querySelectorAll('span')].filter((s) => s.style.display !== 'none') : [];
    const last = shown[shown.length - 1];
    if (last && parseFloat(last.style.left) > 95) last.style.transform = 'translateX(-100%)';
  };
}
['l', 'r', 'sub', 'mic1', 'mic2'].forEach((t) => { try { renderEqLine(t); } catch (_) { /* kênh không có trong bản này */ } });

/* Thanh đo mức ra: xanh / vàng / đỏ theo mức đỉnh. */
{
  const baseMeter = renderOutputMeter;
  renderOutputMeter = function (...args) {
    const r = baseMeter(...args);
    const lv = Date.now() - meterState.levelsAt < METER_STALE_MS ? meterState.levels : null;
    document.querySelectorAll('#meter-rows .meter-row').forEach((row, i) => {
      const pk = lv ? meterDb(lv.peak[i] / 32768) : -Infinity;
      const fill = row.querySelector('.meter-fill');
      fill.classList.toggle('z-ok', pk < -6);
      fill.classList.toggle('z-warn', pk >= -6 && pk < -1);
      fill.classList.toggle('z-bad', pk >= -1);
    });
    return r;
  };
}

/* Đồ thị minh hoạ nhỏ: khung 320×170, toạ độ dB tuyến tính. */
function miniGraphBox(host, before) {
  let box = host.querySelector(':scope > .mini-graph');
  if (!box) {
    box = document.createElement('div');
    box.className = 'mini-graph';
    host.insertBefore(box, before || null);
  }
  return box;
}

function miniAxes(W, H, P, xs, ys, X, Y, xName, yName) {
  return xs.map((v) => `<line class="mg-grid" x1="${X(v)}" y1="${P.t}" x2="${X(v)}" y2="${H - P.b}"/><text x="${X(v)}" y="${H - P.b + 13}" text-anchor="middle">${v}</text>`).join('')
    + ys.map((v) => `<line class="mg-grid" x1="${P.l}" y1="${Y(v)}" x2="${W - P.r}" y2="${Y(v)}"/><text x="${P.l - 5}" y="${Number(Y(v)) + 3.5}" text-anchor="end">${v > 0 ? '+' : ''}${v}</text>`).join('')
    + `<text x="${W - P.r}" y="${H - 2}" text-anchor="end">${xName}</text><text x="${P.l}" y="${P.t - 2}" text-anchor="start">${yName}</text>`;
}

function drawLlcGraph() {
  const ui = fxUi.llc;
  if (!ui) return;
  const body = ui.card.querySelector('.fx-body');
  const box = miniGraphBox(body, body.querySelector('.ext-sliders'));
  const thr = Number(ui.sliders.llcThr.input.value);
  const gain = Number(ui.sliders.llcGain.input.value);
  const W = 320; const H = 178; const P = { l: 34, r: 10, t: 14, b: 26 };
  const X = (db) => (P.l + ((db + 96) / 96) * (W - P.l - P.r)).toFixed(1);
  const Y = (db) => (P.t + (1 - (db + 96) / 96) * (H - P.t - P.b)).toFixed(1);
  const pts = [];
  for (let i = -96; i <= 0; i += 1) pts.push(`${X(i)},${Y(i < thr ? Math.min(i + gain, thr) : i)}`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Đường vào ra của Low Level Compressor">`
    + miniAxes(W, H, P, [-96, -72, -48, -24, 0], [-96, -72, -48, -24, 0], X, Y, 'Vào (dB)', 'Ra (dB)')
    + `<line class="mg-ref" x1="${X(-96)}" y1="${Y(-96)}" x2="${X(0)}" y2="${Y(0)}"/>`
    + `<line class="mg-mark" x1="${X(thr)}" y1="${P.t}" x2="${X(thr)}" y2="${H - P.b}"/>`
    + `<polyline class="mg-curve" points="${pts.join(' ')}"/>`
    + `<text class="mg-label" x="${X(thr) - 4}" y="${P.t + 10}" text-anchor="end">Ngưỡng ${thr} dB</text></svg>`
    + `<p class="mini-graph-cap">Minh hoạ: nhạc nhỏ hơn ngưỡng được nâng lên, tối đa +${gain.toFixed(1)} dB; nét đứt là khi không xử lý.</p>`;
}

function drawDynGraph() {
  const card = document.querySelector('.dyn-card-eq');
  if (!card) return;
  const v = (id) => Number(document.getElementById(id)?.value ?? 0);
  const thL = v('dyn-th-low'); const thN = v('dyn-th-normal'); const thH = v('dyn-th-high');
  const gainAt = (lo, hi) => (x) => {
    if (x <= thL) return lo;
    if (x < thN) return lo * ((thN - x) / Math.max(1e-6, thN - thL));
    if (x <= thN) return 0;
    if (x < thH) return hi * ((x - thN) / Math.max(1e-6, thH - thN));
    return hi;
  };
  const W = 320; const H = 178; const P = { l: 34, r: 10, t: 14, b: 26 };
  const X = (db) => (P.l + ((db + 90) / 90) * (W - P.l - P.r)).toFixed(1);
  const Y = (g) => (P.t + (1 - (g + 18) / 36) * (H - P.t - P.b)).toFixed(1);
  const line = (f) => { const p = []; for (let x = -90; x <= 0; x += 1) p.push(`${X(x)},${Y(f(x))}`); return p.join(' '); };
  const mark = (x, name) => `<line class="mg-mark" x1="${X(x)}" y1="${P.t}" x2="${X(x)}" y2="${H - P.b}"/><text class="mg-label" x="${X(x)}" y="${P.t - 3}" text-anchor="middle">${name}</text>`;
  const box = miniGraphBox(card, card.querySelector('.dyn-eq-note')?.nextSibling);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mức bass và treble theo độ lớn bài nhạc">`
    + miniAxes(W, H, P, [-90, -60, -30, 0], [-18, -9, 0, 9, 18], X, Y, 'Độ lớn nhạc (dB)', '')
    + mark(thL, 'nhỏ') + mark(thN, 'thường') + mark(thH, 'to')
    + `<polyline class="mg-bass" points="${line(gainAt(v('dyn-low-bass'), v('dyn-high-bass')))}"/>`
    + `<polyline class="mg-treble" points="${line(gainAt(v('dyn-low-treble'), v('dyn-high-treble')))}"/></svg>`
    + '<div class="mini-graph-legend"><span><i style="border-color:#0e7490"></i>Bass</span><span><i style="border-color:#b45309;border-top-style:dashed"></i>Treble</span></div>'
    + '<p class="mini-graph-cap">Minh hoạ: mức bass/treble được thêm (dB) theo độ lớn của bài nhạc.</p>';
}

{
  const llcCard = document.getElementById('fx-llc-card');
  ['input', 'rangesync'].forEach((ev) => llcCard?.addEventListener(ev, drawLlcGraph));
  const dynCard = document.querySelector('.dyn-card-eq');
  ['input', 'rangesync'].forEach((ev) => dynCard?.addEventListener(ev, drawDynGraph));
  drawLlcGraph();
  drawDynGraph();
}
/* ===== 20261130: mã open-ts mở Chép cấu hình; chép thêm 4 hiệu ứng nhạc ===== */
const CFG_CODE_HASH = 0xbd6b815c; // extCodeHash('open-ts')
const CFG_STORE_KEY = 'spCfgUnlocked';

function setCfgUnlocked(on) {
  const card = document.getElementById('cfg-card');
  if (card) card.hidden = !on;
  try {
    if (on) localStorage.setItem(CFG_STORE_KEY, '1'); else localStorage.removeItem(CFG_STORE_KEY);
  } catch (_) { /* chỉ mở trong phiên này */ }
  const entry = document.getElementById('ext-entry');
  let row = document.getElementById('cfg-lock-row');
  if (!row && entry) {
    row = document.createElement('div');
    row.id = 'cfg-lock-row';
    row.innerHTML = '<p class="system-note">Đã mở <strong>Chép cấu hình âm thanh</strong> trong tab này.</p>'
      + '<button type="button" id="btn-cfg-lock">Khóa chép cấu hình</button>';
    entry.parentNode.insertBefore(row, document.getElementById('ext-unlocked'));
    row.querySelector('button').addEventListener('click', () => setCfgUnlocked(false));
  }
  if (row) row.hidden = !on;
}

function cfgTryCode(text) {
  if (extCodeHash(text) !== CFG_CODE_HASH) return false;
  if (extCodeInput) extCodeInput.value = '';
  if (extMsg) { extMsg.hidden = false; extMsg.textContent = 'Đã mở: Chép cấu hình âm thanh.'; }
  setCfgUnlocked(true);
  return true;
}

{
  let start = false;
  try { start = localStorage.getItem(CFG_STORE_KEY) === '1'; } catch (_) { /* bỏ qua */ }
  setCfgUnlocked(start);
}

/* 4 hiệu ứng nhạc trong cấu hình: lưu đúng đơn vị gửi xuống mạch (ext id 0x20..0x51). */
function cfgMfxFields() {
  const out = [];
  FX_DEFS.forEach((d) => {
    out.push([d.on, 0, 1]);
    (d.checks || []).forEach((c) => out.push([c.key, 0, 1]));
    d.sliders.forEach((o) => out.push([o.key, o.min * (o.scale || 1), o.max * (o.scale || 1)]));
  });
  return out;
}

function cfgMfxReady() {
  return connected && fxSupported() && !!extState && !!extState.fxOk;
}

{
  const baseExport = exportSoundConfig;
  exportSoundConfig = function () {
    const cfg = baseExport();
    if (extState && extState.fxOk) cfg.mfx = Object.fromEntries(cfgMfxFields().map(([k]) => [k, extState[k]]));
    return cfg;
  };

  const baseParse = parseSoundConfig;
  parseSoundConfig = function (text, groups) {
    const res = baseParse(text, groups);
    res.mfx = null;
    if (!groups.includes('mfx')) return res;
    const str = String(text || '').replace(/[“”„‟″]/g, '"').replace(/[‘’]/g, "'");
    const raw = JSON.parse(str.slice(str.indexOf('{'), str.lastIndexOf('}') + 1)); // baseParse đã kiểm tra JSON
    if (!raw.mfx || typeof raw.mfx !== 'object') {
      res.mfxSkipped = 'Cấu hình này không có 4 hiệu ứng nhạc (xuất từ máy chưa hỗ trợ): giữ nguyên hiệu ứng.';
      return res;
    }
    if (!cfgMfxReady()) {
      res.mfxSkipped = 'Máy này chưa hỗ trợ hoặc chưa đọc xong 4 hiệu ứng nhạc: giữ nguyên hiệu ứng.';
      return res;
    }
    const mfx = {};
    cfgMfxFields().forEach(([k, lo, hi]) => {
      const v = raw.mfx[k];
      if (v === '' || v === null || typeof v === 'boolean' || !Number.isFinite(Number(v))) {
        throw new Error('Cấu hình thiếu dữ liệu 4 hiệu ứng nhạc, không nhập');
      }
      const n = Math.round(Number(v));
      if (n < lo || n > hi) res.clamped += 1;
      mfx[k] = Math.max(lo, Math.min(hi, n));
    });
    res.mfx = mfx;
    return res;
  };

  const baseApply = applySoundConfig;
  applySoundConfig = async function (cfg) {
    const r = await baseApply(cfg);
    if (!cfg.mfx) return r;
    const keys = Object.keys(cfg.mfx);
    for (let i = 0; i < keys.length; i += 1) {
      cfgMsg(`Đang gửi hiệu ứng ${i + 1}/${keys.length}...`);
      if (!connected) { r.failed += keys.length - i; r.total += keys.length - i; break; }
      const k = keys[i];
      if (extState) extState[k] = cfg.mfx[k];
      r.total += 1;
      if (!(await sendTx(`ext:${EXT_ID[k]}:${cfg.mfx[k]}`))) r.failed += 1;
    }
    renderFxUi();
    return r;
  };
}
/* ===== 20261130: chỉnh âm lượng nhạc tổng từ App (bản OLED, firmware -133 trở lên) =====
 * Firmware báo bit 9; App gửi SET_EXT_PARAM id 0x04 = 0..100 %. Cùng giá trị với mục MUSIC trên núm
 * xoay nên màn hình OLED đổi theo ngay; xoay núm thì App nhận lại qua gói capabilities. */
const DSP_CAP_MUSIC_MASTER = 1 << 9;
const EXT_ID_MUSIC_MASTER = 0x04;

function syncMusicMasterControl() {
  const el = document.getElementById('oled-music-master');
  if (!el) return;
  const ok = connected && (firmwareCapabilities & DSP_CAP_MUSIC_MASTER) !== 0;
  el.disabled = !ok;
  const note = document.getElementById('oled-music-master-note');
  if (note) {
    note.textContent = ok ? 'Chỉnh ở đây hoặc bằng núm xoay: màn hình và App luôn cùng một mức. Bấm Lưu để giữ khi tắt nguồn.'
      : !connected ? 'Kết nối mạch để chỉnh.'
        : 'Firmware trên máy này chỉ cho xem mức này (cần bản VOL-FX-FIX-133 trở lên để chỉnh từ App).';
  }
}

{
  const baseBuild = buildBlePacket;
  buildBlePacket = function (tag) {
    const m = /^oled-music-master:(\d+)$/.exec(tag);
    if (m) {
      lastPacketError = '';
      return Uint8Array.of(0xa5, DSP_CMD_SET_EXT_PARAM, EXT_ID_MUSIC_MASTER, Math.min(100, Number(m[1])), 0x00);
    }
    return baseBuild(tag);
  };
  const baseRx = handleBleRxNotification;
  handleBleRxNotification = function (event) {
    const r = baseRx(event);
    syncMusicMasterControl();
    return r;
  };
  const baseDisc = applyBleDisconnectedState;
  applyBleDisconnectedState = function (...args) {
    const r = baseDisc(...args);
    syncMusicMasterControl();
    return r;
  };
}
syncMusicMasterControl();
