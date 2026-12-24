import { state, advancedSettings, SETTING_KEYS, SETTING_DEFAULTS } from './state.js';
import {
    calculateEngineOutputs,
    resolveEngineMode,
    gameEdgeReleased,
    clampEdgeHoldPercent,
    clampSpeedBound,
    resolveEdgeTriggerHr,
    describeEdgeHoldPreview,
    micBoostReachesMotors,
    clampCrawlPercent
} from './engine.js';
import {
    KEYBIND_ACTIONS,
    KEYBIND_LABELS,
    defaultKeybinds,
    sanitizeKeybinds,
    describeBind,
    bindFromKey,
    bindFromPad,
    actionForKey,
    actionForPad,
    keyEventIsTyping
} from './keybinds.js';
import {
    NNN_STORAGE_KEY,
    freshNnn,
    sanitizeNnn,
    catchUpNnn,
    setNnnDates,
    describeNnn,
    nnnCalendar,
    addMissedDay,
    clearNnn,
    tickNnnHold,
    recordNnnEdge
} from './nnn.js';
import {
    ORGASM_BOOST_CAP,
    computeEffectiveCeiling,
    sanitizeHrLimits,
    parseSessionDuration,
    oracleTiming,
    rollOracleFate,
    tickEdgeTraining,
    trainCompletion,
    describeEdgeTraining,
    clampTrainHoldSeconds,
    clampTrainEdges,
    survivalDrive,
    calibrationReading,
    ORGASM_SETTLE_SECONDS,
    clampOrgasmSettleSeconds,
    SURVIVAL_START_FLOOR,
    DEFAULT_MIN_HR,
    clampStallGuardSeconds,
    clampStallPauseSeconds,
    tickStallGuard,
    endgameKeepsOrgasmLatch,
    describeGameNotice,
    describeCutoffNotice,
    describeStallPauseNotice,
    sanitizeSessionLimits
} from './session-rules.js';
import { safeGet, safeParse, safeSet, safeRemove, saveHistoryTrimmed } from './storage.js';
import { buildBackup, backupFilename, describeBackupExport, readBackup, describeBackupImport, mergeDeviceMaps, countDroppedOnMerge, pruneReservedKeys } from './backup.js';
import { applySettingSchema } from './settings-schema.js';
import { createWriteCoalescer } from './write-coalescer.js';
import { planBannerUpdate, canClearBanner, hiddenBannerState, BANNER_OWNER_ANY } from './alert-banner.js';
import { pushSample, buildFunscripts, toFunscript } from './funscript.js';
import { createSessionLog, buildSessionExport, pauseReasonFromSource } from './session-telemetry.js';
import { formatLiveHr } from './hr-readout.js';
import { FOCUS_LOST_TEXT, pageIsInFront } from './page-focus.js';
import { drawTelemetryChart, shouldDrawPullbackLine, watchChartResize } from './chart.js';
import { connectBleHeartRate, disconnectBle, isBleConnected, isBleReconnecting, bindBlePageLifecycle } from './hardware/ble.js';
import { describeBluetoothSupport, describeBleError, linuxDesktop, CHROME_BLUETOOTH_FLAG } from './hardware/ble-protocol.js';
import { createHrWatchdog, clampStaleSeconds } from './hr-watchdog.js';
import { connectHandy, disconnectHandy, dispatchHandy, dispatchHandyFollow, stopHandyOnUnload, handyConnected, setHandyHandlers, getHandyKey, getHandyInfo, getHandyMotion, getHandyTrace } from './hardware/handy.js';
import { createHandyHsp } from './hardware/handy-hsp.js';
import { handyScriptRoute, resolveApplicationId, HANDY_APP_ID_STORAGE_KEY } from './hardware/handy-hsp-protocol.js';
import { normalizeEnvelope, applyEndMargin, clampEndMargin } from './hardware/handy-protocol.js';
import { RUIN_RIDE_SECONDS, RUIN_LOCK_SECONDS } from './patterns.js';
import {
    acceptEpoch,
    controlLabel,
    controlsForKind,
    decayFrame,
    DEFAULT_PATTERN_MS,
    frameFromPattern,
    frameIsStopped,
    loopFromTracks,
    manualSplit,
    orderStroke,
    touchRelease,
    MANUAL_LINK_MS,
    MAX_DRAWN_POINTS,
    parseDeviceId,
    PATTERN_CHOICES,
    patternPreview,
    peaksFromValues,
    sanitizeCustomLoops
} from './manual-control.js';
import { APP_VERSION, parseChangelog, GITHUB_CHANGELOG_URL, GITHUB_RELEASES_URL } from './version.js';
import {
    connectIntifaceServer,
    setIntifaceScriptFeed,
    disconnectIntiface,
    rescanIntiface,
    dispatchIntiface,
    driveIntifaceAxis,
    applyManualIntiface,
    setIntifaceManualHold,
    stopAllIntiface,
    setAxisRole,
    setAxisMaxCap,
    setAxisInvert,
    setDeviceRotation,
    setAxisVibeMode,
    reverseIntifaceRotation,
    saveIntifaceConfig,
    testSingleAxis,
    isIntifaceConnected,
    isIntifaceScanning,
    getIntifaceStatus,
    countAssignedIntifaceDevices,
    intifaceDevices,
    DEFAULT_INTIFACE_URL,
    ALTERNATE_SECONDS_MIN,
    ALTERNATE_SECONDS_MAX,
    INTIFACE_STORAGE_KEY,
    INTIFACE_URL_KEY,
    describeIntifaceTarget
} from './hardware/intiface.js';
import { PULSE_PERIODS_MS } from './hardware/vibe-pulse.js';
import {
    connectTCode,
    disconnectTCode,
    dispatchTCode,
    applyManualTCode,
    setTCodeManualHold,
    setTCodeScriptFeed,
    stopTCode,
    setTCodeHandlers,
    setAxisRole as setTCodeAxisRole,
    setAxisCap as setTCodeAxisCap,
    setAxisInvert as setTCodeAxisInvert,
    testAxis as testTCodeAxis,
    isTCodeConnected,
    isSerialSupported,
    getTCodeStatus,
    getTCodeDevice,
    countAssignedTCodeAxes,
    tcodeHasRole,
    TCODE_STORAGE_KEY
} from './hardware/tcode.js';
import {
    connectVacuglide,
    disconnectVacuglide,
    dispatchVacuglide,
    attachVacuglideToPage,
    setVacuglideHandlers,
    isVacuglideConnected,
    isVacuglideValveOpen,
    isVacuglideWatching,
    getValvePulse,
    pulseValve
} from './hardware/vacuglide.js';
import {
    sanitizeDeviceToken,
    sanitizeVacuglideRole,
    vacuglideSpeedFor,
    VACUGLIDE_TOKEN_STORAGE_KEY,
    pulseSecondsToMs,
    clampSpeedCap
} from './hardware/vacuglide-protocol.js';
import { describeSerialSupport } from './hardware/tcode-protocol.js';
import {
    initHostPeer,
    initRemotePeer,
    closeHostPeer,
    broadcastPeerTelemetry,
    sendPeerCommand,
    pruneStalePeers,
    getPeerCounts,
    peerLibraryAvailable,
    getShareLinkTrace,
    routeHostCommand
} from './webrtc.js';
import { agentControlSocketUrl, agentDocument, agentHttpUrl, agentSocketUrl, buildAgentState, isAgentToken, mintAgentToken } from './agent-api.js';
import {
    cancelSpeech,
    speakNow,
    speakPrompt,
    setMindgamePrompt,
    startMicMonitor,
    stopMicMonitor,
    sampleMicLevel,
    clearMicBoost,
    listSpeechVoices,
    clampMicGate,
    clampMicBoostBpm,
    micBoostFromLevel,
    micBoostedHr
} from './voice.js';
import {
    VOICE_CUE_CATALOG,
    mergeVoiceCues,
    resolveVoiceCue,
    applyImportedCues,
    describeImport,
    voiceImportAlert,
    parseVoiceCuesText,
    serializeVoiceCues,
    clampEncourageSeconds
} from './voice-cues.js';
import { createScriptFeed } from './player/script-feed.js';
import { createPlayer } from './player/player.js';
import { sanitizeScriptSettings, describeScriptPhase, edgeActionPausesVideo, sessionTargetForVideo, complementSecondary, scriptMotion, secondaryFromScript, climaxApproach, boostedAllowance, scriptExpand, clampClimaxSeconds, clampClimaxPhaseSeconds, DEFAULT_CLIMAX_RAMP_SECONDS, DEFAULT_CLIMAX_EASE_SECONDS } from './player/script-governor.js';
import { offsetFor, rememberOffset, readOffsets, climaxMarksFor, rememberClimaxMarks, readClimaxMarks, describeVideoStall, describePlayerHardwareWait, videoCoupled, OFFSET_NUDGE_MS, SCRIPT_OFFSETS_STORAGE_KEY, SCRIPT_CLIMAX_STORAGE_KEY, BEAT_SYNC_CONSENT_KEY, BEAT_SYNC_STORAGE_KEY, BEAT_SYNC_CONSENT_TEXT } from './player/player-rules.js';
import { rhythmAt, hampTarget } from './player/script-rhythm.js';
import { posAt } from './player/script-track.js';
import { effectiveInvert } from './player/script-shaper.js';

// Load persisted settings. The old 15/85 default envelope is migrated to
// 0/100 exactly once (flagged), so a user who deliberately types 15/85 later
// keeps it.
const storedSettings = safeParse('edgeloop_advanced_settings', null);
if (storedSettings && typeof storedSettings === 'object' && !Array.isArray(storedSettings)) {
    const parsed = storedSettings;
    let migrated = false;
    // Only a store that has never seen the migration runs it. A file can
    // carry `envelopeMigrated: false`, and re-running the migration on that
    // would wipe a 15/85 envelope the user had just restored - then write
    // the flag back and do it again to the next file.
    if (!Object.prototype.hasOwnProperty.call(parsed, 'envelopeMigrated')) {
        if (parsed.handyHwMin === 15 && parsed.handyHwMax === 85) {
            parsed.handyHwMin = 0;
            parsed.handyHwMax = 100;
        }
        parsed.envelopeMigrated = true;
        migrated = true;
    }
    // Before the explicit "At the ceiling" control, crawl was implied by the
    // stall guard toggle: keep whatever behaviour the user effectively had.
    if (parsed.ceilingBehaviour !== 'stop' && parsed.ceilingBehaviour !== 'crawl') {
        parsed.ceilingBehaviour = parsed.stallGuard === false ? 'stop' : 'crawl';
        migrated = true;
    }
    // Old builds stored an offset (0-15 meaning 100-115% of Climax HR).
    if (!Number.isFinite(Number(parsed.edgeHoldPercent))) {
        const old = Number(parsed.edgeOvershootPercent);
        parsed.edgeHoldPercent = (Number.isFinite(old) && old >= 0 && old <= 20)
            ? 100 + Math.round(old)
            : 100;
        migrated = true;
    }
    // The offset used to be a separate number. A file from that build gets
    // a dual-stim max of (single max minus that offset) the first time it
    // is opened, then the offset itself is dropped.
    if (parsed.dualMaxHr == null || parsed.dualMaxHr === '') {
        const max = Number(parsed.maxHr);
        const base = Number.isFinite(max) ? max : 140;
        const dampen = parsed.dualDampening === false ? 0 : (Number(parsed.dualDampeningBpm) || 15);
        parsed.dualMaxHr = Math.max(DEFAULT_MIN_HR + 1, Math.round(base - dampen));
        migrated = true;
    }
    delete parsed.dualDampening;
    delete parsed.dualDampeningBpm;
    Object.assign(advancedSettings, parsed);
    if (migrated) persistSettings();
}

// Heart-rate signal watchdog (hr-watchdog.js). Its clocks are reset on BLE
// connect and when the simulator is engaged, never on START / RESUME: a
// session may only start or resume on a fresh valid reading, so the clocks
// must tell the truth at that moment. Its settings mirror the Guards tab and
// are re-applied after load, apply and import.
const hrWatchdog = createHrWatchdog();
function syncWatchdogSettings() {
    // The two values themselves are bounded by the schema (the single place
    // every Session Setup field is checked); this only hands them to the
    // watchdog. It used to coerce them itself with `!== false`, which read
    // the string 'false' from a hand-edited file as TRUE and auto-resumed a
    // session the watchdog had paused.
    applySettingSchema(advancedSettings);
    hrWatchdog.configure({
        staleMs: advancedSettings.hrStaleSeconds * 1000,
        autoResume: advancedSettings.hrAutoResume
    });
}
// Every Session Setup field, checked the same way wherever it enters -
// typed, loaded from storage on boot, or restored from a file. One
// sanitizer per field lives in settings-schema.js, and a field with no
// sanitizer is a failing test rather than a value nothing bounds: that was
// how `gammaCurve`, which has no control at all and is read straight into
// the engine, could be set to 200 by a one-field imported file and stop the
// engine backing off as the pulse climbed.
function syncGuardSettings() {
    const corrected = applySettingSchema(advancedSettings);
    // The cross-field rules run after the per-field pass: the HR pair, the
    // duration window and the Endgame Trigger depend on each other, and a
    // stored pair is reconciled exactly as a typed one is - a hand-edited
    // store cannot raise the ceiling.
    const limits = sanitizeSessionLimits(advancedSettings);
    for (const [name, value] of Object.entries(limits)) {
        if (JSON.stringify(advancedSettings[name]) !== JSON.stringify(value) && !corrected.includes(name)) {
            corrected.push(name);
        }
        advancedSettings[name] = value;
    }
    // What the pass had to change, for the import to report honestly.
    return corrected;
}
syncWatchdogSettings();
syncGuardSettings();
hrWatchdog.reset(Date.now());

// Live funscript sample buffer: one 4 Hz timeline of { at, speed, secondary,
// strokeMin, strokeMax }. Both channel scripts are built from it on export.
let funscriptSamples = [];
let funscriptSessionStart = 0;

// Query string check for remote controller
const urlParams = new URLSearchParams(window.location.search);
const partnerRoom = urlParams.get('partner');
const viewerRoom = urlParams.get('group_sub');
const agentRoom = isAgentToken(urlParams.get('agent') || '') ? urlParams.get('agent') : '';
// ?agent= is the controller link phones can open. It talks to this site
// instead of the PeerJS room, which Android often cannot find.
// ?partner= is the older controller link. ?group_sub= is a read-only viewer.
export const isRemoteController = Boolean(agentRoom || partnerRoom);
export const isRemoteViewer = !isRemoteController && Boolean(viewerRoom);
const isRemotePage = isRemoteController || isRemoteViewer;
const SESSION_LOG_KEY = 'edgeloop_session_log';
const sessionLog = createSessionLog();
let sessionLogOptIn = safeParse(SESSION_LOG_KEY, false) === true;
// A remote Pause sets this before the transport click, so the log can tell
// a partner's pause from the button on this page.
let pendingPauseReason = '';

// Off until the person running the session turns it on. A remote page does
// not record: it is watching someone else's session.
function sessionLogWanted() {
    return !isRemotePage && sessionLogOptIn;
}
let player = null;
let secondaryTrack = null;
let loadedClimaxMarks = [];
const scriptFeed = isRemotePage ? null : createScriptFeed();
if (scriptFeed) {
    setIntifaceScriptFeed(scriptFeed);
    setTCodeScriptFeed(scriptFeed);
}
const handyHsp = (!isRemotePage && scriptFeed) ? createHandyHsp({
    feed: scriptFeed,
    getKey: () => getHandyKey(),
    getAppId: () => resolveApplicationId(safeGet(HANDY_APP_ID_STORAGE_KEY, '') || ''),
    handlers: {
        onPause: (reason) => triggerDisconnectAlert(reason, 'handy'),
        onOffline: (reason) => triggerDisconnectAlert(reason || 'The Handy went offline.', 'handy')
    }
}) : null;
let handyHspReleasing = null;
const remoteRoom = isRemoteController ? partnerRoom : viewerRoom;
const remoteRoleLabel = isRemoteViewer ? 'Viewer' : 'Remote Controller';
// Set when the host link died (peer close / error / silent telemetry).
let remoteLinkLost = false;

// Header badge on a remote page: "Viewer · Live", "Remote Controller · Disconnected"...
let remoteRoleSuffix = '';
function setRemoteRoleStatus(suffix) {
    remoteRoleSuffix = suffix || '';
    const role = document.getElementById('roleIndicator');
    if (role) role.textContent = suffix ? `${remoteRoleLabel} · ${suffix}` : remoteRoleLabel;
}

if (isRemotePage) {
    const role = document.getElementById('roleIndicator');
    if (role) {
        role.className = isRemoteViewer
            ? "text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-900 text-sky-200 uppercase"
            : "text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-900 text-purple-200 uppercase";
    }
    setRemoteRoleStatus('Connecting');
    const hrTag = document.getElementById('hrWarningTag');
    if (hrTag) hrTag.textContent = "WEARER TELEMETRY";
}

// Master DOM Elements
const playPauseBtn = document.getElementById('sessionPlayPauseBtn');
const playPauseText = document.getElementById('playPauseText');
const playPauseIcon = document.getElementById('playPauseIcon');
const stopBtn = document.getElementById('sessionStopBtn');
const resetBtn = document.getElementById('sessionResetBtn');
const cameEarlyBtn = document.getElementById('cameEarlyBtn');
const orgasmBtn = document.getElementById('orgasmBtn');
const orgasmBtnText = document.getElementById('orgasmBtnText');

// Age Verification Handlers
const ageOverlay = document.getElementById('ageOverlay');
if (safeGet('edgeloop_age_verified') === 'true' && ageOverlay) {
    ageOverlay.classList.add('hidden');
}
document.getElementById('ageConfirmBtn')?.addEventListener('click', () => {
    safeSet('edgeloop_age_verified', 'true');
    if (ageOverlay) ageOverlay.classList.add('hidden');
});
document.getElementById('ageDenyBtn')?.addEventListener('click', () => {
    window.location.href = 'https://www.google.com';
});

// Guide Wizard (3-step setup)
let wizardStepIndex = 0;
const wizardOverlay = document.getElementById('wizardOverlay');

function markWizardSeen() {
    safeSet('edgeloop_wizard_seen', 'true');
}

function renderWizardStep() {
    document.querySelectorAll('.wizard-pane').forEach((pane, idx) => {
        pane.classList.toggle('hidden', idx !== wizardStepIndex);
    });
    document.querySelectorAll('.wizard-dot').forEach((dot, idx) => {
        dot.className = idx === wizardStepIndex
            ? 'wizard-dot h-1.5 w-6 rounded-full bg-purple-500'
            : 'wizard-dot h-1.5 w-6 rounded-full bg-slate-700';
    });
    const backBtn = document.getElementById('wizardBackBtn');
    const nextBtn = document.getElementById('wizardNextBtn');
    if (backBtn) backBtn.classList.toggle('hidden', wizardStepIndex === 0);
    if (nextBtn) nextBtn.textContent = wizardStepIndex >= 2 ? 'Get Started' : 'Next';
    if (wizardStepIndex === 2) {
        const single = document.getElementById('wizardSingleMax');
        const dual = document.getElementById('wizardDualMax');
        const max = document.getElementById('maxHr');
        const dualMax = document.getElementById('dualMaxHr');
        const resting = document.getElementById('wizardMinHr');
        const min = document.getElementById('minHr');
        if (resting && min) resting.value = min.value;
        if (single && max) single.value = max.value;
        if (dual && dualMax) dual.value = dualMax.value;
    }
}

function openWizard() {
    wizardStepIndex = 0;
    renderWizardStep();
    wizardOverlay?.classList.remove('hidden');
}

function closeWizard() {
    wizardOverlay?.classList.add('hidden');
    markWizardSeen();
}

window.dismissWizard = closeWizard;

document.getElementById('guideBtn')?.addEventListener('click', openWizard);
document.getElementById('wizardSkipBtn')?.addEventListener('click', closeWizard);
document.getElementById('wizardBackBtn')?.addEventListener('click', () => {
    wizardStepIndex = Math.max(0, wizardStepIndex - 1);
    renderWizardStep();
});
document.getElementById('wizardNextBtn')?.addEventListener('click', () => {
    if (wizardStepIndex >= 2) {
        closeWizard();
        return;
    }
    wizardStepIndex += 1;
    renderWizardStep();
});

function maybeShowFirstRunWizard() {
    const ageOk = safeGet('edgeloop_age_verified') === 'true';
    const seen = safeGet('edgeloop_wizard_seen') === 'true';
    if (ageOk && !seen) openWizard();
}

document.getElementById('ageConfirmBtn')?.addEventListener('click', () => {
    if (location.protocol === 'file:') return;
    // The wizard walks the host through pairing hardware; a partner or viewer
    // page has none.
    if (isRemotePage) return;
    setTimeout(maybeShowFirstRunWizard, 50);
});

// Disconnect / Watchdog Alert Banner
//
// One banner carries every report, so it is ranked (see alert-banner.js): an
// advisory can never overwrite a safety report, and a banner is only hidden
// again by whoever raised it or by the wearer.
let bannerState = hiddenBannerState();

document.getElementById('dismissBannerBtn')?.addEventListener('click', () => {
    hideAlertBanner(BANNER_OWNER_ANY);
});

function showAlertBanner(message, { severity = 'safety', source = 'device' } = {}) {
    const banner = document.getElementById('disconnectBanner');
    const msg = document.getElementById('disconnectMsg');
    bannerState = planBannerUpdate(bannerState, { message, severity, source });
    if (msg) msg.textContent = bannerState.text;
    if (banner) banner.classList.remove('hidden');
}

function reviseAlertBanner(message, { severity = 'safety', source = 'device' } = {}) {
    showAlertBanner(message, { severity, source });
}

function hideAlertBanner(owner) {
    if (!canClearBanner(bannerState, owner)) return;
    bannerState = hiddenBannerState();
    document.getElementById('disconnectBanner')?.classList.add('hidden');
}

function triggerDisconnectAlert(message, source = 'device') {
    showAlertBanner(message, { severity: 'safety', source });
    const reason = pauseReasonFromSource(source) || 'device';
    if (pauseSession(null, reason)) syncTelemetry();
    else if (state.sessionStatus === 'PAUSED' && state.pauseReason !== reason) {
        // Already stopped, and a second fault explains it better than the first.
        state.pauseReason = reason;
        captureSessionLog();
        syncTelemetry();
    }
    checkReadiness();
}

// Pause a RUNNING or RAMPDOWN session, remembering which one so RESUME goes
// back into the rampdown where it left off. Motors are stopped immediately.
// `source` is the pause reason stored in the session log.
// Returns false when there was nothing to pause.
function pauseSession(voiceText = 'Paused.', source = 'button') {
    if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'RAMPDOWN') return false;
    state.resumeStatus = state.sessionStatus;
    state.sessionStatus = 'PAUSED';
    state.pauseReason = pauseReasonFromSource(source) || 'button';
    // An edged stop is a pause the wearer asked for so the edge can be
    // counted. It does not add to the pause total.
    if (state.pauseReason !== 'edged') {
        state.pauses += 1;
        const pauseEl = document.getElementById('pauseCount');
        if (pauseEl) pauseEl.textContent = state.pauses;
    }
    renderTransport('PAUSED');
    clearMicBoost(state);
    dispatchHardware(0, 0, 0, 100, true);
    paintChannelReadout(0, 0, state.strokeMin || 0, state.strokeMax || 100);
    holdCommandAtZero();
    if (player && player.isPlaying()) player.pause();
    if (voiceText) cueVoice('paused');
    captureSessionLog();
    return true;
}

// Put the transport button into the look for `status`. Shared by start,
// pause, stop / reset and the remote controller's telemetry renderer.
function renderTransport(status) {
    paintEdgedButton();
    if (!playPauseBtn) return;
    playPauseBtn.disabled = false;
    if (status === 'RUNNING' || status === 'RAMPDOWN') {
        if (playPauseText) playPauseText.textContent = "PAUSE";
        if (playPauseIcon) playPauseIcon.innerHTML = `<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>`;
        playPauseBtn.className = "flex-1 bg-emerald-500 hover:bg-emerald-400 text-white font-bold py-3 px-3 rounded-xl text-xs sm:text-sm transition tracking-wide flex justify-center items-center gap-1.5 shadow-lg shadow-emerald-950/40 cursor-pointer";
    } else if (status === 'PAUSED') {
        if (playPauseText) playPauseText.textContent = "RESUME";
        if (playPauseIcon) playPauseIcon.innerHTML = `<path d="M8 5v14l11-7z"/>`;
        playPauseBtn.className = "flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-3 rounded-xl text-xs sm:text-sm transition tracking-wide flex justify-center items-center gap-1.5 shadow-lg shadow-emerald-950/40 cursor-pointer";
    } else {
        if (playPauseText) playPauseText.textContent = "START SESSION";
        if (playPauseIcon) playPauseIcon.innerHTML = `<path d="M8 5v14l11-7z"/>`;
        playPauseBtn.className = "flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-3 rounded-xl text-xs sm:text-sm transition tracking-wide flex justify-center items-center gap-1.5 shadow-lg shadow-emerald-950/40 cursor-pointer";
    }
    paintPlayerChannels();
}

function paintEdgedButton() {
    const btn = document.getElementById('edgedBtn');
    if (!btn) return;
    btn.classList.remove('hidden');
    const calibrating = state.activeMode === 'calibrate';
    btn.title = calibrating
        ? 'You are on the edge. Saves this heart rate as your max and eases the toys down, before an orgasm.'
        : 'Stop and count an edge the pulse has not reached. Counts for NNN. Does not add a pause.';
}

function commitEdge({ countNnn = true } = {}) {
    state.edges += 1;
    const edgeEl = document.getElementById('edgeCount');
    if (edgeEl) edgeEl.textContent = state.edges;
    reverseIntifaceRotation('edge');
    cueVoice('edge');
    if (countNnn && state.gameMode === 'nnn' && nnnState.holdSeconds <= 0) noteNnnEdge();
}

// The pulse never reached the mark, usually because the session was paused
// first. One tap records that edge. A crossing the engine already counted
// is left alone.
function countManualEdge() {
    if (isRemoteViewer || isRemoteController) return;
    const live = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED' || state.sessionStatus === 'RAMPDOWN';
    if (!live || state.settleSecondsLeft > 0 || state.isEdged) return;
    state.isEdged = true;
    commitEdge({ countNnn: false });
    if (state.gameMode === 'nnn') noteNnnEdge();
    syncTelemetry();
}

// Grey out the transport with a reason while the hardware is not ready.
function renderTransportWaiting(reason) {
    paintEdgedButton();
    if (!playPauseBtn) return;
    playPauseBtn.disabled = true;
    if (playPauseText) playPauseText.textContent = reason;
    playPauseBtn.className = "flex-1 bg-slate-800 text-slate-500 font-bold py-3 px-3 rounded-xl text-xs sm:text-sm transition tracking-wide flex justify-center items-center gap-1.5 border border-slate-700/50 cursor-not-allowed";
    paintPlayerChannels();
}

// Flag a numeric input as invalid (red border) or restore its normal border.
function markInputValidity(input, ok) {
    if (!input) return;
    // A ring plus tinted background, so the flag is visible even on the
    // Climax HR input whose focus border is already rose.
    input.classList.toggle('border-rose-500', !ok);
    input.classList.toggle('ring-1', !ok);
    input.classList.toggle('ring-rose-500', !ok);
    input.classList.toggle('bg-rose-950/40', !ok);
    input.classList.toggle('border-slate-700', ok);
    if (ok) input.removeAttribute('aria-invalid');
    else input.setAttribute('aria-invalid', 'true');
}

// Read and validate the typed Resting / Climax HR. A field that does not
// parse keeps the last known-good value and is flagged, so garbage can never
// raise the ceiling.
function readHrLimits() {
    const minInput = document.getElementById('minHr');
    const maxInput = document.getElementById('maxHr');
    const dualInput = document.getElementById('dualMaxHr');
    const limits = sanitizeHrLimits(minInput?.value, maxInput?.value, state.lastGoodHrLimits || {});
    const dualRaw = parseInt(dualInput?.value, 10);
    const dualFallback = Number.isFinite(state.lastGoodHrLimits?.dualMaxHr)
        ? state.lastGoodHrLimits.dualMaxHr
        : (advancedSettings.dualMaxHr || 125);
    const dualOk = Number.isFinite(dualRaw) && dualRaw > limits.minHr && dualRaw <= 250;
    limits.dualMaxHr = dualOk ? dualRaw : dualFallback;
    if (!dualOk && dualInput && String(dualInput.value).trim() !== '') limits.invalid.push('dual');
    if (limits.valid && dualOk) {
        state.lastGoodHrLimits = { minHr: limits.minHr, maxHr: limits.maxHr, dualMaxHr: limits.dualMaxHr };
    }
    markInputValidity(minInput, !limits.invalid.includes('min'));
    markInputValidity(maxInput, !limits.invalid.includes('max'));
    markInputValidity(dualInput, !limits.invalid.includes('dual'));
    return limits;
}

function setBadgeState(type, status, nameLabel, batteryLabel = null) {
    const card = document.getElementById(`card${type}`);
    const dot = document.getElementById(`dot${type}`);
    const text = document.getElementById(`badge${type}Text`);
    const batBadge = document.getElementById(`badge${type}Battery`);

    if (text) text.textContent = nameLabel;
    if (batBadge) {
        if (batteryLabel) {
            batBadge.textContent = batteryLabel;
            batBadge.classList.remove('hidden');
        } else {
            batBadge.classList.add('hidden');
        }
    }

    if (card) card.dataset.link = status;
    if (card && dot) {
        if (status === 'connected') {
            card.className = "text-left p-2 rounded-xl bg-emerald-950/20 border border-emerald-800/80 hover:border-emerald-600 transition flex items-start gap-2 cursor-pointer min-w-0";
            dot.className = "h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0 mt-1";
        } else if (status === 'connecting') {
            card.className = "text-left p-2 rounded-xl bg-amber-950/20 border border-amber-800/80 hover:border-amber-600 transition flex items-start gap-2 cursor-pointer min-w-0";
            dot.className = "h-2 w-2 rounded-full bg-amber-400 animate-ping shrink-0 mt-1";
        } else if (status === 'warning') {
            card.className = "text-left p-2 rounded-xl bg-amber-950/20 border border-amber-700 hover:border-amber-500 transition flex items-start gap-2 cursor-pointer min-w-0";
            dot.className = "h-2 w-2 rounded-full bg-amber-400 shrink-0 mt-1";
        } else {
            card.className = "text-left p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex items-start gap-2 cursor-pointer min-w-0";
            dot.className = "h-2 w-2 rounded-full bg-rose-500/30 border border-rose-500 shrink-0 mt-1";
        }
    }
    layoutDeviceCards();
    checkReadiness();
}

let deviceCardsExpanded = false;
const DEVICE_CARD_TYPES = ['Ble', 'Handy', 'Intiface', 'Vacuglide', 'TCode'];

let channelConfig = null;

function sessionIsLive() {
    return state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED' || state.sessionStatus === 'RAMPDOWN';
}

function paintPlayerChannels() {
    if (!document.getElementById('playerPrimaryConfigBtn')) return;
    const live = sessionIsLive();
    const open = live ? null : channelConfig;
    const primaryScript = player && typeof player.script === 'function' ? player.script() : null;
    const secondaryScript = player && typeof player.secondary === 'function' ? player.secondary() : null;
    const label = (script) => script ? (script.name || 'Funscript') : 'EdgeLoop';
    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };
    setText('playerPrimaryConfigName', label(primaryScript));
    setText('playerSecondaryConfigName', label(secondaryScript));
    setText('playerPrimaryConfigHint', open === 'primary' ? 'Tap to close' : 'Tap to configure');
    setText('playerSecondaryConfigHint', open === 'secondary' ? 'Tap to close' : 'Tap to configure');
    document.getElementById('playerPrimaryConfig')?.classList.toggle('hidden', open !== 'primary');
    document.getElementById('playerSecondaryConfig')?.classList.toggle('hidden', open !== 'secondary');
    document.getElementById('playerClearPrimaryBtn')?.classList.toggle('hidden', !primaryScript);
    document.getElementById('playerClearSecondaryBtn')?.classList.toggle('hidden', !secondaryScript);
    document.getElementById('playerMorph')?.classList.toggle('hidden', !(open && (primaryScript || secondaryScript)));
    const edgeOpen = (open === 'primary' && !primaryScript) || (open === 'secondary' && !secondaryScript);
    document.getElementById('playerEdgeLoopSettings')?.classList.toggle('hidden', !edgeOpen);
    document.getElementById('playerOffsetRow')?.classList.toggle('hidden', !primaryScript);
    const mark = (id, on) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle('bg-sky-800', on);
        el.classList.toggle('bg-slate-800', !on);
    };
    mark('playerPrimaryEdgeBtn', !primaryScript);
    mark('playerSecondaryEdgeBtn', !secondaryScript);
}

function placeSessionControls(immersive) {
    const bar = document.getElementById('sessionControlBar');
    const home = document.getElementById('sessionControlHome');
    const slot = document.getElementById('hudSessionSlot');
    const target = immersive && slot ? slot : home;
    if (bar && target && bar.parentElement !== target) target.appendChild(bar);
    syncSessionControlChrome();
}

let sessionControlTimer = null;
function syncSessionControlChrome() {
    const bar = document.getElementById('sessionControlBar');
    const video = document.getElementById('playerVideo');
    const immersive = document.getElementById('playerStage')?.dataset.immersive === 'on';
    const playing = Boolean(video && !video.paused && !video.ended);
    if (sessionControlTimer) clearTimeout(sessionControlTimer);
    sessionControlTimer = null;
    if (bar) bar.dataset.idle = 'off';
    if (immersive || !playing) return;
    sessionControlTimer = setTimeout(() => {
        sessionControlTimer = null;
        const still = document.getElementById('playerVideo');
        const stillPlaying = Boolean(still && !still.paused && !still.ended);
        const stillImmersive = document.getElementById('playerStage')?.dataset.immersive === 'on';
        if (stillPlaying && !stillImmersive && bar) bar.dataset.idle = 'on';
    }, 4000);
}

document.getElementById('playerSection')?.addEventListener('pointermove', () => player?.showHud?.());
document.getElementById('playerSection')?.addEventListener('pointerdown', () => player?.showHud?.());

function placeSessionSetup(inPlayer) {
    const body = document.getElementById('playerBody');
    if (body) body.dataset.player = inPlayer ? 'on' : 'off';
    document.getElementById('playerFiles')?.classList.remove('hidden');
    const slot = document.getElementById('playerEdgeLoopSettings');
    const bundle = document.getElementById('sessionBundle');
    const home = document.getElementById('sessionSetupHome');
    const bar = document.getElementById('sessionSetupBar');
    const play = document.getElementById('playStylePanel');
    const end = document.getElementById('endgamePanel');
    const manual = document.getElementById('manualPanel');
    if (inPlayer && slot) {
        if (bar && bar.parentElement !== slot) slot.insertBefore(bar, slot.firstChild);
        if (play && play.parentElement !== slot) slot.appendChild(play);
        if (end && end.parentElement !== slot) slot.appendChild(end);
        if (manual && manual.parentElement !== slot) slot.appendChild(manual);
    } else if (home) {
        if (bar && bundle && bar.parentElement !== bundle) bundle.insertBefore(bar, home);
        if (play && play.parentElement !== home) home.appendChild(play);
        if (end && end.parentElement !== home) home.appendChild(end);
        if (manual && bundle && manual.parentElement !== bundle) bundle.appendChild(manual);
    }
    // Share Control hides these on the controllee. Opening Player must not
    // put them back; they belong to the controller until sharing stops.
    if (!sharingControl) {
        play?.classList.remove('hidden');
        end?.classList.remove('hidden');
    }
}

let sharingControl = false;
let closePlayerForMode = null;

function layoutDeviceCards() {
    const ready = hardwareReadiness();
    const paired = ready.hrReady && ready.toyReady;
    const hint = document.getElementById('deviceNeedHint');
    const more = document.getElementById('deviceMoreBtn');
    if (hint) hint.classList.toggle('hidden', paired);
    if (more) more.classList.add('hidden');
    for (const type of DEVICE_CARD_TYPES) {
        document.getElementById(`card${type}`)?.classList.remove('hidden');
    }
}

document.getElementById('deviceMoreBtn')?.addEventListener('click', () => {
    deviceCardsExpanded = !deviceCardsExpanded;
    layoutDeviceCards();
});

// Whether the host has a pulse source and a toy to drive. Sent to the remote
// controller so its transport can mirror the host's readiness.
function hardwareReadiness() {
    const hrReady = isBleConnected() || state.simEngaged;
    const toyReady = Boolean(
        handyConnected
        || isVacuglideConnected()
        || (isIntifaceConnected() && intifaceDevices.size > 0)
        || (isTCodeConnected() && countAssignedTCodeAxes() > 0)
    );
    return { hrReady, toyReady };
}

// True when the pulse source has delivered a usable reading recently enough
// for the watchdog (the simulator is never stale: its value is the slider).
function pulseIsFresh(now = Date.now()) {
    if (state.simEngaged) return true;
    return hrWatchdog.isFresh(now);
}

// Stricter than pulseIsFresh(): true only while hrCurrent is a LIVE reading.
// pulseIsFresh() stays true throughout the watchdog's hold window, where the
// pulse is frozen on the last valid packet; anything that would move the
// toys on something other than a measured beat must gate on this instead.
function pulseIsLive(now = Date.now()) {
    if (state.simEngaged) return true;
    return hrWatchdog.status(now) === 'ok';
}

// Why START / RESUME must stay disabled right now, or null when the session
// may start. Shared by checkReadiness() and startOrResumeSession() so a
// remote command can never bypass what the button shows: resuming on a
// frozen heart rate would drive the toys for a full tick (or the whole
// signal-loss timeout) before the watchdog re-paused.
function transportWaitingReason(now = Date.now(), { allowWithoutHr = false } = {}) {
    const { hrReady, toyReady } = hardwareReadiness();
    const skipHr = allowWithoutHr && sharingControl;
    if (!hrReady && !toyReady) return "WAITING FOR HR SENSOR & TOY";
    if (!hrReady && !skipHr) return "WAITING FOR HR SENSOR";
    if (!toyReady) return "WAITING FOR TOY CONNECTION";
    if (!skipHr && state.sessionStatus === 'PAUSED' && state.hrSignalPaused) return "WAITING FOR PULSE";
    if (!skipHr && !pulseIsFresh(now)) return "WAITING FOR PULSE";
    if ((state.activeMode === 'script' || state.teaseMode === 'script') && !scriptFeed?.hasTrack()) return 'WAITING FOR A SCRIPT';
    const externalClock = player && typeof player.usingExternalClock === 'function' && player.usingExternalClock();
    if ((state.activeMode === 'script' || state.teaseMode === 'script') && !externalClock) {
        const video = document.getElementById('playerVideo');
        if (video && video.readyState < 2) return 'WAITING FOR THE VIDEO';
    }
    return null;
}

function renderPlayerHardwareNotice() {
    const el = document.getElementById('playerNotice');
    if (!el) return;
    const showingVideo = Boolean(player && player.hasVideo());
    const idle = state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED';
    const text = (!isRemotePage && showingVideo && idle) ? describePlayerHardwareWait(transportWaitingReason()) : '';
    el.textContent = text;
    el.classList.toggle('hidden', !text);
}

// Share Control only. A person on the other side can tell when someone is
// close, so the session may run with toys and no heart-rate monitor. Solo
// still waits for a sensor. The engine does not invent a pulse: with no
// monitor the toys move only when the controller moves them.
let shareWithoutHr = false;

function offerStartWithoutHr() {
    const idle = state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED';
    if (!idle) return false;
    if (isRemoteController) return Boolean(state.remoteToyReady && !state.remoteHostReady && !remoteLinkLost);
    if (!sharingControl || isRemotePage) return false;
    const { hrReady, toyReady } = hardwareReadiness();
    return Boolean(toyReady && !hrReady);
}

function renderStartWithoutHr() {
    renderTransport(state.sessionStatus === 'PAUSED' ? 'PAUSED' : 'IDLE');
    if (state.sessionStatus === 'IDLE' && playPauseText) playPauseText.textContent = 'Start without HR sensor';
}

async function startShareWithoutHr() {
    if (isRemotePage || !sharingControl) return;
    if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') return;
    if (!hardwareReadiness().toyReady) return;
    shareWithoutHr = true;
    if (handyBeatSyncWanted()) {
        const ready = await handyHsp.prepare(handyHspWindow());
        if (!ready.ok) {
            shareWithoutHr = false;
            triggerDisconnectAlert(ready.reason || 'Beat sync could not start. Switch it off to play the script as a rhythm.', 'beat-sync');
            checkReadiness();
            return;
        }
    }
    const started = startOrResumeSession({ allowWithoutHr: true });
    if (!started) shareWithoutHr = false;
    checkReadiness();
    syncTelemetry();
    updateEngine();
}

function checkReadiness() {
    if (!playPauseBtn) {
        renderPlayerHardwareNotice();
        return;
    }

    const active = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED' || state.sessionStatus === 'RAMPDOWN';

    if (isRemotePage) {
        // A remote page has no hardware of its own: it mirrors the host's
        // state; a controller sends commands, a viewer can only watch.
        if (remoteLinkLost) renderTransportWaiting("HOST LINK LOST");
        else if (offerStartWithoutHr()) renderStartWithoutHr();
        else if (active || state.remoteHostReady) renderTransport(state.sessionStatus);
        else renderTransportWaiting("WAITING FOR HOST HARDWARE");
        if (isRemoteViewer) {
            playPauseBtn.disabled = true;
            playPauseBtn.classList.remove('cursor-pointer');
            playPauseBtn.classList.add('cursor-not-allowed', 'opacity-70');
        }
        renderPlayerHardwareNotice();
        return;
    }

    if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
        playPauseBtn.disabled = false;
        renderPlayerHardwareNotice();
        return;
    }

    // IDLE and PAUSED alike: START / RESUME need a pulse source with a fresh
    // valid reading and a toy.
    if (offerStartWithoutHr()) renderStartWithoutHr();
    else {
        const reason = transportWaitingReason();
        if (reason) renderTransportWaiting(reason);
        else renderTransport(state.sessionStatus === 'PAUSED' ? 'PAUSED' : 'IDLE');
    }
    renderPlayerHardwareNotice();
}

// Center Intensity Slider
const intensitySlider = document.getElementById('intensitySlider');
const intensityValDisplay = document.getElementById('intensityValDisplay');
function paintIntensity(val) {
    const pct = Math.round(50 + val);
    if (intensitySlider && document.activeElement !== intensitySlider) intensitySlider.value = String(val);
    if (intensityValDisplay) {
        intensityValDisplay.textContent = val === 50 ? "100% (Default Balanced)" : `${pct}% (${val > 50 ? 'Intense' : 'Gentle'})`;
        intensityValDisplay.className = val > 65 ? 'font-mono font-bold text-rose-400' : (val < 35 ? 'font-mono font-bold text-emerald-400' : 'font-mono font-bold text-amber-400');
    }
}

function applyIntensity(val) {
    state.intensityValue = val;
    paintIntensity(val);
    updateEngine();
    syncTelemetry();
}

intensitySlider?.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    if (!Number.isFinite(val)) return;
    state.intensityValue = val;
    paintIntensity(val);
    if (isRemoteController) {
        sendControllerCommand({ type: 'INTENSITY', value: val });
        return;
    }
    if (isRemoteViewer) return;
    updateEngine();
    syncTelemetry();
});

function paintSpeedWindow() {
    const slow = document.getElementById('speedSlowestInput');
    const fast = document.getElementById('speedFastestInput');
    if (slow) slow.value = String(advancedSettings.speedSlowest ?? 0);
    if (fast) fast.value = String(advancedSettings.speedFastest ?? 100);
}

function applySpeedWindow(edited) {
    let slowest = clampSpeedBound(document.getElementById('speedSlowestInput')?.value, 0);
    let fastest = clampSpeedBound(document.getElementById('speedFastestInput')?.value, 100);
    if (edited === 'slowest' && slowest > fastest) fastest = slowest;
    if (edited === 'fastest' && fastest < slowest) slowest = fastest;
    advancedSettings.speedSlowest = slowest;
    advancedSettings.speedFastest = fastest;
    paintSpeedWindow();
    persistSettings();
    updateEngine();
}

function sendSpeedWindow() {
    let slowest = clampSpeedBound(document.getElementById('speedSlowestInput')?.value, 0);
    let fastest = clampSpeedBound(document.getElementById('speedFastestInput')?.value, 100);
    if (slowest > fastest) fastest = slowest;
    sendControllerCommand({ type: 'SPEED_WINDOW', slowest, fastest });
}

document.getElementById('speedSlowestInput')?.addEventListener('change', () => {
    if (isRemoteController) sendSpeedWindow();
    else if (!isRemoteViewer) applySpeedWindow('slowest');
});
document.getElementById('speedFastestInput')?.addEventListener('change', () => {
    if (isRemoteController) sendSpeedWindow();
    else if (!isRemoteViewer) applySpeedWindow('fastest');
});

// The hardware travel envelope is ONE persisted setting (advancedSettings
// handyHwMin / handyHwMax) that bounds The Handy and every TCode linear axis,
// so it is edited from both the Handy and the TCode modal. Every input and
// display on the page is listed here and kept in sync.
const HW_ENVELOPE_INPUT_IDS = {
    min: ['hwMinInput', 'tcodeHwMinInput'],
    max: ['hwMaxInput', 'tcodeHwMaxInput']
};
const HW_ENVELOPE_DISPLAY_IDS = ['hwEnvelopeDisplay', 'tcodeHwEnvelopeDisplay'];

function hwEnvelopeInputs(bound) {
    return HW_ENVELOPE_INPUT_IDS[bound].map((id) => document.getElementById(id)).filter(Boolean);
}

// Update every Travel Envelope Bounds display (Handy and TCode modals)
function updateHwEnvelopeDisplay() {
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    HW_ENVELOPE_DISPLAY_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `Bounds: ${env.min}% - ${env.max}%`;
    });
    updateHandySlideDisplay();
}

// What a full-length stroke actually reaches The Handy as, once the end-stop
// margin has been applied. The wearer can see what the margin costs them
// before they decide what to type into it. Handy only; the T-Code and
// Intiface axes get the envelope unchanged.
function updateHandySlideDisplay() {
    const el = document.getElementById('handySlideDisplay');
    if (!el) return;
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    const margin = clampEndMargin(advancedSettings.handyEndMargin);
    const sent = applyEndMargin({ min: env.min, max: env.max }, margin);
    // The margin yields rather than shrink a stroke below its minimum width,
    // so an envelope only just that wide and sitting on an end keeps the end.
    // That is the one case where the number above does nothing, and the
    // wearer should not have to infer it by reading the two numbers back.
    const stillOnEnd = margin > 0 && (sent.min === 0 || sent.max === 100);
    // Only a FULL-LENGTH stroke is described here: this is the envelope with
    // the margin applied, and a warm-up tick or any mode that narrows the zone
    // sends less than this. Saying "sent to the device" flatly would be false
    // for most of a session, and a wearer reading this row is usually reading
    // it because their device did something they did not expect.
    el.textContent = `A full-length stroke reaches the device as ${sent.min}% - ${sent.max}%`
        + (stillOnEnd ? ' - this Travel Envelope is too narrow for the margin to move the stroke off the end.' : '');
}

// Validate the typed end-stop margin (0-10; 0 sends the range untouched) and
// persist it. Same shape as the envelope inputs: while typing, a half-typed
// number is left alone; on commit the corrected value is written back.
function applyHandyEndMarginInput(commit = false) {
    const el = document.getElementById('handyEndMarginInput');
    if (!el) return;
    const margin = clampEndMargin(el.value === '' ? advancedSettings.handyEndMargin : el.value);
    advancedSettings.handyEndMargin = margin;
    if (commit && String(el.value) !== String(margin)) el.value = margin;
    persistSettings();
    updateHandySlideDisplay();
    updateEngine();
}

// Normalise the persisted envelope and push it into every modal input. Used
// on boot and after a settings import, so a hand-edited or imported file can
// never produce an inverted or zero-width envelope.
function syncHwEnvelopeInputs() {
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    advancedSettings.handyHwMin = env.min;
    advancedSettings.handyHwMax = env.max;
    hwEnvelopeInputs('min').forEach((el) => { el.value = env.min; });
    hwEnvelopeInputs('max').forEach((el) => { el.value = env.max; });
    // The end-stop margin sits in the same panel and is restored the same
    // way, so an imported file can never leave the input showing one number
    // while the driver uses another.
    advancedSettings.handyEndMargin = clampEndMargin(advancedSettings.handyEndMargin);
    const marginInput = document.getElementById('handyEndMarginInput');
    if (marginInput) marginInput.value = advancedSettings.handyEndMargin;
    updateHwEnvelopeDisplay();
}

// Validate the typed envelope: clamp to 0-100, keep at least a 10% stroke by
// moving the bound the user did NOT just edit, then write the corrected values
// back into every input (both modals) and the persisted settings. `changed`
// is 'min' or 'max'; `source` is the input being edited (defaults to the
// first input of that bound).
function applyHwEnvelopeInput(changed, commit = false, source = null) {
    const edited = source || hwEnvelopeInputs(changed)[0] || null;
    const typed = edited && edited.value !== '' ? edited.value : null;
    const rawMin = changed === 'min' && typed !== null ? typed : advancedSettings.handyHwMin;
    const rawMax = changed === 'max' && typed !== null ? typed : advancedSettings.handyHwMax;
    const env = normalizeEnvelope(rawMin, rawMax, changed);
    advancedSettings.handyHwMin = env.min;
    advancedSettings.handyHwMax = env.max;
    // While typing, only rewrite the inputs the user is NOT focused on so a
    // half-typed number is not yanked away; on commit, rewrite all of them.
    hwEnvelopeInputs('min').forEach((el) => {
        if ((commit || el !== edited) && String(el.value) !== String(env.min)) el.value = env.min;
    });
    hwEnvelopeInputs('max').forEach((el) => {
        if ((commit || el !== edited) && String(el.value) !== String(env.max)) el.value = env.max;
    });
    persistSettings();
    updateHwEnvelopeDisplay();
    updateEngine();
}

// The Handy Role, Speed Cap & Physical Travel Envelope Controls
function initHandyRoleUI() {
    const pBtn = document.getElementById('handyRolePrimaryBtn');
    const sBtn = document.getElementById('handyRoleSecondaryBtn');
    const oBtn = document.getElementById('handyRoleOffBtn');
    const capSlider = document.getElementById('handyCapSlider');
    const capVal = document.getElementById('handyCapVal');

    if (capSlider && capVal) {
        capSlider.value = state.handyMaxCap ?? 100;
        capVal.textContent = `${state.handyMaxCap ?? 100}%`;
        capSlider.addEventListener('input', (e) => {
            state.handyMaxCap = parseInt(e.target.value, 10);
            capVal.textContent = `${state.handyMaxCap}%`;
            safeSet('handy_max_cap', String(state.handyMaxCap));
            updateEngine();
        });
    }

    // The value itself is painted by syncHwEnvelopeInputs (below, and again
    // after every settings import).
    const marginInput = document.getElementById('handyEndMarginInput');
    if (marginInput) {
        marginInput.addEventListener('input', () => applyHandyEndMarginInput(false));
        marginInput.addEventListener('change', () => applyHandyEndMarginInput(true));
    }

    // Envelope inputs live in the Handy AND the TCode modal, all bound to the
    // same persisted setting; editing either keeps the others in sync.
    syncHwEnvelopeInputs();
    ['min', 'max'].forEach((bound) => {
        hwEnvelopeInputs(bound).forEach((el) => {
            el.addEventListener('input', () => applyHwEnvelopeInput(bound, false, el));
            el.addEventListener('change', () => applyHwEnvelopeInput(bound, true, el));
        });
    });

    const applyRole = (role) => {
        state.handyRole = role;
        safeSet('handy_role', role);
        const badge = document.getElementById('modalHandyRoleBadge');

        if (pBtn) pBtn.className = role === 'primary' ? "py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs transition cursor-pointer" : "py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold text-xs hover:text-white transition cursor-pointer";
        if (sBtn) sBtn.className = role === 'secondary' ? "py-1.5 rounded-lg bg-purple-600 text-white font-bold text-xs transition cursor-pointer" : "py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold text-xs hover:text-white transition cursor-pointer";
        if (oBtn) oBtn.className = role === 'off' ? "py-1.5 rounded-lg bg-slate-700 text-amber-300 font-bold text-xs transition cursor-pointer" : "py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold text-xs hover:text-white transition cursor-pointer";

        if (badge) {
            if (role === 'primary') { badge.textContent = "Primary (Tease)"; badge.className = "text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800"; }
            else if (role === 'secondary') { badge.textContent = "Secondary (Milker)"; badge.className = "text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800"; }
            else { badge.textContent = "Disabled (OFF)"; badge.className = "text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-amber-400 border border-slate-700"; }
        }
        updateEngine();
    };

    pBtn?.addEventListener('click', () => applyRole('primary'));
    sBtn?.addEventListener('click', () => applyRole('secondary'));
    oBtn?.addEventListener('click', () => applyRole('off'));
    applyRole(state.handyRole || 'primary');
}

// The working ceiling: typed Climax HR minus learned / dual-stim / decay
// offsets (never raised by any of them), plus two explicit raises: Force
// Orgasm, and Survival's per-edge overdrive. Decay is off while Survival is
// on so it cannot fight that climb. One place only, so the engine, the
// cockpit badges and the Session Setup preview can never quote different
// BPM at the wearer.
// A stroker (primary) and an internal toy (secondary). The Handy counts for
// whichever role it holds; Intiface and TCode axes count for the role they
// are assigned.
function stimulationRoles() {
    const intifaceHasRole = (role) => Array.from(intifaceDevices.values()).some(d => d.axes.some(a => a.role === role));
    const serialHasRole = (role) => isTCodeConnected() && tcodeHasRole(role);
    const vacuglideHasRole = (role) => isVacuglideConnected() && sanitizeVacuglideRole(advancedSettings.vacuglideRole) === role;
    const hasPrimary = (handyConnected && state.handyRole === 'primary') || vacuglideHasRole('primary') || intifaceHasRole('primary') || serialHasRole('primary');
    const hasSecondary = (handyConnected && state.handyRole === 'secondary') || vacuglideHasRole('secondary') || intifaceHasRole('secondary') || serialHasRole('secondary');
    return { hasPrimary, hasSecondary, dual: hasPrimary && hasSecondary };
}

function isUncappedClimb(mode = state.activeMode) {
    return mode === 'survival' || mode === 'calibrate';
}

function workingCeiling(minHr, typedMaxHr) {
    const { dual } = stimulationRoles();
    return computeEffectiveCeiling({
        minHr,
        maxHr: typedMaxHr,
        dualMaxHr: readHrLimits().dualMaxHr,
        learnedOffset: advancedSettings.learningProfile?.suggestedMaxHrOffset || 0,
        dualStimActive: dual,
        // Decay lowers the ceiling as edges pile up. Calibration and Survival
        // are climbs, so that drop does not run during them, and the cockpit
        // badge must not claim it is on.
        adaptiveDecay: isUncappedClimb() ? false : Boolean(advancedSettings.adaptiveDecay),
        edges: state.edges,
        decayEdgeCount: advancedSettings.decayEdgeCount,
        decayBpm: advancedSettings.decayBpm,
        decayFloor: advancedSettings.decayFloor,
        orgasmBoost: state.orgasmMode ? state.orgasmBoost : 0,
        survivalOverdrive: isUncappedClimb() ? state.survivalOverdrive : 0
    });
}

// Engine Calculation Loop
function updateEngine() {
    if (isRemotePage) return;

    const limits = readHrLimits();
    const min = limits.minHr;
    const typedMax = limits.maxHr;
    let hr = state.hrCurrent;
    if (!Number.isFinite(hr) || hr < 35) hr = min;

    const ceiling = workingCeiling(min, typedMax);
    const max = ceiling.maxHr;
    // Two heart rates from here on. `sensorHr` is what the monitor measured:
    // every guard, game, counter, the cockpit readout and the session record
    // judge THAT number. `hr` may additionally carry the microphone boost,
    // which drives the engine's falling tease curve only - never a term that
    // RISES with arousal (the two climb games' ramps, the milking modes'
    // secondary), every one of which reads the sensor alone.
    const sensorHr = hr;
    // The boost is frozen with the pulse. Inside the watchdog's hold window
    // the engine keeps the boost measured on the last fresh reading, so an
    // ordinary inter-packet gap (a watch relaying every ~5 s trips the 5 s
    // band on jitter alone) can neither grow it on room noise nor drop it
    // out - and a drop-out speeds the motors UP in every tease mode.
    const pulseFresh = pulseIsLive();
    if (pulseFresh) state.micBoostHeld = Number.isFinite(state.micBoost) ? state.micBoost : 0;
    hr = micBoostedHr({
        sensorHr,
        micBoost: state.micBoost,
        heldBoost: state.micBoostHeld,
        ceiling: max,
        micEnabled: Boolean(advancedSettings.micEnabled),
        pulseFresh
    });
    // What the boost actually added this tick. It is 0 whenever the boost is
    // suppressed (no live reading, or the pulse is already at the ceiling),
    // and the badge shows THAT, so it can never claim a push the engine is
    // not making: the big BPM number no longer moves with the boost, which
    // leaves the badge as the only signal the wearer has.
    // ...and only in a mode that feeds the boosted pulse to a motor at all:
    // the Oracle and Edge Training compute both channels from the MEASURED
    // pulse, so the boost reaches nothing there and a MIC +N badge sent the
    // wearer off to adjust a gate and a cap that change nothing.
    const micReaches = micBoostReachesMotors(state.activeMode, { edgeStrokeDepth: advancedSettings.edgeStrokeDepth });
    const micRaw = Number.isFinite(hr) && Number.isFinite(sensorHr) ? hr - sensorHr : 0;
    const micApplied = micReaches && micRaw > 0 ? micRaw : 0;
    state.micApplied = micApplied;
    const micBadge = document.getElementById('micActiveBadge');
    const micBadgeLive = Boolean(state.micAnalyser) && (Boolean(advancedSettings.micEnabled) || state.isTestingMic);
    if (micBadge && micBadgeLive) {
        if (micApplied > 0) {
            micBadge.textContent = `MIC +${micApplied}`;
            micBadge.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-700 text-rose-300 ml-1';
        } else {
            micBadge.textContent = 'MIC LISTEN';
            micBadge.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-300 ml-1';
        }
        micBadge.classList.remove('hidden');
    } else if (micBadge) {
        micBadge.classList.add('hidden');
    }
    state.effectiveMinHr = min;
    state.effectiveMaxHr = max;
    state.effectiveHr = hr;
    state.sensorHr = sensorHr;

    paintLiveHr(sensorHr);
    if (!Number.isFinite(state.peakHr) || sensorHr > state.peakHr) state.peakHr = sensorHr;

    const learnBadge = document.getElementById('learnBadge');
    const learnAmount = document.getElementById('learnAmountText');
    if (learnAmount) learnAmount.textContent = ceiling.learnedOffset;
    learnBadge?.classList.toggle('hidden', !(ceiling.learnedOffset > 0));

    const dualBadge = document.getElementById('dualStimBadge');
    if (dualBadge) {
        dualBadge.textContent = `DUAL MAX ${ceiling.dualMaxHr}`;
        dualBadge.classList.toggle('hidden', !ceiling.usingDual);
    }

    const decayBadge = document.getElementById('decayBadge');
    const decayText = document.getElementById('decayAmountText');
    if (decayText) decayText.textContent = ceiling.appliedDecay;
    decayBadge?.classList.toggle('hidden', isUncappedClimb() || !(ceiling.totalDecay > 0));

    // Shown whenever the working ceiling differs from the typed Climax HR.
    const ceilingBadge = document.getElementById('effectiveCeilingBadge');
    const ceilingLabel = document.getElementById('effectiveCeilingLabel');
    const ceilingText = document.getElementById('effectiveCeilingText');
    if (ceilingLabel) {
        const raised = (state.orgasmMode && ceiling.orgasmBoost > 0)
            || (isUncappedClimb() && (state.survivalOverdrive || 0) > 0);
        ceilingLabel.textContent = raised ? 'OVERDRIVE CEILING' : 'CEILING';
    }
    if (ceilingText) ceilingText.textContent = max;
    ceilingBadge?.classList.toggle('hidden', max === typedMax);

    const holdPct = clampEdgeHoldPercent(advancedSettings.edgeHoldPercent);
    const triggerHr = resolveEdgeTriggerHr(max, holdPct, min);
    const holdBadge = document.getElementById('edgeHoldBadge');
    const holdText = document.getElementById('edgeHoldText');
    if (holdText) holdText.textContent = `${triggerHr}`;
    holdBadge?.classList.toggle('hidden', holdPct === 100 || triggerHr === max);
    state.edgeTriggerHr = triggerHr;

    const engineInput = {
        hr,
        edgeHr: sensorHr,
        minHr: min,
        maxHr: max,
        activeMode: resolveEngineMode(state.activeMode),
        sessionStatus: state.sessionStatus,
        rampdownSecondsLeft: state.rampdownSecondsLeft,
        landingFromPrimary: state.landingFromPrimary,
        landingFromSecondary: state.landingFromSecondary,
        landingFromStrokeMin: state.landingFromStrokeMin,
        landingFromStrokeMax: state.landingFromStrokeMax,
        isEdged: state.isEdged,
        orgasmMode: state.orgasmMode,
        orgasmBoost: state.orgasmMode ? state.orgasmBoost : 0,
        gamma: advancedSettings.gammaCurve,
        intensityValue: state.intensityValue,
        speedSlowest: advancedSettings.speedSlowest,
        speedFastest: advancedSettings.speedFastest,
        edgeStrokeDepth: advancedSettings.edgeStrokeDepth,
        strokeMode: state.teaseMode,
        handyHwMin: advancedSettings.handyHwMin,
        handyHwMax: advancedSettings.handyHwMax,
        sessionSeconds: state.sessionSeconds,
        warmupMinutes: effectiveWarmupMinutes(),
        warmupElapsedSeconds: Math.max(0, state.sessionSeconds - (state.warmupOriginSeconds || 0)),
        cadenceBreathing: advancedSettings.cadenceBreathing,
        milkingWave: advancedSettings.milkingWave,
        stallGuardEngaged: state.stallGuardEngaged,
        ceilingBehaviour: advancedSettings.ceilingBehaviour,
        crawlSpeed: clampCrawlPercent(advancedSettings.crawlPercent),
        edgeHoldPercent: advancedSettings.edgeHoldPercent,
        ruinHoldSeconds: state.ruinHoldSeconds,
        oracleState: state.oracleState,
        survivalSpeedFloor: state.survivalSpeedFloor,
        trainingState: state.trainState,
        settleSecondsLeft: state.settleSecondsLeft,
        settleSpan: state.settleSpan || ORGASM_SETTLE_SECONDS,
        settleFromPrimary: state.settleFromPrimary,
        settleFromSecondary: state.settleFromSecondary,
        settleFromStrokeMin: state.settleFromStrokeMin,
        settleFromStrokeMax: state.settleFromStrokeMax,
        settleFloor: state.settleFloor,
        orgasmFromPrimary: state.orgasmFromPrimary,
        orgasmFromSecondary: state.orgasmFromSecondary,
        orgasmFromStrokeMin: state.orgasmFromStrokeMin,
        orgasmFromStrokeMax: state.orgasmFromStrokeMax,
        scriptSettings: advancedSettings,
        scriptReleasedAt: state.scriptReleasedAt
    };
    lastEngineInput = engineInput;
    const result = calculateEngineOutputs(engineInput);
    if (result.scriptReleasedAt !== undefined) state.scriptReleasedAt = result.scriptReleasedAt;
    if (scriptFeed) {
        scriptFeed.setSettings(sanitizeScriptSettings(advancedSettings));
        scriptFeed.setActive(state.activeMode === 'script');
    }
    let sentPrimary = result.primaryPercent;
    let climaxK = 0;
    // A video climax mark must not lift a Soft Landing. The landing is a
    // one-way decay; feeling better, or a mark in the file, does not speed it up.
    const climaxLive = state.sessionStatus === 'RUNNING';
    const climaxMarks = typeof player?.climaxMarks === 'function' ? player.climaxMarks() : loadedClimaxMarks;
    if (climaxLive && climaxMarks.length > 0) {
        const peakMs = clampClimaxSeconds(advancedSettings.scriptClimaxSeconds) * 1000;
        const rampMs = clampClimaxPhaseSeconds(advancedSettings.scriptClimaxRampSeconds, DEFAULT_CLIMAX_RAMP_SECONDS) * 1000;
        const easeMs = clampClimaxPhaseSeconds(advancedSettings.scriptClimaxEaseSeconds, DEFAULT_CLIMAX_EASE_SECONDS) * 1000;
        const t = state.activeMode === 'script' && scriptFeed?.hasTrack()
            ? scriptFeed.scriptNow()
            : (typeof player?.nowMs === 'function' ? player.nowMs() : NaN);
        climaxK = climaxApproach(Number.isFinite(t) ? t : NaN, climaxMarks, { rampMs, peakMs, easeMs });
        if (state.activeMode === 'script' && scriptFeed?.hasTrack()) {
            sentPrimary = boostedAllowance(sentPrimary, climaxK);
        } else if (state.activeMode !== 'script' && climaxK > 0) {
            const lift = (percent) => {
                const base = Number(percent) || 0;
                return Math.round(base + (100 - base) * Math.max(0, Math.min(1, climaxK)));
            };
            result.primaryPercent = lift(result.primaryPercent);
            result.secondaryPercent = lift(result.secondaryPercent);
            sentPrimary = result.primaryPercent;
        }
    }
    const expand = state.activeMode === 'script'
        ? scriptExpand({
            hr: state.sensorHr,
            minHr: state.effectiveMinHr,
            maxHr: state.effectiveMaxHr,
            strokeModel: advancedSettings.scriptStrokeModel,
            allowance: sentPrimary,
            climax: climaxK
        })
        : 1;
    state.scriptExpand = expand;
    state.scriptClimax = climaxK;
    if (scriptFeed) {
        scriptFeed.setExpand(state.activeMode === 'script' ? expand : 1);
        scriptFeed.setAllowance(state.activeMode === 'script' ? sentPrimary : 0);
    }
    if (player && state.activeMode === 'script') {
        const pauseVideo = advancedSettings.scriptStrokeModel !== 'keep' && edgeActionPausesVideo(advancedSettings.scriptEdgeAction);
        if (pauseVideo && result.isEdged) player.holdForEdge();
        else if (player.edgeHeld()) player.releaseEdge();
    }
    const phaseEl = document.getElementById('playerPhase');
    if (phaseEl && state.activeMode === 'script' && result.script) phaseEl.textContent = describeScriptPhase(result.script);

    if (result.newEdgeTriggered && !(state.settleSecondsLeft > 0)) commitEdge();

    state.isEdged = result.isEdged;
    state.strokerSpeed = result.primaryPercent;
    state.prostateSpeed = result.secondaryPercent;
    state.strokeMin = result.strokeMinPercent;
    state.strokeMax = result.strokeMaxPercent;

    const strokerVal = document.getElementById('strokerVal');
    const strokerBar = document.getElementById('strokerBar');
    const prostateVal = document.getElementById('prostateVal');
    const prostateBar = document.getElementById('prostateBar');
    const strokeBadge = document.getElementById('strokeRangeBadge');

    const motionLive = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
    const viewPrimary = motionLive ? result.primaryPercent : 0;
    const viewSecondary = motionLive ? result.secondaryPercent : 0;
    if (strokerVal) strokerVal.textContent = `${viewPrimary}%`;
    if (strokerBar) strokerBar.style.width = `${viewPrimary}%`;
    if (prostateVal) prostateVal.textContent = `${viewSecondary}%`;
    if (prostateBar) prostateBar.style.width = `${viewSecondary}%`;
    if (strokeBadge) strokeBadge.textContent = `Zone: ${result.strokeMinPercent}-${result.strokeMaxPercent}%`;

    // The banner names what each channel was really sent this tick, and is
    // silent unless the session is running: the edge flag survives a pause on
    // purpose, so it used to keep claiming an active secondary through a
    // watchdog pause with every motor stopped.
    const cutoffEl = document.getElementById('cutoffNotice');
    if (cutoffEl) {
        const cutoffText = describeCutoffNotice({
            sessionStatus: state.sessionStatus,
            isEdged: state.isEdged,
            orgasmMode: state.orgasmMode,
            stallGuardEngaged: state.stallGuardEngaged,
            primaryPercent: result.primaryPercent,
            secondaryPercent: result.secondaryPercent,
            crawlPercent: clampCrawlPercent(advancedSettings.crawlPercent)
        });
        cutoffEl.textContent = cutoffText;
        cutoffEl.classList.toggle('hidden', !cutoffText);
    }

    const stallNotice = document.getElementById('stallGuardNotice');
    if (stallNotice) {
        if (state.stallGuardEngaged) {
            stallNotice.textContent = describeStallPauseNotice({
                mode: state.activeMode,
                ceilingBehaviour: advancedSettings.ceilingBehaviour
            });
        } else if (stallNotice.textContent !== '') {
            // Emptied as well as hidden: a banner that is not engaged has
            // nothing true to say, and a sentence left behind display:none
            // is one paint away from being shown for the wrong mode.
            stallNotice.textContent = '';
        }
        stallNotice.classList.toggle('hidden', !state.stallGuardEngaged);
    }

    updateWarmupBadge();
    updateGameNotice();

    let secondary = result.secondaryPercent;
    if (state.activeMode === 'script' && scriptFeed?.hasTrack() && advancedSettings.scriptSecondChannel !== 'off') {
        const t = scriptFeed.scriptNow();
        const time = Number.isFinite(t) ? t : NaN;
        if (secondaryTrack) {
            secondary = secondaryFromScript(posAt(secondaryTrack, time), sentPrimary);
        } else {
            const rhythm = rhythmAt(scriptFeed.track(), time, {
                invert: effectiveInvert(scriptFeed.meta(), scriptFeed.settings())
            });
            secondary = complementSecondary(sentPrimary, scriptMotion(rhythm.meanSpeed));
        }
        if (state.scriptExpand > 1) secondary = Math.min(100, Math.round(secondary * state.scriptExpand));
    }
    const motionStill = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
    const noPulse = shareWithoutHr && !isBleConnected() && !state.simEngaged;
    state.strokerSpeed = motionStill && !noPulse ? sentPrimary : 0;
    state.prostateSpeed = motionStill && !noPulse ? secondary : 0;
    if (strokerVal) strokerVal.textContent = `${state.strokerSpeed}%`;
    if (strokerBar) strokerBar.style.width = `${state.strokerSpeed}%`;
    if (prostateVal) prostateVal.textContent = `${state.prostateSpeed}%`;
    if (prostateBar) prostateBar.style.width = `${state.prostateSpeed}%`;
    dispatchHardware(state.strokerSpeed, state.prostateSpeed, result.strokeMinPercent, result.strokeMaxPercent);
    paintPlayerHud();
}

// Physical stroke bounds to send to the toys. engine.js has ALREADY mapped
// strokeMin/strokeMax into the hardware envelope, so they are passed through.
function effectiveStrokeRange(strokeMin, strokeMax) {
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    return { min: strokeMin, max: strokeMax, env };
}

function handyHspWindow() {
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    return { envMin: env.min, envMax: env.max, endMargin: advancedSettings.handyEndMargin };
}

function handyBeatSyncWanted() {
    return Boolean(handyHsp && scriptFeed && scriptFeed.hasTrack())
        && state.activeMode === 'script'
        && handyConnected
        && state.handyRole === 'primary'
        && handyHsp.beatSync()
        && !handyHsp.unavailable();
}

function releaseHandyHsp() {
    if (!handyHsp || handyHspReleasing) return handyHspReleasing || Promise.resolve(true);
    handyHspReleasing = handyHsp.release().catch(() => false).finally(() => { handyHspReleasing = null; });
    return handyHspReleasing;
}

function handyRhythmTarget(primarySpeed, range) {
    const settings = scriptFeed.settings();
    const t = scriptFeed.scriptNow();
    const rhythm = rhythmAt(scriptFeed.track(), t === null ? NaN : t, { invert: effectiveInvert(scriptFeed.meta(), settings) });
    const limits = handyHsp ? handyHsp.deviceLimits() : {};
    const approach = settings.scriptStrokeModel === 'keep' ? 'slow' : settings.scriptApproach;
    return hampTarget(rhythm, primarySpeed, {
        envMin: range.env.min,
        envMax: range.env.max,
        travelMm: limits.travelMm,
        maxSpeedMmS: limits.maxSpeedMmS,
        maxSpeed: settings.scriptMaxSpeed,
        approach
    });
}

function routeTheHandy(primarySpeed, targetHandySpeed, range, force) {
    const route = handyScriptRoute({
        scriptDrives: Boolean(scriptFeed && scriptFeed.isActive()),
        hspOwns: Boolean(handyHsp && handyHsp.owns()),
        releasing: Boolean(handyHspReleasing),
        role: state.handyRole
    });
    if (route === 'hsp' && !(force && state.sessionStatus === 'IDLE')) {
        const allowance = state.handyRole === 'primary' ? primarySpeed : 0;
        if (!force && handyHsp.owns()) handyHsp.setWindow(handyHspWindow()).catch(() => {});
        handyHsp.dispatch({ allowance, cap: state.handyMaxCap, force });
        return null;
    }
    if (route === 'hsp' || route === 'release') {
        if (force) handyHsp.dispatch({ allowance: 0, force: true });
        if (!handyHspReleasing) releaseHandyHsp();
        return null;
    }
    if (route === 'rhythm') {
        const target = handyRhythmTarget(primarySpeed, range);
        const handyCap = (state.handyMaxCap ?? 100) / 100;
        return { speed: Math.round(target.speed * handyCap), min: target.strokeMin, max: target.strokeMax };
    }
    return { speed: targetHandySpeed, min: range.min, max: range.max };
}

// The controller's manual latch. While it is set, the engine must not move
// a toy: the latest frame (or the loop the host is playing) is the output.
// Force stops (pause, watchdog, Stop) still cut the hardware.
let manualLatch = null;
let manualTimer = null;
let handyManualTimer = null;
let handyManualHold = null;
let handyManualLastForce = 0;
let deviceCatalog = [];
let lastEngineInput = null;
const deviceStyles = new Map();

// Set when the host presses Stop. A loop refresh must not start the toys
// again. The next real finger command clears it. Idle, with no heart-rate
// monitor, is still allowed to drive: that is Share Control by hand.
let manualHostHold = false;

function manualSessionLive() {
    if (manualHostHold) return false;
    return state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN' || state.sessionStatus === 'IDLE';
}

function clearManualTimers() {
    if (manualTimer) {
        clearInterval(manualTimer);
        manualTimer = null;
    }
    if (handyManualTimer) {
        clearTimeout(handyManualTimer);
        handyManualTimer = null;
    }
    handyManualHold = null;
}

function clearManualLatch() {
    clearManualTimers();
    manualLatch = null;
    setIntifaceManualHold([]);
    setTCodeManualHold([]);
}

function noteManualOwned(devices) {
    if (!manualLatch) return;
    manualLatch.owned = new Set((devices || []).map((item) => item && item.id).filter(Boolean));
    manualLatch.pending = false;
    syncManualHolds();
}

function syncManualHolds() {
    const owned = manualLatch && manualLatch.owned ? manualLatch.owned : new Set();
    const intiface = [];
    const tcode = [];
    for (const id of owned) {
        const parsed = parseDeviceId(id);
        if (!parsed) continue;
        if (parsed.family === 'intiface' && parsed.axisKey) intiface.push({ deviceIndex: parsed.deviceIndex, axisKey: parsed.axisKey });
        else if (parsed.family === 'tcode' && parsed.axisId) tcode.push(parsed.axisId);
    }
    setIntifaceManualHold(intiface);
    setTCodeManualHold(tcode);
}

function manualPlan() {
    const catalog = deviceCatalog.length ? deviceCatalog : sharedDeviceCatalog();
    const owned = manualLatch && manualLatch.owned ? manualLatch.owned : new Set();
    return manualSplit(catalog, owned);
}

// Cut every toy without letting the engine fill the gap, then put the latch
// back so a later slider still owns the output.
function forceStopHardware() {
    const saved = manualLatch;
    manualLatch = null;
    dispatchHardware(0, 0, 0, 100, true);
    manualLatch = saved;
}

function paintChannelReadout(primary, secondary, strokeMin, strokeMax) {
    state.strokerSpeed = primary;
    state.prostateSpeed = secondary;
    state.strokeMin = strokeMin;
    state.strokeMax = strokeMax;
    const strokerVal = document.getElementById('strokerVal');
    const strokerBar = document.getElementById('strokerBar');
    const prostateVal = document.getElementById('prostateVal');
    const prostateBar = document.getElementById('prostateBar');
    const strokeBadge = document.getElementById('strokeRangeBadge');
    if (strokerVal) strokerVal.textContent = `${Math.round(primary)}%`;
    if (strokerBar) strokerBar.style.width = `${primary}%`;
    if (prostateVal) prostateVal.textContent = `${Math.round(secondary)}%`;
    if (prostateBar) prostateBar.style.width = `${secondary}%`;
    if (strokeBadge) strokeBadge.textContent = `Zone: ${Math.round(strokeMin)}-${Math.round(strokeMax)}%`;
}

function summarizeManual(outputs) {
    let primary = 0;
    let secondary = 0;
    let strokeMin = 0;
    let strokeMax = 100;
    let haveStroke = false;
    for (const output of outputs) {
        const info = deviceCatalog.find((item) => item.id === output.id);
        const role = info ? info.role : 'off';
        const kind = info ? info.kind : '';
        const usesLevel = controlsForKind(kind).includes('level');
        const mag = usesLevel ? output.level : output.speed;
        if (role === 'primary') primary = Math.max(primary, mag);
        if (role === 'secondary') secondary = Math.max(secondary, mag);
        if (kind === 'stroke' && !haveStroke) {
            strokeMin = output.strokeMin;
            strokeMax = output.strokeMax;
            haveStroke = true;
        }
    }
    return { primary, secondary, strokeMin, strokeMax };
}

let handyFollow = false;

function queueHandyFollow(position) {
    handyFollow = true;
    handyManualHold = null;
    if (handyManualTimer) {
        clearTimeout(handyManualTimer);
        handyManualTimer = null;
    }
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    dispatchHandyFollow(position, env.min, env.max, advancedSettings.handyEndMargin);
}

function queueHandyManual(speed, strokeMin, strokeMax, urgent) {
    handyFollow = false;
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    // The driver clamps this into the wearer's travel envelope, so a slider
    // at 0–100 is the full stroke they allowed and cannot pass the end stops.
    handyManualHold = { speed, min: strokeMin, max: strokeMax, env };
    const send = (force) => {
        if (!handyManualHold) return;
        dispatchHandy(
            handyManualHold.speed,
            handyManualHold.min,
            handyManualHold.max,
            force,
            handyManualHold.env.min,
            handyManualHold.env.max,
            advancedSettings.handyEndMargin
        );
    };
    // A stop is never throttled. A slow-down goes out at once, then at most
    // every 80 ms, and the latest drag is sent again when the window ends.
    const now = Date.now();
    const force = speed === 0 || (urgent && now - handyManualLastForce >= 80);
    if (force) handyManualLastForce = now;
    send(force);
    if (!handyManualTimer) {
        handyManualTimer = setTimeout(() => {
            handyManualTimer = null;
            if (manualLatch) send(true);
        }, 420);
    }
}

const commandTrace = [];
let commandNotedAt = 0;
let commandPaintRaf = 0;
const COMMAND_SAMPLE_MS = 40;
const COMMAND_WINDOW_MS = 8000;
const COMMAND_TRACE_MAX = 240;
const COMMAND_COLORS = ['#c084fc', '#fb7185', '#34d399', '#fbbf24', '#38bdf8', '#f472b6'];
const COMMAND_CHART_KEY = 'edgeloop_command_chart_hidden';
let commandChartHidden = safeParse(COMMAND_CHART_KEY, false) === true;

function commandValue(output) {
    if (Number.isFinite(Number(output.position))) return Math.round(Number(output.position));
    if (Number.isFinite(Number(output.level))) return Math.round(Number(output.level));
    return Math.round(Number(output.speed) || 0);
}

function noteCommandFrame(frame) {
    if (isRemotePage || !sharingControl) return;
    const devices = frame && Array.isArray(frame.devices) ? frame.devices : [];
    const now = Date.now();
    if (commandNotedAt && now - commandNotedAt < COMMAND_SAMPLE_MS) return;
    commandNotedAt = now;
    const lines = [];
    for (const output of devices) {
        if (!output || !output.id) continue;
        const info = deviceCatalog.find((item) => item.id === output.id);
        const name = shortToyName((info && info.name) || `Toy ${lines.length + 1}`).slice(0, 24);
        if (!name) continue;
        lines.push({ name, v: Math.max(0, Math.min(100, commandValue(output))) });
        if (lines.length >= 6) break;
    }
    commandTrace.push({ t: now, lines });
    const cutoff = now - COMMAND_WINDOW_MS;
    while (commandTrace.length > COMMAND_TRACE_MAX || (commandTrace.length && commandTrace[0].t < cutoff)) commandTrace.shift();
    ensureCommandPaint();
}

function paintCommandChart() {
    const canvas = document.getElementById('commandChart');
    const label = document.getElementById('commandChartLabel');
    const toggle = document.getElementById('commandChartToggle');
    const show = Boolean(sharingControl && commandTrace.length);
    const open = show && !commandChartHidden;
    canvas?.classList.toggle('hidden', !open);
    label?.classList.toggle('hidden', !open);
    toggle?.classList.toggle('hidden', !show);
    if (toggle) toggle.textContent = commandChartHidden ? 'Show controller' : 'Hide controller';
    if (!canvas || !open) return;
    const width = canvas.clientWidth || 280;
    const height = canvas.clientHeight || 64;
    const dpr = window.devicePixelRatio || 1;
    const pxW = Math.max(1, Math.floor(width * dpr));
    const pxH = Math.max(1, Math.floor(height * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const now = Date.now();
    const windowMs = COMMAND_WINDOW_MS;
    const start = now - windowMs;
    const yOf = (value) => 4 + (1 - Math.max(0, Math.min(100, value)) / 100) * (height - 8);
    const xOf = (t) => ((t - start) / windowMs) * width;
    const names = [];
    for (const sample of commandTrace) {
        for (const line of sample.lines) {
            if (!names.includes(line.name)) names.push(line.name);
        }
    }
    names.forEach((name, index) => {
        ctx.strokeStyle = COMMAND_COLORS[index % COMMAND_COLORS.length];
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let drawing = false;
        for (const sample of commandTrace) {
            const line = sample.lines.find((item) => item.name === name);
            if (!line) continue;
            const x = xOf(sample.t);
            const y = yOf(line.v);
            if (!drawing) {
                ctx.moveTo(x, y);
                drawing = true;
            } else ctx.lineTo(x, y);
        }
        const last = [...commandTrace].reverse().find((sample) => sample.lines.some((item) => item.name === name));
        const lastLine = last && last.lines.find((item) => item.name === name);
        if (lastLine) ctx.lineTo(width, yOf(lastLine.v));
        ctx.stroke();
    });
    if (label) {
        const parts = [document.createTextNode('Controller: ')];
        names.forEach((name, index) => {
            const tag = document.createElement('span');
            tag.className = 'font-bold';
            tag.style.color = COMMAND_COLORS[index % COMMAND_COLORS.length];
            tag.textContent = name;
            if (index) parts.push(document.createTextNode(', '));
            parts.push(tag);
        });
        parts.push(document.createTextNode('. 0 is off, 100 is full. This is the command, not proof the toy moved.'));
        label.replaceChildren(...parts);
    }
}

function holdCommandAtZero() {
    if (isRemotePage || !sharingControl || !commandTrace.length) return;
    const last = commandTrace[commandTrace.length - 1];
    if (!last.lines.length || last.lines.every((line) => line.v === 0)) return;
    commandNotedAt = Date.now();
    commandTrace.push({
        t: commandNotedAt,
        lines: last.lines.map((line) => ({ name: line.name, v: 0 }))
    });
    const cutoff = commandNotedAt - COMMAND_WINDOW_MS;
    while (commandTrace.length > COMMAND_TRACE_MAX || (commandTrace.length && commandTrace[0].t < cutoff)) commandTrace.shift();
    ensureCommandPaint();
}

function stopCommandPaint() {
    if (commandPaintRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(commandPaintRaf);
    commandPaintRaf = 0;
}

function ensureCommandPaint() {
    if (!sharingControl || commandChartHidden || !commandTrace.length) {
        paintCommandChart();
        return;
    }
    if (commandPaintRaf || typeof requestAnimationFrame !== 'function') {
        paintCommandChart();
        return;
    }
    const tick = () => {
        if (!sharingControl || commandChartHidden || !commandTrace.length) {
            commandPaintRaf = 0;
            paintCommandChart();
            return;
        }
        paintCommandChart();
        commandPaintRaf = requestAnimationFrame(tick);
    };
    commandPaintRaf = requestAnimationFrame(tick);
}

function applyManualHardware(frame, { urgent = false } = {}) {
    const devices = frame && Array.isArray(frame.devices) ? frame.devices : [];
    if (!manualSessionLive()) {
        paintChannelReadout(0, 0, state.strokeMin || 0, state.strokeMax || 100);
        holdCommandAtZero();
        return;
    }
    noteCommandFrame(frame);
    const summary = summarizeManual(devices);
    paintChannelReadout(summary.primary, summary.secondary, summary.strokeMin, summary.strokeMax);
    const env = normalizeEnvelope(advancedSettings.handyHwMin, advancedSettings.handyHwMax);
    const stopped = urgent || frameIsStopped({ devices });
    const plan = manualPlan();
    if (stopped && !plan.engine) {
        // Once is enough. Repeating a full stop every tick would keep
        // hitting the devices for as long as the controller holds zero.
        // A toy left on EdgeLoop is not in this frame, so this path is
        // only the case where the controller has every toy.
        if (manualLatch && !manualLatch.heldStop) forceStopHardware();
        if (manualLatch) manualLatch.heldStop = true;
        paintChannelReadout(0, 0, summary.strokeMin, summary.strokeMax);
        return;
    }
    if (manualLatch) manualLatch.heldStop = false;
    const handy = devices.find((item) => item.id === 'handy');
    const handyInfo = deviceCatalog.find((item) => item.id === 'handy');
    if (handy && handyInfo && handyInfo.connected && handyInfo.role !== 'off') {
        if (Number.isFinite(Number(handy.position))) queueHandyFollow(handy.position);
        else queueHandyManual(handy.speed, handy.strokeMin, handy.strokeMax, urgent);
    } else if (handyFollow) {
        handyFollow = false;
        dispatchHandy(0, handy ? handy.strokeMin : 0, handy ? handy.strokeMax : 100, true, env.min, env.max, advancedSettings.handyEndMargin);
    }
    const intiface = [];
    const tcode = [];
    for (const output of devices) {
        const parsed = parseDeviceId(output.id);
        const info = deviceCatalog.find((item) => item.id === output.id);
        if (!parsed || !info || !info.connected || info.role === 'off') continue;
        if (parsed.family === 'intiface' && parsed.axisKey) {
            intiface.push({
                deviceIndex: parsed.deviceIndex,
                axisKey: parsed.axisKey,
                speed: output.speed,
                strokeMin: output.strokeMin,
                strokeMax: output.strokeMax,
                level: output.level,
                position: output.position
            });
        } else if (parsed.family === 'tcode' && parsed.axisId) {
            tcode.push({
                axisId: parsed.axisId,
                speed: output.speed,
                strokeMin: output.strokeMin,
                strokeMax: output.strokeMax,
                level: output.level,
                position: output.position
            });
        } else if (parsed.family === 'vacuglide') {
            dispatchVacuglide(output.speed, output.speed === 0);
        }
    }
    const releasedIntiface = plan.released.some((id) => id.startsWith('intiface'));
    const releasedTcode = plan.released.some((id) => id.startsWith('tcode'));
    if (intiface.length) {
        const held = (item) => item.speed > 0 || item.level > 0 || Number.isFinite(Number(item.position));
        applyManualIntiface(intiface, env.min, env.max, {
            stopAll: !releasedIntiface && intiface.every((item) => !held(item))
        });
    }
    if (tcode.length) {
        const held = (item) => item.speed > 0 || item.level > 0 || Number.isFinite(Number(item.position));
        applyManualTCode(tcode, env.min, env.max, {
            stopAll: !releasedTcode && tcode.every((item) => !held(item))
        });
    }
}

function currentManualFrame(now = Date.now()) {
    if (!manualLatch) return { devices: [] };
    if (manualLatch.pattern) {
        const clocks = manualLatch.trackAt || {};
        const pattern = manualLatch.pattern.tracks ? {
            ...manualLatch.pattern,
            tracks: manualLatch.pattern.tracks.map((track) => ({
                ...track,
                elapsedMs: Math.max(0, now - (clocks[track.id] || manualLatch.patternAt || now))
            }))
        } : manualLatch.pattern;
        return frameFromPattern(pattern, now - manualLatch.patternAt);
    }
    return decayFrame(manualLatch.frame, now - manualLatch.frameAt);
}

function tickManual() {
    if (!manualLatch) return;
    deviceCatalog = sharedDeviceCatalog();
    // A loop has no slider packets of its own. If the controller goes quiet
    // the loop ends and the empty frame takes the toys to a stop.
    if (manualLatch.pattern && Date.now() - (manualLatch.heardAt || 0) > MANUAL_LINK_MS) {
        const owned = manualLatch.owned || new Set();
        manualLatch.pattern = null;
        manualLatch.frame = {
            devices: [...owned].map((id) => ({ id, speed: 0, strokeMin: 0, strokeMax: 100, level: 0 }))
        };
        manualLatch.frameAt = manualLatch.heardAt || Date.now();
        manualLatch.heldStop = false;
    }
    applyManualHardware(currentManualFrame());
}

function ensureManualTimer() {
    if (manualTimer) return;
    manualTimer = setInterval(tickManual, 50);
}

function armManual(epoch) {
    manualLatch = {
        epoch,
        pattern: null,
        patternAt: 0,
        frame: { devices: [] },
        frameAt: Date.now(),
        heardAt: Date.now(),
        heldStop: false,
        owned: new Set(),
        // The next frame names which toys the controller kept. Until it
        // arrives every toy stays stopped, so EdgeLoop cannot grab one
        // the controller is about to take.
        pending: true
    };
    ensureManualTimer();
    forceStopHardware();
    paintChannelReadout(0, 0, state.strokeMin || 0, state.strokeMax || 100);
}

function acceptManualCommand(cmd) {
    const epoch = manualLatch ? manualLatch.epoch : 0;
    if (!acceptEpoch(epoch, cmd.epoch)) return false;
    if (!manualLatch || cmd.type === 'MANUAL_ARM') armManual(cmd.epoch);
    else manualLatch.epoch = cmd.epoch;
    return true;
}

function intifaceKind(axis) {
    if (!axis) return 'vibrate';
    if (axis.kind === 'linear') return 'stroke';
    if (axis.kind === 'rotate') return 'rotate';
    const type = String(axis.type || '');
    if (type === 'Oscillate') return 'oscillate';
    if (type === 'Inflate') return 'inflate';
    if (type === 'Constrict') return 'constrict';
    if (type === 'Position') return 'position';
    if (type === 'Rotate') return 'rotate';
    return 'vibrate';
}

function tcodeKind(axis) {
    if (!axis) return 'stroke';
    if (axis.kind === 'rotate') return 'rotate';
    if (axis.kind === 'vibe') return 'vibrate';
    if (axis.kind === 'linear' && !axis.centred) return 'stroke';
    return 'position';
}

function pushCatalog(list, entry) {
    if (list.length >= 24) return;
    list.push(entry);
}

// What the controller is allowed to see and drive. A role of off is shown
// and is not given a slider: the wearer turned that output off.
function sharedDeviceCatalog() {
    const list = [];
    const hrName = state.simEngaged ? 'Simulator' : (state.hrDeviceName || 'Heart rate');
    pushCatalog(list, {
        id: 'hr',
        name: hrName,
        connected: Boolean(isBleConnected() || state.simEngaged),
        role: 'off',
        kind: 'heart'
    });
    pushCatalog(list, {
        id: 'handy',
        name: 'The Handy',
        connected: Boolean(handyConnected),
        role: state.handyRole === 'secondary' ? 'secondary' : (state.handyRole === 'off' ? 'off' : 'primary'),
        kind: 'stroke'
    });
    if (isIntifaceConnected() && intifaceDevices.size > 0) {
        intifaceDevices.forEach((dev, deviceIndex) => {
            const axes = (dev.axes || []).filter((axis) => !axis.inert);
            if (axes.length === 0) {
                pushCatalog(list, {
                    id: `intiface:${deviceIndex}`,
                    name: dev.displayName || dev.name || 'Toy',
                    connected: true,
                    role: 'off',
                    kind: 'vibrate'
                });
                return;
            }
            for (const axis of axes) {
                const label = axis.descriptor || axis.type || axis.key;
                pushCatalog(list, {
                    id: `intiface:${deviceIndex}:${axis.key}`,
                    name: `${dev.displayName || dev.name || 'Toy'} ${label}`.trim(),
                    connected: true,
                    role: axis.role === 'primary' || axis.role === 'secondary' ? axis.role : 'off',
                    kind: intifaceKind(axis)
                });
            }
        });
    } else {
        pushCatalog(list, { id: 'intiface', name: 'Intiface', connected: false, role: 'off', kind: 'vibrate' });
    }
    const vacRole = sanitizeVacuglideRole(advancedSettings.vacuglideRole);
    pushCatalog(list, {
        id: 'vacuglide',
        name: 'VacuGlide 2',
        connected: Boolean(isVacuglideConnected()),
        role: vacRole === 'primary' || vacRole === 'secondary' ? vacRole : 'off',
        kind: 'speed'
    });
    if (isTCodeConnected()) {
        const dev = getTCodeDevice();
        const axes = dev && Array.isArray(dev.axes) ? dev.axes : [];
        for (const axis of axes) {
            pushCatalog(list, {
                id: `tcode:${axis.id}`,
                name: axis.description || axis.id,
                connected: true,
                role: axis.role === 'primary' || axis.role === 'secondary' ? axis.role : 'off',
                kind: tcodeKind(axis)
            });
        }
    } else {
        pushCatalog(list, { id: 'tcode', name: 'TCode', connected: false, role: 'off', kind: 'stroke' });
    }
    return list;
}

function handleManualCommand(cmd) {
    deviceCatalog = sharedDeviceCatalog();
    if (cmd.type === 'MANUAL_ARM' && cmd.on === false) {
        if (manualLatch && !acceptEpoch(manualLatch.epoch, cmd.epoch)) return;
        clearManualLatch();
        updateEngine();
        syncTelemetry();
        return;
    }
    if (cmd.type === 'MANUAL_STOP') {
        if (!acceptManualCommand(cmd)) return;
        manualLatch.pending = false;
        manualLatch.pattern = null;
        const owned = manualLatch.owned || new Set();
        manualLatch.frame = {
            devices: [...owned].map((id) => ({ id, speed: 0, strokeMin: 0, strokeMax: 100, level: 0 }))
        };
        manualLatch.frameAt = Date.now();
        manualLatch.heldStop = false;
        applyManualHardware(manualLatch.frame, { urgent: true });
        syncTelemetry();
        return;
    }
    if (cmd.type === 'MANUAL_ARM') {
        if (!acceptManualCommand(cmd)) return;
        manualHostHold = false;
        syncTelemetry();
        return;
    }
    // Same epoch, same loop: proof the controller is still there. A newer
    // stop has a higher epoch and must not be undone by this.
    if (cmd.type === 'MANUAL_PATTERN' && cmd.refresh) {
        if (!manualLatch || cmd.epoch !== manualLatch.epoch || !manualLatch.pattern) return;
        manualLatch.heardAt = Date.now();
        // The host tab is usually in the background while the controller is
        // on screen, and its own timer is then clamped to about a second.
        // This message is what moves the toys.
        if (manualSessionLive()) tickManual();
        return;
    }
    if (!manualLatch && !acceptManualCommand(cmd)) return;
    if (manualLatch && !acceptEpoch(manualLatch.epoch, cmd.epoch)) return;
    manualHostHold = false;
    manualLatch.epoch = cmd.epoch;
    if (cmd.type === 'MANUAL_PATTERN') {
        const now = Date.now();
        const keepClock = cmd.update === true && manualLatch.pattern;
        const restart = new Set(cmd.restart || []);
        noteManualOwned(cmd.devices);
        if (!manualLatch.trackAt) manualLatch.trackAt = {};
        for (const track of cmd.tracks || []) {
            if (!keepClock || restart.has(track.id) || !manualLatch.trackAt[track.id]) {
                manualLatch.trackAt[track.id] = now;
            }
        }
        manualLatch.pattern = cmd;
        if (!keepClock) manualLatch.patternAt = now;
        manualLatch.heardAt = now;
        manualLatch.heldStop = false;
        ensureManualTimer();
        tickManual();
        syncTelemetry();
        return;
    }
    if (cmd.type === 'MANUAL_FRAME') {
        noteManualOwned(cmd.devices);
        manualLatch.pattern = null;
        manualLatch.frame = { devices: cmd.devices };
        manualLatch.frameAt = Date.now();
        manualLatch.heardAt = Date.now();
        ensureManualTimer();
        applyManualHardware(manualLatch.frame, { urgent: cmd.urgent });
        if (manualPlan().engine) updateEngine();
        syncTelemetry();
    }
}

function applyDeviceStyles() {
    if (!deviceStyles.size || !lastEngineInput || isRemotePage) return;
    const cache = new Map();
    for (const [id, mode] of deviceStyles) {
        if (!mode || mode === state.teaseMode) continue;
        if (manualLatch && manualLatch.owned && manualLatch.owned.has(id)) continue;
        const parsed = parseDeviceId(id);
        if (!parsed || parsed.family !== 'intiface' || !parsed.axisKey) continue;
        const info = deviceCatalog.find((item) => item.id === id);
        if (!info || !info.connected || info.role === 'off') continue;
        let out = cache.get(mode);
        if (!out) {
            out = calculateEngineOutputs({ ...lastEngineInput, strokeMode: mode });
            cache.set(mode, out);
        }
        const speed = info.role === 'primary' ? out.primaryPercent : out.secondaryPercent;
        driveIntifaceAxis(parsed.deviceIndex, parsed.axisKey, speed);
    }
}

function dispatchHardware(primarySpeed, secondarySpeed, strokeMin, strokeMax, force = false) {
    if (isRemotePage) return;
    let skipHandy = false;
    let skipVac = false;
    if (manualLatch && !force) {
        syncManualHolds();
        // The controller has not said which toys they kept yet.
        if (manualLatch.pending) return;
        const plan = manualPlan();
        skipHandy = plan.claimed.includes('handy');
        skipVac = plan.claimed.includes('vacuglide');
        if (manualSessionLive()) applyManualHardware(currentManualFrame());
        if (!plan.engine) return;
    }

    let targetHandySpeed = 0;
    const handyCap = (state.handyMaxCap ?? 100) / 100;
    if (state.handyRole === 'primary') {
        targetHandySpeed = Math.round(primarySpeed * handyCap);
    } else if (state.handyRole === 'secondary') {
        targetHandySpeed = Math.round(secondarySpeed * handyCap);
    } else {
        targetHandySpeed = 0;
    }

    const range = effectiveStrokeRange(strokeMin, strokeMax);

    // The end-stop margin is The Handy's alone: it is a property of that
    // carriage and its firmware, not of the session, so it is applied in the
    // driver and the funscript export still records what the engine asked
    // for. A T-Code or Intiface linear axis takes a wider zone as a longer,
    // slower stroke rather than a faster one, so they keep the envelope as is.
    const handyPlan = routeTheHandy(primarySpeed, targetHandySpeed, range, force);
    if (!skipHandy && handyPlan) dispatchHandy(handyPlan.speed, handyPlan.min, handyPlan.max, force, range.env.min, range.env.max, advancedSettings.handyEndMargin);
    // Intiface linear axes run on their own per-leg timers; this call only
    // updates the planner inputs (and, with force, issues StopAllDevices).
    // An axis the controller is holding is skipped inside the driver.
    dispatchIntiface(primarySpeed, secondarySpeed, range.min, range.max, range.env.min, range.env.max, force);
    applyDeviceStyles();
    // Same for the direct T-Code serial device: a forced zero dispatch is an
    // immediate stop (every axis to rest on one line).
    dispatchTCode(primarySpeed, secondarySpeed, range.min, range.max, range.env.min, range.env.max, force);
    if (!skipVac) {
        dispatchVacuglide(
            vacuglideSpeedFor(advancedSettings.vacuglideRole, primarySpeed, secondarySpeed, advancedSettings.vacuglideMaxCap),
            force
        );
    }
}

// Queue a spoken cue (voice.js keeps a short queue, so back-to-back cues are
// all heard instead of cutting each other off). An `urgent` cue (signal
// lost, stop) jumps the queue and silences whatever was waiting.
function sessionVoiceVars() {
    return {
        hr: Math.round(Number.isFinite(state.sensorHr) ? state.sensorHr : (state.hrCurrent || 0)),
        maxHr: Math.round(Number.isFinite(state.effectiveMaxHr) ? state.effectiveMaxHr : 0),
        minHr: Math.round(Number.isFinite(state.effectiveMinHr) ? state.effectiveMinHr : 0),
        edges: state.edges || 0,
        minutes: Math.floor(Math.max(0, state.sessionSeconds || 0) / 60),
        done: state.trainEdgesDone || 0,
        need: clampTrainEdges(advancedSettings.trainEdges),
        hold: Math.max(0, clampTrainHoldSeconds(advancedSettings.trainHoldSeconds) - (state.trainHoldSeconds || 0))
    };
}

// The resting line for the dashboard. An emptied Resting prompt bank is a
// mute the wearer chose (the editor labels it so), and substituting the
// factory sentence put the exact line they had just deleted back on the
// cockpit at every idle moment. Empty means empty; paintIdlePrompt() then
// leaves the box hidden rather than inventing one.
function dashboardIdlePrompt() {
    const { text } = resolveVoiceCue(advancedSettings.voiceCues, 'idle', sessionVoiceVars());
    return text;
}

function paintIdlePrompt() {
    const text = state.lastSpokenPrompt || dashboardIdlePrompt();
    setMindgamePrompt(text, Boolean(text));
}

// Paint the cue on the dashboard. Speech follows the Audio toggle and stays
// off until the wearer turns it on, so a robotic browser voice is not the
// default. An installed voice (Kokoro, for example) is picked in that list.
// An emptied phrase bank still leaves the last line up and says nothing.
function cueVoice(key, urgent = false) {
    const lastTemplate = state.lastCueTemplateById?.[key] || '';
    const { text, template } = resolveVoiceCue(
        advancedSettings.voiceCues,
        key,
        sessionVoiceVars(),
        { lastTemplate }
    );
    if (!text) return;
    const now = Date.now();
    if (!urgent && text === state.lastSpokenPrompt && (now - (state.lastSpokenAt || 0) < 7000)) return;
    state.lastSpokenPrompt = text;
    state.lastSpokenAt = now;
    if (template) {
        if (!state.lastCueTemplateById) state.lastCueTemplateById = {};
        state.lastCueTemplateById[key] = template;
    }
    setMindgamePrompt(text, true);
    if (!advancedSettings.voiceEnabled) return;
    const voiceURI = advancedSettings.voiceURI || '';
    if (urgent) speakNow(text, voiceURI);
    else speakPrompt(true, text, voiceURI);
}

function warmupElapsedSeconds() {
    return Math.max(0, (state.sessionSeconds || 0) - (state.warmupOriginSeconds || 0));
}

function updateWarmupBadge() {
    const badge = document.getElementById('warmupBadge');
    const remainingEl = document.getElementById('warmupRemainingText');
    const warmupSeconds = effectiveWarmupMinutes() * 60;
    const elapsed = warmupElapsedSeconds();
    const scripting = state.activeMode === 'script' || state.teaseMode === 'script';
    const active = !scripting && state.sessionStatus === 'RUNNING' && warmupSeconds > 0 && elapsed < warmupSeconds;
    if (badge) badge.classList.toggle('hidden', !active);
    if (active && remainingEl) {
        const left = warmupSeconds - elapsed;
        remainingEl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    }
}

function updateGameNotice() {
    const notice = document.getElementById('gameNotice');
    if (!notice) return;
    const text = describeGameNotice({
        activeMode: state.activeMode,
        sessionStatus: state.sessionStatus,
        oracleState: state.oracleState,
        oracleTimer: state.oracleTimer,
        trainState: state.trainState,
        trainHoldSeconds: state.trainHoldSeconds,
        trainEdgesDone: state.trainEdgesDone,
        trainHoldGoal: advancedSettings.trainHoldSeconds,
        trainEdgesGoal: advancedSettings.trainEdges,
        endgameType: state.endgameType,
        survivalSpeedFloor: state.survivalSpeedFloor,
        survivalOverdrive: state.survivalOverdrive,
        calibrationPass: state.calibrationPass,
        sessionSeconds: state.sessionSeconds,
        minSeconds: state.durationMinSeconds,
        maxSeconds: state.durationMaxSeconds,
        targetSeconds: state.chosenTargetSeconds,
        fixedLength: state.durationFixed
    });
    notice.textContent = text || 'GAME MODE ACTIVE';
    notice.classList.toggle('hidden', !text);
    renderCameEarlyButton();
    renderCalibration();
}

// Came Early is an accidental release in the tease modes. Survival and
// Calibration are climbs that are supposed to finish you, so that same
// button changes its words while either is selected.
function renderCameEarlyButton() {
    const label = document.getElementById('cameEarlyLabel');
    if (!cameEarlyBtn || !label) return;
    const trainingFinish = !isRemotePage && state.activeMode === 'edgetrain' && state.trainState === 'finish';
    const finishing = !isRemotePage && (state.activeMode === 'survival' || state.activeMode === 'calibrate' || trainingFinish);
    const calibrating = state.activeMode === 'calibrate';
    label.textContent = finishing ? 'Finished me' : 'Came Early';
    cameEarlyBtn.title = calibrating
        ? (state.calibrationPass === 'dual'
            ? 'Both toys finished you. This heart rate becomes your dual-stim max.'
            : 'The primary toy finished you. This heart rate becomes your single-stim max.')
        : trainingFinish
            ? 'The holds are done. Finished me eases the toys down and ends the session.'
            : finishing
                ? 'Survival finished you. This ends the run. Your Climax HR stays as typed.'
                : 'Log accidental release so local learning engine tightens limits next time.';
    cameEarlyBtn.classList.toggle('bg-rose-950/60', finishing);
    cameEarlyBtn.classList.toggle('hover:bg-rose-900', finishing);
    cameEarlyBtn.classList.toggle('border-rose-800', finishing);
    cameEarlyBtn.classList.toggle('text-rose-300', finishing);
    cameEarlyBtn.classList.toggle('bg-amber-950/60', !finishing);
    cameEarlyBtn.classList.toggle('hover:bg-amber-900', !finishing);
    cameEarlyBtn.classList.toggle('border-amber-800', !finishing);
    cameEarlyBtn.classList.toggle('text-amber-300', !finishing);
}

function calibrationHintText() {
    const on = state.activeMode === 'calibrate' || state.gameMode === 'calibrate';
    if (!on) return '';
    const saved = calibrationReading(advancedSettings.calibrationPrimaryHr);
    const live = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED';
    if (state.calibrationPass === 'dual') {
        return saved
            ? `Primary and secondary both on. Edged saves the heart rate you are on as the dual max and eases the toys down. Finished me saves the orgasm. The primary max stays ${saved}.`
            : 'Primary and secondary both on. Edged saves the heart rate you are on as the dual max and eases the toys down. Finished me saves the orgasm.';
    }
    if (saved && !live) {
        return `Primary device only. Edged saves the heart rate you are on. Finished me saves the orgasm and replaces your single max, now ${saved}.`;
    }
    return 'Primary device only. Leave the secondary off. Edged saves the heart rate you are on and eases the toys down. When you orgasm, tap Finished me.';
}

function renderCalibration() {
    const btn = document.getElementById('calibrateBtn');
    const hint = document.getElementById('calibrationHint');
    const on = state.activeMode === 'calibrate' || state.gameMode === 'calibrate';
    if (hint) {
        hint.textContent = calibrationHintText();
        hint.classList.toggle('hidden', !on);
    }
    paintEdgedButton();
    if (!btn) return;
    btn.textContent = on ? 'Calibrating' : 'Calibrate';
    btn.className = on
        ? 'px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer bg-purple-950/40 border-purple-600 text-purple-200'
        : 'px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer bg-rose-950/60 hover:bg-rose-900 border-rose-800 text-rose-200';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}

// Calibration is a climb you arm on purpose. It is not a goal card, so leaving
// it has to be explicit: the button itself, a stroke, another goal, Stop, or
// Reset. Otherwise the accidental-release button stays "Finished me".
function leaveCalibration() {
    if (state.gameMode !== 'calibrate' && state.activeMode !== 'calibrate') return false;
    if (state.gameMode === 'calibrate') state.gameMode = null;
    state.calibrationPass = null;
    if (state.activeMode === 'calibrate') state.activeMode = state.teaseMode;
    highlightModeCard();
    renderModeDetail();
    renderCalibration();
    updateEngine();
    return true;
}

// Validate the Session Setup duration fields and flag any bad one in red.
// Returns the parsed result; an invalid field means targetSeconds 0 (endless).
function validateDurationInputs() {
    const fixedInput = document.getElementById('paramFixedInput');
    const minInput = document.getElementById('paramMinInput');
    const maxInput = document.getElementById('paramMaxInput');
    const parsed = parseSessionDuration({
        mode: state.durationMode,
        fixedMinutes: fixedInput?.value,
        minMinutes: minInput?.value,
        maxMinutes: maxInput?.value
    });
    markInputValidity(fixedInput, !parsed.invalid.includes('fixed'));
    markInputValidity(minInput, !parsed.invalid.includes('min'));
    markInputValidity(maxInput, !parsed.invalid.includes('max'));
    return parsed;
}

function pickSessionTargetSeconds() {
    const parsed = validateDurationInputs();
    state.durationFallback = !parsed.valid;
    state.durationMinSeconds = parsed.minSeconds || 0;
    state.durationMaxSeconds = parsed.maxSeconds || 0;
    // Snapshotted at START: a Fixed length and a Mystery window typed with
    // the same number in both boxes hand out identical seconds, and only a
    // Fixed one opens the Oracle's window halfway. state.durationMode is
    // live and would change under a running session if the wearer tapped
    // another duration card.
    state.durationFixed = Boolean(parsed.fixedLength);
    return parsed.targetSeconds;
}

// Zero every per-session counter and its display. Called when a session
// stops, on Reset, and again on START so a new run can never inherit time,
// edges or motion samples from the previous one.
function resetSessionCounters() {
    state.sessionSeconds = 0;
    state.chosenTargetSeconds = 0;
    state.durationMinSeconds = 0;
    state.durationMaxSeconds = 0;
    state.durationFixed = false;
    state.edges = 0;
    state.pauses = 0;
    state.peakHr = Number.isFinite(state.hrCurrent) ? state.hrCurrent : 70;
    state.isEdged = false;
    state.orgasmBoost = 0;
    clearMicBoost(state);
    state.rampdownSecondsLeft = 45;
    state.landingFromPrimary = null;
    state.landingFromSecondary = null;
    state.landingFromStrokeMin = null;
    state.landingFromStrokeMax = null;
    state.warmupOriginSeconds = 0;
    state.resumeStatus = null;
    state.pauseReason = '';
    state.durationFallback = false;
    state.endgameFired = false;
    state.endgameHeldByOrgasm = false;
    state.strokerSpeed = 0;
    state.prostateSpeed = 0;
    clearSettle();
    funscriptSamples = [];
    funscriptSessionStart = 0;
    sessionLog.reset();
    const edgeEl = document.getElementById('edgeCount');
    const pauseEl = document.getElementById('pauseCount');
    const sVal = document.getElementById('strokerVal');
    const sBar = document.getElementById('strokerBar');
    const pVal = document.getElementById('prostateVal');
    const pBar = document.getElementById('prostateBar');
    if (edgeEl) edgeEl.textContent = "0";
    if (pauseEl) pauseEl.textContent = "0";
    if (sVal) sVal.textContent = "0%";
    if (sBar) sBar.style.width = "0%";
    if (pVal) pVal.textContent = "0%";
    if (pBar) pBar.style.width = "0%";
    document.getElementById('cutoffNotice')?.classList.add('hidden');
    updateTimerDisplay();
}

function resetGameState() {
    state.oracleState = 'IDLE';
    state.oracleTimer = 0;
    state.survivalSpeedFloor = 18;
    state.survivalTimer = 0;
    state.survivalEdges = 0;
    state.survivalOverdrive = 0;
    // Edges already counted before Survival was switched on do not step it.
    state.survivalEdgesSeen = state.edges || 0;
    state.survivalBreachTicks = 0;
    state.survivalLastReadingAt = null;
    state.trainState = 'climb';
    state.calibrationPass = null;
    state.trainHoldSeconds = 0;
    state.trainEdgesDone = 0;
    state.edgeStallSeconds = 0;
    state.stallPauseElapsed = 0;
    state.stallGuardEngaged = false;
    state.ruinHoldSeconds = 0;
    state.ruinRideSeconds = 0;
    state.lastSpokenPrompt = '';
    document.getElementById('stallGuardNotice')?.classList.add('hidden');
    document.getElementById('gameNotice')?.classList.add('hidden');
}

function tickSessionGuardsAndGames() {
    if (state.sessionStatus !== 'RUNNING') return;

    // Ruin keeps stroking through the edge. The dead stop starts only after
    // the pulse has stayed on the mark long enough to be past a casual touch,
    // then holds for RUIN_LOCK_SECONDS. A game does not use this ending; it
    // only borrows Ruin's stroke when that is the selected mode.
    if (state.activeMode === 'ruin') {
        if (state.ruinHoldSeconds > 0) state.ruinHoldSeconds -= 1;
        else if (state.isEdged) {
            state.ruinRideSeconds += 1;
            if (state.ruinRideSeconds >= RUIN_RIDE_SECONDS) {
                state.ruinHoldSeconds = RUIN_LOCK_SECONDS;
                state.ruinRideSeconds = 0;
            }
        } else {
            state.ruinRideSeconds = 0;
        }
    } else if (state.ruinHoldSeconds > 0 || state.ruinRideSeconds > 0) {
        state.ruinHoldSeconds = 0;
        state.ruinRideSeconds = 0;
    }

    // Guards and games judge against the SAME ceiling the engine used on its
    // last tick (after dual-stim / decay / learned offsets), never the raw
    // typed Climax HR, and against the pulse the SENSOR reported: the
    // microphone boost moves the engine's speed, never a guard or a game.
    const ceiling = Number.isFinite(state.effectiveMaxHr) ? state.effectiveMaxHr : readHrLimits().maxHr;
    const hr = Number.isFinite(state.sensorHr) ? state.sensorHr : state.hrCurrent;
    const nearCeiling = hr >= (ceiling - 2);

    // The stall guard only has something to cut in Crawl mode: with Full
    // Stop the primary is already parked at 0% at the ceiling. Whenever its
    // preconditions are not met (guard off, Full Stop, orgasm, a game mode)
    // an engaged guard is released at once, even with the pulse still parked
    // at the ceiling.
    const crawlAtCeiling = advancedSettings.ceilingBehaviour !== 'stop';
    const guardArmed = Boolean(advancedSettings.stallGuard) && crawlAtCeiling && !state.orgasmMode
        && state.activeMode !== 'oracle' && !isUncappedClimb() && state.activeMode !== 'edgetrain'
        && state.activeMode !== 'finisher' && state.activeMode !== 'script';
    const guard = tickStallGuard(
        { holdSeconds: state.edgeStallSeconds, pauseSeconds: state.stallPauseElapsed, engaged: state.stallGuardEngaged },
        {
            armed: guardArmed,
            isEdged: Number.isFinite(state.edgeTriggerHr) ? hr >= state.edgeTriggerHr : state.isEdged,
            holdTimeoutSeconds: advancedSettings.stallGuardSeconds,
            pauseTimeoutSeconds: advancedSettings.stallPauseSeconds
        }
    );
    state.edgeStallSeconds = guard.holdSeconds;
    state.stallPauseElapsed = guard.pauseSeconds;
    state.stallGuardEngaged = guard.engaged;
    if (guard.justEngaged) cueVoice('stallHalt');
    if (guard.justResumed) cueVoice('stallResume');
    if (guard.justReleased) cueVoice('stallRecover');

    const warmupSeconds = effectiveWarmupMinutes() * 60;
    if (warmupSeconds > 0 && warmupElapsedSeconds() === warmupSeconds) {
        cueVoice('warmupDone');
    }

    const encourageEvery = clampEncourageSeconds(advancedSettings.voiceEncourageSeconds);
    if (
        encourageEvery > 0
        && state.sessionStatus === 'RUNNING'
        && !state.orgasmMode
        && state.sessionSeconds > 0
        && state.sessionSeconds % encourageEvery === 0
    ) {
        cueVoice('encourage');
    }

    // The gate and the cap come from the APPLIED settings. Dragging a
    // Session Setup slider previews on the meter; only Apply commits it,
    // so dismissing the modal can never change the running session.
    if (advancedSettings.micEnabled && state.micAnalyser) {
        const level = sampleMicLevel(state);
        state.micBoost = micBoostFromLevel(
            level,
            clampMicGate(advancedSettings.micSensitivityThreshold),
            clampMicBoostBpm(advancedSettings.micBoostMaxBpm)
        );
        paintMicMeter(level);
    } else if (!state.isTestingMic) {
        clearMicBoost(state);
        document.getElementById('micActiveBadge')?.classList.add('hidden');
    }

    if (state.activeMode === 'oracle') {
        if (state.oracleState === 'IDLE' || state.oracleState === 'APPROACH') {
            if (state.oracleState !== 'APPROACH') {
                state.oracleState = 'APPROACH';
                cueVoice('oracleWatching');
            }
            if (state.isEdged) {
                state.oracleState = 'HOLD';
                state.oracleTimer = 15;
                cueVoice('oracleHold');
            }
        } else if (state.oracleState === 'HOLD') {
            state.oracleTimer = Math.max(0, state.oracleTimer - 1);
            if (state.oracleTimer <= 0) {
                const timing = oracleTiming({
                    sessionSeconds: state.sessionSeconds,
                    minSeconds: state.durationMinSeconds,
                    maxSeconds: state.durationMaxSeconds,
                    targetSeconds: state.chosenTargetSeconds,
                    fixedLength: state.durationFixed
                });
                const fate = rollOracleFate(timing, { endgameType: state.endgameType });
                if (fate === 'CLIMAX') {
                    state.oracleState = 'CLIMAX';
                    // Arm Force Orgasm without its own bank so Oracle climax
                    // is the one phrase the wearer hears.
                    if (!state.orgasmMode) setOrgasmMode(true);
                    cueVoice('oracleClimax');
                } else if (fate === 'DENIAL') {
                    state.oracleState = 'DENIAL';
                    stopSession('Oracle Denial', 'The Oracle chooses denial.');
                    return;
                } else if (fate === 'RAMPDOWN') {
                    // Soft Landing is the ending the wearer picked, so the
                    // Oracle hands the session to that tease-down instead of
                    // arming Force Orgasm on a coin flip.
                    state.oracleState = 'RAMPDOWN';
                    state.endgameFired = true;
                    cueVoice('oracleSoftLanding');
                    handleTargetTimeReached();
                    return;
                } else {
                    state.oracleState = 'PURGATORY';
                    state.oracleTimer = 0;
                    cueVoice(timing.canEnd ? 'oraclePurgatory' : 'oracleNotYet');
                }
            }
        } else if (state.oracleState === 'CLIMAX') {
            // app.js switched Force Orgasm on with the roll; if the wearer
            // taps it off again the climax is withdrawn and the ceiling
            // rules apply as in APPROACH (the engine cuts CLIMAX at the
            // ceiling too, this keeps the game state honest).
            if (!state.orgasmMode) {
                state.oracleState = 'APPROACH';
                cueVoice('oracleWithdrawn');
            }
        } else if (state.oracleState === 'PURGATORY') {
            // Purgatory lasts 28 s, but the edge flag is only cleared once the
            // pulse has genuinely dropped below the release band; resetting it
            // while HR still sits at the ceiling would count a phantom edge.
            state.oracleTimer += 1;
            if (state.oracleTimer >= 28 && gameEdgeReleased(hr, ceiling, state.edgeTriggerHr, { orgasmMode: state.orgasmMode })) {
                state.oracleState = 'APPROACH';
                state.oracleTimer = 0;
                state.isEdged = false;
                cueVoice('oracleReset');
            }
        }
    } else if (isUncappedClimb()) {
        // Edges counted before this game was switched on are ignored. Each
        // new one raises the mark 1 BPM and the speed a step. The clock is
        // slow on purpose: half an hour of it is still a build, not a finish.
        const seen = state.survivalEdgesSeen || 0;
        const gained = Math.max(0, (state.edges || 0) - seen);
        state.survivalEdges = (state.survivalEdges || 0) + gained;
        state.survivalEdgesSeen = state.edges || 0;
        state.survivalTimer += 1;
        const drive = survivalDrive({ seconds: state.survivalTimer, edges: state.survivalEdges });
        state.survivalSpeedFloor = drive.floor;
        state.survivalOverdrive = drive.overdriveBpm;
    } else if (state.activeMode === 'edgetrain') {
        const next = tickEdgeTraining(
            { state: state.trainState, holdSeconds: state.trainHoldSeconds, edgesDone: state.trainEdgesDone },
            {
                isEdged: state.isEdged,
                released: gameEdgeReleased(hr, ceiling, state.edgeTriggerHr, { orgasmMode: state.orgasmMode }),
                holdGoal: advancedSettings.trainHoldSeconds,
                edgesGoal: advancedSettings.trainEdges,
                orgasmMode: state.orgasmMode
            }
        );
        state.trainState = next.state;
        state.trainHoldSeconds = next.holdSeconds;
        state.trainEdgesDone = next.edgesDone;
        if (next.justHold) cueVoice('trainHold');
        if (next.justCounted && !next.justFinished) cueVoice('trainHeld');
        if (next.justDropped) cueVoice('trainDrop');
        if (next.justFinished) {
            const ending = state.endgameType || 'orgasm';
            const completion = trainCompletion(ending);
            cueVoice(completion.cue);
            if (ending === 'orgasm') {
                if (!state.orgasmMode) setOrgasmMode(true);
            } else {
                // The set is the ending. Do not wait for the session timer,
                // and do not finish them on a Soft Landing or a denial.
                state.endgameFired = true;
                handleTargetTimeReached();
            }
        }
        renderCameEarlyButton();
    } else if (state.gameMode === 'nnn' && state.sessionStatus === 'RUNNING') {
        const held = tickNnnHold(nnnState, state.isEdged);
        nnnState = held.state;
        if (held.counted) noteNnnEdge();
        saveNnn();
        paintNnn();
    }
}

function primaryStrokeLive() {
    if (handyConnected && state.handyRole === 'primary') return 1;
    if (isIntifaceConnected() && Array.from(intifaceDevices.values()).some((dev) => (dev.axes || []).some((axis) => axis.role === 'primary' && !axis.inert))) return 1;
    if (isTCodeConnected()) {
        const dev = getTCodeDevice();
        if (dev && Array.isArray(dev.axes) && dev.axes.some((axis) => axis.role === 'primary')) return 1;
    }
    return 0;
}

// What one dev-log sample holds. A pause records speed 0 and the reason,
// so a later look can tell a button tap from a safety stop.
function sessionLogFields(now = Date.now()) {
    const paused = state.sessionStatus === 'PAUSED';
    const range = effectiveStrokeRange(state.strokeMin, state.strokeMax);
    const started = funscriptSessionStart || now;
    const motion = handyMotionNow();
    return {
        t: Math.max(0, now - started),
        hr: state.sensorHr,
        engineHr: state.effectiveHr,
        mic: state.micApplied,
        speed: paused ? 0 : state.strokerSpeed,
        secondary: paused ? 0 : state.prostateSpeed,
        strokeMin: range.min,
        strokeMax: range.max,
        edged: state.isEdged,
        orgasm: state.orgasmMode,
        stall: state.stallGuardEngaged,
        edges: state.edges,
        mode: state.teaseMode,
        game: state.gameMode || '',
        status: state.sessionStatus,
        hrSignal: state.hrSignalState,
        scriptMs: scriptFeed && state.activeMode === 'script' ? scriptFeed.scriptNow() : 0,
        offsetMs: scriptFeed ? scriptFeed.offset() : 0,
        expand: Math.round((Number(state.scriptExpand) || 1) * 100),
        climax: Math.round((Number(state.scriptClimax) || 0) * 100),
        ceiling: state.effectiveMaxHr,
        primaryOn: primaryStrokeLive(),
        intensity: state.intensityValue,
        pauseReason: paused ? state.pauseReason : '',
        handyDrive: motion.drive,
        handyPos: motion.position,
        handyMs: motion.duration,
        handyStop: motion.stop,
        handyError: motion.error
    };
}

function handyMotionNow() {
    try {
        return getHandyMotion();
    } catch (e) {
        return { drive: '', position: -1, duration: 0, stop: 0, error: '' };
    }
}

function captureSessionLog(now = Date.now()) {
    if (!sessionLogWanted() || isRemotePage) return;
    const live = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN' || state.sessionStatus === 'PAUSED';
    if (!live) return;
    if (funscriptSessionStart === 0) funscriptSessionStart = now;
    sessionLog.observe(sessionLogFields(now));
}

// The cockpit number. "--" until a monitor or the simulator has actually spoken.
function liveHrText(bpm = state.hrCurrent) {
    const simulated = !isRemotePage && Boolean(state.simEngaged);
    const linked = isRemotePage ? Boolean(state.hrReadingSeen) : (isBleConnected() || simulated);
    return formatLiveHr({
        bpm,
        linked,
        simulated,
        seen: Boolean(state.hrReadingSeen) || simulated
    });
}

function paintLiveHr(bpm = state.hrCurrent) {
    const label = liveHrText(bpm);
    const hrDisplay = document.getElementById('hrDisplay');
    if (hrDisplay) hrDisplay.textContent = label;
    return label;
}

// 250ms Live Funscript Sampling Loop (4Hz). Records what was really sent to
// the toys (speed plus the physical stroke zone); the buffer is capped at
// four hours, oldest dropped first.
setInterval(() => {
    if (isRemotePage) return;
    const active = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
    // A pause is part of the timeline too: the motors are stopped, so record
    // explicit zero-speed samples rather than leaving a hole the export
    // would have to guess about.
    const paused = state.sessionStatus === 'PAUSED' && funscriptSessionStart > 0;
    if (active || paused) {
        const now = Date.now();
        if (funscriptSessionStart === 0) funscriptSessionStart = now;
        const sample = sessionLogFields(now);
        pushSample(funscriptSamples, {
            at: sample.t,
            speed: sample.speed,
            secondary: sample.secondary,
            strokeMin: sample.strokeMin,
            strokeMax: sample.strokeMax
        });
        if (sessionLogWanted()) sessionLog.observe(sample);
    }
}, 250);

// Record one heart-rate notification from the sensor or the simulator.
// Every packet refreshes the watchdog's packet clock; only a usable BPM
// (35-250) updates the displayed pulse, the history and the engine, so a
// 0 BPM "no contact" packet holds the last value instead of dropping to 0.
function recordHrReading(bpm, sensorContact = null, now = Date.now()) {
    const valid = hrWatchdog.recordPacket(now, bpm, sensorContact);
    state.hrNoContact = !valid || sensorContact === false;
    document.getElementById('hrContactHint')?.classList.toggle('hidden', !state.hrNoContact);
    if (!valid) return false;
    state.hrCurrent = bpm;
    state.hrReadingSeen = true;
    state.lastHrTimestamp = now;
    state.history.push(bpm);
    if (state.history.length > 60) state.history.shift();
    if (state.hrSignalPaused) handleHrSignalReturned();
    updateEngine();
    syncTelemetry();
    return true;
}

// Human message for the disconnect banner: which device, for how long, why.
function describeHrLoss(verdict) {
    const name = state.hrDeviceName || 'Heart-rate monitor';
    const secs = Math.max(1, Math.round((verdict.sinceValidMs || 0) / 1000));
    const why = verdict.sourceLost
        ? 'no heart-rate sensor is linked'
        : verdict.noContact
            ? 'the sensor is transmitting but reports no pulse; check skin contact'
            : 'no packets received';
    return `${name}: no valid heart-rate reading for ${secs} s (${why}). Motors paused for safety.`;
}

// Overlay on the chart, the "holding" hint and the "no skin contact" hint.
// `verdict` null hides everything.
function renderHrSignal(verdict) {
    const overlay = document.getElementById('staleAlert');
    const overlayText = document.getElementById('staleAlertText');
    const holdHint = document.getElementById('hrHoldHint');
    const contactHint = document.getElementById('hrContactHint');
    const status = verdict ? verdict.status : 'ok';
    const secs = verdict ? Math.round((verdict.sinceValidMs || 0) / 1000) : 0;
    overlay?.classList.toggle('hidden', status !== 'stale');
    if (overlayText && status === 'stale') {
        overlayText.textContent = `WATCHDOG: NO HEART-RATE READING FOR ${secs} S, MOTORS HALTED`;
    }
    holdHint?.classList.toggle('hidden', status !== 'holding');
    if (holdHint && status === 'holding') holdHint.textContent = `HOLDING LAST READING (${secs} s)`;
    contactHint?.classList.toggle('hidden', !(verdict && verdict.noContact));
}

let hrSignalBadgeTimer = null;
// Small badge next to the BPM. `ms` 0 keeps it until the next transport
// change; otherwise it hides itself.
function showHrSignalBadge(text, ms) {
    const badge = document.getElementById('hrSignalBadge');
    if (!badge) return;
    if (hrSignalBadgeTimer) clearTimeout(hrSignalBadgeTimer);
    hrSignalBadgeTimer = null;
    badge.textContent = text;
    badge.classList.remove('hidden');
    if (ms > 0) hrSignalBadgeTimer = setTimeout(() => badge.classList.add('hidden'), ms);
}

function hideHrSignalBadge() {
    if (hrSignalBadgeTimer) clearTimeout(hrSignalBadgeTimer);
    hrSignalBadgeTimer = null;
    document.getElementById('hrSignalBadge')?.classList.add('hidden');
}

// Forget that the watchdog paused the session (start, resume, stop, reset).
function clearHrSignalPause() {
    state.hrSignalPaused = false;
    state.hrSignalState = 'ok';
    state.hrSignalSilentMs = 0;
    hideHrSignalBadge();
    renderHrSignal(null);
}

// A usable reading arrived while the watchdog had the session paused.
function handleHrSignalReturned() {
    if (!state.hrSignalPaused) return;
    if (state.sessionStatus !== 'PAUSED') {
        state.hrSignalPaused = false;
        return;
    }
    if (advancedSettings.hrAutoResume) {
        resumeAfterSignalReturn();
        return;
    }
    holdAfterSignalReturn();
}

// The signal is back but the session stays paused: drop the overlay and
// keep a badge up until the user presses RESUME. Used when auto-resume is
// off and when the simulator is engaged during a watchdog pause (a
// synthetic source must never restart the motors by itself).
function holdAfterSignalReturn() {
    state.hrSignalPaused = false;
    state.hrSignalState = 'ok';
    state.hrSignalSilentMs = 0;
    renderHrSignal(null);
    showHrSignalBadge('SIGNAL BACK, PRESS RESUME', 0);
    checkReadiness();
}

function resumeAfterSignalReturn() {
    state.hrSignalPaused = false;
    if (!startOrResumeSession()) return;
    // Only the signal-loss banner this function raised. A standing report
    // about a device that may still be moving is not the pulse's to clear.
    hideAlertBanner('hrSignal');
    cueVoice('signalRestored');
    showHrSignalBadge('SIGNAL RESTORED, RESUMED', 6000);
    syncTelemetry();
    updateEngine();
}

// One watchdog verdict per clock tick while the session is live. The
// simulator only changes when its slider moves, so it is never stale and the
// overlay never shows for it.
function evaluateHrWatchdog(now = Date.now()) {
    if (shareWithoutHr && (isBleConnected() || state.simEngaged)) shareWithoutHr = false;
    if (shareWithoutHr && !isBleConnected() && !isBleReconnecting()) {
        state.hrSignalState = 'ok';
        state.hrNoContact = false;
        state.hrSignalSilentMs = 0;
        renderHrSignal(null);
        return;
    }
    if (state.simEngaged) {
        state.hrSignalState = 'ok';
        state.hrNoContact = false;
        state.hrSignalSilentMs = 0;
        renderHrSignal(null);
        return;
    }
    const verdict = hrWatchdog.evaluate(now);
    // No pulse source at all (link gone and no reconnect in flight): that is
    // a loss, whatever the clocks say, never a "holding" gap.
    if (!isBleConnected() && !isBleReconnecting()) {
        verdict.status = 'stale';
        verdict.sourceLost = true;
    }
    state.hrSignalState = verdict.status;
    state.hrNoContact = verdict.noContact;
    state.hrSignalSilentMs = verdict.sinceValidMs;
    renderHrSignal(verdict);
    // 'holding' needs nothing: hrCurrent still carries the last valid pulse.
    if (verdict.status === 'stale' && !state.hrSignalPaused) {
        state.hrSignalPaused = true;
        dispatchHardware(0, 0, 0, 100, true);
        triggerDisconnectAlert(describeHrLoss(verdict), 'hrSignal');
        cueVoice('signalLost', true);
    }
}

// The partner page only renders what the host reports: no watchdog, no
// games, no endgame, no ceiling inflation.
function renderRemoteClock() {
    updateTimerDisplay();
    checkRemoteLinkHealth();
    redrawChart();
}

// Draw the guide lines where edges really trigger: the host's WORKING
// limits after every offset (on a remote page these arrive in telemetry).
function redrawChart() {
    const chartEl = document.getElementById('hrChart');
    if (!chartEl) return;
    const triggerHr = Number.isFinite(state.edgeTriggerHr) ? state.edgeTriggerHr : undefined;
    drawTelemetryChart(chartEl, state.history, state.effectiveMinHr, state.effectiveMaxHr, triggerHr);
}

// 1-Second Master Clock
setInterval(() => {
    rollNnnDay();
    if (isRemotePage) {
        renderRemoteClock();
        return;
    }

    if (state.sessionStatus === 'RUNNING') {
        state.sessionSeconds += 1;
        updateTimerDisplay();
        // Refresh the engine first so the guards and games below judge THIS
        // second's HR, ceiling and edge flag, not the previous tick's.
        updateEngine();
        if (state.settleSecondsLeft > 0) {
            state.settleSecondsLeft -= 1;
            if (state.settleSecondsLeft <= 0) finishSettle();
        } else {
        tickSessionGuardsAndGames();

        // The endgame fires exactly once per session: the Orgasm endgame
        // arms Force Orgasm, which stays a toggle the wearer can cancel.
        // Survival keeps climbing until Stop. A session length does not end it.
        if (!state.endgameFired && state.activeMode !== 'survival' && state.chosenTargetSeconds > 0 && state.sessionSeconds >= state.chosenTargetSeconds) {
            const oracleResolving = state.activeMode === 'oracle'
                && (state.oracleState === 'HOLD' || state.oracleState === 'CLIMAX' || state.orgasmMode);
            // Only an orgasm actually in progress defers the endgame. The
            // training state alone must never suppress it: a cancelled Force
            // Orgasm would leave a timed session with no way to end.
            const trainResolving = state.activeMode === 'edgetrain' && state.orgasmMode;
            if (state.orgasmMode && (oracleResolving || trainResolving)) state.endgameHeldByOrgasm = true;
            if (!oracleResolving && !trainResolving) {
                state.endgameFired = true;
                // The only way to get here with the endgame still pending
                // after an orgasm held it back is that the wearer tapped
                // Force Orgasm OFF. Running the orgasm endgame now would
                // synthesise a click on that same button within a second of
                // them saying no, surging both channels back to 100%. The
                // orgasm endgame is spent; Soft Landing and Denied still run,
                // because cancelling an orgasm is not a request to skip the
                // gentle ending the wearer picked.
                const cancelled = state.endgameHeldByOrgasm && !state.orgasmMode && state.endgameType === 'orgasm';
                if (!cancelled) handleTargetTimeReached();
            }
        }
        if (state.orgasmMode) {
            // Raise the WORKING ceiling 1 BPM/s (capped) so the edge detector
            // stops firing; the typed Climax HR input is never touched.
            state.orgasmBoost = Math.min(ORGASM_BOOST_CAP, (state.orgasmBoost || 0) + 1);
        }
        }
    } else if (state.sessionStatus === 'RAMPDOWN') {
        state.rampdownSecondsLeft -= 1;
        const timerEl = document.getElementById('sessionTimer');
        if (timerEl) timerEl.textContent = `00:${String(state.rampdownSecondsLeft).padStart(2, '0')}`;
        if (state.rampdownSecondsLeft <= 0) stopSession("Soft Landing (Edged Out)");
    }

    // The watchdog guards every state in which motors may move, and keeps
    // the overlay's counter honest while it holds the session paused.
    if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
        evaluateHrWatchdog();
    } else if (state.sessionStatus === 'PAUSED' && state.hrSignalPaused) {
        evaluateHrWatchdog();
    } else if (state.hrSignalState !== 'ok') {
        clearHrSignalPause();
    }

    // The START / RESUME gate depends on the age of the last valid reading,
    // so the label is refreshed every second while the session is not live.
    if (state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED') checkReadiness();

    pruneStalePeers(Date.now());
    syncTelemetry();
    updateEngine();
    redrawChart();
}, 1000);

function handleTargetTimeReached() {
    // A latched Force Orgasm does not survive an ending that is not an
    // orgasm. While it is on, the motors ramp toward a high varied output
    // and the ceiling climbs, so a Soft Landing reached with the latch still
    // set - the wearer tapped it during an Oracle hold, and the roll or the
    // timer then chose the tease-down - would keep driving the toys instead
    // of the gentle ending. Denied stops the session, which clears it
    // anyway; the Orgasm endgame IS the latch and keeps it.
    if (!endgameKeepsOrgasmLatch(state.endgameType)) setOrgasmMode(false, { settle: false });
    if (state.endgameType === 'orgasm') {
        if (!state.orgasmMode && orgasmBtn) orgasmBtn.click();
    } else if (state.endgameType === 'rampdown') {
        // Snapshot the speed already on the toys before the status changes.
        // The landing decays from that. Starting at a flat 50% used to surge
        // a toy that had just crawled to a stop, which feels like the ease
        // ramping back up the moment the pulse drops.
        const sent = (value) => {
            const n = Number(value);
            if (!Number.isFinite(n)) return 0;
            return Math.max(0, Math.min(100, Math.round(n)));
        };
        state.landingFromPrimary = sent(state.strokerSpeed);
        state.landingFromSecondary = sent(state.prostateSpeed);
        state.landingFromStrokeMin = Number.isFinite(state.strokeMin) ? state.strokeMin : 0;
        state.landingFromStrokeMax = Number.isFinite(state.strokeMax) ? state.strokeMax : 100;
        state.sessionStatus = 'RAMPDOWN';
        state.rampdownSecondsLeft = 45;
        const landing = document.getElementById('rampdownNotice');
        if (landing) landing.textContent = 'SOFT LANDING: EASING DOWN, THEN THE SESSION ENDS';
        // RAMPDOWN computes both channels from the ramp factor alone and
        // never looks at the heart rate, so no boost reaches the toys. The
        // session tick that refreshes (and clears) the boost is RUNNING-only,
        // so without this the badge would show a MIC +N frozen at whatever
        // the room was when the target time arrived, for the whole 45 s.
        clearMicBoost(state);
        document.getElementById('rampdownNotice')?.classList.remove('hidden');
    } else {
        stopSession("Denied");
    }
}

function updateTimerDisplay() {
    const timerEl = document.getElementById('sessionTimer');
    const subLabelEl = document.getElementById('timerSubLabel');
    if (!timerEl || !subLabelEl) return;

    const aMins = String(Math.floor(state.sessionSeconds / 60)).padStart(2, '0');
    const aSecs = String(state.sessionSeconds % 60).padStart(2, '0');
    const activeStr = `${aMins}:${aSecs}`;

    if (state.activeMode === 'survival') {
        timerEl.textContent = activeStr;
        subLabelEl.textContent = 'Survival';
    } else if (state.scriptVideoClock && state.chosenTargetSeconds > 0) {
        const rem = Math.max(0, state.chosenTargetSeconds - state.sessionSeconds);
        const rMins = String(Math.floor(rem / 60)).padStart(2, '0');
        const rSecs = String(rem % 60).padStart(2, '0');
        timerEl.textContent = `${rMins}:${rSecs}`;
        subLabelEl.textContent = `Video left · elapsed ${activeStr}`;
    } else if (state.durationMode === 'fixed' && state.chosenTargetSeconds > 0) {
        const rem = Math.max(0, state.chosenTargetSeconds - state.sessionSeconds);
        const rMins = String(Math.floor(rem / 60)).padStart(2, '0');
        const rSecs = String(rem % 60).padStart(2, '0');
        timerEl.textContent = `${rMins}:${rSecs}`;
        subLabelEl.textContent = `Elapsed ${activeStr}`;
    } else if (state.durationFallback && state.chosenTargetSeconds === 0) {
        timerEl.textContent = activeStr;
        subLabelEl.textContent = "Endless (Invalid Duration)";
    } else if (state.durationMode === 'range') {
        timerEl.textContent = activeStr;
        subLabelEl.textContent = "Mystery Target";
    } else {
        timerEl.textContent = activeStr;
        subLabelEl.textContent = "Endless Mode";
    }
    paintPlayerHud();
}

function paintPlayerHud() {
    if (!player || typeof player.renderHud !== 'function') return;
    const hr = document.getElementById('hrDisplay');
    const timer = document.getElementById('sessionTimer');
    const phase = document.getElementById('playerPhase');
    const mark = Number.isFinite(state.effectiveMaxHr) ? String(state.effectiveMaxHr) : '--';
    player.renderHud({
        hr: hr ? hr.textContent : '--',
        mark,
        phase: state.activeMode === 'script' && phase ? phase.textContent : '',
        edges: String(state.edges || 0),
        timer: timer ? timer.textContent : '00:00',
        primary: `${Math.round(Number(state.strokerSpeed) || 0)}%`,
        secondary: `${Math.round(Number(state.prostateSpeed) || 0)}%`
    });
    const hudPauses = document.getElementById('hudPauses');
    if (hudPauses) hudPauses.textContent = String(state.pauses || 0);
}

// Start from IDLE or resume from PAUSED. Returns false when the session was
// in neither state, or when the hardware is not ready: a pulse source with a
// fresh valid reading and a toy are required, so a resume can never run the
// motors on a frozen heart rate. The watchdog clocks are left untouched.
function videoDurationSeconds() {
    const d = player && typeof player.duration === 'function' ? player.duration() : 0;
    return Number.isFinite(d) ? d : 0;
}

function applyVideoSessionLength() {
    const picked = sessionTargetForVideo({
        continueAfter: Boolean(advancedSettings.scriptContinueAfterVideo),
        videoSeconds: player && player.hasVideo() ? videoDurationSeconds() : 0,
        configuredSeconds: state.configuredTargetSeconds
    });
    state.scriptVideoClock = picked.fromVideo;
    if (picked.fromVideo) state.chosenTargetSeconds = picked.seconds;
}

function continueAfterVideo() {
    state.scriptVideoClock = false;
    if (scriptFeed) scriptFeed.setActive(false);
    if (state.teaseMode === 'script' && !state.gameMode) {
        state.teaseMode = 'classic';
        state.activeMode = 'classic';
        highlightModeCard();
        renderModeDetail();
    }
    updateTimerDisplay();
    updateEngine();
}

function startOrResumeSession({ allowWithoutHr = false } = {}) {
    if (state.sessionStatus !== 'IDLE' && state.sessionStatus !== 'PAUSED') return false;
    if (transportWaitingReason(Date.now(), { allowWithoutHr })) {
        checkReadiness();
        return false;
    }
    let resumingRampdown = false;
    if (state.sessionStatus === 'IDLE') {
        // A fresh run never inherits time, edges or samples from the last one.
        resetSessionCounters();
        setOrgasmMode(false, { settle: false });
        funscriptSessionStart = Date.now();
        // Play resets the climb clock. The pass was chosen before play.
        const pass = state.calibrationPass;
        resetGameState();
        state.calibrationPass = pass;
        state.chosenTargetSeconds = pickSessionTargetSeconds();
        state.configuredTargetSeconds = state.chosenTargetSeconds;
        applyVideoSessionLength();
        updateTimerDisplay();
        cueVoice('sessionStart');
    } else {
        // Resume into the rampdown where it left off, not back to RUNNING.
        resumingRampdown = state.resumeStatus === 'RAMPDOWN' && state.rampdownSecondsLeft > 0;
    }
    state.sessionStatus = resumingRampdown ? 'RAMPDOWN' : 'RUNNING';
    state.resumeStatus = null;
    state.pauseReason = '';
    clearHrSignalPause();
    document.getElementById('rampdownNotice')?.classList.toggle('hidden', !resumingRampdown);
    renderTransport(state.sessionStatus);
    if (player && player.hasVideo() && !player.isPlaying()) player.play();
    if (state.activeMode === 'script') state.scriptReleasedAt = state.sessionSeconds;
    return true;
}

// Session Controls Handlers
playPauseBtn?.addEventListener('click', async () => {
    if (isRemoteViewer) return;
    if (isRemoteController) {
        // Ask the host; the button re-renders from the telemetry it sends back.
        const wants = (state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED') ? 'RUNNING' : 'PAUSED';
        const withoutHr = wants === 'RUNNING' && offerStartWithoutHr();
        manualVizFrozen = wants !== 'RUNNING';
        state.sessionStatus = wants;
        const command = { type: 'SESSION_STATE', status: wants };
        if (withoutHr) command.withoutHr = true;
        sendControllerCommand(command);
        return;
    }
    if ((state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED') && offerStartWithoutHr()) {
        await startShareWithoutHr();
        return;
    }
    if (state.sessionStatus === 'IDLE' || state.sessionStatus === 'PAUSED') {
        if (handyBeatSyncWanted()) {
            const ready = await handyHsp.prepare(handyHspWindow());
            if (!ready.ok) {
                triggerDisconnectAlert(ready.reason || 'Beat sync could not start. Switch it off to play the script as a rhythm.', 'beat-sync');
                checkReadiness();
                return;
            }
        }
        const started = startOrResumeSession();
        if (!started && handyHsp?.owns()) releaseHandyHsp();
    } else if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
        pauseSession('Paused.', pendingPauseReason || 'button');
        pendingPauseReason = '';
    }
    checkReadiness();
    syncTelemetry();
    updateEngine();
});

stopBtn?.addEventListener('click', () => {
    if (isRemoteViewer) return;
    if (isRemoteController) {
        manualVizFrozen = true;
        state.sessionStatus = 'IDLE';
        sendControllerCommand({ type: 'SESSION_STATE', status: 'IDLE' });
        return;
    }
    stopSession("Stopped");
});

function performEdgeMark() {
    if (state.activeMode === 'calibrate') {
        markCalibrationEdge();
        checkReadiness();
        syncTelemetry();
        updateEngine();
        return;
    }
    countManualEdge();
    const finishing = state.orgasmMode || state.settleSecondsLeft > 0 || state.sessionStatus === 'IDLE';
    if (!finishing && (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN')) {
        pauseSession(null, 'edged');
    }
    checkReadiness();
    syncTelemetry();
    updateEngine();
}

document.getElementById('edgedBtn')?.addEventListener('click', () => {
    if (isRemoteViewer) return;
    if (isRemoteController) {
        sendControllerCommand({ type: 'EDGE_MARK' });
        return;
    }
    performEdgeMark();
});

function clearSettle() {
    state.settleSecondsLeft = 0;
    state.settleFromPrimary = 0;
    state.settleFromSecondary = 0;
    state.settleFromStrokeMin = null;
    state.settleFromStrokeMax = null;
    state.settleFloor = 0;
    state.settleEndsSession = false;
    state.settleRestartsSurvival = false;
    state.settleOutcome = null;
    state.settleVoice = null;
}

function restartSurvivalAfterOrgasm() {
    state.survivalTimer = 0;
    state.survivalEdges = 0;
    state.survivalOverdrive = 0;
    state.survivalSpeedFloor = SURVIVAL_START_FLOOR;
    state.survivalEdgesSeen = state.edges || 0;
    state.survivalBreachTicks = 0;
    state.survivalLastReadingAt = null;
    state.isEdged = false;
    state.orgasmBoost = 0;
    state.edgeStallSeconds = 0;
    state.stallPauseElapsed = 0;
    state.stallGuardEngaged = false;
    state.ruinHoldSeconds = 0;
    state.ruinRideSeconds = 0;
    state.warmupOriginSeconds = state.sessionSeconds;
    document.getElementById('stallGuardNotice')?.classList.add('hidden');
    updateWarmupBadge();
    updateEngine();
    syncTelemetry();
}

function ceilingSettleFloor() {
    return advancedSettings.ceilingBehaviour === 'stop' ? 0 : clampCrawlPercent(advancedSettings.crawlPercent);
}

// Ease from the speed the toys are at down to Crawl or Full Stop. An ending
// (calibration, Came Early, Survival) stops the session when the ease finishes.
// Cancelling Force Orgasm eases down and then the mode takes over again.
function beginSettle({ endsSession = false, restartSurvival = false, outcome = null, voiceText = null } = {}) {
    const seconds = clampOrgasmSettleSeconds(advancedSettings.orgasmSettleSeconds);
    if (seconds <= 0) {
        if (voiceText) cueVoice(voiceText, true);
        if (endsSession) {
            stopSession(outcome || 'Stopped', voiceText ? false : null);
            return true;
        }
        if (restartSurvival) {
            restartSurvivalAfterOrgasm();
            return true;
        }
        return false;
    }
    if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'PAUSED') return false;
    state.settleFromPrimary = state.strokerSpeed || 0;
    state.settleFromSecondary = state.prostateSpeed || 0;
    state.settleFromStrokeMin = Number.isFinite(state.strokeMin) ? state.strokeMin : null;
    state.settleFromStrokeMax = Number.isFinite(state.strokeMax) ? state.strokeMax : null;
    state.settleFloor = ceilingSettleFloor();
    state.settleSpan = seconds;
    state.settleSecondsLeft = seconds;
    state.settleEndsSession = Boolean(endsSession);
    state.settleRestartsSurvival = Boolean(restartSurvival);
    state.settleOutcome = outcome;
    state.settleVoice = voiceText;
    if (state.sessionStatus === 'PAUSED') {
        state.sessionStatus = 'RUNNING';
        state.resumeStatus = null;
        renderTransport('RUNNING');
    }
    if (state.orgasmMode) setOrgasmMode(false, { settle: false });
    const notice = document.getElementById('rampdownNotice');
    if (notice) {
        const landing = state.settleFloor > 0 ? 'CRAWL' : 'A STOP';
        notice.textContent = restartSurvival
            ? `EASING DOWN TO ${landing}, THEN THE CLIMB STARTS AGAIN`
            : endsSession
                ? `EASING DOWN TO ${landing}, THEN THE SESSION STOPS`
                : `EASING DOWN TO ${landing}`;
        notice.classList.remove('hidden');
    }
    if (voiceText) cueVoice(voiceText, true);
    updateEngine();
    syncTelemetry();
    return true;
}

function finishSettle() {
    const ends = state.settleEndsSession;
    const restart = state.settleRestartsSurvival;
    const outcome = state.settleOutcome;
    const voice = state.settleVoice;
    clearSettle();
    document.getElementById('rampdownNotice')?.classList.add('hidden');
    // The tap already said its line. The stop at the end of the ease should
    // not say it again. An ending with no line of its own still gets the
    // normal stop cue.
    if (restart) restartSurvivalAfterOrgasm();
    else if (ends) stopSession(outcome || 'Stopped', voice ? false : null);
    else updateEngine();
}

// Put the transport back into its idle look. Shared by stop and reset.
function showIdleTransport() {
    document.getElementById('rampdownNotice')?.classList.add('hidden');
    renderTransport('IDLE');
}

// `voiceText` overrides the spoken outcome when a game or guard wants to say
// more than the history label (one cue, never two back-to-back).
function stopSession(outcome = "Stopped", voiceText = null) {
    const wasActive = state.sessionStatus !== 'IDLE';
    shareWithoutHr = false;
    // Status and motors FIRST: nothing below (history, storage, voice) may
    // leave the session running if it throws. Manual Control stays on.
    // Stop halts the toys. It does not hand them back to EdgeLoop.
    clearSettle();
    state.sessionStatus = 'IDLE';
    state.resumeStatus = null;
    state.pauseReason = '';
    state.strokerSpeed = 0;
    state.prostateSpeed = 0;
    manualHostHold = true;
    dispatchHardware(0, 0, 0, 100, true);
    if (player && player.isPlaying()) player.pause();
    if (handyHsp && (handyHsp.owns() || handyHspReleasing)) releaseHandyHsp();
    setOrgasmMode(false, { settle: false });
    clearHrSignalPause();
    try {
        if (wasActive && state.sessionSeconds >= 10 && !isRemotePage) saveSessionToHistory(outcome);
    } catch (e) {
        console.warn('Session history could not be saved', e);
    } finally {
        resetSessionCounters();
        resetGameState();
        leaveCalibration();
        updateWarmupBadge();
        showIdleTransport();
        // STOP silences every queued cue; the outcome is the one thing said.
        cancelSpeech();
        if (voiceText !== false) {
            cueVoice(voiceText || ((outcome && outcome !== 'Stopped') ? outcome : 'sessionStop'), true);
        }
        syncTelemetry();
        checkReadiness();
        if (!isRemotePage) updateEngine();
    }
}

resetBtn?.addEventListener('click', () => {
    if (isRemoteViewer) return;
    if (isRemoteController) {
        sendControllerCommand({ type: 'SESSION_RESET' });
        return;
    }
    clearManualLatch();
    clearSettle();
    state.sessionStatus = 'IDLE';
    state.resumeStatus = null;
    dispatchHardware(0, 0, 0, 100, true);
    setOrgasmMode(false, { settle: false });
    clearHrSignalPause();
    resetSessionCounters();
    resetGameState();
    leaveCalibration();
    updateWarmupBadge();
    cancelSpeech();
    setMindgamePrompt('', false);
    showIdleTransport();
    syncTelemetry();
    checkReadiness();
    if (!isRemotePage) updateEngine();
});

// Came Early & Learning Profile
function persistSettings() {
    const saved = safeSet('edgeloop_advanced_settings', advancedSettings);
    if (!saved) console.warn('Settings could not be saved (storage full or unavailable)');
    return saved;
}

// Session Setup values that used to be lost on every reload: the typed HR
// limits, the duration window and the Endgame Trigger. They are read off the
// page, sanitized exactly as a stored set is, and written to the same store
// as every other setting - so the Backup export carries them and Import
// restores them with no extra plumbing. A remote page never writes: those
// numbers belong to the host and would overwrite the partner's own store.
// The settings blob is JSON-encoded on every write, so a typed field does not
// get one write per key: the new value lands in advancedSettings on the spot
// (the engine reads it from memory on the next tick, which is what makes a
// mid-session correction take effect immediately) and the STORE write is
// coalesced into one per window. Anything that could take the page away
// flushes first, so a reload can never outrun a typed limit.
const sessionLimitsWriter = createWriteCoalescer({ write: () => persistSettings() });
window.addEventListener('pagehide', () => { sessionLimitsWriter.flush(); });
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sessionLimitsWriter.flush();
    else rollNnnDay();
    paintFocusLost();
});

// The blur event runs before document.hasFocus() flips, so the paint waits
// one turn. Clicking the veil focuses the window, which hides it.
const FOCUS_WARNING_KEY = 'edgeloop_focus_warning';

function focusWarningOn() {
    return safeParse(FOCUS_WARNING_KEY, true) !== false;
}

function setFocusWarning(on) {
    safeSet(FOCUS_WARNING_KEY, Boolean(on));
    paintFocusWarningToggle();
    paintFocusLost();
}

function paintFocusWarningToggle() {
    const box = document.getElementById('focusWarningToggle');
    if (box) box.checked = focusWarningOn();
}

// Held from the press until the click has finished, so hiding the banner
// cannot drop that click onto The Handy card underneath.
let focusDismissHold = false;

function paintFocusLost() {
    const overlay = document.getElementById('focusLostOverlay');
    if (!overlay) return;
    const msg = document.getElementById('focusLostMsg');
    if (msg && msg.textContent !== FOCUS_LOST_TEXT) msg.textContent = FOCUS_LOST_TEXT;
    const inFront = pageIsInFront({
        hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : true,
        visibilityState: document.visibilityState
    });
    // The banner never covers the page. A controller window that Chrome
    // still calls unfocused, which Linux does with two windows, can keep
    // dragging the toys. A press that is still down keeps the banner up.
    const show = focusDismissHold || (!inFront && focusWarningOn());
    overlay.classList.toggle('hidden', !show);
}

let focusHideTimer = 0;

function scheduleFocusLostPaint() {
    clearTimeout(focusHideTimer);
    const inFront = pageIsInFront({
        hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : true,
        visibilityState: document.visibilityState
    });
    // Show at once when the window loses the front. Hide a moment later, so
    // the click that brings the window forward still lands on this note
    // instead of the button underneath.
    if (!inFront) {
        paintFocusLost();
        return;
    }
    focusHideTimer = setTimeout(paintFocusLost, 400);
}

window.addEventListener('blur', scheduleFocusLostPaint);
window.addEventListener('focus', scheduleFocusLostPaint);
document.getElementById('focusLostCard')?.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearTimeout(focusHideTimer);
    focusDismissHold = true;
    const btn = event.target.closest ? event.target.closest('#focusLostDismiss') : null;
    if (btn && typeof btn.setPointerCapture === 'function') {
        try { btn.setPointerCapture(event.pointerId); } catch (e) { /* already released */ }
    }
    if (!btn) return;
    safeSet(FOCUS_WARNING_KEY, false);
    paintFocusWarningToggle();
}, true);
function releaseFocusDismiss(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    if (!focusDismissHold) return;
    setTimeout(() => {
        focusDismissHold = false;
        paintFocusLost();
    }, 0);
}
document.getElementById('focusLostDismiss')?.addEventListener('pointerup', releaseFocusDismiss);
document.getElementById('focusLostDismiss')?.addEventListener('pointercancel', releaseFocusDismiss);
document.getElementById('focusLostDismiss')?.addEventListener('click', releaseFocusDismiss);
document.getElementById('focusWarningToggle')?.addEventListener('change', (event) => {
    setFocusWarning(event.target.checked === true);
});
document.getElementById('commandChartToggle')?.addEventListener('click', () => {
    commandChartHidden = !commandChartHidden;
    safeSet(COMMAND_CHART_KEY, commandChartHidden);
    if (commandChartHidden) stopCommandPaint();
    paintCommandChart();
    if (!commandChartHidden) ensureCommandPaint();
});
scheduleFocusLostPaint();

function persistSessionLimits(immediate = false) {
    if (isRemotePage) return false;
    const limits = readHrLimits();
    Object.assign(advancedSettings, sanitizeSessionLimits({
        minHr: limits.minHr,
        maxHr: limits.maxHr,
        dualMaxHr: limits.dualMaxHr,
        durationMode: state.durationMode,
        durationFixedMinutes: document.getElementById('paramFixedInput')?.value,
        durationMinMinutes: document.getElementById('paramMinInput')?.value,
        durationMaxMinutes: document.getElementById('paramMaxInput')?.value,
        endgameType: state.endgameType
    }));
    sessionLimitsWriter.schedule();
    // A single deliberate action (a button, a card, leaving a field) is not a
    // burst and is written on the spot.
    return immediate ? sessionLimitsWriter.flush() : true;
}

function renderLearningStatus() {
    const text = document.getElementById('learningStatusText');
    const p = advancedSettings.learningProfile || { breakthroughEvents: 0, suggestedMaxHrOffset: 0 };
    if (text) {
        if (p.breakthroughEvents > 0) {
            const last = p.lastBreakthroughHr ? ` Last event at ${p.lastBreakthroughHr} BPM.` : '';
            text.textContent = `Active: ${p.breakthroughEvents} premature event(s). Working climax ceiling is ${p.suggestedMaxHrOffset} BPM below your typed Climax HR on every session.${last}`;
            text.className = "p-2 bg-amber-950/40 border border-amber-800 rounded-lg text-[10px] font-mono text-amber-300";
        } else {
            text.textContent = "Zero breakthrough events recorded. Typed Climax HR is used as-is.";
            text.className = "p-2 bg-slate-900 rounded-lg text-[10px] font-mono text-purple-300";
        }
    }
    updateEngine();
}

function finishHr() {
    const now = Number.isFinite(state.sensorHr) ? state.sensorHr : state.hrCurrent;
    const peak = Number.isFinite(state.peakHr) ? state.peakHr : now;
    return calibrationReading(Math.max(Number(now) || 0, Number(peak) || 0));
}

// The heart rate the wearer is on right now. Edged during Calibration saves
// this, not the peak of the run: the peak may already be an orgasm.
function liveCalibrationHr() {
    const now = Number.isFinite(state.sensorHr) ? state.sensorHr : state.hrCurrent;
    return calibrationReading(now);
}

// Confirm, store, and ease down. `edge` is the wearer saying they are on
// the edge before an orgasm. Returns false when they cancel.
function commitCalibrationReading(hr, { edge = false } = {}) {
    const saved = calibrationReading(advancedSettings.calibrationPrimaryHr);
    const pass = state.calibrationPass === 'dual' && saved ? 'dual' : 'primary';
    const { dual } = stimulationRoles();
    let voice = edge ? 'Saved. That heart rate is your edge.' : 'Saved. That heart rate is your max.';
    if (pass === 'dual' && !dual) {
        const asPrimary = confirm(`The secondary is not on, so this reading is from the primary device alone. Save ${hr} as your primary max instead?`);
        if (!asPrimary) return false;
        savePrimaryClimax(hr);
    } else if (pass === 'dual') {
        const single = readHrLimits().maxHr;
        const line = edge
            ? `Set the dual max to ${hr}, the heart rate you are on? Your primary max stays ${single}. The toys ease down, then stop, before an orgasm. You can change this number by hand.`
            : `Set the dual max to ${hr}? Your primary max stays ${single}. The toys ease down, then stop. You can change this number by hand.`;
        if (!confirm(line)) return false;
        saveDualClimax(hr);
        if (!edge) voice = 'Saved. That heart rate is your dual-stim max.';
    } else {
        const typed = readHrLimits().maxHr;
        const line = edge
            ? `Set the primary max to ${hr}, the heart rate you are on? This was your primary device alone. Your typed max is ${typed}. The toys ease down, then stop, before an orgasm. You can change this number by hand. After a rest, a run with both devices sets the dual max.`
            : `Set the primary max to ${hr}? This was your primary device alone. Your typed max is ${typed}. The toys ease down, then stop. You can change this number by hand. After a rest, a run with both devices sets the dual max.`;
        if (!confirm(line)) return false;
        savePrimaryClimax(hr);
    }
    if (edge) countManualEdge();
    beginSettle({ endsSession: true, outcome: 'Calibration', voiceText: voice });
    return true;
}

function markCalibrationEdge() {
    if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'PAUSED') {
        confirm('Press play first. Edged saves the heart rate you are on once Calibration is running.');
        return false;
    }
    if (state.settleSecondsLeft > 0) return false;
    const hr = liveCalibrationHr();
    if (hr === null) {
        confirm('Edged needs a heart-rate reading between 40 and 220 before it can save your max.');
        return false;
    }
    return commitCalibrationReading(hr, { edge: true });
}

function savePrimaryClimax(hr) {
    advancedSettings.calibrationPrimaryHr = hr;
    const input = document.getElementById('maxHr');
    if (input) {
        input.value = String(hr);
        input.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
        persistSettings();
    }
    const wizard = document.getElementById('wizardSingleMax');
    if (wizard) wizard.value = String(hr);
}

function saveDualClimax(hr) {
    const input = document.getElementById('dualMaxHr');
    if (input) {
        input.value = String(hr);
        input.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
        advancedSettings.dualMaxHr = hr;
        persistSettings();
    }
    const wizard = document.getElementById('wizardDualMax');
    if (wizard) wizard.value = String(hr);
}

function armCalibration(pass) {
    const kept = pass === 'dual' ? 'dual' : 'primary';
    resetGameState();
    state.calibrationPass = kept;
    state.gameMode = 'calibrate';
    state.activeMode = 'calibrate';
    highlightModeCard();
    renderModeDetail();
    renderCalibration();
    updateEngine();
    syncTelemetry();
}

// Returns true when a pass was armed. The wizard closes only then.
function offerCalibration() {
    if (isRemotePage || isRemoteViewer) return false;
    if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED' || state.sessionStatus === 'RAMPDOWN') {
        alert('Stop the session before starting Calibration.');
        return false;
    }
    const { dual } = stimulationRoles();
    const single = readHrLimits().maxHr;
    const dualMax = readHrLimits().dualMaxHr;
    const hadPrimary = calibrationReading(advancedSettings.calibrationPrimaryHr) != null;
    // Whichever devices are on decides the number this run replaces. A saved
    // max is not a reason to refuse another run.
    if (dual) {
        const ok = confirm(`Both devices are on, so this run sets your dual max. It is ${dualMax} now. Your single max stays ${single}.\n\nIt slowly pushes. Tap Edged when you are on the edge, before it finishes you. That saves this heart rate as your dual max and eases the toys down. If it does finish you, tap the button labeled Finished me.\n\nStart the both-devices run? Press play when you are ready.`);
        if (!ok) return false;
        armCalibration('dual');
        return true;
    }
    const ok = confirm(hadPrimary
        ? `Primary device only, so this run sets your single max. It is ${single} now.\n\nIt slowly pushes. Tap Edged when you are on the edge, before it finishes you. That replaces your single max and eases the toys down. If it does finish you, tap the button labeled Finished me.\n\nStart the primary run? Press play when you are ready.`
        : 'Calibration matches the app to your body and your toys.\n\nUse your primary stimulation device alone and leave the secondary off. It slowly pushes. Tap Edged when you are on the edge, before it finishes you. That saves this heart rate as your single max and eases the toys down. If it does finish you, tap the button labeled Finished me.\n\nA later run with both devices on replaces the dual max. You can change either number by hand at any time.\n\nStart the primary run? Press play when you are ready.');
    if (!ok) return false;
    armCalibration('primary');
    return true;
}

cameEarlyBtn?.addEventListener('click', () => {
    // The learning profile and the typed max belong to the host.
    if (isRemotePage || isRemoteViewer) return;
    if (state.activeMode === 'calibrate') {
        if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'PAUSED') {
            confirm('Press play first. Finished me saves the heart rate once Calibration is running.');
            return;
        }
        const hr = finishHr();
        if (hr === null) return;
        commitCalibrationReading(hr, { edge: false });
        return;
    }
    if (state.activeMode === 'survival') {
        if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'PAUSED') {
            confirm('Start Survival first. Finished me ends the run. Your Climax HR stays as typed.');
            return;
        }
        const typed = readHrLimits().maxHr;
        if (confirm(`Mark this orgasm? The toys ease down, then Survival starts again from a warm-up. The session timer keeps going. Your Climax HR stays ${typed}.`)) {
            beginSettle({ restartSurvival: true });
        }
        return;
    }
    if (state.activeMode === 'edgetrain' && state.trainState === 'finish') {
        if (state.sessionStatus !== 'RUNNING' && state.sessionStatus !== 'PAUSED') {
            confirm('Press play first. Finished me ends the session once the holds are done.');
            return;
        }
        if (confirm('Finished? The toys ease down and the session ends.')) {
            beginSettle({ endsSession: true, outcome: 'Finished' });
        }
        return;
    }
    if (confirm("Log an accidental release? EdgeLoop will lower your working climax ceiling on this and future sessions.")) {
        if (!advancedSettings.learningProfile) {
            advancedSettings.learningProfile = { breakthroughEvents: 0, suggestedMaxHrOffset: 0, lastBreakthroughHr: null };
        }
        const profile = advancedSettings.learningProfile;
        const userMax = readHrLimits().maxHr;
        profile.breakthroughEvents += 1;
        profile.lastBreakthroughHr = state.hrCurrent;
        profile.suggestedMaxHrOffset = Math.min(30, (profile.suggestedMaxHrOffset || 0) + 3);
        if (state.hrCurrent && state.hrCurrent < userMax - 8) {
            profile.suggestedMaxHrOffset = Math.min(30, profile.suggestedMaxHrOffset + 2);
        }
        persistSettings();
        renderLearningStatus();
        beginSettle({ endsSession: true, outcome: 'Premature Release', voiceText: 'cameEarly' });
    }
});

document.getElementById('wipeLearningBtn')?.addEventListener('click', () => {
    if (confirm("Reset local bio-learning memory? Your typed Climax HR will be used with no offset.")) {
        advancedSettings.learningProfile = { breakthroughEvents: 0, suggestedMaxHrOffset: 0, lastBreakthroughHr: null };
        persistSettings();
        renderLearningStatus();
    }
});

// Force Orgasm Overdrive. The state and button look live in one place so the
// toggle, stop, reset and remote telemetry all agree. The ceiling boost
// counter restarts from zero on every change and the typed Climax HR input
// is never modified.
function setOrgasmMode(on, { voice = false, settle = false } = {}) {
    const next = Boolean(on);
    const changed = next !== Boolean(state.orgasmMode);
    if (changed && next) {
        state.orgasmFromPrimary = state.strokerSpeed || 0;
        state.orgasmFromSecondary = state.prostateSpeed || 0;
        state.orgasmFromStrokeMin = Number.isFinite(state.strokeMin) ? state.strokeMin : null;
        state.orgasmFromStrokeMax = Number.isFinite(state.strokeMax) ? state.strokeMax : null;
    }
    if (changed && !next) {
        state.orgasmFromPrimary = null;
        state.orgasmFromSecondary = null;
        state.orgasmFromStrokeMin = null;
        state.orgasmFromStrokeMax = null;
    }
    state.orgasmMode = next;
    state.orgasmBoost = 0;
    if (orgasmBtnText) orgasmBtnText.textContent = state.orgasmMode ? 'Forcing...' : 'Force Orgasm';
    if (orgasmBtn) {
        orgasmBtn.className = state.orgasmMode
            ? 'bg-rose-700 text-white font-bold rounded-xl p-1.5 transition text-xs flex flex-col items-center justify-center animate-pulse cursor-pointer shadow-lg shadow-rose-950/40'
            : 'bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl p-1.5 transition text-xs flex flex-col items-center justify-center cursor-pointer shadow-lg shadow-amber-950/30';
    }
    if (changed && !next && settle) beginSettle({ endsSession: false });
    if (!changed || !voice) return;
    if (next) {
        cueVoice('forceOrgasm');
        return;
    }
    // Oracle CLIMAX already has oracleWithdrawn on the next tick.
    if (state.activeMode === 'oracle' && state.oracleState === 'CLIMAX') return;
    cueVoice('forceOrgasmOff');
}

orgasmBtn?.addEventListener('click', () => {
    if (isRemoteViewer) return;
    if (isRemoteController) {
        // The host toggles and reports back through telemetry.
        sendControllerCommand({ type: 'ORGASM_TOGGLE' });
        return;
    }
    setOrgasmMode(!state.orgasmMode, { voice: true, settle: state.orgasmMode });
    syncTelemetry();
    updateEngine();
});

// Typed HR limits take effect immediately (and are validated) rather than on
// the next clock tick.
['minHr', 'maxHr', 'dualMaxHr'].forEach((id) => {
    const input = document.getElementById(id);
    // Persisted on every edit, not only on blur: a wearer who lowers the
    // ceiling mid-session and never leaves the field used to lose it on the
    // next reload. A half-typed number is refused by readHrLimits, so what
    // is stored is always the last pair the sanitiser accepted.
    const edited = (immediate) => {
        persistSessionLimits(immediate);
        updateEngine();
        syncTelemetry();
        updateEdgeHoldPreview();
    };
    input?.addEventListener('input', () => edited(false));
    input?.addEventListener('change', () => edited(true));
});

// Stroke and goal sit on the same card. A tease mode owns the stroke. A
// goal, while selected, owns the speeds and uses that stroke. Tease is the
// goal with no game. Clicking the selected goal again also turns it off.
const GAME_CARD_MODES = ['oracle', 'survival', 'edgetrain', 'nnn'];
const modeCards = document.querySelectorAll('.mode-card');

const MODE_DETAILS = {
    classic: 'Speed starts high and ramps down as your pulse climbs toward the heart rate you set. Strokes stay the full length. Close to that heart rate, it sometimes stops for a beat and then picks back up. Crawl or Full Stop still decides the ceiling.',
    finisher: 'Works to hold you at the heart rate you set. Under that number the stroke pushes. As your pulse arrives it eases off, and on the mark it holds instead of sitting at full speed. "At the ceiling" does not replace that hold. Room noise does not speed it up: the climb follows the pulse the sensor measured.',
    shortener: 'Full strokes until your pulse is close to the heart rate you set, then the stroke shortens to the base. It stays quicker than Simple Ramp. The secondary channel stays low.',
    headplay: 'Full strokes until your pulse is close to the heart rate you set, then the stroke climbs toward the head. Speed eases off with your pulse, and the stroke opens back up when your pulse drops.',
    ultimate: 'The pattern changes with your pulse: long and steady, then long-slow against short-fast. Close to the heart rate you set, it runs a long fast stretch, stops for a beat, then climbs back up. The internal toy stays with you through the climb.',
    bratty: 'Experimental. The climb matches Ultimate Milker until you are close. Then it stays up: a one-second dip, then the fast stroke again, several times, and a longer stretch that still dips after. At the ceiling that pattern keeps going instead of stopping.',
    milker: 'The stroker eases off as you climb and the internal toy takes over. Close to the heart rate you set, the stroker runs a fast stretch, stops for a beat, and climbs back. The internal toy rests on its own timing.',
    ruin: 'The stroker keeps moving through the edge. After about 12 seconds on the mark it stops dead for 18 seconds and the other toy drops low, so it can leak without a full orgasm. "At the ceiling" does not govern the ride or that stop.',
    oracle: 'Pulls you up and holds the edge, then decides how the session ends. Climax and denial wait for your Mystery minimum. The stroke range is the tease mode you selected.',
    survival: 'Each edge raises your max by 1 BPM and the speed a little. The climb takes about half an hour to get hard, and "At the ceiling" does not stop the toys or end the run. A session length does not end it either. Tap Finished me when you come: the toys ease down, then the climb and the warm-up start again. Press Stop when you are done. The pattern is the play style you picked.',
    calibrate: 'A climb of its own, separate from Survival. Edged saves the heart rate you are on and eases the toys down, before an orgasm. Finished me saves the orgasm. The first run is your primary stimulation device alone. After a rest, a run with both devices saves the dual max. You can change either number by hand. "At the ceiling" does not stop the toys or end the run.',
    edgetrain: 'Hold the edge for the time you set. Drop early and it does not count. The ending you picked runs when the holds are done. The stroke range is the tease mode you selected.',
    nnn: 'A daily edge quota between the start and end dates on the card. The app counts the days you did not open it and adds those edges to today. Each missed day also asks you to hold the edge longer before it counts. At the quota the toys ease down and the session ends. There is no orgasm.',
    script: 'Your video and its funscript. The session warm-up does not apply, so the file plays at once. Shorten and skip: strokes get shorter as you climb, and the toy skips them at your edge. Keep the script: strokes stay the shape in the file, and your heart rate only turns them down. The primary meter is how much of the file is allowed, and 100% is the whole file inside your travel range.',
    'goal-off': 'No game. The play style you picked runs on its own.'
};

const MODE_NAMES = {
    classic: 'Simple Ramp',
    finisher: 'Finisher',
    milker: 'Prostate Milker',
    shortener: 'Glans Protector',
    headplay: 'Head Play',
    ultimate: 'Ultimate Milker',
    bratty: 'Bratty Tease',
    ruin: 'Ruin & Leak',
    script: 'Funscript',
    'goal-off': 'Tease',
    survival: 'Survival',
    edgetrain: 'Edge Training',
    oracle: 'The Oracle',
    nnn: 'No Nut November',
    calibrate: 'Calibration'
};

const PLAY_STYLE_CHOICES = [
    ['classic', 'Simple Ramp'],
    ['finisher', 'Finisher'],
    ['milker', 'Prostate Milker'],
    ['shortener', 'Glans Protector'],
    ['headplay', 'Head Play'],
    ['ultimate', 'Ultimate Milker'],
    ['bratty', 'Bratty Tease'],
    ['ruin', 'Ruin & Leak']
];

const ENDING_NAMES = {
    orgasm: 'Climax',
    rampdown: 'Soft Landing',
    denial: 'Strict Denial'
};

const ENDING_DETAILS = {
    orgasm: 'When the timer runs out, the toys surge to 100%.',
    rampdown: 'When the timer runs out, the toys ease down for 45 seconds.',
    denial: 'When the timer runs out, everything stops.'
};

function renderModeDetail() {
    const style = state.teaseMode || 'classic';
    const goal = state.gameMode || '';
    const styleName = document.getElementById('playStyleName');
    const styleDetail = document.getElementById('playStyleDetail');
    const goalName = document.getElementById('endgameName');
    const goalDetail = document.getElementById('endgameDetail');
    if (styleName) styleName.textContent = MODE_NAMES[style] || style;
    if (styleDetail) styleDetail.textContent = MODE_DETAILS[style] || '';
    const trainEnding = document.getElementById('trainEdgesEnding');
    if (trainEnding) trainEnding.textContent = trainCompletion(state.endgameType || 'orgasm').phrase;
    if (!state.gameMode) {
        const ending = state.endgameType || 'orgasm';
        if (goalName) goalName.textContent = ENDING_NAMES[ending] || ENDING_NAMES.orgasm;
        if (goalDetail) goalDetail.textContent = ENDING_DETAILS[ending] || '';
    } else {
        if (goalName) goalName.textContent = MODE_NAMES[goal] || goal;
        if (goalDetail) {
            goalDetail.textContent = goal === 'edgetrain'
                ? describeEdgeTraining({ endgameType: state.endgameType, endless: state.durationMode === 'endless' })
                : (MODE_DETAILS[goal] || '');
        }
    }
    document.getElementById('trainSettings')?.classList.toggle('hidden', state.gameMode !== 'edgetrain');
    document.getElementById('nnnSettings')?.classList.toggle('hidden', state.gameMode !== 'nnn');
    const choosingStyle = document.getElementById('playStyleDrawer') && !document.getElementById('playStyleDrawer').classList.contains('hidden');
    const choosingEnding = document.getElementById('endgameDrawer') && !document.getElementById('endgameDrawer').classList.contains('hidden');
    document.getElementById('playStyleDetail')?.classList.toggle('hidden', Boolean(choosingStyle));
    document.getElementById('endgameDetail')?.classList.toggle('hidden', Boolean(choosingEnding) || state.gameMode === 'nnn');
    document.getElementById('endgameExtra')?.classList.toggle('hidden', Boolean(choosingEnding));
    // Climax, Soft Landing, and Strict Denial are the ending when no game is
    // on. Edge Training uses that same ending when the holds are done, and
    // again if a session length runs out first. Survival keeps going until
    // Stop. The Oracle decides its own finish. NNN uses the denial percent
    // on its own card.
    const timerMatters = state.gameMode === 'edgetrain';
    document.getElementById('timerEnding')?.classList.toggle('hidden', Boolean(choosingEnding) || !timerMatters);
}

function setChoiceDrawer(drawerId, buttonId, open) {
    const drawer = document.getElementById(drawerId);
    const button = document.getElementById(buttonId);
    const style = buttonId === 'playStyleToggle';
    const prompt = document.getElementById(style ? 'playStylePrompt' : 'endgamePrompt');
    const name = document.getElementById(style ? 'playStyleName' : 'endgameName');
    const hint = document.getElementById(style ? 'playStyleHint' : 'endgameHint');
    if (drawer) drawer.classList.toggle('hidden', !open);
    if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
    prompt?.classList.add('hidden');
    name?.classList.remove('hidden');
    if (hint) {
        hint.classList.remove('hidden');
        hint.textContent = open ? 'Tap to close' : 'Tap to change';
    }
    renderModeDetail();
}

// The two cards share a row. Opening one opens the other, so a short card
// does not sit beside a tall list and leave a hole.
function setBothChoiceDrawers(open) {
    setChoiceDrawer('playStyleDrawer', 'playStyleToggle', open);
    setChoiceDrawer('endgameDrawer', 'endgameToggle', open);
}

document.getElementById('playStyleSelected')?.addEventListener('click', () => {
    const drawer = document.getElementById('playStyleDrawer');
    setBothChoiceDrawers(Boolean(drawer && drawer.classList.contains('hidden')));
});
document.getElementById('endgameSelected')?.addEventListener('click', (event) => {
    if (event.target.closest('#endgameExtra')) return;
    const drawer = document.getElementById('endgameDrawer');
    setBothChoiceDrawers(Boolean(drawer && drawer.classList.contains('hidden')));
});

let strokeBeforeScript = 'classic';

function syncFollowScript() {
    const row = document.getElementById('playerFollowRow');
    const input = document.getElementById('playerFollowScript');
    const has = Boolean(scriptFeed?.hasTrack());
    if (row) row.classList.toggle('hidden', !has);
    if (input) input.checked = has && state.teaseMode === 'script';
}

function highlightModeCard() {
    modeCards.forEach(c => {
        const mode = c.getAttribute('data-mode');
        const ending = c.getAttribute('data-endgame');
        const on = mode === 'goal-off'
            ? !state.gameMode && ending === (state.endgameType || 'orgasm')
            : (mode === state.teaseMode || mode === state.gameMode);
        const check = c.querySelector('.mode-check');
        const title = c.querySelector('.font-bold');
        if (on) {
            c.className = 'mode-card h-full text-left p-2 rounded-xl bg-purple-950/20 border border-purple-800 hover:border-purple-600 transition cursor-pointer flex flex-col justify-between';
            if (title) title.className = "font-bold text-[11px] text-purple-300 flex justify-between items-center";
            check?.classList.remove('hidden');
        } else {
            c.className = 'mode-card h-full text-left p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition cursor-pointer flex flex-col justify-between';
            if (title) title.className = "font-bold text-[11px] text-slate-200 flex justify-between items-center";
            check?.classList.add('hidden');
        }
    });
    syncFollowScript();
    paintManualStyleButtons();
}

function applyModeSelection(mode, enabled) {
    // Calibration is armed only from its own button, which explains the
    // primary run and the later both-toys run. A mode command must not
    // skip that.
    if (mode === 'calibrate') return;
    if (mode === 'script' && !scriptFeed?.hasTrack()) return;
    if (mode === 'script') state.gameMode = null;
    if (GAME_CARD_MODES.includes(mode) && state.teaseMode === 'script') return;
    // Tease clears the goal. It is not a stroke, so it must not land in the
    // tease-mode branch (that would store a mode the engine does not run).
    if (mode === 'goal-off') {
        if (state.gameMode) {
            state.gameMode = null;
            resetGameState();
        }
        state.activeMode = state.teaseMode;
        highlightModeCard();
        renderModeDetail();
        updateEngine();
        return;
    }
    if (GAME_CARD_MODES.includes(mode)) {
        const turnOn = enabled !== undefined ? enabled : state.gameMode !== mode;
        if (!turnOn) {
            state.gameMode = null;
            resetGameState();
        } else {
            if (state.gameMode !== mode) resetGameState();
            state.gameMode = mode;
        }
    } else {
        // A stroke change keeps Calibration running. Leaving it here turned
        // the climb back into a normal tease, which brought decay back on.
        state.teaseMode = mode;
        state.ruinHoldSeconds = 0;
        state.ruinRideSeconds = 0;
    }
    state.activeMode = state.gameMode === 'nnn' ? state.teaseMode : (state.gameMode || state.teaseMode);
    highlightModeCard();
    renderModeDetail();
    updateEngine();
    if (mode === 'nnn' || state.gameMode === 'nnn') {
        nnnState = catchUpNnn(nnnState);
        saveNnn();
        paintNnn();
    }
}

function loadNnn() {
    const raw = safeGet(NNN_STORAGE_KEY, '');
    if (!raw) return catchUpNnn(freshNnn());
    try {
        return catchUpNnn(sanitizeNnn(JSON.parse(raw)));
    } catch (e) {
        return catchUpNnn(freshNnn());
    }
}

let nnnState = loadNnn();
let listeningBind = null;
const padWasDown = new Map();

function saveNnn() {
    safeSet(NNN_STORAGE_KEY, JSON.stringify(nnnState));
}

// Midnight, or coming back to a tab that stayed open, starts the new day.
// catchUpNnn is what a reload already did. Same-day calls leave the quota.
function rollNnnDay() {
    const next = catchUpNnn(nnnState);
    if (next.lastOpened === nnnState.lastOpened
        && next.edgesToday === nnnState.edgesToday
        && next.quotaToday === nnnState.quotaToday
        && next.finished === nnnState.finished
        && next.holdSeconds === nnnState.holdSeconds
        && next.outcome === nnnState.outcome) return;
    nnnState = next;
    saveNnn();
    paintNnn();
}

function paintNnn() {
    const el = document.getElementById('nnnStatus');
    if (el) el.textContent = describeNnn(nnnState);
    const daily = document.getElementById('nnnDailyInput');
    const start = document.getElementById('nnnStartInput');
    const end = document.getElementById('nnnEndInput');
    if (daily && document.activeElement !== daily) daily.value = String(nnnState.dailyEdges);
    if (start && document.activeElement !== start) start.value = nnnState.startDate;
    if (end && document.activeElement !== end) end.value = nnnState.endDate;
}

function noteNnnEdge() {
    if (nnnCalendar(nnnState).phase !== 'during') return;
    const recorded = recordNnnEdge(nnnState);
    nnnState = recorded.state;
    if (recorded.justFinished && !nnnState.outcome) {
        nnnState = { ...nnnState, outcome: 'denied' };
        beginSettle({ endsSession: true, outcome: 'Denied', voiceText: 'Denied.' });
    }
    saveNnn();
    paintNnn();
}

document.getElementById('nnnDailyInput')?.addEventListener('click', (e) => e.stopPropagation());
document.getElementById('nnnStartInput')?.addEventListener('click', (e) => e.stopPropagation());
document.getElementById('nnnEndInput')?.addEventListener('click', (e) => e.stopPropagation());
document.getElementById('nnnDailyInput')?.addEventListener('change', (e) => {
    const n = parseInt(e.target.value, 10);
    nnnState = sanitizeNnn({ ...nnnState, dailyEdges: n });
    if (nnnState.lastOpened === nnnState.startDate || nnnState.edgesToday === 0) {
        nnnState = { ...nnnState, quotaToday: Math.max(nnnState.quotaToday, n) };
    }
    saveNnn();
    paintNnn();
});
document.getElementById('nnnStartInput')?.addEventListener('change', () => applyNnnDates());
document.getElementById('nnnEndInput')?.addEventListener('change', () => applyNnnDates());

function applyNnnDates() {
    nnnState = setNnnDates(
        nnnState,
        document.getElementById('nnnStartInput')?.value,
        document.getElementById('nnnEndInput')?.value
    );
    saveNnn();
    paintNnn();
}
document.getElementById('nnnMissedDayBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    nnnState = addMissedDay(nnnState);
    saveNnn();
    paintNnn();
});
document.getElementById('nnnClearBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    nnnState = clearNnn(nnnState);
    saveNnn();
    paintNnn();
});

function runKeyAction(action) {
    if (isRemoteViewer) return;
    if ((action === 'valvePlus' || action === 'valveMinus') && !isVacuglideConnected()) return;
    if (action === 'valvePlus') pulseValve('plus', advancedSettings.vacuglideValvePulseMs);
    else if (action === 'valveMinus') pulseValve('minus', advancedSettings.vacuglideValvePulseMs);
    else if (action === 'toggleSession') document.getElementById('sessionPlayPauseBtn')?.click();
    else if (action === 'stop') document.getElementById('sessionStopBtn')?.click();
    else if (action === 'cameEarly') document.getElementById('cameEarlyBtn')?.click();
    else if (action === 'forceOrgasm') document.getElementById('orgasmBtn')?.click();
    else if (action === 'offsetEarlier') player?.nudgeOffset(-OFFSET_NUDGE_MS);
    else if (action === 'offsetLater') player?.nudgeOffset(OFFSET_NUDGE_MS);
}

function paintKeybinds() {
    const list = document.getElementById('keybindList');
    if (!list) return;
    const binds = sanitizeKeybinds(advancedSettings.keybinds);
    list.replaceChildren();
    for (const action of KEYBIND_ACTIONS) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'flex items-center justify-between gap-1 px-1.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-left cursor-pointer';
        const name = document.createElement('span');
        name.textContent = KEYBIND_LABELS[action];
        const key = document.createElement('span');
        key.className = 'font-mono text-slate-200';
        key.textContent = listeningBind === action ? 'Press…' : describeBind(binds[action]);
        row.append(name, key);
        row.addEventListener('click', () => {
            listeningBind = listeningBind === action ? null : action;
            paintKeybinds();
        });
        list.appendChild(row);
    }
}

function assignBind(bind) {
    if (!listeningBind || !bind) return;
    const next = sanitizeKeybinds(advancedSettings.keybinds);
    for (const action of KEYBIND_ACTIONS) {
        const current = next[action];
        const sameKey = bind.kind === 'key' && current.kind === 'key' && current.code === bind.code;
        const samePad = bind.kind === 'pad' && current.kind === 'pad' && current.button === bind.button;
        if (sameKey || samePad) next[action] = defaultKeybinds()[action];
    }
    next[listeningBind] = bind;
    advancedSettings.keybinds = next;
    listeningBind = null;
    persistSettings();
    paintKeybinds();
}

document.addEventListener('keydown', (event) => {
    if (listeningBind) {
        event.preventDefault();
        assignBind(bindFromKey(event.code));
        return;
    }
    if (keyEventIsTyping(event.target, event.code)) return;
    if (event.code === 'Escape' && document.getElementById('modalOverlay') && !document.getElementById('modalOverlay').classList.contains('hidden')) {
        closeModal();
        return;
    }
    if (event.code === 'Escape' && player && typeof player.immersive === 'function' && player.immersive()) {
        event.preventDefault();
        player.leaveImmersive();
        return;
    }
    const action = actionForKey(advancedSettings.keybinds, event.code);
    if (!action) return;
    event.preventDefault();
    runKeyAction(action);
});

function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
        if (!pad) continue;
        pad.buttons.forEach((button, index) => {
            const down = button.pressed || button.value > 0.5;
            const was = padWasDown.get(`${pad.index}:${index}`) === true;
            padWasDown.set(`${pad.index}:${index}`, down);
            if (!down || was) return;
            if (listeningBind) {
                assignBind(bindFromPad(index));
                return;
            }
            const action = actionForPad(advancedSettings.keybinds, index);
            if (action) runKeyAction(action);
        });
    }
    requestAnimationFrame(pollGamepads);
}

const pipBtn = document.getElementById('pipBtn');
pipBtn?.addEventListener('click', async () => {
    try {
        await openDocumentPip();
    } catch (e) {
        alert('The floating window did not open. Click Pop out again from this tab.');
    }
});

async function openDocumentPip() {
    const pip = await documentPictureInPicture.requestWindow({ width: 340, height: 230 });
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
        pip.document.head.appendChild(sheet.cloneNode(true));
    }
    pip.document.body.className = 'bg-slate-950 text-slate-200 p-3 font-sans';
    pip.document.body.innerHTML = `
      <div class="space-y-2 text-xs">
        <div class="flex justify-between font-mono"><span id="pipHr">--</span><span id="pipEdges">0 edges</span></div>
        <div class="h-1.5 bg-slate-800 rounded"><div id="pipBar" class="h-1.5 bg-rose-500 rounded" style="width:0%"></div></div>
        <div class="flex gap-2">
          <button id="pipPlay" type="button" class="flex-1 bg-slate-800 rounded-lg py-2 font-bold cursor-pointer">Start</button>
          <button id="pipStop" type="button" class="bg-rose-950 text-rose-200 rounded-lg px-3 py-2 font-bold cursor-pointer">Stop</button>
        </div>
        <div class="flex gap-2">
          <button id="pipEarly" type="button" class="flex-1 bg-amber-950 text-amber-200 rounded-lg py-2 cursor-pointer">Came Early</button>
          <button id="pipOrgasm" type="button" class="flex-1 bg-rose-900 rounded-lg py-2 cursor-pointer">Force Orgasm</button>
        </div>
        <p id="pipLine" class="text-[10px] text-slate-400 leading-snug"></p>
      </div>`;
    const click = (id, target) => pip.document.getElementById(id)?.addEventListener('click', () => document.getElementById(target)?.click());
    click('pipPlay', 'sessionPlayPauseBtn');
    click('pipStop', 'sessionStopBtn');
    click('pipEarly', 'cameEarlyBtn');
    click('pipOrgasm', 'orgasmBtn');
    const sync = () => {
        if (pip.closed) return;
        const hr = pip.document.getElementById('pipHr');
        const edges = pip.document.getElementById('pipEdges');
        const bar = pip.document.getElementById('pipBar');
        const play = pip.document.getElementById('pipPlay');
        const line = pip.document.getElementById('pipLine');
        if (hr) {
        const label = liveHrText();
        hr.textContent = label === '--' ? '--' : `${label} BPM`;
    }
        if (edges) edges.textContent = `${state.edges || 0} edges`;
        if (bar) bar.style.width = `${state.strokerSpeed || 0}%`;
        if (play) play.textContent = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN' ? 'Pause' : 'Start';
        if (line) line.textContent = state.lastSpokenPrompt || '';
    };
    sync();
    const timer = setInterval(sync, 250);
    pip.addEventListener('pagehide', () => clearInterval(timer));
}

paintNnn();
paintKeybinds();
requestAnimationFrame(pollGamepads);

document.getElementById('wizardCalibrateBtn')?.addEventListener('click', () => {
    if (!offerCalibration()) return;
    closeWizard();
});

['wizardMinHr', 'wizardSingleMax', 'wizardDualMax'].forEach((id) => {
    const from = document.getElementById(id);
    const toId = id === 'wizardMinHr' ? 'minHr' : (id === 'wizardDualMax' ? 'dualMaxHr' : 'maxHr');
    const push = () => {
        const to = document.getElementById(toId);
        if (!from || !to) return;
        to.value = from.value;
        to.dispatchEvent(new Event('input', { bubbles: true }));
    };
    from?.addEventListener('input', push);
    from?.addEventListener('change', () => {
        const to = document.getElementById(toId);
        if (!from || !to) return;
        to.value = from.value;
        to.dispatchEvent(new Event('change', { bubbles: true }));
    });
});

document.getElementById('calibrateBtn')?.addEventListener('click', () => {
    if (state.activeMode === 'calibrate' || state.gameMode === 'calibrate') {
        leaveCalibration();
        syncTelemetry();
        return;
    }
    offerCalibration();
});

modeCards.forEach(card => {
    if (!card.querySelector('.use-style')) {
        const use = document.createElement('span');
        use.className = 'use-style mt-1 text-[9px] font-bold uppercase tracking-wider text-purple-300';
        use.textContent = 'Use this';
        card.appendChild(use);
    }
    card.addEventListener('click', () => {
        if (isRemoteViewer) return;
        const mode = card.getAttribute('data-mode');
        const ending = card.getAttribute('data-endgame');
        if (mode === 'goal-off' && ending) {
            state.endgameType = ending;
            highlightEndgameCard(state.endgameType);
            if (!isRemotePage) persistSessionLimits(true);
        }
        const enabled = GAME_CARD_MODES.includes(mode) ? true : true;
        applyModeSelection(mode, enabled);
        setBothChoiceDrawers(false);
        if (isRemoteController) {
            const command = { type: 'MODE_CHANGE', mode, enabled };
            if (ending) command.endgame = ending;
            sendControllerCommand(command);
        } else syncTelemetry();
    });
});

renderModeDetail();

function persistTrainSettings() {
    advancedSettings.trainHoldSeconds = clampTrainHoldSeconds(document.getElementById('trainHoldSecondsInput')?.value);
    advancedSettings.trainEdges = clampTrainEdges(document.getElementById('trainEdgesInput')?.value);
    const holdEl = document.getElementById('trainHoldSecondsInput');
    const edgesEl = document.getElementById('trainEdgesInput');
    if (holdEl) holdEl.value = String(advancedSettings.trainHoldSeconds);
    if (edgesEl) edgesEl.value = String(advancedSettings.trainEdges);
    persistSettings();
}

// Host only. The hold length and the edge count are read from the WEARER's
// own settings, so a remote page must not collect them: they would stick on
// the partner's screen, overwrite that device's own stored training, and
// never reach the session. They are locked below like every other host-only
// control.
if (!isRemotePage) {
    ['trainHoldSecondsInput', 'trainEdgesInput'].forEach((id) => {
        const el = document.getElementById(id);
        el?.addEventListener('click', (e) => e.stopPropagation());
        el?.addEventListener('change', persistTrainSettings);
    });
}

// Pop-up Modals Router
const overlay = document.getElementById('modalOverlay');
const modalTitle = document.getElementById('modalTitle');
const modals = {
    Ble: document.getElementById('modalBodyBle'),
    Handy: document.getElementById('modalBodyHandy'),
    Intiface: document.getElementById('modalBodyIntiface'),
    TCode: document.getElementById('modalBodyTCode'),
    Vacuglide: document.getElementById('modalBodyVacuglide'),
    History: document.getElementById('modalBodyHistory'),
    Params: document.getElementById('modalBodyParams'),
    Legal: document.getElementById('modalBodyLegal'),
    Changelog: document.getElementById('modalBodyChangelog'),
    HrGuide: document.getElementById('modalBodyHrGuide')
};

function openModal(type) {
    Object.values(modals).forEach(m => m?.classList.add('hidden'));
    if (type === 'Ble' && modalTitle) {
        modalTitle.textContent = "Heart Rate Monitor & Simulator";
        modals.Ble?.classList.remove('hidden');
        warnBluetoothUnsupported();
    }
    else if (type === 'Handy' && modalTitle) {
        modalTitle.textContent = "The Handy (Wi-Fi API)";
        modals.Handy?.classList.remove('hidden');
        updateHwEnvelopeDisplay();
    }
    else if (type === 'Intiface' && modalTitle) { modalTitle.textContent = "Intiface Central & Toy Roles"; modals.Intiface?.classList.remove('hidden'); renderIntifaceDevices(); }
    else if (type === 'Vacuglide' && modalTitle) {
        modalTitle.textContent = "Autoblow VacuGlide 2";
        modals.Vacuglide?.classList.remove('hidden');
        paintVacuglidePanel();
    }
    else if (type === 'TCode' && modalTitle) {
        modalTitle.textContent = "TCode Serial (OSR2 / SR6 / OSSM)";
        modals.TCode?.classList.remove('hidden');
        renderTCodeStatus(getTCodeStatus());
        renderTCodeDevice();
        warnSerialUnsupported();
    }
    else if (type === 'History' && modalTitle) { modalTitle.textContent = "Session History & Funscripts"; modals.History?.classList.remove('hidden'); renderHistory(); }
    else if (type === 'Params' && modalTitle) { modalTitle.textContent = "Advanced Session Settings"; modals.Params?.classList.remove('hidden'); renderLearningStatus(); syncParamsUI(); }
    else if (type === 'Legal' && modalTitle) { modalTitle.textContent = "Legal & Medical Disclaimer"; modals.Legal?.classList.remove('hidden'); }
    else if (type === 'Changelog' && modalTitle) {
        modalTitle.textContent = `Changelog · v${APP_VERSION}`;
        modals.Changelog?.classList.remove('hidden');
        loadChangelog();
    }
    else if (type === 'HrGuide' && modalTitle) { modalTitle.textContent = "Smartwatch Pairing Guide"; modals.HrGuide?.classList.remove('hidden'); }
    overlay?.classList.remove('hidden');
}

function closeModal() {
    overlay?.classList.add('hidden');
    if (state.isTestingMic && !advancedSettings.micEnabled) {
        stopMicMonitor(state);
        paintMicMeter(0);
    }
    state.isTestingMic = false;
}

document.getElementById('cardBle')?.addEventListener('click', () => { if (!isRemotePage) openModal('Ble'); });
document.getElementById('cardHandy')?.addEventListener('click', () => { if (!isRemotePage) openModal('Handy'); });
document.getElementById('cardIntiface')?.addEventListener('click', () => { if (!isRemotePage) openModal('Intiface'); });
document.getElementById('cardTCode')?.addEventListener('click', () => { if (!isRemotePage) openModal('TCode'); });
document.getElementById('cardVacuglide')?.addEventListener('click', () => { if (!isRemotePage) openModal('Vacuglide'); });

function setVacuglideStatus(message, tone) {
    const el = document.getElementById('modalVacuglideMsg');
    if (!el) return;
    el.textContent = message ? `Status: ${message}` : 'Status: Offline';
    el.className = `text-xs leading-snug ${tone === 'error' ? 'text-rose-300' : tone === 'ok' ? 'text-emerald-300' : tone === 'busy' ? 'text-amber-200' : 'text-slate-500'}`;
}

function paintVacuglideRole(role) {
    const badge = document.getElementById('modalVacuglideRoleBadge');
    const paint = (id, on) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.className = on
            ? 'py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs transition cursor-pointer'
            : 'py-1.5 rounded-lg bg-slate-800 text-slate-400 font-bold text-xs hover:text-white transition cursor-pointer';
    };
    paint('vacuglideRolePrimaryBtn', role === 'primary');
    paint('vacuglideRoleSecondaryBtn', role === 'secondary');
    paint('vacuglideRoleOffBtn', role === 'off');
    if (badge) {
        badge.textContent = role === 'primary' ? 'Primary speed' : role === 'secondary' ? 'Secondary speed' : 'OFF';
    }
}

function paintVacuglidePanel() {
    const role = sanitizeVacuglideRole(advancedSettings.vacuglideRole);
    paintVacuglideRole(role);
    const cap = document.getElementById('vacuglideCapSlider');
    const capVal = document.getElementById('vacuglideCapVal');
    if (cap) cap.value = String(advancedSettings.vacuglideMaxCap ?? 100);
    if (capVal) capVal.textContent = `${advancedSettings.vacuglideMaxCap ?? 100}%`;
    const pulse = document.getElementById('vacuglidePulseInput');
    if (pulse) pulse.value = String((advancedSettings.vacuglideValvePulseMs || 1000) / 1000);
    const connected = isVacuglideConnected();
    document.getElementById('modalVacuglideConnectBtn')?.classList.toggle('hidden', connected);
    document.getElementById('modalVacuglideDisconnectBtn')?.classList.toggle('hidden', !connected);
    for (const id of ['vacuglideValvePlusBtn', 'vacuglideValveMinusBtn']) {
        const btn = document.getElementById(id);
        if (!btn) continue;
        btn.disabled = !connected;
        btn.setAttribute('aria-disabled', connected ? 'false' : 'true');
        btn.classList.toggle('opacity-50', !connected);
        btn.classList.toggle('cursor-not-allowed', !connected);
    }
}

function applyVacuglideRole(role) {
    advancedSettings.vacuglideRole = sanitizeVacuglideRole(role);
    persistSettings();
    paintVacuglideRole(advancedSettings.vacuglideRole);
    updateEngine();
}

function paintVacuglideButtons() {
    paintVacuglidePanel();
}

function setVacuglideValveMessage(text, tone = 'idle') {
    const el = document.getElementById('vacuglideValveMsg');
    if (!el) return;
    el.textContent = text;
    el.className = `text-[10px] leading-snug ${tone === 'error' ? 'text-rose-400' : 'text-slate-400'}${text ? '' : ' hidden'}`;
}

function renderVacuglideValves() {
    const connected = isVacuglideConnected();
    const running = getValvePulse();
    for (const [valve, id] of [['plus', 'vacuglideValvePlusBtn'], ['minus', 'vacuglideValveMinusBtn']]) {
        const btn = document.getElementById(id);
        if (!btn) continue;
        const blocked = !connected || Boolean(running);
        btn.disabled = blocked;
        btn.setAttribute('aria-disabled', blocked ? 'true' : 'false');
        btn.classList.toggle('opacity-50', blocked);
        btn.classList.toggle('cursor-not-allowed', blocked);
    }
    const el = document.getElementById('vacuglideValveState');
    if (!el) return;
    if (running) {
        el.textContent = running.valve === 'minus' ? 'Valve -' : 'Valve +';
        el.className = 'font-mono text-[10px] font-bold text-amber-300';
    } else if (!connected) {
        el.textContent = 'Not connected';
        el.className = 'font-mono text-[10px] font-bold text-slate-500';
    } else if (isVacuglideValveOpen('plus') || isVacuglideValveOpen('minus')) {
        el.textContent = 'A valve may still be open';
        el.className = 'font-mono text-[10px] font-bold text-rose-400';
    } else if (isVacuglideWatching()) {
        el.textContent = 'Watching for a late open';
        el.className = 'font-mono text-[10px] font-bold text-amber-300';
    } else {
        el.textContent = 'Both valves closed';
        el.className = 'font-mono text-[10px] font-bold text-teal-400';
    }
}

let vacuglideConnectedLabel = 'Connected';
const vacuglideStopsOwed = new Map();
let vacuglidePanelOwed = null;
const VACUGLIDE_RESTING_BADGES = ['Offline', 'Device error', 'Disconnected'];

function noteVacuglidePanelOwed(token, status) {
    const badge = (document.getElementById('badgeVacuglideText')?.textContent || '').trim();
    const before = badge === 'Stop unconfirmed' && vacuglidePanelOwed ? vacuglidePanelOwed.badge : badge;
    vacuglidePanelOwed = { token, status: `Status: ${status}`, badge: before };
}

function settleVacuglidePanel(token) {
    const owed = vacuglidePanelOwed;
    if (!owed || owed.token !== token) return;
    vacuglidePanelOwed = null;
    const status = (document.getElementById('modalVacuglideMsg')?.textContent || '').trim();
    const badge = (document.getElementById('badgeVacuglideText')?.textContent || '').trim();
    if (status !== owed.status || badge !== 'Stop unconfirmed') return;
    if (isVacuglideConnected()) {
        setVacuglideStatus(vacuglideConnectedLabel, 'ok');
        setBadgeState('Vacuglide', 'connected', 'VacuGlide', null);
        return;
    }
    setVacuglideStatus("Autoblow's server confirmed the stop: the motor is stopped and both valves are closed.", 'idle');
    setBadgeState('Vacuglide', 'disconnected', VACUGLIDE_RESTING_BADGES.includes(owed.badge) ? owed.badge : 'Disconnected');
}

function vacuglideOwedSentence() {
    const details = [...vacuglideStopsOwed.values()];
    if (details.length === 0) return '';
    const lead = details.length === 1
        ? 'The VacuGlide did not confirm a stop and may still be running, or have a valve open: check the device.'
        : `${details.length} VacuGlides did not confirm a stop and may still be running, or have a valve open: check each device.`;
    const newest = details[details.length - 1];
    return newest ? `${lead} (${newest})` : lead;
}

function reportOwedVacuglideStops({ fresh = false } = {}) {
    const sentence = vacuglideOwedSentence();
    if (!sentence) hideAlertBanner('vacuglideStop');
    else if (fresh) triggerDisconnectAlert(sentence, 'vacuglideStop');
    else reviseAlertBanner(sentence, { severity: 'safety', source: 'vacuglideStop' });
}

setVacuglideHandlers({
    isSessionActive: () => state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN',
    onError: (message) => {
        if (!isVacuglideConnected()) return;
        if (message) {
            const short = message.length > 70 ? `${message.slice(0, 67)}...` : message;
            setVacuglideStatus(`API error: ${short}`, 'error');
            setBadgeState('Vacuglide', 'warning', 'API Error', null);
        } else {
            setVacuglideStatus(vacuglideConnectedLabel, 'ok');
            setBadgeState('Vacuglide', 'connected', 'VacuGlide', null);
        }
    },
    onOffline: (reason, label) => {
        setVacuglideStatus(reason || 'Offline', 'error');
        setBadgeState('Vacuglide', 'disconnected', label || 'Offline');
        paintVacuglideButtons();
        renderVacuglideValves();
        triggerDisconnectAlert(reason || 'The VacuGlide went offline.', 'vacuglideLink');
    },
    onNotice: (message) => {
        if (!isVacuglideConnected() || !message) return;
        setVacuglideStatus(message, 'busy');
    },
    onPulse: () => renderVacuglideValves(),
    onValves: (message) => {
        renderVacuglideValves();
        if (message && isVacuglideConnected()) setVacuglideValveMessage(message, 'error');
    },
    onLateStop: (message) => {
        if (isVacuglideConnected() || !message) return;
        setVacuglideStatus(message, 'busy');
    },
    onTakeover: (message, active) => {
        if (isVacuglideConnected() || !message) return;
        setVacuglideStatus(message, active ? 'busy' : 'idle');
        setBadgeState('Vacuglide', active ? 'warning' : 'disconnected', active ? 'Watching' : 'Disconnected');
    },
    onStoppedElsewhere: (message) => {
        if (!isVacuglideConnected() || !message) return;
        triggerDisconnectAlert(message, 'vacuglidePaused');
    },
    onStopUnconfirmed: (message, token) => {
        const connected = isVacuglideConnected();
        const key = typeof token === 'string' ? token : '';
        noteVacuglidePanelOwed(key, message);
        setVacuglideStatus(message, 'error');
        setBadgeState('Vacuglide', connected ? 'warning' : 'disconnected', 'Stop unconfirmed', null);
        renderVacuglideValves();
        vacuglideStopsOwed.delete(key);
        vacuglideStopsOwed.set(key, typeof message === 'string' ? message.trim() : '');
        reportOwedVacuglideStops({ fresh: true });
    },
    onStopConfirmed: (token) => {
        if (vacuglideStopsOwed.delete(typeof token === 'string' ? token : '')) reportOwedVacuglideStops();
        settleVacuglidePanel(typeof token === 'string' ? token : '');
    }
});

document.getElementById('vacuglideRolePrimaryBtn')?.addEventListener('click', () => applyVacuglideRole('primary'));
document.getElementById('vacuglideRoleSecondaryBtn')?.addEventListener('click', () => applyVacuglideRole('secondary'));
document.getElementById('vacuglideRoleOffBtn')?.addEventListener('click', () => applyVacuglideRole('off'));
document.getElementById('vacuglideCapSlider')?.addEventListener('input', (e) => {
    advancedSettings.vacuglideMaxCap = clampSpeedCap(e.target.value);
    const capVal = document.getElementById('vacuglideCapVal');
    if (capVal) capVal.textContent = `${advancedSettings.vacuglideMaxCap}%`;
    persistSettings();
});
document.getElementById('vacuglidePulseInput')?.addEventListener('change', (e) => {
    advancedSettings.vacuglideValvePulseMs = pulseSecondsToMs(e.target.value);
    e.target.value = String(advancedSettings.vacuglideValvePulseMs / 1000);
    persistSettings();
});
document.getElementById('vacuglideValvePlusBtn')?.addEventListener('click', () => {
    pulseValve('plus', advancedSettings.vacuglideValvePulseMs);
});
document.getElementById('vacuglideValveMinusBtn')?.addEventListener('click', () => {
    pulseValve('minus', advancedSettings.vacuglideValvePulseMs);
});
document.getElementById('modalVacuglideConnectBtn')?.addEventListener('click', async () => {
    const input = document.getElementById('modalVacuglideInput');
    const token = sanitizeDeviceToken(input?.value || '');
    if (!token) {
        setVacuglideStatus('Paste the device token Autoblow shows: plain letters and digits, at most 128 characters.', 'error');
        return;
    }
    safeSet(VACUGLIDE_TOKEN_STORAGE_KEY, token);
    if (input) input.value = token;
    setVacuglideStatus("Finding the VacuGlide, then stopping it and closing both valves...", 'busy');
    setBadgeState('Vacuglide', 'connecting', 'Connecting...');
    try {
        const result = await connectVacuglide(token);
        setVacuglideStatus(result.description ? `Connected (${result.description})` : 'Connected', 'ok');
        setBadgeState('Vacuglide', 'connected', 'VacuGlide');
        paintVacuglidePanel();
        updateEngine();
    } catch (e) {
        setVacuglideStatus(e && e.message ? e.message : 'Could not connect.', 'error');
        setBadgeState('Vacuglide', 'disconnected', 'Error');
        paintVacuglidePanel();
    }
});
document.getElementById('modalVacuglideDisconnectBtn')?.addEventListener('click', () => {
    disconnectVacuglide();
    setVacuglideStatus('Disconnected.', 'idle');
    setBadgeState('Vacuglide', 'disconnected', 'Disconnected');
    paintVacuglidePanel();
    updateEngine();
});
const savedVacuglideToken = safeGet(VACUGLIDE_TOKEN_STORAGE_KEY, '') || '';
const vacuglideTokenInput = document.getElementById('modalVacuglideInput');
if (vacuglideTokenInput && savedVacuglideToken) vacuglideTokenInput.value = savedVacuglideToken;
attachVacuglideToPage({ remote: isRemotePage, win: window, doc: document });
document.getElementById('historyBtn')?.addEventListener('click', () => openModal('History'));
document.getElementById('sessionParamsHeaderBtn')?.addEventListener('click', () => openModal('Params'));
document.getElementById('openParamsBtn')?.addEventListener('click', () => openModal('Params'));
document.getElementById('partnerShareBtn')?.addEventListener('click', () => {
    if (isRemotePage) return;
    if (sharingControl) return;
    if (document.getElementById('playerBody')?.dataset.player === 'on') closePlayerForMode?.(false);
    setupPartnerHost();
    document.getElementById('controlleeBanner')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
document.getElementById('bleQuickHelpBtn')?.addEventListener('click', () => openModal('HrGuide'));
document.getElementById('footerLegalBtn')?.addEventListener('click', () => openModal('Legal'));
document.getElementById('footerChangelogBtn')?.addEventListener('click', () => openModal('Changelog'));

const versionEl = document.getElementById('appVersion');
if (versionEl) versionEl.textContent = `v${APP_VERSION}`;

function appendChangelogText(parent, text) {
    const parts = String(text).split('**');
    parts.forEach((part, index) => {
        if (!part) return;
        if (index % 2 === 1) {
            const strong = document.createElement('strong');
            strong.className = 'text-slate-200';
            strong.textContent = part;
            parent.appendChild(strong);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    });
}

function paintChangelog(markdown) {
    const body = document.getElementById('changelogBody');
    if (!body) return;
    body.replaceChildren();
    for (const section of parseChangelog(markdown)) {
        const heading = document.createElement('h4');
        heading.className = 'text-xs font-bold text-slate-200 uppercase tracking-wider pt-1';
        heading.textContent = section.title;
        body.appendChild(heading);
        let list = null;
        for (const block of section.blocks) {
            if (block.type !== 'item') list = null;
            if (block.type === 'area') {
                const area = document.createElement('div');
                area.className = 'font-semibold text-slate-300 pt-1';
                area.textContent = block.text;
                body.appendChild(area);
            } else if (block.type === 'text') {
                const paragraph = document.createElement('p');
                appendChangelogText(paragraph, block.text);
                body.appendChild(paragraph);
            } else if (block.type === 'item') {
                if (!list) {
                    list = document.createElement('ul');
                    list.className = 'list-disc list-inside space-y-1';
                    body.appendChild(list);
                }
                const item = document.createElement('li');
                appendChangelogText(item, block.text);
                list.appendChild(item);
            }
        }
    }
}

let changelogLoaded = false;
async function loadChangelog() {
    const body = document.getElementById('changelogBody');
    const github = document.getElementById('changelogGithubLink');
    const releases = document.getElementById('changelogReleasesLink');
    if (github) github.href = GITHUB_CHANGELOG_URL;
    if (releases) releases.href = GITHUB_RELEASES_URL;
    if (!body || changelogLoaded) return;
    try {
        const response = await fetch('./CHANGELOG.md', { cache: 'no-cache' });
        if (!response.ok) throw new Error(String(response.status));
        paintChangelog(await response.text());
        changelogLoaded = true;
    } catch {
        body.textContent = 'This copy could not load its changelog. It is on GitHub at the link below.';
    }
}
document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

// BLE Modal Tabs
const bleTabRealBtn = document.getElementById('bleTabRealBtn');
const bleTabSimBtn = document.getElementById('bleTabSimBtn');
const bleRealSection = document.getElementById('bleRealSection');
const bleSimSection = document.getElementById('bleSimSection');

bleTabRealBtn?.addEventListener('click', () => {
    bleTabRealBtn.className = "flex-1 py-1.5 rounded-md bg-purple-600 text-white transition cursor-pointer";
    if (bleTabSimBtn) bleTabSimBtn.className = "flex-1 py-1.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer";
    bleRealSection?.classList.remove('hidden');
    bleSimSection?.classList.add('hidden');
});

bleTabSimBtn?.addEventListener('click', () => {
    bleTabSimBtn.className = "flex-1 py-1.5 rounded-md bg-purple-600 text-white transition cursor-pointer";
    if (bleTabRealBtn) bleTabRealBtn.className = "flex-1 py-1.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer";
    bleSimSection?.classList.remove('hidden');
    bleRealSection?.classList.add('hidden');
});

// Session Setup Sub-Tabs (4 Tabs: duration, guards, audio, backup)
const paramsTabMap = {
    guards: { btn: document.getElementById('paramsTabGuardsBtn'), sec: document.getElementById('paramsGuardsSection') },
    audio: { btn: document.getElementById('paramsTabAudioBtn'), sec: document.getElementById('paramsAudioSection') },
    backup: { btn: document.getElementById('paramsTabBackupBtn'), sec: document.getElementById('paramsBackupSection') },
    keys: { btn: document.getElementById('paramsTabKeysBtn'), sec: document.getElementById('paramsKeysSection') }
};

function setParamsTab(activeKey) {
    Object.keys(paramsTabMap).forEach(key => {
        const item = paramsTabMap[key];
        if (item.btn && item.sec) {
            const isActive = (key === activeKey);
            item.sec.classList.toggle('hidden', !isActive);
            item.btn.className = isActive
            ? "flex-1 py-1.5 rounded-md bg-purple-600 text-white transition cursor-pointer"
            : "flex-1 py-1.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer";
        }
    });
}

paramsTabMap.guards.btn?.addEventListener('click', () => setParamsTab('guards'));
paramsTabMap.audio.btn?.addEventListener('click', () => setParamsTab('audio'));
paramsTabMap.backup.btn?.addEventListener('click', () => setParamsTab('backup'));
paramsTabMap.keys.btn?.addEventListener('click', () => setParamsTab('keys'));

// Duration Mode Switcher
const durFixedBtn = document.getElementById('durFixedBtn');
const durRangeBtn = document.getElementById('durRangeBtn');
const durEndlessBtn = document.getElementById('durEndlessBtn');
const paramFixedContainer = document.getElementById('paramFixedContainer');
const paramRangeContainer = document.getElementById('paramRangeContainer');
const paramEndlessContainer = document.getElementById('paramEndlessContainer');

function setDurationMode(mode) {
    state.durationMode = mode;
    if (durFixedBtn) durFixedBtn.className = mode === 'fixed' ? 'px-2 py-0.5 rounded-md bg-purple-600 text-white transition cursor-pointer' : 'px-2 py-0.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer';
    if (durRangeBtn) durRangeBtn.className = mode === 'range' ? 'px-2 py-0.5 rounded-md bg-purple-600 text-white transition cursor-pointer' : 'px-2 py-0.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer';
    if (durEndlessBtn) durEndlessBtn.className = mode === 'endless' ? 'px-2 py-0.5 rounded-md bg-purple-600 text-white transition cursor-pointer' : 'px-2 py-0.5 rounded-md text-slate-400 hover:text-white transition cursor-pointer';

    paramFixedContainer?.classList.toggle('hidden', mode !== 'fixed');
    paramRangeContainer?.classList.toggle('hidden', mode !== 'range');
    paramEndlessContainer?.classList.toggle('hidden', mode !== 'endless');
    renderModeDetail();
    validateDurationInputs();
    updateTimerDisplay();
}

['paramFixedInput', 'paramMinInput', 'paramMaxInput'].forEach((id) => {
    const input = document.getElementById(id);
    input?.addEventListener('input', () => { validateDurationInputs(); persistSessionLimits(); });
    input?.addEventListener('change', () => { validateDurationInputs(); persistSessionLimits(true); });
});

// setDurationMode is also how the stored mode is restored, so only a real
// click writes the store.
durFixedBtn?.addEventListener('click', () => { setDurationMode('fixed'); persistSessionLimits(true); });
durRangeBtn?.addEventListener('click', () => { setDurationMode('range'); persistSessionLimits(true); });
durEndlessBtn?.addEventListener('click', () => { setDurationMode('endless'); persistSessionLimits(true); });

function effectiveWarmupMinutes() {
    if (advancedSettings.warmupEnabled === false) return 0;
    const minutes = Number(advancedSettings.warmupMinutes);
    return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
}

function paintWarmup() {
    const minutes = Math.max(0, Math.min(10, Number(advancedSettings.warmupMinutes) || 0));
    const enabled = advancedSettings.warmupEnabled !== false && minutes > 0;
    const toggle = document.getElementById('warmupToggle');
    const input = document.getElementById('warmupInput');
    if (toggle) toggle.checked = enabled;
    if (input) {
        if (document.activeElement !== input) input.value = String(minutes);
        input.disabled = !enabled;
        input.classList.toggle('opacity-40', !enabled);
    }
}

function commitWarmup() {
    if (isRemotePage) return;
    paintWarmup();
    persistSettings();
    updateEngine();
    updateWarmupBadge();
}

document.getElementById('warmupToggle')?.addEventListener('change', (e) => {
    if (isRemotePage) return;
    const on = Boolean(e.target.checked);
    advancedSettings.warmupEnabled = on;
    if (on && !(Number(advancedSettings.warmupMinutes) > 0)) advancedSettings.warmupMinutes = 5;
    commitWarmup();
});
document.getElementById('warmupInput')?.addEventListener('change', (e) => {
    if (isRemotePage) return;
    const minutes = Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0));
    advancedSettings.warmupMinutes = minutes;
    advancedSettings.warmupEnabled = minutes > 0;
    commitWarmup();
});

function syncParamsUI() {
    // Restore the persisted session limits into the page. advancedSettings
    // has already been through sanitizeSessionLimits (syncGuardSettings), so
    // these are values the wearer could have typed themselves. All of it is
    // host-only: every one of these numbers describes the WEARER's session,
    // and a remote page shows the host's, so none of them may be supplied
    // out of the partner's own browser.
    if (!isRemotePage) {
        // Seeded here, and only here: a remote page keeps the factory pair
        // until the host's telemetry arrives.
        state.lastGoodHrLimits = { minHr: advancedSettings.minHr, maxHr: advancedSettings.maxHr, dualMaxHr: advancedSettings.dualMaxHr };
        const minInput = document.getElementById('minHr');
        const maxInput = document.getElementById('maxHr');
        const dualMaxInput = document.getElementById('dualMaxHr');
        if (minInput) minInput.value = String(advancedSettings.minHr);
        if (maxInput) maxInput.value = String(advancedSettings.maxHr);
        if (dualMaxInput) dualMaxInput.value = String(advancedSettings.dualMaxHr || 125);
        const fixedInput = document.getElementById('paramFixedInput');
        const rangeMinInput = document.getElementById('paramMinInput');
        const rangeMaxInput = document.getElementById('paramMaxInput');
        if (fixedInput) fixedInput.value = String(advancedSettings.durationFixedMinutes);
        if (rangeMinInput) rangeMinInput.value = String(advancedSettings.durationMinMinutes);
        if (rangeMaxInput) rangeMaxInput.value = String(advancedSettings.durationMaxMinutes);
        // The Target Mode and the Endgame Trigger are the WEARER's: a remote
        // page is told neither over the wire, and the timer sub-label reads
        // state.durationMode, so adopting this device's stored mode would
        // have a partner's screen announce Endless while the host runs a
        // Mystery window. A remote page keeps the built-in Mystery / Climax
        // until the host says otherwise, exactly as it did before these
        // values were stored at all.
        state.endgameType = advancedSettings.endgameType;
        highlightEndgameCard(state.endgameType);
        renderModeDetail();
        highlightModeCard();
        state.durationMode = advancedSettings.durationMode;
    }
    setDurationMode(state.durationMode);
    const stallToggle = document.getElementById('stallGuardToggle');
    const stallSec = document.getElementById('stallGuardSecondsInput');
    const decayToggle = document.getElementById('adaptiveDecayToggle');
    const decayCount = document.getElementById('decayEdgeCountInput');
    const decayBpm = document.getElementById('decayBpmInput');
    const decayFloor = document.getElementById('decayFloorInput');
    if (stallToggle) stallToggle.checked = Boolean(advancedSettings.stallGuard);
    if (stallSec) stallSec.value = clampStallGuardSeconds(advancedSettings.stallGuardSeconds);
    const stallPause = document.getElementById('stallPauseSecondsInput');
    if (stallPause) stallPause.value = clampStallPauseSeconds(advancedSettings.stallPauseSeconds);
    const ceilingSelect = document.getElementById('ceilingBehaviourSelect');
    if (ceilingSelect) ceilingSelect.value = advancedSettings.ceilingBehaviour === 'stop' ? 'stop' : 'crawl';
    const crawlInput = document.getElementById('crawlPercentInput');
    if (crawlInput) crawlInput.value = isRemotePage ? '' : String(clampCrawlPercent(advancedSettings.crawlPercent));
    if (isRemotePage && crawlInput) crawlInput.placeholder = '--';
    const settleInput = document.getElementById('orgasmSettleSecondsInput');
    if (settleInput) settleInput.value = isRemotePage ? '' : String(clampOrgasmSettleSeconds(advancedSettings.orgasmSettleSeconds));
    paintSpeedWindow();
    const holdInput = document.getElementById('edgeHoldPercentInput');
    if (holdInput) holdInput.value = isRemotePage ? '' : clampEdgeHoldPercent(advancedSettings.edgeHoldPercent);
    if (isRemotePage && holdInput) holdInput.placeholder = '--';
    if (!isRemotePage) updateEdgeHoldPreview();
    const trainHold = document.getElementById('trainHoldSecondsInput');
    const trainEdges = document.getElementById('trainEdgesInput');
    // On a remote page these belong to the HOST. Writing this browser's own
    // persisted values would show the partner their own Hold / edges while
    // they pace the wearer's session by them; the HTML defaults would be just
    // as wrong. They stay blank until telemetry carries the host's numbers.
    if (trainHold) trainHold.value = isRemotePage ? '' : clampTrainHoldSeconds(advancedSettings.trainHoldSeconds);
    if (trainEdges) trainEdges.value = isRemotePage ? '' : clampTrainEdges(advancedSettings.trainEdges);
    renderCalibration();
    if (isRemotePage) {
        if (trainHold) trainHold.placeholder = '--';
        if (trainEdges) trainEdges.placeholder = '--';
    }
    if (decayToggle) decayToggle.checked = Boolean(advancedSettings.adaptiveDecay);
    if (decayCount) decayCount.value = advancedSettings.decayEdgeCount || 2;
    if (decayBpm) decayBpm.value = advancedSettings.decayBpm || 2;
    if (decayFloor) decayFloor.value = advancedSettings.decayFloor || 105;

    const staleInput = document.getElementById('hrStaleSecondsInput');
    const autoResumeToggle = document.getElementById('hrAutoResumeToggle');
    if (staleInput) staleInput.value = clampStaleSeconds(advancedSettings.hrStaleSeconds);
    if (autoResumeToggle) autoResumeToggle.checked = advancedSettings.hrAutoResume !== false;
    paintFocusWarningToggle();

    paintWarmup();

    const voiceToggle = document.getElementById('paramVoiceToggle');
    const micToggle = document.getElementById('paramMicToggle');
    if (voiceToggle) voiceToggle.checked = Boolean(advancedSettings.voiceEnabled);
    if (micToggle) micToggle.checked = Boolean(advancedSettings.micEnabled);
    const gateInput = document.getElementById('micGateInput');
    const gateValue = document.getElementById('micGateValue');
    const gate = clampMicGate(advancedSettings.micSensitivityThreshold);
    if (gateInput) gateInput.value = gate;
    if (gateValue) gateValue.textContent = String(gate);
    const boostInput = document.getElementById('micBoostBpmInput');
    const boostValue = document.getElementById('micBoostBpmValue');
    const boostCap = clampMicBoostBpm(advancedSettings.micBoostMaxBpm);
    if (boostInput) boostInput.value = boostCap;
    if (boostValue) boostValue.textContent = String(boostCap);
    populateVoiceSelect();
    renderVoiceCueEditor();
    paintIdlePrompt();
}

function populateVoiceSelect() {
    const select = document.getElementById('paramVoiceSelect');
    if (!select || !window.speechSynthesis) return;
    const voices = listSpeechVoices();
    const current = advancedSettings.voiceURI || '';
    select.innerHTML = '<option value="">Browser default</option>';
    voices.forEach((voice) => {
        const option = document.createElement('option');
        option.value = voice.voiceURI;
        option.textContent = `${voice.name} (${voice.lang})`;
        if (voice.voiceURI === current) option.selected = true;
        select.appendChild(option);
    });
    if (current && !voices.some((voice) => voice.voiceURI === current)) {
        select.value = '';
    } else {
        select.value = current;
    }
}

if (window.speechSynthesis) {
    populateVoiceSelect();
    window.speechSynthesis.addEventListener('voiceschanged', populateVoiceSelect);
}

document.getElementById('paramVoicePreviewBtn')?.addEventListener('click', () => {
    const sample = 'This is the voice EdgeLoop will use.';
    setMindgamePrompt(sample, true);
    if (!document.getElementById('paramVoiceToggle')?.checked) return;
    speakNow(sample, document.getElementById('paramVoiceSelect')?.value || '');
});

function escapeAttr(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderVoiceCueEditor() {
    const root = document.getElementById('voiceCuesList');
    if (!root) return;
    const merged = mergeVoiceCues(advancedSettings.voiceCues);
    let lastGroup = '';
    root.innerHTML = VOICE_CUE_CATALOG.map((cue) => {
        const lines = merged[cue.id] || cue.lines;
        const rows = Math.min(8, Math.max(3, lines.length + 1));
        const group = cue.group || '';
        const heading = group && group !== lastGroup
            ? `<p class="text-[9px] uppercase tracking-wider text-purple-400 font-bold pt-1">${escapeAttr(group)}</p>`
            : '';
        lastGroup = group;
        return `${heading}<div class="space-y-0.5">
            <div class="flex justify-between items-center gap-2">
              <label class="text-[9px] text-slate-400 font-semibold" for="voiceCue-${cue.id}">${escapeAttr(cue.label)} <span class="text-slate-600 font-mono">(${lines.length === 0 ? 'muted' : lines.length})</span></label>
              <button type="button" data-voice-preview="${cue.id}" class="text-[9px] text-purple-300 hover:underline cursor-pointer">Speak</button>
            </div>
            <textarea id="voiceCue-${cue.id}" data-voice-cue="${cue.id}" rows="${rows}" class="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-purple-500 font-mono leading-snug">${escapeAttr(lines.join('\n'))}</textarea>
        </div>`;
    }).join('');
    const interval = document.getElementById('voiceEncourageSecondsInput');
    if (interval) interval.value = clampEncourageSeconds(advancedSettings.voiceEncourageSeconds);
}

// Reads the phrase editor WITHOUT committing it: Speak, Preview and both
// exports only look at what is typed. Only Apply (and Import / Reset, which
// the user confirms) writes these into advancedSettings, so closing the modal
// with the X discards phrase edits like every other control in it.
function readVoiceCuesFromForm() {
    const raw = {};
    document.querySelectorAll('[data-voice-cue]').forEach((el) => {
        raw[el.getAttribute('data-voice-cue')] = el.value;
    });
    const intervalEl = document.getElementById('voiceEncourageSecondsInput');
    return {
        cues: Object.keys(raw).length > 0 ? mergeVoiceCues(raw) : null,
        encourageSeconds: intervalEl ? clampEncourageSeconds(intervalEl.value) : null
    };
}

// The phrases as they stand right now: what is typed in the editor when it is
// on screen, otherwise what is saved.
function currentVoiceCues() {
    const form = readVoiceCuesFromForm();
    return {
        cues: form.cues || mergeVoiceCues(advancedSettings.voiceCues),
        encourageSeconds: form.encourageSeconds ?? clampEncourageSeconds(advancedSettings.voiceEncourageSeconds)
    };
}

document.getElementById('voiceCuesList')?.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('[data-voice-preview]');
    if (!btn) return;
    const { text } = resolveVoiceCue(currentVoiceCues().cues, btn.getAttribute('data-voice-preview'), sessionVoiceVars());
    if (!text) return;
    setMindgamePrompt(text, true);
    if (!document.getElementById('paramVoiceToggle')?.checked) return;
    speakNow(text, document.getElementById('paramVoiceSelect')?.value || '');
});

document.getElementById('voiceCuesResetBtn')?.addEventListener('click', () => {
    if (!confirm('Restore the factory phrases for all cues? Every custom line you wrote is lost.')) return;
    advancedSettings.voiceCues = mergeVoiceCues({});
    advancedSettings.voiceEncourageSeconds = clampEncourageSeconds(advancedSettings.voiceEncourageSeconds);
    renderVoiceCueEditor();
    if (!persistSettings()) alert('The phrases were reset, but the browser refused to save them (storage full or unavailable).');
});

function downloadNamedText(filename, body, mime = 'application/json') {
    const blob = new Blob([body], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

document.getElementById('voiceCuesExportBtn')?.addEventListener('click', () => {
    const live = currentVoiceCues();
    const payload = {
        voiceCues: serializeVoiceCues(live.cues),
        voiceEncourageSeconds: live.encourageSeconds
    };
    downloadNamedText('edgeloop_voice_cues.json', JSON.stringify(payload, null, 2));
});

document.getElementById('voiceCuesImportFile')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
        alert('That file could not be read. Nothing was changed.');
    };
    reader.onload = (evt) => {
        const parsed = parseVoiceCuesText(String(evt.target.result || ''));
        if (parsed.error === 'header') {
            alert(`"${parsed.header}" is not a phrase section EdgeLoop knows, so nothing was imported. Sections are # edge, # encourage, # forceOrgasm, # cameEarly and the other cue names (upper or lower case).`);
            return;
        }
        if (parsed.error === 'preamble') {
            // Filing a title or a note as a phrase would replace a whole
            // bank with it and then speak it at the wearer, so the file is
            // refused and the offending line is named.
            alert(`"${parsed.line}" sits above the first # section, so EdgeLoop cannot tell which cue it belongs to and nothing was imported. Put every phrase under a section header (# edge, # encourage, ...), or start the file with "// " to make that line a comment.`);
            return;
        }
        if (parsed.error || !parsed.cues || Object.keys(parsed.cues).length === 0) {
            alert('That file did not look like an EdgeLoop phrase list. Use Export phrases, a settings backup, or a text file with # edge / # encourage sections.');
            return;
        }
        // Start from what is on screen so phrase edits made before the import
        // are not lost, then let the file win for the cues it carries.
        const live = currentVoiceCues();
        advancedSettings.voiceCues = applyImportedCues(live.cues, parsed.cues);
        const nextEncourage = parsed.encourageSeconds ?? live.encourageSeconds;
        const timerChanged = nextEncourage !== live.encourageSeconds;
        advancedSettings.voiceEncourageSeconds = nextEncourage;
        renderVoiceCueEditor();
        // What was really written, not how many keys the file had: a value
        // that is not a list of lines keeps the bank, so it is neither
        // imported nor muted.
        alert(voiceImportAlert(describeImport(parsed.cues), { saved: persistSettings(), timerChanged }));
    };
    reader.readAsText(file);
    e.target.value = '';
});

document.getElementById('paramVoiceSelect')?.addEventListener('change', (e) => {
    advancedSettings.voiceURI = e.target.value;
});

// Endgame selection inside Session Setup
const paramEndgameCards = document.querySelectorAll('.param-endgame-card');
// Also used to paint the restored Endgame Trigger on boot (syncParamsUI).
function highlightEndgameCard(type) {
    paramEndgameCards.forEach(c => {
        const bold = c.querySelector('.font-bold');
        if (c.getAttribute('data-endgame') === type) {
            c.className = "param-endgame-card h-full text-left p-2 rounded-xl bg-purple-950/20 border border-purple-800 hover:border-purple-600 transition cursor-pointer flex flex-col justify-between";
            if (bold) bold.className = "font-bold text-[11px] text-purple-300";
        } else {
            c.className = "param-endgame-card h-full text-left p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition cursor-pointer flex flex-col justify-between";
            if (bold) bold.className = "font-bold text-[11px] text-slate-200";
        }
    });
}
paramEndgameCards.forEach(card => {
    card.addEventListener('click', () => {
        if (isRemoteViewer) return;
        state.endgameType = card.getAttribute('data-endgame');
        highlightEndgameCard(state.endgameType);
        renderModeDetail();
        persistSessionLimits(true);
        if (isRemoteController) sendControllerCommand({ type: 'ENDGAME', endgame: state.endgameType });
    });
});

// Browsers only grant the microphone (and an unmuted AudioContext) inside a
// user gesture, so a persisted mic setting is never started on load: the
// cockpit shows a "Tap to re-enable microphone" control instead.
const micReenableBtn = document.getElementById('micReenableBtn');
function showMicReenable(visible) {
    micReenableBtn?.classList.toggle('hidden', !visible);
}
micReenableBtn?.addEventListener('click', () => { applyMicSetting(true); });

// Must run from a click handler (see startMicMonitor).
async function applyMicSetting(enabled) {
    advancedSettings.micEnabled = Boolean(enabled);
    const badge = document.getElementById('micActiveBadge');
    showMicReenable(false);
    if (!enabled) {
        stopMicMonitor(state);
        state.isTestingMic = false;
        badge?.classList.add('hidden');
        clearMicBoost(state);
        paintMicMeter(0);
        return;
    }
    try {
        await startMicMonitor(state, { onLost: handleMicLost });
        badge?.classList.remove('hidden');
        paintMicMeter(0);
        startMicMeterLoop();
    } catch (e) {
        advancedSettings.micEnabled = false;
        const toggle = document.getElementById('paramMicToggle');
        if (toggle) toggle.checked = false;
        badge?.classList.add('hidden');
        alert('Microphone permission denied or unavailable in this browser.');
    }
}

// Slider values are a PREVIEW for the meter and only while Session Setup
// is on screen. Dismissing the modal without Apply leaves the dragged
// value in the DOM, and the engine must never see it.
function paramsModalOpen() {
    // closeModal() hides the overlay and leaves the modal body as it was,
    // so the body's own class is not evidence that Setup is on screen.
    if (!overlay || overlay.classList.contains('hidden')) return false;
    return Boolean(modals.Params) && !modals.Params.classList.contains('hidden');
}

function liveMicGate() {
    const fromSlider = paramsModalOpen() ? document.getElementById('micGateInput')?.value : null;
    if (fromSlider !== undefined && fromSlider !== null && fromSlider !== '') {
        return clampMicGate(fromSlider);
    }
    return clampMicGate(advancedSettings.micSensitivityThreshold);
}

function liveMicBoostCap() {
    const fromSlider = paramsModalOpen() ? document.getElementById('micBoostBpmInput')?.value : null;
    if (fromSlider !== undefined && fromSlider !== null && fromSlider !== '') {
        return clampMicBoostBpm(fromSlider);
    }
    return clampMicBoostBpm(advancedSettings.micBoostMaxBpm);
}

function paintMicMeter(level) {
    const bar = document.getElementById('micLevelBar');
    const label = document.getElementById('micLevelLabel');
    const badge = document.getElementById('micActiveBadge');
    const gate = liveMicGate();
    const cap = liveMicBoostCap();
    const value = Number.isFinite(level) ? Math.max(0, Math.min(100, level)) : 0;
    const boost = micBoostFromLevel(value, gate, cap);
    const gated = value >= gate;
    if (bar) {
        bar.style.width = `${value}%`;
        bar.className = `h-full transition-[width] duration-75 ${gated ? 'bg-emerald-400' : 'bg-slate-600'}`;
    }
    if (label) {
        if (!state.micAnalyser) {
            label.textContent = 'Tap Test, then make noise. Toys should stay below the gate.';
            label.className = 'text-[9px] font-mono text-slate-500';
        } else if (boost > 0) {
            label.textContent = `Voice ${value} — +${boost} BPM toward the edge (max ${cap}).`;
            label.className = 'text-[9px] font-mono text-rose-300';
        } else if (gated) {
            label.textContent = `Voice ${value} — above gate ${gate}, extra BPM is 0.`;
            label.className = 'text-[9px] font-mono text-emerald-300';
        } else {
            label.textContent = `Level ${value} — below gate ${gate}. Toys/noise ignored.`;
            label.className = 'text-[9px] font-mono text-slate-400';
        }
    }
    // The meter only paints. state.micBoost is owned by the once-a-second
    // session tick, so a ~60 Hz animation frame can never re-enter the
    // engine or move the toys between heart-rate readings.

    // The badge reports what updateEngine actually added, never this
    // meter's own preview: the meter repaints ~60 times a second and would
    // otherwise claim a push the engine is suppressing.
    const applied = Number.isFinite(state.micApplied) ? state.micApplied : 0;
    if (badge && (advancedSettings.micEnabled || state.isTestingMic) && state.micAnalyser) {
        badge.classList.remove('hidden');
        if (applied > 0) {
            badge.textContent = `MIC +${applied}`;
            badge.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-700 text-rose-300 ml-1';
        } else {
            badge.textContent = 'MIC LISTEN';
            badge.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-300 ml-1';
        }
    } else if (badge) {
        // Test microphone with the toggle off used to leave MIC LISTEN lit
        // on the cockpit for the rest of the session.
        badge.classList.add('hidden');
    }
    renderMicProcessingNote();
}

// Tell the wearer when the browser refused to switch its audio processing
// off: their gate is then calibrated against a signal the browser is
// already flattening, which means something different.
function renderMicProcessingNote() {
    const note = document.getElementById('micProcessingNote');
    if (!note) return;
    const report = state.micProcessing;
    if (!state.micAnalyser || !report || report.clean) {
        note.classList.add('hidden');
        note.textContent = '';
        return;
    }
    note.textContent = report.message;
    note.classList.remove('hidden');
}

// A microphone that goes away mid-session is reported, never swallowed.
function handleMicLost(message) {
    advancedSettings.micEnabled = false;
    const toggle = document.getElementById('paramMicToggle');
    if (toggle) toggle.checked = false;
    document.getElementById('micActiveBadge')?.classList.add('hidden');
    state.isTestingMic = false;
    clearMicBoost(state);
    paintMicMeter(0);
    showMicReenable(true);
    // An advisory: nothing is moving because of this. It must never replace a
    // safety report (a motor that may still be running, a lost pulse) that is
    // already on the banner - it is appended to it instead.
    showAlertBanner(message, { severity: 'advisory', source: 'mic' });
}

function startMicMeterLoop() {
    if (state.micAnimId) cancelAnimationFrame(state.micAnimId);
    const tick = () => {
        paintMicMeter(sampleMicLevel(state));
        state.micAnimId = requestAnimationFrame(tick);
    };
    tick();
}

function updateEdgeHoldPreview() {
    const preview = document.getElementById('edgeHoldPreview');
    if (!preview) return;
    const limits = readHrLimits();
    const typedMax = limits.maxHr;
    // The percentage applies to the WORKING ceiling, which is what the
    // engine, the HOLD TO badge and the guards use. Previewing it against
    // the typed Climax HR promised a mark the session never pulls back at
    // (dual-stim dampening and decay are on by default).
    const max = workingCeiling(limits.minHr, typedMax).maxHr;
    const pct = clampEdgeHoldPercent(document.getElementById('edgeHoldPercentInput')?.value);
    preview.textContent = describeEdgeHoldPreview({
        typedMaxHr: typedMax,
        workingMaxHr: max,
        minHr: limits.minHr,
        holdPercent: pct
    });
}

document.getElementById('edgeHoldPercentInput')?.addEventListener('input', updateEdgeHoldPreview);

document.getElementById('paramMicTestBtn')?.addEventListener('click', async () => {
    try {
        state.isTestingMic = true;
        await startMicMonitor(state, { onLost: handleMicLost });
        document.getElementById('micActiveBadge')?.classList.remove('hidden');
        paintMicMeter(0);
        startMicMeterLoop();
    } catch (e) {
        state.isTestingMic = false;
        paintMicMeter(0);
        alert('Microphone permission denied or unavailable in this browser.');
    }
});

document.getElementById('micGateInput')?.addEventListener('input', (e) => {
    const gate = clampMicGate(e.target.value);
    const disp = document.getElementById('micGateValue');
    if (disp) disp.textContent = String(gate);
    paintMicMeter(sampleMicLevel(state));
});

document.getElementById('micBoostBpmInput')?.addEventListener('input', (e) => {
    const cap = clampMicBoostBpm(e.target.value);
    const disp = document.getElementById('micBoostBpmValue');
    if (disp) disp.textContent = String(cap);
    paintMicMeter(sampleMicLevel(state));
});

// Apply Session Setup
document.getElementById('applyParamsBtn')?.addEventListener('click', async () => {
    advancedSettings.stallGuard = document.getElementById('stallGuardToggle')?.checked ?? true;
    advancedSettings.stallGuardSeconds = clampStallGuardSeconds(document.getElementById('stallGuardSecondsInput')?.value);
    advancedSettings.stallPauseSeconds = clampStallPauseSeconds(document.getElementById('stallPauseSecondsInput')?.value);
    advancedSettings.ceilingBehaviour = document.getElementById('ceilingBehaviourSelect')?.value === 'stop' ? 'stop' : 'crawl';
    advancedSettings.crawlPercent = clampCrawlPercent(document.getElementById('crawlPercentInput')?.value);
    advancedSettings.orgasmSettleSeconds = clampOrgasmSettleSeconds(document.getElementById('orgasmSettleSecondsInput')?.value);
    advancedSettings.edgeHoldPercent = clampEdgeHoldPercent(document.getElementById('edgeHoldPercentInput')?.value);
    advancedSettings.adaptiveDecay = document.getElementById('adaptiveDecayToggle')?.checked ?? true;
    advancedSettings.decayEdgeCount = parseInt(document.getElementById('decayEdgeCountInput')?.value, 10) || 2;
    advancedSettings.decayBpm = parseInt(document.getElementById('decayBpmInput')?.value, 10) || 2;
    advancedSettings.decayFloor = parseInt(document.getElementById('decayFloorInput')?.value, 10) || 105;
    advancedSettings.hrStaleSeconds = clampStaleSeconds(document.getElementById('hrStaleSecondsInput')?.value);
    advancedSettings.hrAutoResume = document.getElementById('hrAutoResumeToggle')?.checked ?? true;
    syncWatchdogSettings();
    const warmupParsed = parseInt(document.getElementById('warmupInput')?.value, 10);
    advancedSettings.warmupMinutes = Number.isFinite(warmupParsed) ? warmupParsed : 5;
    advancedSettings.warmupEnabled = document.getElementById('warmupToggle')?.checked === true && advancedSettings.warmupMinutes > 0;
    advancedSettings.voiceEnabled = document.getElementById('paramVoiceToggle')?.checked ?? false;
    advancedSettings.voiceURI = document.getElementById('paramVoiceSelect')?.value || '';
    const voiceForm = currentVoiceCues();
    advancedSettings.voiceCues = voiceForm.cues;
    advancedSettings.voiceEncourageSeconds = voiceForm.encourageSeconds;
    if (!advancedSettings.voiceEnabled) cancelSpeech();
    const micOn = document.getElementById('paramMicToggle')?.checked ?? false;
    advancedSettings.micSensitivityThreshold = clampMicGate(document.getElementById('micGateInput')?.value);
    advancedSettings.micBoostMaxBpm = clampMicBoostBpm(document.getElementById('micBoostBpmInput')?.value);
    syncGuardSettings();
    const micWasOn = Boolean(state.micAnalyser);
    // Only (re)start the monitor when the setting changed: the button click
    // that submits the form is the user gesture the microphone needs.
    if (micOn !== micWasOn) {
        await applyMicSetting(micOn);
    } else {
        advancedSettings.micEnabled = micOn;
        if (!micOn) showMicReenable(false);
    }
    paintIdlePrompt();

    persistSettings();
    closeModal();
    updateEngine();
    syncTelemetry();
});

// A <label> wrapping a display:none file input is not in the tab order and
// answers no key, so Import could only be reached with a mouse. The labels
// carry role="button" and tabindex="0" in the markup; this opens the picker
// on Enter and Space, which is what a button does.
document.querySelectorAll('[data-file-label]').forEach((label) => {
    label.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault();
        document.getElementById(label.dataset.fileLabel)?.click();
    });
});

// Export & Import Settings. The file shape, every clamp on the way in and
// every sentence the user reads live in backup.js; this side only reads the
// stores, offers the file and routes each restored piece home.
function paintExportNotice(notice) {
    const el = document.getElementById('exportKeyNotice');
    if (!el) return;
    el.textContent = notice.message;
    el.className = `text-[9px] leading-snug ${notice.tone === 'warn' ? 'text-rose-300' : 'text-slate-400'}`;
}

document.getElementById('exportSettingsBtn')?.addEventListener('click', () => {
    // The panel promises the phrase lists, so export what the Audio & Mic tab
    // currently shows (a backup is a copy, so this commits nothing).
    const live = currentVoiceCues();
    const includeKey = document.getElementById('exportIncludeKey')?.checked === true;
    const savedKey = safeGet('handy_connection_key', '') || '';
    const file = buildBackup({
        settings: { ...advancedSettings, voiceCues: live.cues, voiceEncourageSeconds: live.encourageSeconds },
        handyRole: state.handyRole,
        handyMaxCap: state.handyMaxCap,
        handyConnectionKey: savedKey,
        intifaceDevices: safeParse(INTIFACE_STORAGE_KEY, {}),
        tcodeDevices: safeParse(TCODE_STORAGE_KEY, {}),
        ageVerified: safeGet('edgeloop_age_verified') === 'true',
        wizardSeen: safeGet('edgeloop_wizard_seen') === 'true'
    }, { includeKey });
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFilename(file);
    // Painted before the download starts, so "this file CONTAINS your key"
    // is on screen (and announced, the notice is a live region) by the time
    // the save dialog asks where to put it - not after it is already on disk.
    paintExportNotice(describeBackupExport(file, { requestedKey: includeKey, hasSavedKey: savedKey.trim().length > 0 }));
    try {
        a.click();
    } catch (err) {
        // The notice is painted first so the key warning is announced
        // before the file exists; if the download never starts, the claim
        // that it did must not be left on screen.
        paintExportNotice({ tone: 'warn', message: 'The download did not start, so nothing was written. Your browser may be blocking downloads from this page.' });
    } finally {
        URL.revokeObjectURL(url);
    }
});

// Everything an import restores that does not live in advancedSettings. A
// file that carries no key never clears the one saved here: restoring
// settings on a paired machine must not break that pairing. Nothing here
// connects anything - that stays behind the user's own click.
// Returns what the browser refused to save and what the merge had to drop,
// so the import can say so instead of announcing a restore that a reload
// undoes. safeSet reports whether the write landed; a full or blocked store
// is a live condition here, since session history is what fills it.
function applyImportedBackup(result) {
    const unsaved = [];
    if (result.keyPresent) {
        if (!safeSet('handy_connection_key', result.handyConnectionKey)) unsaved.push('key');
        const input = document.getElementById('modalHandyInput');
        if (input) input.value = result.handyConnectionKey;
    }
    if (result.handy.role) {
        // The role buttons own the badge and the button painting, so the
        // restored role is applied the way a tap applies it. The write
        // itself happens inside that handler, so it is verified by reading
        // it back: the role is the setting whose loss is worst of all,
        // because boot writes `primary` over a missing one and hands back a
        // live channel the user did not choose.
        const btnId = { primary: 'handyRolePrimaryBtn', secondary: 'handyRoleSecondaryBtn', off: 'handyRoleOffBtn' }[result.handy.role];
        document.getElementById(btnId)?.click();
        if (safeGet('handy_role', '') !== result.handy.role) unsaved.push('role');
    }
    if (result.handy.maxCap !== null) {
        state.handyMaxCap = result.handy.maxCap;
        if (!safeSet('handy_max_cap', String(result.handy.maxCap))) unsaved.push('cap');
        const slider = document.getElementById('handyCapSlider');
        const capVal = document.getElementById('handyCapVal');
        if (slider) slider.value = String(result.handy.maxCap);
        if (capVal) capVal.textContent = `${result.handy.maxCap}%`;
    }
    let droppedDeviceMaps = 0;
    if (Object.keys(result.devices.intiface).length) {
        const existing = safeParse(INTIFACE_STORAGE_KEY, {});
        droppedDeviceMaps += countDroppedOnMerge(existing, result.devices.intiface);
        if (!safeSet(INTIFACE_STORAGE_KEY, mergeDeviceMaps(existing, result.devices.intiface))) unsaved.push('intiface');
    }
    if (Object.keys(result.devices.tcode).length) {
        const existing = safeParse(TCODE_STORAGE_KEY, {});
        droppedDeviceMaps += countDroppedOnMerge(existing, result.devices.tcode);
        if (!safeSet(TCODE_STORAGE_KEY, mergeDeviceMaps(existing, result.devices.tcode))) unsaved.push('tcode');
    }
    // Only ever set: a file that never passed the age gate must not put the
    // overlay back in front of someone who did.
    let flagsRefused = false;
    if (result.flags.ageVerified && !safeSet('edgeloop_age_verified', 'true')) flagsRefused = true;
    if (result.flags.wizardSeen && !safeSet('edgeloop_wizard_seen', 'true')) flagsRefused = true;
    if (flagsRefused) unsaved.push('flags');
    return { unsaved, droppedDeviceMaps };
}

// How many of the file's Session Setup values are still what the file said
// once the app's own clamps have run. A pair like minHr 5 / maxHr 9999 is
// refused by sanitizeSessionLimits and comes back at the factory numbers,
// and "2 values imported" over two defaults is a count of nothing.
// Key order is not a difference: a backup re-serialised by any tool (jq -S,
// json.dump(sort_keys=True)) has the same values in another order, and
// reporting that as "outside what this app accepts" would be nonsense.
function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') {
        return Object.keys(value).sort().reduce((out, key) => { out[key] = canonical(value[key]); return out; }, {});
    }
    return value;
}
const sameValue = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

function countStoredSettings(fileSettings) {
    let kept = 0;
    for (const [name, value] of Object.entries(fileSettings)) {
        if (name === 'voiceCues') {
            // mergeVoiceCues fills in every bank the file did not mention,
            // so only the banks the file DID carry can be compared. A
            // voiceCues that is not an object at all carries no bank and
            // restored nothing; `[].every()` is true, so it has to be
            // rejected before the comparison, not by it.
            if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
            const banks = Object.keys(value);
            // `[].every()` is true, so an empty cue object would count as a
            // restored value while restoring nothing.
            if (!banks.length) continue;
            const live = advancedSettings.voiceCues || {};
            if (banks.every((bank) => sameValue(live[bank], value[bank]))) kept += 1;
            continue;
        }
        if (sameValue(advancedSettings[name], value)) kept += 1;
    }
    return kept;
}

document.getElementById('importConfigFile')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // A restore reaches the motors: it writes the Handy speed cap, sets the
    // channel role, rewrites the stroke envelope and ticks the engine on the
    // same pass. Picking the file is the commit - there is no preview and no
    // undo - so it is not something to do to a session in progress. Measured
    // before this guard: importing a legitimate backup at 120 BPM took both
    // channels from 48% to 100% between one tick and the next.
    if (state.sessionStatus !== 'IDLE') {
        alert('Stop the session first. Restoring a backup changes the Handy speed cap, the channel roles and the stroke range, and those reach the toys the moment the file is read - not something to do mid-session.');
        e.target.value = '';
        return;
    }
    const reader = new FileReader();
    // A file that vanishes or loses its permission between the pick and the
    // read fires `error`, not `load`. Without this the button does nothing
    // at all, which reads as "the app ignored me".
    reader.onerror = () => alert('That file could not be read. Nothing was changed.');
    reader.onload = (evt) => {
        let parsed;
        try {
            parsed = JSON.parse(evt.target.result);
        } catch {
            // Picking the wrong file is the common mistake, so name that
            // case instead of reporting it as a bad backup.
            alert('That file is not JSON, so it is not an EdgeLoop backup. Pick the .json the Backup tab writes with Export.');
            return;
        }
        try {
            const result = readBackup(parsed);
            // describeBackupImport says which way the file is wrong.
            if (!result.ok) { alert(describeBackupImport(result)); return; }
            const existingKey = safeGet('handy_connection_key', '') || '';
            const hadExistingKey = Boolean(existingKey);
            const keyReplaced = result.keyPresent && hadExistingKey && existingKey !== result.handyConnectionKey;
            // An older build merged every unknown top-level field into the
            // settings store, so a connection key could be sitting in there
            // and ride along in every future export. Clear those names out
            // before merging, and never let the file add one back.
            pruneReservedKeys(advancedSettings);
            // What the store held before the merge, so the message can say
            // whether anything actually changed rather than inferring it
            // from how many values came through untouched.
            const settingsBefore = JSON.stringify(advancedSettings);
            Object.assign(advancedSettings, result.settings);
            syncHwEnvelopeInputs();
            syncWatchdogSettings();
            syncGuardSettings();
            // Counted after the clamps, before the write, so the number the
            // user reads is the number that is actually in the store.
            // One comparison: what the file ASKED for against what the
            // store ended up with. A value the app corrected does not match
            // and is reported as corrected, with no second list to keep in
            // step with this one.
            const settingsStored = countStoredSettings(result.requested);
            // Refusals are reported by part name (see RESTORE_PARTS), so the
            // message cannot name a part as lost and as restored at once.
            const unsaved = persistSettings() ? [] : ['settings'];
            syncParamsUI();
            // Before the engine tick, so a restored Handy speed cap reaches
            // the device on the same pass as the settings it came with.
            const applied = applyImportedBackup(result);
            // Repaints the learning line and ticks the engine, so the panel
            // agrees with the offset the engine has just been handed.
            renderLearningStatus();
            alert(describeBackupImport(result, {
                hadExistingKey,
                keyReplaced,
                settingsStored,
                settingsChanged: JSON.stringify(advancedSettings) !== settingsBefore,
                // The numbers themselves, so "the Handy speed cap" does not
                // leave the reader opening the Handy panel to find out what
                // it now is.
                handyCap: result.handy.maxCap,
                handyRole: result.handy.role,
                droppedDeviceMaps: applied.droppedDeviceMaps,
                unsaved: [...unsaved, ...applied.unsaved]
            }));
        } catch (err) {
            alert(`This backup could not be applied: ${err && err.message ? err.message : 'unknown error'}.`);
        }
    };
    reader.readAsText(file);
    // A file input fires no change event for the same file twice: clear it
    // so importing the same backup again (to revert edits) works.
    e.target.value = '';
});

// BLE modal "Status:" line. tone: 'idle' | 'busy' | 'ok' | 'error'
function setBleStatus(text, tone = 'idle') {
    const el = document.getElementById('modalBleMsg');
    if (!el) return;
    el.textContent = `Status: ${text}`;
    const toneClass = tone === 'ok' ? 'text-emerald-400'
        : tone === 'error' ? 'text-rose-400'
        : tone === 'busy' ? 'text-amber-300'
        : 'text-slate-500';
    el.className = `text-xs leading-snug ${toneClass}`;
}

function bleBatteryLabel() {
    return state.bleBattery !== null && state.bleBattery !== undefined ? `🔋 ${state.bleBattery}%` : null;
}

function bleBadgeName() {
    return state.hrDeviceName ? state.hrDeviceName.split(' ')[0] : 'HR Monitor';
}

function paintBleLinuxFlag() {
    const box = document.getElementById('bleLinuxFlag');
    if (!box) return;
    const show = linuxDesktop(navigator.userAgent) && !navigator.bluetooth;
    box.classList.toggle('hidden', !show);
}

function copyChromeFlag(button) {
    const input = document.getElementById('bleLinuxFlagUrl');
    const text = input && input.value ? input.value : CHROME_BLUETOOTH_FLAG;
    if (input) {
        input.focus();
        input.select();
    }
    const showCopied = () => {
        if (!button) return;
        const previous = button.textContent;
        button.textContent = 'Copied';
        setTimeout(() => { button.textContent = previous; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(showCopied).catch(showCopied);
        return;
    }
    showCopied();
}

// Tell the user why Web Bluetooth is missing instead of a silent failure.
function warnBluetoothUnsupported() {
    paintBleLinuxFlag();
    if (navigator.bluetooth) return false;
    setBleStatus(describeBluetoothSupport(navigator.userAgent), 'error');
    // The modal status line explains it; the card keeps the source in use.
    if (!state.simEngaged) setBadgeState('Ble', 'disconnected', 'Unsupported');
    return true;
}

// BLE Hardware Scanning
document.getElementById('bleLinuxFlagUrl')?.addEventListener('click', (event) => event.currentTarget.select());
document.getElementById('bleLinuxFlagCopy')?.addEventListener('click', (event) => copyChromeFlag(event.currentTarget));
document.getElementById('guideLinuxFlagBtn')?.addEventListener('click', (event) => copyChromeFlag(event.currentTarget));
paintBleLinuxFlag();

document.getElementById('modalBleScanBtn')?.addEventListener('click', async () => {
    if (warnBluetoothUnsupported()) return;
    try {
        setBadgeState('Ble', 'connecting', 'Scanning...');
        setBleStatus('Connecting. If the browser asks, pick the sensor that is advertising the Heart Rate service.', 'busy');
        const dev = await connectBleHeartRate({
            onHrMeasurement: (bpm, info) => {
                recordHrReading(bpm, info ? info.sensorContact : null);
            },
            onBatteryLevel: (bat) => {
                state.bleBattery = bat;
                const batEl = document.getElementById('modalBleBatteryDisplay');
                if (batEl) {
                    batEl.textContent = `Battery: ${bat}%`;
                    batEl.classList.remove('hidden');
                }
                if (isBleConnected()) setBadgeState('Ble', 'connected', bleBadgeName(), bleBatteryLabel());
            },
            onReconnecting: (attempt, maxAttempts) => {
                setBadgeState('Ble', 'connecting', `Reconnecting ${attempt}/${maxAttempts}...`);
                setBleStatus(`Link dropped, reconnecting (attempt ${attempt} of ${maxAttempts})...`, 'busy');
            },
            onReconnected: () => {
                setBadgeState('Ble', 'connected', bleBadgeName(), bleBatteryLabel());
                setBleStatus(`Reconnected to ${state.hrDeviceName || 'the sensor'}.`, 'ok');
            },
            onDisconnected: ({ intentional, attempts }) => {
                const name = state.hrDeviceName || 'Heart-rate monitor';
                state.bleBattery = null;
                setBadgeState('Ble', 'disconnected', intentional ? 'Disconnected' : 'Lost');
                const gattHint = 'Turn the sensor off and on, or forget it in the computer\'s Bluetooth list and pair it again. A reboot is not required.';
                setBleStatus(intentional ? 'Disconnected.' : `${name} dropped and did not answer ${attempts} reconnect attempts. ${gattHint}`, intentional ? 'idle' : 'error');
                document.getElementById('modalBleDisconnectBtn')?.classList.add('hidden');
                document.getElementById('modalBleBatteryDisplay')?.classList.add('hidden');
                const devName = document.getElementById('modalBleDeviceName');
                if (devName) devName.textContent = 'No device paired';
                document.getElementById('hrContactHint')?.classList.add('hidden');
                state.hrNoContact = false;
                if (!state.simEngaged) {
                    document.getElementById('hrWarningTag')?.classList.remove('hidden');
                    state.hrReadingSeen = false;
                    paintLiveHr();
                }
                const sessionLive = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
                if (intentional) {
                    if (sessionLive) triggerDisconnectAlert(`${name} (heart-rate monitor) was disconnected. Motors paused for safety.`, 'hr-link');
                } else {
                    const silentMs = Math.max(0, Date.now() - (hrWatchdog.lastValidAt || Date.now()));
                    triggerDisconnectAlert(`${name} (heart-rate monitor) dropped and did not answer ${attempts} reconnect attempts; no reading for ${Math.round(silentMs / 1000)} s. Motors paused for safety. Turn the sensor off and on, or forget it in the computer's Bluetooth list and pair it again. A reboot is not required.`, 'hr-link');
                    // A drop is a signal loss too: once the sensor is paired
                    // again and readings return, the session may auto-resume.
                    if (sessionLive && state.sessionStatus === 'PAUSED') {
                        state.hrSignalPaused = true;
                        state.hrSignalState = 'stale';
                        state.hrSignalSilentMs = silentMs;
                        renderHrSignal({ status: 'stale', noContact: false, sinceValidMs: silentMs });
                    }
                }
                syncTelemetry();
            }
        });

        state.hrDeviceName = dev.name || 'Bluetooth HR Monitor';
        const devName = document.getElementById('modalBleDeviceName');
        if (devName) devName.textContent = state.hrDeviceName;
        document.getElementById('modalBleDisconnectBtn')?.classList.remove('hidden');
        setBadgeState('Ble', 'connected', bleBadgeName(), bleBatteryLabel());
        setBleStatus(`Connected to ${state.hrDeviceName}.`, 'ok');
        document.getElementById('hrWarningTag')?.classList.add('hidden');
        document.getElementById('simActiveTag')?.classList.add('hidden');
        state.simEngaged = false;
        state.hrReadingSeen = false;
        paintLiveHr();
        // Fresh grace window: the first packet may take a few seconds.
        hrWatchdog.reset(Date.now());
        state.hrNoContact = false;
        document.getElementById('hrContactHint')?.classList.add('hidden');
        closeModal();
        checkReadiness();
        syncTelemetry();
    } catch (e) {
        const described = describeBleError(e);
        setBleStatus(described.message, described.kind === 'cancelled' ? 'idle' : 'error');
        if (isBleConnected()) {
            // The chooser was closed before anything changed: the previous
            // sensor is still linked and keeps its badge.
            setBadgeState('Ble', 'connected', bleBadgeName(), bleBatteryLabel());
        } else {
            // A re-scan drops the previous link before subscribing to the new
            // sensor, so a failure here leaves no pulse source at all, unless
            // the simulator is engaged and keeps driving the session.
            if (state.simEngaged) setBadgeState('Ble', 'connected', 'Simulator', null);
            else setBadgeState('Ble', 'disconnected', described.kind === 'cancelled' ? 'Disconnected' : 'Failed');
            document.getElementById('modalBleDisconnectBtn')?.classList.add('hidden');
            document.getElementById('modalBleBatteryDisplay')?.classList.add('hidden');
            const devName = document.getElementById('modalBleDeviceName');
            if (devName) devName.textContent = 'No device paired';
            if (!state.simEngaged) {
                document.getElementById('hrWarningTag')?.classList.remove('hidden');
                state.hrReadingSeen = false;
                paintLiveHr();
                if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
                    triggerDisconnectAlert(`${state.hrDeviceName || 'Heart-rate monitor'} was released for a new pairing that failed (${described.message}). Motors paused for safety.`, 'hr-link');
                }
            }
            checkReadiness();
            syncTelemetry();
        }
    }
});
document.getElementById('modalBleDisconnectBtn')?.addEventListener('click', () => disconnectBle());

// Manual Simulation
const modalSimSlider = document.getElementById('modalSimHrSlider');
const modalSimVal = document.getElementById('modalSimHrVal');
modalSimSlider?.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    if (modalSimVal) modalSimVal.textContent = `${val} BPM`;
    if (state.simEngaged) recordHrReading(val, true);
});

document.getElementById('modalEngageSimBtn')?.addEventListener('click', () => {
    // A real sensor still linked would fight the slider: drop it quietly.
    disconnectBle({ silent: true });
    state.simEngaged = true;
    state.hrDeviceName = 'Simulator';
    hrWatchdog.reset(Date.now());
    renderHrSignal(null);
    // A session the watchdog paused stays paused: the slider's first sample
    // is not a returning pulse, the user presses RESUME when ready.
    if (state.hrSignalPaused) holdAfterSignalReturn();
    recordHrReading(parseInt(modalSimSlider?.value || 70, 10), true);
    document.getElementById('simActiveTag')?.classList.remove('hidden');
    document.getElementById('hrWarningTag')?.classList.add('hidden');
    document.getElementById('modalBleDisconnectBtn')?.classList.add('hidden');
    setBadgeState('Ble', 'connected', 'Simulator', null);
    closeModal();
    checkReadiness();
    updateEngine();
    syncTelemetry();
});

// The Handy Connection
const handyInput = document.getElementById('modalHandyInput');
if (handyInput) handyInput.value = safeGet('handy_connection_key', '') || '';
let handyConnectedLabel = 'The Handy';
let handyDevice = null;

function handyBadgeName() {
    return handyDevice && handyDevice.label ? handyDevice.label : 'The Handy';
}

// Modal "Status:" line. tone: 'idle' | 'busy' | 'ok' | 'error'
function setHandyStatus(text, tone = 'idle') {
    const el = document.getElementById('modalHandyMsg');
    if (!el) return;
    el.textContent = `Status: ${text}`;
    const toneClass = tone === 'ok' ? 'text-emerald-400'
        : tone === 'error' ? 'text-rose-400'
        : tone === 'busy' ? 'text-amber-300'
        : 'text-slate-500';
    el.className = `text-xs ${toneClass}`;
}

setHandyHandlers({
    isSessionActive: () => state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN',
    onError: (message) => {
        if (!handyConnected) return;
        if (message) {
            const short = message.length > 70 ? `${message.slice(0, 67)}...` : message;
            setHandyStatus(`API error: ${short}`, 'error');
            setBadgeState('Handy', 'warning', 'API Error', null);
        } else {
            setHandyStatus(handyConnectedLabel, 'ok');
            setBadgeState('Handy', 'connected', handyBadgeName(), null);
        }
    },
    onOffline: (reason) => {
        setHandyStatus('Offline', 'error');
        setBadgeState('Handy', 'disconnected', 'Offline');
        document.getElementById('modalHandyDisconnectBtn')?.classList.add('hidden');
        // Pauses the session and issues a stop to every other toy.
        triggerDisconnectAlert(reason || 'The Handy went offline. Motors paused for safety.', 'handy');
    },
    // Something the device told us that is worth reading and is not a fault.
    onNotice: (message) => {
        if (!handyConnected || !message) return;
        setHandyStatus(message, 'busy');
    },
    // Not gated on handyConnected: the Disconnect and offline paths drop the
    // link before their stop resolves, and an unconfirmed stop there is the
    // one thing the user must hear about.
    onStopUnconfirmed: (message) => {
        setHandyStatus(message, 'error');
        setBadgeState('Handy', handyConnected ? 'warning' : 'disconnected', 'Stop unconfirmed', null);
        triggerDisconnectAlert(`The Handy did not confirm a stop and may still be moving: check the device. (${message})`, 'handy-stop');
    }
});

// One connect at a time; a second click while a key is being verified is ignored.
let handyConnectInFlight = false;

document.getElementById('modalHandyConnectBtn')?.addEventListener('click', async () => {
    const key = handyInput?.value.trim() || '';
    if (!key) {
        setHandyStatus('Enter your Handy Connection Key first.', 'error');
        return;
    }
    if (handyConnectInFlight) return;
    handyConnectInFlight = true;
    safeSet('handy_connection_key', key);
    // A live link is only replaced once the new key has been verified and
    // the connected device has confirmed a stop (see connectHandy); until
    // then it keeps driving, and stopping, the toy.
    const wasConnected = handyConnected;
    setHandyStatus(wasConnected ? 'Verifying the key, then stopping the connected Handy...' : 'Connecting...', 'busy');
    setBadgeState('Handy', 'connecting', wasConnected ? 'Reconnecting...' : 'Connecting...');

    try {
        const result = await connectHandy(key);
        handyDevice = result.profile || null;
        handyConnectedLabel = result.description ? `Connected (${result.description})` : 'Connected';
        setHandyStatus(handyDevice ? `${handyConnectedLabel} — ${handyDevice.label}` : handyConnectedLabel, 'ok');
        setBadgeState('Handy', 'connected', handyBadgeName(), null);
        document.getElementById('modalHandyDisconnectBtn')?.classList.remove('hidden');
        closeModal();
        syncTelemetry();
    } catch (e) {
        const message = e && e.message ? e.message : 'Connection failed';
        if (handyConnected) {
            // The new key was refused or the live device would not stop: the
            // previous link is untouched and still owns the toy.
            setHandyStatus(`${message} The current connection is unchanged.`, 'error');
            setBadgeState('Handy', 'connected', 'The Handy', null);
        } else {
            setHandyStatus(message, 'error');
            setBadgeState('Handy', 'disconnected', 'Offline');
            if (wasConnected) triggerDisconnectAlert('The Handy connection was lost while reconnecting. Motors paused for safety.', 'handy');
        }
    } finally {
        handyConnectInFlight = false;
    }
});

document.getElementById('modalHandyDisconnectBtn')?.addEventListener('click', async () => {
    // The link drops at once; the verified stop it sends is awaited so the
    // modal can say whether the device confirmed it.
    const stopped = disconnectHandy();
    handyDevice = null;
    setHandyStatus('Stopping the device...', 'busy');
    setBadgeState('Handy', 'disconnected', 'Stopping...');
    document.getElementById('modalHandyDisconnectBtn')?.classList.add('hidden');
    triggerDisconnectAlert("The Handy disconnected.", 'handy');
    const ok = await stopped.catch(() => false);
    // Reconnected meanwhile: the new link owns the modal and the badge.
    if (handyConnected) return;
    if (ok) {
        setHandyStatus('Offline', 'idle');
        setBadgeState('Handy', 'disconnected', 'Disconnected');
    } else {
        setHandyStatus('Disconnected, but the stop was not confirmed: check that The Handy is not moving.', 'error');
        setBadgeState('Handy', 'disconnected', 'Stop unconfirmed');
    }
});

// Best effort: a keepalive stop to The Handy when the page goes away or is
// frozen. The motor is driven through the cloud and cannot notice that the
// app is gone, so this is the only stop it would ever get.
window.addEventListener('pagehide', () => { stopHandyOnUnload(); handyHsp?.stopOnUnload(); });
document.addEventListener('freeze', () => { stopHandyOnUnload(); handyHsp?.stopOnUnload(); });

// Intiface Central WebSocket. The driver reports its state through
// onStatus; the modal label, the summary badge and the buttons follow it.
const intifaceStatusColors = {
    offline: 'text-rose-400',
    connecting: 'text-amber-400',
    handshake: 'text-amber-400',
    connected: 'text-emerald-400',
    error: 'text-rose-400'
};

function renderIntifaceStatus(status) {
    const label = document.getElementById('modalIntifaceStatusText');
    if (label) {
        label.textContent = status.text;
        label.className = `text-[10px] font-mono text-right max-w-[60%] break-words ${intifaceStatusColors[status.state] || 'text-slate-400'}`;
    }
    const connectBtn = document.getElementById('modalIntifaceConnectBtn');
    const disconnectBtn = document.getElementById('modalIntifaceDisconnectBtn');
    const rescanBtn = document.getElementById('modalIntifaceRescanBtn');
    const busy = status.state === 'connecting' || status.state === 'handshake';
    const connected = status.state === 'connected';
    if (connectBtn) {
        connectBtn.disabled = busy;
        connectBtn.classList.toggle('opacity-50', busy);
        connectBtn.classList.toggle('cursor-not-allowed', busy);
        connectBtn.classList.toggle('hidden', connected);
        connectBtn.textContent = busy ? 'Connecting...' : 'Connect';
    }
    disconnectBtn?.classList.toggle('hidden', !(connected || busy));
    rescanBtn?.classList.toggle('hidden', !connected);
    renderIntifaceSummaryBadge();
}

(function restoreIntifaceUrl() {
    const input = document.getElementById('modalIntifaceUrl');
    if (!input) return;
    const saved = safeGet(INTIFACE_URL_KEY);
    if (!saved) return;
    const described = describeIntifaceTarget(saved);
    if (described.ok) input.value = described.url;
})();

document.getElementById('modalIntifaceConnectBtn')?.addEventListener('click', () => {
    const input = document.getElementById('modalIntifaceUrl');
    const raw = input?.value.trim() || DEFAULT_INTIFACE_URL;
    const described = describeIntifaceTarget(raw);
    if (described.ok) {
        if (input) input.value = described.url;
        safeSet(INTIFACE_URL_KEY, described.url);
    }
    connectIntifaceServer(raw, {
        onStatus: renderIntifaceStatus,
        onDevicesChanged: () => {
            renderIntifaceDevices();
            syncTelemetry();
        },
        onError: () => {
            // The status label already carries the text; a failed connect
            // attempt must not pause a session running on other hardware.
        },
        onClose: ({ wasConnected, assignedDevices, intentional }) => {
            renderIntifaceDevices();
            syncTelemetry();
            if (!wasConnected || assignedDevices === 0) return;
            const toys = `${assignedDevices} assigned toy${assignedDevices === 1 ? '' : 's'}`;
            triggerDisconnectAlert(intentional
                ? `Intiface Central disconnected with ${toys} in use. Motors paused for safety.`
                : `Intiface Central connection lost: ${toys} unreachable. Motors paused for safety.`, 'intiface');
        }
    });
});
document.getElementById('modalIntifaceDisconnectBtn')?.addEventListener('click', () => disconnectIntiface());
document.getElementById('modalIntifaceRescanBtn')?.addEventListener('click', () => {
    rescanIntiface();
    renderIntifaceDevices();
});
document.getElementById('modalIntifaceSaveBtn')?.addEventListener('click', () => {
    const btn = document.getElementById('modalIntifaceSaveBtn');
    const saved = saveIntifaceConfig();
    if (btn) {
        btn.textContent = saved ? 'Saved' : 'Could not save (storage full or blocked)';
        setTimeout(() => { btn.textContent = 'Save & Apply Configuration'; }, 1500);
    }
    renderIntifaceSummaryBadge();
    syncTelemetry();
    if (saved) setTimeout(closeModal, 600);
});

// Best effort: stop every Intiface toy when the page goes away.
window.addEventListener('pagehide', () => { stopAllIntiface(); });

window.setDeviceRole = (devIdx, axisIdx, role) => {
    setAxisRole(devIdx, axisIdx, role, { envelope: { min: advancedSettings.handyHwMin, max: advancedSettings.handyHwMax } });
    renderIntifaceDevices();
    syncTelemetry();
};

window.setDeviceCap = (devIdx, axisIdx, val) => {
    setAxisMaxCap(devIdx, axisIdx, parseInt(val, 10));
    const el = document.getElementById(`capVal_${devIdx}_${axisIdx}`);
    if (el) el.textContent = `${val}%`;
    syncTelemetry();
};

window.setDeviceInvert = (devIdx, axisIdx, checked) => {
    setAxisInvert(devIdx, axisIdx, Boolean(checked));
};

window.setDeviceVibeMode = (devIdx, axisIdx, mode) => {
    setAxisVibeMode(devIdx, axisIdx, { mode });
    renderIntifaceDevices();
};

window.setDevicePulsePeriod = (devIdx, axisIdx, val) => {
    setAxisVibeMode(devIdx, axisIdx, { periodMs: parseInt(val, 10) });
};

window.setDeviceReverseOnEdge = (devIdx, checked) => {
    setDeviceRotation(devIdx, { reverseOnEdge: Boolean(checked) });
};

window.setDeviceAlternate = (devIdx, val) => {
    setDeviceRotation(devIdx, { alternateSeconds: parseInt(val, 10) || 0 });
};

window.testAxis = (devIdx, axisIdx) => testSingleAxis(devIdx, axisIdx);

function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderIntifaceDevices() {
    const list = document.getElementById('modalIntifaceList');
    if (!list) return;
    if (intifaceDevices.size === 0) {
        let hint = 'Connect to Intiface server to detect your toys.';
        if (isIntifaceConnected()) {
            hint = isIntifaceScanning()
                ? 'Scanning... Power on your toys.'
                : 'No toys found. Power them on and tap Re-Scan Toys.';
        }
        list.innerHTML = `<div class="p-3 bg-slate-950 rounded-xl border border-slate-800 text-slate-500 text-xs italic text-center">${hint}</div>`;
        renderIntifaceSummaryBadge();
        return;
    }
    list.innerHTML = '';
    intifaceDevices.forEach((dev, devIdx) => {
        const item = document.createElement('div');
        item.className = 'p-2.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs';
        const batText = dev.hasBattery ? (dev.battery !== null ? `🔋 ${dev.battery}%` : '🔋 Reading...') : '🔋 N/A';

        let axisRows = '';
        dev.axes.forEach((axis, aIdx) => {
            const label = axis.descriptor ? `${escapeHtml(axis.type)} - ${escapeHtml(axis.descriptor)}` : escapeHtml(axis.type);
            const failing = axis.failing
                ? `<span class="text-[9px] font-bold text-rose-400 bg-rose-950/60 border border-rose-800 px-1 rounded" title="Intiface rejected the last 3 commands to this axis">Not responding</span>`
                : '';
            const twinNote = axis.twin
                ? `<p class="text-[9px] text-slate-500 leading-snug">${axis.kind === 'linear'
                    ? 'Same motor as Oscillate. This one strokes inside your travel range. STOP holds where it is. The first stroke after connecting runs to its end, up to about 2 seconds.'
                    : 'Same motor as Position. Oscillate uses the whole rail, so it only turns on when the travel range is 0-100%.'}</p>`
                : '';
            const invertRow = axis.kind === 'linear' ? `
            <label class="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-slate-800/60 cursor-pointer">
            <span>Invert direction (sleeve mounted upside down)</span>
            <input type="checkbox" ${axis.invert ? 'checked' : ''} onchange="setDeviceInvert(${devIdx}, ${aIdx}, this.checked)" class="accent-amber-500 cursor-pointer">
            </label>` : '';
            axisRows += `
            <div class="bg-slate-900 p-2 rounded-lg border ${axis.failing ? 'border-rose-800' : 'border-slate-800'} space-y-1.5 text-[10px]">
            <div class="flex justify-between items-center gap-1">
            <span class="font-bold text-slate-300 truncate">Axis ${axis.index} (${label})</span>
            <span class="flex items-center gap-1 shrink-0">${failing}
            <button onclick="testAxis(${devIdx}, ${aIdx})" class="bg-slate-800 hover:bg-slate-700 px-1.5 py-0.5 rounded text-[9px] cursor-pointer">Test</button></span>
            </div>
            ${twinNote}
            <div class="flex gap-1">
            <button onclick="setDeviceRole(${devIdx}, ${aIdx}, 'primary')" class="flex-1 py-1 rounded ${axis.role === 'primary' ? 'bg-rose-600 text-white font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">Primary</button>
            <button onclick="setDeviceRole(${devIdx}, ${aIdx}, 'secondary')" class="flex-1 py-1 rounded ${axis.role === 'secondary' ? 'bg-purple-600 text-white font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">Secondary</button>
            <button onclick="setDeviceRole(${devIdx}, ${aIdx}, 'off')" class="flex-1 py-1 rounded ${axis.role === 'off' ? 'bg-slate-700 text-amber-300 font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">OFF</button>
            </div>
            <div class="space-y-0.5 pt-1 border-t border-slate-800/60">
            <div class="flex justify-between text-[9px] text-slate-400">
            <span>Max Power Cap:</span>
            <span id="capVal_${devIdx}_${aIdx}" class="font-bold font-mono text-amber-400">${axis.maxCap ?? 100}%</span>
            </div>
            <input type="range" min="10" max="100" step="5" value="${axis.maxCap ?? 100}" oninput="setDeviceCap(${devIdx}, ${aIdx}, this.value)" class="w-full accent-amber-500 h-1 bg-slate-800 rounded cursor-pointer">
            </div>
            ${axis.kind === 'scalar' && axis.type === 'Vibrate' ? (() => {
                const pulsed = axis.vibeMode === 'pulsed';
                const periods = PULSE_PERIODS_MS.map((ms) => `<option value="${ms}" ${axis.pulsePeriodMs === ms ? 'selected' : ''}>${(ms / 1000).toFixed(1)} s</option>`).join('');
                return `
            <div class="space-y-1 pt-1 border-t border-slate-800/60">
            <div class="flex items-center gap-1 text-[9px] text-slate-400">
            <span class="mr-1">Vibration:</span>
            <button onclick="setDeviceVibeMode(${devIdx}, ${aIdx}, 'constant')" class="flex-1 py-0.5 rounded ${!pulsed ? 'bg-slate-700 text-amber-300 font-bold' : 'bg-slate-800 text-slate-400'} cursor-pointer">Constant</button>
            <button onclick="setDeviceVibeMode(${devIdx}, ${aIdx}, 'pulsed')" class="flex-1 py-0.5 rounded ${pulsed ? 'bg-slate-700 text-amber-300 font-bold' : 'bg-slate-800 text-slate-400'} cursor-pointer">Pulsed</button>
            <select aria-label="Pulse period" onchange="setDevicePulsePeriod(${devIdx}, ${aIdx}, this.value)" ${pulsed ? '' : 'disabled'} class="bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[9px] text-slate-200 ${pulsed ? 'cursor-pointer' : 'opacity-40'}">${periods}</select>
            </div>
            ${pulsed ? '<p class="text-[9px] text-slate-500 leading-snug">Ramps up and down a few times, then rests for a beat. The lengths change. Shorter spacing rests more often. The intensity sets the peak, and it stays under the cap.</p>' : ''}
            </div>`;
            })() : ''}
            ${invertRow}
            </div>
            `;
        });

        let rotationRow = '';
        if (dev.axes.some((a) => a.kind === 'rotate')) {
            let options = `<option value="0" ${!dev.alternateSeconds ? 'selected' : ''}>Off</option>`;
            for (let sec = ALTERNATE_SECONDS_MIN; sec <= ALTERNATE_SECONDS_MAX; sec += 5) {
                options += `<option value="${sec}" ${dev.alternateSeconds === sec ? 'selected' : ''}>${sec} s</option>`;
            }
            rotationRow = `
            <div class="bg-slate-900 p-2 rounded-lg border border-slate-800 space-y-1.5 text-[10px]">
            <div class="font-bold text-slate-300">Rotation</div>
            <label class="flex items-center justify-between text-[9px] text-slate-400 cursor-pointer">
            <span>Reverse direction on every edge</span>
            <input type="checkbox" ${dev.reverseOnEdge !== false ? 'checked' : ''} onchange="setDeviceReverseOnEdge(${devIdx}, this.checked)" class="accent-purple-500 cursor-pointer">
            </label>
            <label class="flex items-center justify-between text-[9px] text-slate-400">
            <span>Alternate direction every</span>
            <select onchange="setDeviceAlternate(${devIdx}, this.value)" class="bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-[9px] text-slate-200 cursor-pointer">${options}</select>
            </label>
            <p class="text-[9px] text-slate-500">Direction never changes more than once per second.</p>
            </div>`;
        }

        item.innerHTML = `
        <div class="flex justify-between items-center font-bold text-slate-200">
        <span class="truncate">${escapeHtml(dev.displayName || dev.name)}</span>
        <span class="text-[9px] font-mono text-emerald-400 shrink-0">${batText}</span>
        </div>
        <div class="space-y-1">${axisRows}${rotationRow}</div>
        `;
        list.appendChild(item);
    });
    renderIntifaceSummaryBadge();
}

function renderIntifaceSummaryBadge() {
    const status = getIntifaceStatus();
    if (!isIntifaceConnected()) {
        const busy = status.state === 'connecting' || status.state === 'handshake';
        let label = 'Disconnected';
        if (busy) label = status.state === 'handshake' ? 'Handshake...' : 'Connecting...';
        else if (status.state === 'error') label = 'Error';
        setBadgeState('Intiface', busy ? 'connecting' : 'disconnected', label, null);
        return;
    }
    if (intifaceDevices.size === 0) {
        setBadgeState('Intiface', 'connected', isIntifaceScanning() ? 'Scanning...' : '0 Toys Ready', null);
        return;
    }
    const firstToy = Array.from(intifaceDevices.values())[0];
    let nameLabel = (firstToy.displayName || firstToy.name).split(' ')[0];
    if (intifaceDevices.size > 1) nameLabel += ` +${intifaceDevices.size - 1}`;
    const assigned = countAssignedIntifaceDevices();
    if (assigned === 0) nameLabel += ' (all OFF)';
    const failing = Array.from(intifaceDevices.values()).some((d) => d.axes.some((a) => a.failing));
    setBadgeState('Intiface', failing ? 'warning' : 'connected', failing ? `${nameLabel} - errors` : nameLabel, firstToy.battery !== null ? `🔋 ${firstToy.battery}%` : null);
}

// TCode Serial (Web Serial). The driver reports its state through onStatus;
// the modal label, the summary badge and the buttons follow it.
function warnSerialUnsupported() {
    if (isSerialSupported()) return false;
    renderTCodeStatus({ state: 'error', text: describeSerialSupport(navigator.userAgent, window.isSecureContext !== false) });
    setBadgeState('TCode', 'disconnected', 'Unsupported');
    return true;
}

function renderTCodeStatus(status) {
    const label = document.getElementById('modalTCodeStatusText');
    if (label) {
        label.textContent = status.text;
        label.className = `text-[10px] font-mono text-right max-w-[70%] break-words ${intifaceStatusColors[status.state] || 'text-slate-400'}`;
    }
    const connectBtn = document.getElementById('modalTCodeConnectBtn');
    const disconnectBtn = document.getElementById('modalTCodeDisconnectBtn');
    const busy = status.state === 'connecting' || status.state === 'handshake';
    const connected = status.state === 'connected';
    if (connectBtn) {
        connectBtn.disabled = busy;
        connectBtn.classList.toggle('opacity-50', busy);
        connectBtn.classList.toggle('cursor-not-allowed', busy);
        connectBtn.classList.toggle('hidden', connected);
        connectBtn.textContent = busy ? 'Connecting...' : 'Connect';
    }
    disconnectBtn?.classList.toggle('hidden', !(connected || busy));
    renderTCodeSummaryBadge();
}

setTCodeHandlers({
    onStatus: renderTCodeStatus,
    onDevicesChanged: () => {
        renderTCodeDevice();
        syncTelemetry();
    },
    onError: () => {
        // The status label carries the text; the driver closes the port
        // itself and onClose decides whether the session must pause.
    },
    onClose: ({ wasConnected, assignedAxes, intentional }) => {
        renderTCodeDevice();
        syncTelemetry();
        if (!wasConnected || assignedAxes === 0) return;
        const axes = `${assignedAxes} assigned ax${assignedAxes === 1 ? 'is' : 'es'}`;
        triggerDisconnectAlert(intentional
            ? `TCode Serial device disconnected with ${axes} in use. Motors paused for safety.`
            : `TCode Serial device lost: ${axes} unreachable. Motors paused for safety.`, 'tcode');
    }
});

document.getElementById('modalTCodeConnectBtn')?.addEventListener('click', () => {
    if (warnSerialUnsupported()) return;
    // requestPort needs the click's user activation: call straight away.
    // The modal stays open so the identified axes can be checked with Test.
    connectTCode().then(() => syncTelemetry()).catch(() => {});
});
document.getElementById('modalTCodeDisconnectBtn')?.addEventListener('click', () => {
    disconnectTCode().catch(() => {});
});

// Best effort: rest every axis when the page goes away.
window.addEventListener('pagehide', () => { stopTCode(); });

// A refresh used to leave HeartCast connected to the dead page, and the next
// visit could not pair until the computer's Bluetooth list forgot the device.
bindBlePageLifecycle(window);
window.addEventListener('pageshow', () => {
    if (isBleConnected() || state.simEngaged) return;
    if (!state.hrDeviceName) return;
    state.hrDeviceName = '';
    state.bleBattery = null;
    setBadgeState('Ble', 'disconnected', 'Disconnected');
    setBleStatus('The heart-rate link closed when the page was hidden. Scan and pair again.', 'idle');
    document.getElementById('modalBleDisconnectBtn')?.classList.add('hidden');
    document.getElementById('modalBleBatteryDisplay')?.classList.add('hidden');
    const devName = document.getElementById('modalBleDeviceName');
    if (devName) devName.textContent = 'No device paired';
    if (!state.simEngaged) document.getElementById('hrWarningTag')?.classList.remove('hidden');
});

window.setTCodeRole = (axisIdx, role) => {
    setTCodeAxisRole(axisIdx, role);
    renderTCodeDevice();
    syncTelemetry();
};

window.setTCodeCap = (axisIdx, val) => {
    setTCodeAxisCap(axisIdx, parseInt(val, 10));
    const el = document.getElementById(`tcodeCapVal_${axisIdx}`);
    if (el) el.textContent = `${val}%`;
};

window.setTCodeInvert = (axisIdx, checked) => {
    setTCodeAxisInvert(axisIdx, Boolean(checked));
};

window.testTCodeAxis = (axisIdx) => testTCodeAxis(axisIdx);

function renderTCodeDevice() {
    const list = document.getElementById('modalTCodeList');
    const info = document.getElementById('modalTCodeInfo');
    if (!list) return;
    const dev = isTCodeConnected() ? getTCodeDevice() : null;
    if (info) {
        if (dev) {
            info.textContent = `${dev.name}${dev.version ? ` - ${dev.version}` : ''}${dev.identified ? '' : ' (no reply to D0/D1/D2: assuming the OSR2 axis set)'}`;
            info.classList.remove('hidden');
        } else {
            info.textContent = 'No device';
            info.classList.add('hidden');
        }
    }
    if (!dev) {
        list.innerHTML = `<div class="p-3 bg-slate-950 rounded-xl border border-slate-800 text-slate-500 text-xs italic text-center">Connect to list the device axes.</div>`;
        renderTCodeSummaryBadge();
        return;
    }
    list.innerHTML = '';
    dev.axes.forEach((axis, aIdx) => {
        const kindLabel = axis.kind === 'linear' ? 'Linear' : axis.kind === 'rotate' ? 'Rotate' : axis.kind === 'vibe' ? 'Vibe' : 'Aux';
        const invertRow = axis.kind === 'linear' ? `
        <label class="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-slate-800/60 cursor-pointer">
        <span>Invert direction (sleeve mounted upside down)</span>
        <input type="checkbox" ${axis.invert ? 'checked' : ''} onchange="setTCodeInvert(${aIdx}, this.checked)" class="accent-amber-500 cursor-pointer">
        </label>` : '';
        const item = document.createElement('div');
        item.className = 'bg-slate-900 p-2 rounded-lg border border-slate-800 space-y-1.5 text-[10px]';
        item.innerHTML = `
        <div class="flex justify-between items-center gap-1">
        <span class="font-bold text-slate-300 truncate">${escapeHtml(axis.id)} - ${escapeHtml(axis.description)} <span class="font-normal text-slate-500">(${kindLabel})</span></span>
        <button onclick="testTCodeAxis(${aIdx})" class="bg-slate-800 hover:bg-slate-700 px-1.5 py-0.5 rounded text-[9px] cursor-pointer shrink-0">Test</button>
        </div>
        <div class="flex gap-1">
        <button onclick="setTCodeRole(${aIdx}, 'primary')" class="flex-1 py-1 rounded ${axis.role === 'primary' ? 'bg-rose-600 text-white font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">Primary</button>
        <button onclick="setTCodeRole(${aIdx}, 'secondary')" class="flex-1 py-1 rounded ${axis.role === 'secondary' ? 'bg-purple-600 text-white font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">Secondary</button>
        <button onclick="setTCodeRole(${aIdx}, 'off')" class="flex-1 py-1 rounded ${axis.role === 'off' ? 'bg-slate-700 text-amber-300 font-bold' : 'bg-slate-800 text-slate-400'} transition cursor-pointer">OFF</button>
        </div>
        <div class="space-y-0.5 pt-1 border-t border-slate-800/60">
        <div class="flex justify-between text-[9px] text-slate-400">
        <span>Max speed:</span>
        <span id="tcodeCapVal_${aIdx}" class="font-bold font-mono text-amber-400">${axis.maxCap ?? 100}%</span>
        </div>
        <input type="range" min="10" max="100" step="5" value="${axis.maxCap ?? 100}" oninput="setTCodeCap(${aIdx}, this.value)" class="w-full accent-amber-500 h-1 bg-slate-800 rounded cursor-pointer">
        </div>
        ${invertRow}
        `;
        list.appendChild(item);
    });
    renderTCodeSummaryBadge();
}

function renderTCodeSummaryBadge() {
    const status = getTCodeStatus();
    if (!isTCodeConnected()) {
        const busy = status.state === 'connecting' || status.state === 'handshake';
        let label = 'Disconnected';
        if (busy) label = status.state === 'handshake' ? 'Identifying...' : 'Connecting...';
        else if (status.state === 'error') label = isSerialSupported() ? 'Error' : 'Unsupported';
        setBadgeState('TCode', busy ? 'connecting' : 'disconnected', label, null);
        return;
    }
    const dev = getTCodeDevice();
    let nameLabel = dev ? dev.name.split(' ')[0] : 'TCode';
    const assigned = countAssignedTCodeAxes();
    if (assigned === 0) nameLabel += ' (all OFF)';
    setBadgeState('TCode', 'connected', nameLabel, null);
}

function handyLogFields() {
    const info = getHandyInfo();
    const fw = info && (info.fwVersion ?? info.firmwareVersion ?? info.firmware);
    const model = info && (info.model ?? info.hwVersion);
    return {
        connected: Boolean(handyConnected),
        role: state.handyRole,
        maxCap: state.handyMaxCap,
        beatSync: Boolean(handyHsp && handyHsp.beatSync()),
        firmware: fw ? String(fw) : '',
        model: model ? String(model) : '',
        drive: handyMotionNow().drive,
        position: handyMotionNow().position,
        duration: handyMotionNow().duration,
        stop: handyMotionNow().stop,
        error: handyMotionNow().error
    };
}

function deviceLogSnapshot() {
    const tcode = isTCodeConnected() ? getTCodeDevice() : null;
    return {
        handy: handyLogFields(),
        heartRate: {
            connected: isBleConnected(),
            simulator: Boolean(state.simEngaged),
            name: state.simEngaged ? 'Simulator' : (state.hrDeviceName || '')
        },
        intiface: isIntifaceConnected() ? Array.from(intifaceDevices.values()).map((dev) => ({
            name: dev.displayName || dev.name || '',
            axes: (dev.axes || []).filter((axis) => !axis.inert).map((axis) => ({
                kind: axis.type || axis.kind || '',
                role: axis.role,
                maxCap: axis.maxCap,
                vibeMode: axis.vibeMode,
                pulsePeriodMs: axis.pulsePeriodMs
            }))
        })) : [],
        vacuglide: {
            connected: isVacuglideConnected(),
            role: advancedSettings.vacuglideRole,
            maxCap: advancedSettings.vacuglideMaxCap
        },
        tcode: {
            connected: Boolean(tcode),
            name: tcode ? tcode.name : '',
            axes: tcode && Array.isArray(tcode.axes) ? tcode.axes.map((axis) => ({
                id: axis.id,
                role: axis.role,
                maxCap: axis.maxCap
            })) : []
        }
    };
}

function scriptLogSnapshot() {
    const loaded = player && player.script ? player.script() : null;
    const secondary = player && player.secondary ? player.secondary() : null;
    return {
        loaded: Boolean(loaded),
        actions: loaded && loaded.meta ? loaded.meta.actions : 0,
        durationMs: loaded && loaded.meta ? loaded.meta.durationMs : 0,
        offsetMs: scriptFeed ? scriptFeed.offset() : 0,
        hash: loaded && loaded.hash ? loaded.hash : '',
        secondary: Boolean(secondary),
        secondaryActions: secondary && secondary.meta ? secondary.meta.actions : 0,
        secondaryDurationMs: secondary && secondary.meta ? secondary.meta.durationMs : 0,
        climaxMarks: loadedClimaxMarks.slice(),
        videoSeconds: player && player.hasVideo() ? player.duration() : 0,
        strokeModel: advancedSettings.scriptStrokeModel
    };
}

// Session History & Funscript Downloader Hook
function saveSessionToHistory(outcome) {
    const history = safeParse('edgeloop_history', []);
    const sessionId = Date.now();
    const entry = {
        id: sessionId,
        date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        duration: state.sessionSeconds,
        edges: state.edges,
        pauses: state.pauses,
        peakHr: state.peakHr,
        outcome,
        // Raw 4 Hz timeline; both funscripts are built from it on download.
        samples: [...funscriptSamples]
    };
    if (sessionLogWanted()) {
        entry.telemetry = buildSessionExport({
            appVersion: APP_VERSION,
            session: {
                id: sessionId,
                date: entry.date,
                duration: state.sessionSeconds,
                edges: state.edges,
                pauses: state.pauses,
                peakHr: state.peakHr,
                outcome,
                intensity: state.intensityValue,
                targetSeconds: state.chosenTargetSeconds,
                videoClock: state.scriptVideoClock
            },
            settings: advancedSettings,
            devices: deviceLogSnapshot(),
            script: scriptLogSnapshot(),
            trace: sessionLog.snapshot(),
            handyTrace: getHandyTrace(),
            shareTrace: getShareLinkTrace()
        });
    }
    history.unshift(entry);
    while (history.length > 10) history.pop();
    const result = saveHistoryTrimmed('edgeloop_history', history);
    if (!result.saved) {
        console.warn('Session history could not be saved (storage full or unavailable)');
    } else if (result.dropped > 0 || result.stripped) {
        console.warn(`Storage quota reached: dropped ${result.dropped} oldest session(s)${result.stripped ? ' and the motion trace of this one' : ''}`);
    }
}

// Build the requested channel script for a stored session. New entries carry
// the raw sample timeline; entries written by older versions carry
// pre-built primaryActions / secondaryActions and are exported as-is.
function funscriptForSession(session, channel) {
    if (Array.isArray(session.samples) && session.samples.length > 0) {
        const both = buildFunscripts(session.samples);
        return channel === 'primary' ? both.primary : both.secondary;
    }
    const legacy = channel === 'primary' ? session.primaryActions : session.secondaryActions;
    return toFunscript(Array.isArray(legacy) ? legacy : []);
}

window.downloadSessionTelemetry = (sessionId) => {
    const history = safeParse('edgeloop_history', []);
    const session = history.find(s => s.id === sessionId);
    if (!session || !session.telemetry) return alert('This session has no session log. Turn on Record a session log before the session, or use Download debug log.');
    const stored = session.telemetry;
    const clean = buildSessionExport({
        appVersion: stored.appVersion,
        session: stored.session,
        settings: stored.settings,
        devices: stored.devices,
        script: stored.script,
        trace: { series: stored.series, events: stored.events },
        handyTrace: stored.handyTrace
    });
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edgeloop_session_${sessionId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

window.downloadFunscript = (sessionId, channel) => {
    const history = safeParse('edgeloop_history', []);
    const session = history.find(s => s.id === sessionId);
    if (!session) return alert("Session log not found.");

    const funscriptPayload = funscriptForSession(session, channel);
    if (funscriptPayload.actions.length === 0) return alert("No motion recorded for this channel during this session.");

    const blob = new Blob([JSON.stringify(funscriptPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const ext = channel === 'primary' ? '.funscript' : '.v0.funscript';
    a.href = url;
    a.download = `edgeloop_${sessionId}${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

function paintSessionLogOptIn() {
    const panel = document.getElementById('sessionLogPanel');
    if (panel) panel.classList.toggle('hidden', isRemotePage);
    const box = document.getElementById('sessionLogOptIn');
    if (box) box.checked = sessionLogOptIn;
    const label = document.getElementById('sessionLogOptInState');
    if (label) {
        label.textContent = sessionLogOptIn ? 'On' : 'Off';
        label.className = sessionLogOptIn
            ? 'font-mono text-[10px] font-bold text-amber-300'
            : 'font-mono text-[10px] font-bold text-slate-400';
    }
}

function downloadDebugLog() {
    if (isRemotePage) return;
    const clean = buildSessionExport({
        appVersion: APP_VERSION,
        session: {
            id: Date.now(),
            date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            duration: state.sessionSeconds,
            edges: state.edges,
            pauses: state.pauses,
            peakHr: state.peakHr,
            outcome: 'debug',
            intensity: state.intensityValue,
            targetSeconds: state.chosenTargetSeconds,
            videoClock: state.scriptVideoClock
        },
        settings: advancedSettings,
        devices: deviceLogSnapshot(),
        script: scriptLogSnapshot(),
        trace: sessionLog.snapshot(),
        handyTrace: getHandyTrace(),
        shareTrace: getShareLinkTrace()
    });
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edgeloop_debug_${clean.session.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

window.setSessionLogOptIn = (on) => {
    sessionLogOptIn = Boolean(on);
    safeSet(SESSION_LOG_KEY, sessionLogOptIn);
    if (!sessionLogOptIn) sessionLog.reset();
    paintSessionLogOptIn();
};

function renderHistory() {
    const history = safeParse('edgeloop_history', []);
    const list = document.getElementById('historyList');
    paintSessionLogOptIn();
    if (!list) return;
    if (history.length === 0) {
        list.innerHTML = `<div class="p-4 bg-slate-950 rounded-xl border border-slate-800 text-slate-500 text-xs text-center italic">No completed sessions recorded yet.</div>`;
        return;
    }
    list.innerHTML = '';
    history.forEach((s, idx) => {
        const mins = Math.floor(s.duration / 60);
        const secs = s.duration % 60;
        const item = document.createElement('div');
        item.className = 'p-2.5 bg-slate-950 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs';
        item.innerHTML = `
        <div>
        <div class="font-bold text-slate-200">#${idx + 1} — ${s.date}</div>
        <div class="text-[10px] text-slate-400 mt-0.5">⏱ ${mins}m ${secs}s &bull; ⚡ ${s.edges} Edges &bull; 🔥 ${s.peakHr} BPM &bull; <span class="text-purple-300 font-semibold">${s.outcome}</span></div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
        <button onclick="downloadFunscript(${s.id}, 'primary')" class="px-2 py-1 bg-purple-950 hover:bg-purple-800 border border-purple-700 text-purple-200 rounded text-[10px] font-mono transition cursor-pointer flex items-center gap-1" title="Download Primary Stroker Funscript">
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
        .funscript
        </button>
        <button onclick="downloadFunscript(${s.id}, 'secondary')" class="px-2 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded text-[10px] font-mono transition cursor-pointer flex items-center gap-1" title="Download Secondary Milker Funscript">
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
        .v0.funscript
        </button>
        ${s.telemetry ? `<button onclick="downloadSessionTelemetry(${s.id})" class="px-2 py-1 bg-amber-950 hover:bg-amber-900 border border-amber-700 text-amber-200 rounded text-[10px] font-mono transition cursor-pointer" title="Download this session log. It stays on your device until you share it.">Session log</button>` : ''}
        </div>
        `;
        list.appendChild(item);
    });
}
document.getElementById('sessionLogDownload')?.addEventListener('click', downloadDebugLog);
document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
    safeRemove('edgeloop_history');
    renderHistory();
});

// Partner WebRTC Sync (host side): one controller plus any number of
// read-only viewers. Commands arrive already validated by peer-messages.js.
function setPartnerStatus(text, tone = 'wait') {
    const controllee = document.getElementById('controlleeStatus');
    if (controllee) {
        controllee.textContent = text;
        controllee.className = tone === 'ok' ? 'text-sm font-bold text-emerald-300'
            : tone === 'error' ? 'text-sm font-bold text-rose-300'
            : 'text-sm font-bold text-amber-300';
    }
}

function paintAppMode() {
    const playerOn = document.getElementById('playerBody')?.dataset.player === 'on';
    const solo = document.getElementById('soloModeBtn');
    const playerBtn = document.getElementById('playerHeaderBtn');
    const share = document.getElementById('partnerShareBtn');
    const mark = (btn, on) => {
        if (!btn) return;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    mark(solo, !sharingControl && !playerOn);
    mark(playerBtn, !sharingControl && playerOn);
    if (playerBtn) {
        playerBtn.setAttribute('aria-expanded', playerOn ? 'true' : 'false');
        playerBtn.setAttribute('aria-label', 'Video Player');
    }
    mark(share, sharingControl);
    if (share) share.setAttribute('aria-label', 'Share Control');
    const label = document.getElementById('partnerShareLabel');
    if (label) label.textContent = 'Share Control';
}

function enterControlleeMode() {
    if (isRemotePage) return;
    sharingControl = true;
    document.body.classList.add('sharing-control');
    paintAppMode();
    document.getElementById('controlleeBanner')?.classList.remove('hidden');
    document.getElementById('sessionSetupHome')?.classList.add('hidden');
    document.getElementById('playStylePanel')?.classList.add('hidden');
    document.getElementById('endgamePanel')?.classList.add('hidden');
    document.getElementById('intensityPanel')?.classList.add('hidden');
    const role = document.getElementById('roleIndicator');
    if (role) {
        role.textContent = 'Controllee';
        role.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-900 text-purple-200 uppercase';
    }
}

function exitControlleeMode() {
    sharingControl = false;
    commandTrace.length = 0;
    stopCommandPaint();
    paintCommandChart();
    document.body.classList.remove('sharing-control');
    paintAppMode();
    document.getElementById('controlleeBanner')?.classList.add('hidden');
    document.getElementById('sessionSetupHome')?.classList.remove('hidden');
    document.getElementById('playStylePanel')?.classList.remove('hidden');
    document.getElementById('endgamePanel')?.classList.remove('hidden');
    document.getElementById('intensityPanel')?.classList.remove('hidden');
    const role = document.getElementById('roleIndicator');
    if (role && !isRemotePage) {
        role.textContent = 'Local Host';
        role.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 uppercase';
    }
}

function stopSharing() {
    const blind = shareWithoutHr && (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN');
    shareWithoutHr = false;
    const wasManual = Boolean(manualLatch);
    clearManualLatch();
    stopAgentLink();
    closeHostPeer();
    exitControlleeMode();
    if (wasManual) dispatchHardware(0, 0, 0, 100, true);
    updateEngine();
    if (blind) stopSession('Share Control closed.');
}

// Header badge ("1C+2V") for whoever is connected to this room.
function renderPeerCounts() {
    const counts = getPeerCounts();
    const badge = document.getElementById('shareControlBadge');
    if (badge) {
        const parts = [];
        if (counts.controllers > 0) parts.push(`${counts.controllers}C`);
        if (counts.viewers > 0) parts.push(`${counts.viewers}V`);
        badge.textContent = parts.join('+');
        badge.title = `${counts.controllers} controller, ${counts.viewers} viewer(s) connected`;
        badge.classList.toggle('hidden', parts.length === 0);
    }
}

function applySharedCommand(cmd) {
    if (cmd.type === 'SESSION_STATE') {
        const hostActive = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
        if (cmd.status === 'RUNNING' && !hostActive) {
            if (cmd.withoutHr && sharingControl) startShareWithoutHr();
            else playPauseBtn?.click();
        }
        else if (cmd.status === 'PAUSED' && hostActive) {
            pendingPauseReason = 'remote';
            playPauseBtn?.click();
        }
        else if (cmd.status === 'IDLE') stopBtn?.click();
    } else if (cmd.type === 'SESSION_RESET') resetBtn?.click();
    else if (cmd.type === 'ORGASM_TOGGLE') orgasmBtn?.click();
    else if (cmd.type === 'MODE_CHANGE') {
        if (cmd.device) {
            deviceStyles.set(cmd.device, cmd.mode);
            updateEngine();
            syncTelemetry();
        } else {
            if (cmd.endgame) {
                state.endgameType = cmd.endgame;
                highlightEndgameCard(state.endgameType);
                persistSessionLimits(true);
            }
            applyModeSelection(cmd.mode, cmd.enabled);
            syncTelemetry();
        }
    }
    else if (cmd.type === 'ENDGAME') {
        state.endgameType = cmd.endgame;
        highlightEndgameCard(state.endgameType);
        persistSessionLimits(true);
        syncTelemetry();
    }
    else if (cmd.type === 'DURATION') {
        // The length is chosen before Start. A running session keeps the
        // target it already rolled.
        if (state.sessionStatus !== 'IDLE') return;
        setDurationMode(cmd.mode);
        if (cmd.mode === 'fixed') {
            const input = document.getElementById('paramFixedInput');
            if (input) input.value = String(cmd.minutes);
        } else if (cmd.mode === 'range') {
            const min = document.getElementById('paramMinInput');
            const max = document.getElementById('paramMaxInput');
            if (min) min.value = String(cmd.minMinutes);
            if (max) max.value = String(cmd.maxMinutes);
        }
        validateDurationInputs();
        persistSessionLimits(true);
        syncTelemetry();
    }
    else if (cmd.type === 'EDGE_MARK') performEdgeMark();
    else if (cmd.type === 'INTENSITY') applyIntensity(cmd.value);
    else if (cmd.type === 'SPEED_WINDOW') {
        advancedSettings.speedSlowest = cmd.slowest;
        advancedSettings.speedFastest = cmd.fastest;
        if (advancedSettings.speedSlowest > advancedSettings.speedFastest) {
            advancedSettings.speedFastest = advancedSettings.speedSlowest;
        }
        paintSpeedWindow();
        persistSettings();
        updateEngine();
        syncTelemetry();
    }
    else if (cmd.type === 'MANUAL_ARM' || cmd.type === 'MANUAL_STOP' || cmd.type === 'MANUAL_FRAME' || cmd.type === 'MANUAL_PATTERN') {
        handleManualCommand(cmd);
    }
}

let agentSocket = null;
let agentLinkToken = '';

function agentSnapshot() {
    return buildAgentState({
        sessionStatus: state.sessionStatus,
        elapsedSeconds: state.sessionSeconds,
        targetSeconds: state.chosenTargetSeconds,
        durationMode: state.durationMode,
        fixedMinutes: document.getElementById('paramFixedInput')?.value,
        minMinutes: document.getElementById('paramMinInput')?.value,
        maxMinutes: document.getElementById('paramMaxInput')?.value,
        bpm: Number.isFinite(state.sensorHr) ? state.sensorHr : state.hrCurrent,
        heartSeen: Boolean(state.hrReadingSeen),
        resting: state.effectiveMinHr,
        ceiling: state.effectiveMaxHr,
        pullback: state.edgeTriggerHr,
        signal: state.hrSignalState,
        noContact: state.hrNoContact,
        edged: state.isEdged,
        edges: state.edges,
        pauses: state.pauses,
        playStyle: state.teaseMode || state.activeMode,
        game: state.gameMode || 'off',
        endgame: state.endgameType,
        intensity: state.intensityValue,
        speedSlowest: advancedSettings.speedSlowest,
        speedFastest: advancedSettings.speedFastest,
        primaryPercent: state.strokerSpeed,
        secondaryPercent: state.prostateSpeed,
        strokeMin: state.strokeMin,
        strokeMax: state.strokeMax,
        orgasm: state.orgasmMode,
        ready: (() => {
            const readiness = hardwareReadiness();
            return readiness.hrReady && readiness.toyReady;
        })(),
        devices: sharedDeviceCatalog(),
        oracleState: state.oracleState,
        oracleTimer: state.oracleTimer,
        trainState: state.trainState,
        trainHoldSeconds: state.trainHoldSeconds,
        trainEdgesDone: state.trainEdgesDone,
        trainHoldGoal: advancedSettings.trainHoldSeconds,
        trainEdgesGoal: advancedSettings.trainEdges,
        survivalSpeedFloor: state.survivalSpeedFloor,
        survivalOverdrive: state.survivalOverdrive,
        history: state.history
    });
}

function pushAgentState() {
    if (!agentSocket || agentSocket.readyState !== 1) return;
    try {
        agentSocket.send(JSON.stringify({ type: 'state', document: agentDocument(agentSnapshot(), true) }));
    } catch (e) { /* the next push retries */ }
}

function pushAgentTelemetry(telemetry) {
    if (!agentSocket || agentSocket.readyState !== 1 || !telemetry) return;
    try {
        agentSocket.send(JSON.stringify({ type: 'telemetry', telemetry }));
    } catch (e) { /* the next push retries */ }
}

let agentControlSocket = null;
let agentHttpToken = '';
let agentPollTimer = null;

function sendAgentControl(cmd) {
    if (agentControlSocket && agentControlSocket.readyState === 1) {
        try {
            agentControlSocket.send(JSON.stringify({ type: 'command', command: cmd }));
            return true;
        } catch (e) { /* fall through to the plain request */ }
    }
    if (!agentHttpToken) return false;
    fetch(`/api/agent/${agentHttpToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cmd)
    }).catch(() => {});
    return true;
}

function noteAgentPoll(body) {
    if (!body || body.type !== 'TELEMETRY') return;
    agentMisses = 0;
    remoteLinkUp = true;
    remoteLinkLost = false;
    lastTelemetryAt = Date.now();
    setRemoteRoleStatus('Live');
    hideAlertBanner('remote');
    applyRemoteTelemetry(body);
    if (!manualDriving) armManualDefault();
}

// A phone that opens the link a moment before the tablet's socket is up
// used to be told the session was gone. A few quiet misses are normal.
const AGENT_MISS_LIMIT = 8;
let agentMisses = 0;

function noteAgentMiss(offline) {
    agentMisses += 1;
    if (agentMisses < AGENT_MISS_LIMIT || remoteLinkUp) return;
    if (offline) {
        markRemoteLinkLost('The tablet is not sharing right now. Turn Share Control on there and copy a new link.');
        return;
    }
    setRemoteRoleStatus('No link');
    showRemoteBanner('This page cannot reach the tablet yet. Leave it open. If it stays here, turn Share Control off and on and open the new link.');
}

function startAgentPolling(token) {
    agentHttpToken = token;
    agentMisses = 0;
    const pull = () => {
        fetch(`/api/agent/${token}/telemetry`, { cache: 'no-store' })
            .then((response) => {
                if (!response.ok) {
                    noteAgentMiss(false);
                    return null;
                }
                return response.json();
            })
            .then((body) => {
                if (!body) return;
                if (body.type === 'TELEMETRY') {
                    noteAgentPoll(body);
                    return;
                }
                if (body.online === false) noteAgentMiss(true);
            })
            .catch(() => noteAgentMiss(false));
    };
    pull();
    if (agentPollTimer) clearInterval(agentPollTimer);
    agentPollTimer = setInterval(pull, 1000);
}

function sendControllerCommand(cmd) {
    if (sendAgentControl(cmd)) return true;
    return sendPeerCommand(cmd);
}

function noteAgentControllerGone() {
    if (getPeerCounts().controllers > 0) return;
    if (manualLatch) {
        clearManualLatch();
        dispatchHardware(0, 0, 0, 100, true);
        if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
            pauseSession('Controller disconnected. Toys stopped.', 'remote');
        }
    }
    setPartnerStatus('Controller disconnected', 'error');
}

function connectAgentControl(token) {
    // The phone's socket to this site is closing on its own. Reading and
    // posting still reach the tablet, so the page stays a controller.
    startAgentPolling(token);
    openAgentControl(token);
}

// The desktop app is served from this computer. A phone cannot open that
// address, and this host has no Share Control relay. The desktop page uses
// the current site relay, and the copied link is the public controller page.
function shareOrigin() {
    const host = window.location.hostname;
    if (host === '127.0.0.1' || host === 'localhost') return 'https://dev.edgeloop.app';
    return window.location.origin;
}

function openAgentControl(token) {
    if (agentHttpToken !== token) return;
    let socket;
    try {
        socket = new WebSocket(agentControlSocketUrl(window.location.origin, token));
    } catch (e) {
        setTimeout(() => openAgentControl(token), 2000);
        return;
    }
    agentControlSocket = socket;
    socket.addEventListener('open', () => {
        if (socket !== agentControlSocket) return;
        if (!manualDriving) armManualDefault();
    });
    socket.addEventListener('message', (event) => {
        if (socket !== agentControlSocket) return;
        let msg = null;
        try { msg = JSON.parse(event.data); } catch (e) { return; }
        if (!msg) return;
        if (msg.type === 'telemetry' && msg.telemetry && msg.telemetry.type === 'TELEMETRY') {
            noteAgentPoll(msg.telemetry);
            return;
        }
        if (msg.type === 'host-left') {
            remoteLinkUp = false;
            setRemoteRoleStatus('Connecting');
        }
    });
    socket.addEventListener('close', () => {
        if (agentControlSocket !== socket) return;
        agentControlSocket = null;
        if (agentHttpToken === token) setTimeout(() => openAgentControl(token), 2000);
    });
}

function publishPeerRoom(peerId) {
    if (!agentLinkToken || !peerId) return;
    fetch(`${shareOrigin()}/api/room/${encodeURIComponent(peerId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: agentLinkToken })
    }).catch(() => {});
}

// Bumped when Share Control turns off, so a socket that closes after that
// does not open another one.
let agentLinkGeneration = 0;

function stopAgentLink() {
    agentLinkGeneration += 1;
    const socket = agentSocket;
    agentSocket = null;
    agentLinkToken = '';
    if (socket) {
        try { socket.close(); } catch (e) { /* already closed */ }
    }
    const field = document.getElementById('agentShareUrl');
    if (field) field.value = '';
    const controller = document.getElementById('controlleeShareUrl');
    if (controller) controller.value = '';
}

function retryAgentHost(generation) {
    if (generation !== agentLinkGeneration || !sharingControl || !agentLinkToken) return;
    setPartnerStatus('Reconnecting the controller link. The same address still works.', 'error');
    setTimeout(() => openAgentHost(generation), 1500);
}

function openAgentHost(generation) {
    if (generation !== agentLinkGeneration || !agentLinkToken) return;
    let socket;
    try {
        socket = new WebSocket(agentSocketUrl(shareOrigin(), agentLinkToken));
    } catch (e) {
        retryAgentHost(generation);
        return;
    }
    agentSocket = socket;
    socket.addEventListener('open', () => {
        if (socket !== agentSocket) return;
        pushAgentState();
        syncTelemetry();
        const status = document.getElementById('controlleeStatus');
        if (status && /Reconnecting the controller link/.test(status.textContent)) {
            setPartnerStatus('Waiting for a controller');
        }
    });
    socket.addEventListener('message', (event) => {
        if (socket !== agentSocket) return;
        let msg = null;
        try { msg = JSON.parse(event.data); } catch (e) { return; }
        if (!msg) return;
        if (msg.type === 'controller-joined') {
            setPartnerStatus('A controller is connected', 'ok');
            return;
        }
        if (msg.type === 'controller-left') {
            noteAgentControllerGone();
            return;
        }
        if (msg.type !== 'command') return;
        const routed = routeHostCommand(msg.command, 'controller');
        if (!routed) return;
        if (getPeerCounts().controllers === 0) setPartnerStatus('A controller is connected', 'ok');
        applySharedCommand(routed.cmd);
    });
    socket.addEventListener('close', () => {
        if (agentSocket === socket) agentSocket = null;
        retryAgentHost(generation);
    });
}

function startAgentLink() {
    stopAgentLink();
    const generation = agentLinkGeneration;
    const token = mintAgentToken();
    agentLinkToken = token;
    const origin = shareOrigin();
    const link = agentHttpUrl(origin, token);
    const field = document.getElementById('agentShareUrl');
    if (field) field.value = link;
    const controller = document.getElementById('controlleeShareUrl');
    const page = origin === window.location.origin ? window.location.pathname : '/';
    if (controller) controller.value = `${origin}${page}?agent=${token}`;
    openAgentHost(generation);
}

function setupPartnerHost() {
    enterControlleeMode();
    startAgentLink();
    if (!peerLibraryAvailable()) {
        setPartnerStatus('Waiting for a controller');
        return;
    }
    initHostPeer({
        onPeerReady: (id) => {
            publishPeerRoom(id);
            // A phone may already be connected through the EdgeLoop relay.
            if (getPeerCounts().controllers > 0) setPartnerStatus('Controller Connected', 'ok');
            else {
                const status = document.getElementById('controlleeStatus');
                if (!status || status.textContent !== 'A controller is connected') setPartnerStatus('Waiting for a controller');
            }
            renderPeerCounts();
        },
        onPartnerConnected: () => {
            setPartnerStatus('A controller is connected', 'ok');
            renderPeerCounts();
            syncTelemetry();
        },
        onControllerDisconnected: (reason) => {
            // A dropped controller must not leave a manual loop running.
            if (manualLatch) {
                clearManualLatch();
                dispatchHardware(0, 0, 0, 100, true);
                if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') {
                    pauseSession('Controller disconnected. Toys stopped.', 'remote');
                }
            }
            setPartnerStatus(reason === 'timeout' ? 'Controller disconnected (no response)' : 'Controller disconnected', 'error');
            renderPeerCounts();
            syncTelemetry();
        },
        onViewerConnected: () => {
            renderPeerCounts();
            syncTelemetry();
        },
        onViewerDisconnected: () => renderPeerCounts(),
        onCountsChanged: () => renderPeerCounts(),
        onSignallingLost: () => {
            // The address on this page is the EdgeLoop link, not the old
            // room. A PeerJS failure must not look like the phone is gone.
            if (agentLinkToken) return;
            setPartnerStatus('Signalling lost, reconnecting...', 'error');
        },
        onPeerClosed: () => {
            if (agentLinkToken) return;
            setPartnerStatus('Signalling closed. Reopen Share Control to create a new room.', 'error');
            renderPeerCounts();
        },
        onPeerError: (message) => {
            if (agentLinkToken) return;
            setPartnerStatus(`Signalling error: ${message}`, 'error');
            renderPeerCounts();
        },
        onCommandReceived: (cmd) => applySharedCommand(cmd)
    });
}

// ---- Remote page (controller or viewer) ----------------------------------

// A viewer page renders everything but can change nothing. Re-applied after
// every telemetry frame because some renderers reset element classes.
const VIEWER_LOCKED_IDS = [
    'sessionPlayPauseBtn', 'sessionStopBtn', 'sessionResetBtn', 'edgedBtn', 'cameEarlyBtn', 'orgasmBtn',
    'intensitySlider', 'speedSlowestInput', 'speedFastestInput', 'openParamsBtn', 'sessionParamsHeaderBtn',
    'partnerShareBtn', 'historyBtn', 'cardBle', 'cardHandy', 'cardIntiface', 'cardVacuglide', 'cardTCode',
    // Nested in the Edge Training card: a disabled ancestor does not stop a
    // browser from focusing and editing them, so they are disabled themselves.
    'trainHoldSecondsInput', 'trainEdgesInput', 'calibrateBtn'
];
function lockElement(el) {
    if (!el) return;
    el.disabled = true;
    el.setAttribute('aria-disabled', 'true');
    el.classList.remove('cursor-pointer');
    el.classList.add('opacity-60', 'cursor-not-allowed');
}
function lockViewerControls() {
    VIEWER_LOCKED_IDS.forEach((id) => lockElement(document.getElementById(id)));
    modeCards.forEach(lockElement);
}

// A controller page sends transport, Force Orgasm and mode commands only.
// Everything else is host-only (its handlers return or its state never
// leaves the page), so it is locked rather than left looking clickable.
const CONTROLLER_LOCKED_IDS = [
    'cameEarlyBtn', 'openParamsBtn', 'sessionParamsHeaderBtn',
    'partnerShareBtn', 'cardBle', 'cardHandy', 'cardIntiface', 'cardVacuglide', 'cardTCode',
    // The mode cards stay live (MODE_CHANGE is a legal command), but the two
    // Edge Training numbers inside one of them are host-only settings.
    'trainHoldSecondsInput', 'trainEdgesInput', 'calibrateBtn'
];
function lockControllerControls() {
    CONTROLLER_LOCKED_IDS.forEach((id) => lockElement(document.getElementById(id)));
}

// Re-applied after every telemetry frame because some renderers reset classes.
function lockRemoteControls() {
    if (isRemoteViewer) lockViewerControls();
    else if (isRemoteController) lockControllerControls();
}

// The typed limits belong to the host: on a remote page the inputs only
// mirror what the host reports.
function lockRemoteLimitInputs() {
    ['maxHr', 'dualMaxHr'].forEach((id) => {
        const input = document.getElementById(id);
        if (!input) return;
        input.disabled = true;
        input.title = 'Set by the host';
        input.classList.add('opacity-70');
    });
}

let lastTelemetryAt = 0;
let remoteLinkUp = false;

function showRemoteBanner(message) {
    showAlertBanner(message, { severity: 'safety', source: 'remote' });
}

// Telemetry arrives every second; a long silence with the channel still
// nominally open means the host is gone.
const REMOTE_TELEMETRY_STALE_MS = 10000;
function checkRemoteLinkHealth(now = Date.now()) {
    if (!remoteLinkUp || remoteLinkLost || !lastTelemetryAt) return;
    if (now - lastTelemetryAt > REMOTE_TELEMETRY_STALE_MS) {
        markRemoteLinkLost(`No telemetry from the host for ${Math.round((now - lastTelemetryAt) / 1000)} s. The host may have closed the page or lost its connection.`);
    }
}

function phoneLinkHint() {
    const agent = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    if (!/Android|iPhone|iPad|Mobile/i.test(agent)) return '';
    return ' On a phone, open this link in Chrome on the same Wi-Fi as the computer. Samsung Internet and cellular data often cannot finish the connection. A desktop on that Wi-Fi can.';
}

function markRemoteLinkLost(message) {
    remoteLinkLost = true;
    state.remoteHostReady = false;
    setRemoteRoleStatus('Disconnected');
    const hint = message.includes('?agent=') ? '' : phoneLinkHint();
    showRemoteBanner(`${message}${hint}`);
    checkReadiness();
}

function paintRemoteDevices(devices) {
    const hr = devices.find((item) => item.id === 'hr');
    if (hr) setBadgeState('Ble', hr.connected ? 'connected' : 'disconnected', hr.connected ? hr.name : 'Disconnected', null);
    const handy = devices.find((item) => item.id === 'handy');
    if (handy) setBadgeState('Handy', handy.connected ? 'connected' : 'disconnected', handy.connected ? handy.name : 'Disconnected', null);
    const vac = devices.find((item) => item.id === 'vacuglide');
    if (vac) setBadgeState('Vacuglide', vac.connected ? 'connected' : 'disconnected', vac.connected ? vac.name : 'Disconnected', null);
    const group = (prefix) => devices.filter((item) => item.id === prefix || item.id.startsWith(`${prefix}:`));
    const labelFor = (items) => {
        const live = items.filter((item) => item.connected);
        if (live.length === 0) return 'Disconnected';
        return live.length === 1 ? live[0].name : `${live[0].name} +${live.length - 1}`;
    };
    const intiface = group('intiface');
    if (intiface.length) setBadgeState('Intiface', intiface.some((item) => item.connected) ? 'connected' : 'disconnected', labelFor(intiface), null);
    const tcode = group('tcode');
    if (tcode.length) setBadgeState('TCode', tcode.some((item) => item.connected) ? 'connected' : 'disconnected', labelFor(tcode), null);
}

let manualDriving = false;
let manualEpoch = 0;
let manualSendTimer = null;
let manualKeepalive = null;
let manualUiHoldUntil = 0;
let manualDevices = [];
const manualDraft = new Map();
const manualOwned = new Set();
const manualReleased = new Set();
let manualGesture = null;
const manualLoops = new Map();
let manualPatternOn = false;
let manualPatternCmd = null;
let manualTraditional = false;
let manualTouchMode = 'spring';
// Per toy: slider, float, loop, or traditional. EdgeLoop is the other owner.
const deviceModes = new Map();
let selectedToyId = '';
let manualReturnTimer = null;
let manualVizRaf = 0;
let manualVizStarted = 0;
let manualVizFrozen = false;
let manualDeclined = false;
const vizTrail = new Map();

function armManualDefault() {
    if (!isRemoteController || manualDeclined || manualDriving) return;
    manualEpoch += 1;
    manualUiHoldUntil = Date.now() + 1500;
    setManualModeUi(true);
    sendControllerCommand({ type: 'MANUAL_ARM', on: true, epoch: manualEpoch });
    scheduleManualFrame(true);
}

function setManualModeUi(on, fromHost = false) {
    if (fromHost && on === false && Date.now() < manualUiHoldUntil) return;
    if (fromHost && on === true) manualUiHoldUntil = 0;
    manualDriving = Boolean(on);
    if (!manualDriving) {
        manualPatternOn = false;
        manualPatternCmd = null;
        manualTouchMode = 'spring';
        cancelTouchReturn();
        stopTouchViz();
    } else {
        renderLoopLanes();
        startTouchViz();
    }
    setManualKeepalive(manualDriving);
    paintManualChrome();
    const btn = document.getElementById('manualModeBtn');
    const live = document.getElementById('manualLive');
    const hint = document.getElementById('manualHint');
    btn?.setAttribute('aria-pressed', manualDriving ? 'true' : 'false');
    if (btn) {
        btn.textContent = manualDriving ? 'EdgeLoop Control' : 'Manual Control';
        btn.className = manualDriving
            ? 'shrink-0 bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-2 rounded-xl text-xs cursor-pointer'
            : 'shrink-0 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold px-3 py-2 rounded-xl text-xs cursor-pointer';
    }
    document.body.classList.toggle('manual-on', manualDriving);
    document.getElementById('manualPanel')?.classList.toggle('hidden', !manualDriving);
    live?.classList.toggle('hidden', !manualDriving);
    if (hint) {
        hint.textContent = manualDriving
            ? 'Each toy is its own box. Slider, Float, Loop, Traditional, and You or EdgeLoop are in that box. The line at the bottom is what that toy is doing.'
            : 'EdgeLoop is driving from their pulse. Manual Control takes the toys from a stop.';
    }
}

function ownedDrafts() {
    return [...manualDraft.values()].filter((draft) => manualOwned.has(draft.id));
}

function ensureDraft(device) {
    let draft = manualDraft.get(device.id);
    if (!draft) {
        draft = { id: device.id, kind: device.kind, speed: 0, strokeMin: 0, strokeMax: 100, level: 0 };
        manualDraft.set(device.id, draft);
    }
    draft.kind = device.kind;
    return draft;
}

const strokePainters = new Map();

function writeDraftInputs() {
    document.querySelectorAll('[data-manual-id]').forEach((input) => {
        const draft = manualDraft.get(input.getAttribute('data-manual-id'));
        const field = input.getAttribute('data-manual-field');
        if (!draft || !field || document.activeElement === input) return;
        input.value = String(draft[field]);
        const readout = input.parentElement?.querySelector('[data-manual-readout]');
        if (readout) readout.textContent = `${draft[field]}%`;
    });
    for (const paint of strokePainters.values()) paint();
}

function setManualKeepalive(on) {
    if (on) {
        if (manualKeepalive) return;
        // Inside the host's hold window, so a slider that is not moving
        // stays at that level. A frozen page stops sending and the host
        // eases the toys off.
        manualKeepalive = setInterval(refreshManualHold, 80);
        return;
    }
    if (manualKeepalive) {
        clearInterval(manualKeepalive);
        manualKeepalive = null;
    }
}

function refreshManualHold() {
    if (!manualDriving) return;
    if (manualPatternOn) {
        if (!manualPatternCmd) return;
        sendControllerCommand({ ...manualPatternCmd, epoch: manualEpoch, refresh: true });
        return;
    }
    let moving = false;
    for (const draft of ownedDrafts()) {
        if (draft.speed > 0 || draft.level > 0 || Number.isFinite(draft.position)) moving = true;
    }
    if (moving) scheduleManualFrame(false);
}

function scheduleManualFrame(urgent = false) {
    const send = () => {
        manualSendTimer = null;
        if (!manualDriving) return;
        // A downward move takes a new epoch so a frame already in flight
        // cannot put the speed back up.
        if (urgent) manualEpoch += 1;
        if (loopingDevices().length) {
            publishDrawnLoops();
            return;
        }
        manualPatternOn = false;
        manualPatternCmd = null;
        sendControllerCommand({
            type: 'MANUAL_FRAME',
            epoch: manualEpoch,
            urgent,
            devices: ownedDrafts()
        });
    };
    if (urgent) {
        if (manualSendTimer) {
            clearTimeout(manualSendTimer);
            manualSendTimer = null;
        }
        send();
        return;
    }
    if (manualSendTimer) return;
    manualSendTimer = setTimeout(send, 50);
}

function addManualSlider(parent, device, field, label) {
    const draft = ensureDraft(device);
    const row = document.createElement('label');
    row.className = 'block space-y-1';
    const head = document.createElement('span');
    head.className = 'flex justify-between text-[10px] font-semibold text-slate-300';
    const name = document.createElement('span');
    name.textContent = label;
    const readout = document.createElement('span');
    readout.className = 'font-mono text-purple-300';
    readout.setAttribute('data-manual-readout', field);
    readout.textContent = `${draft[field]}%`;
    head.append(name, readout);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.value = String(draft[field]);
    input.className = 'w-full h-8 accent-purple-400 cursor-pointer';
    input.setAttribute('data-manual-id', device.id);
    input.setAttribute('data-manual-field', field);
    input.addEventListener('input', () => {
        const value = Number(input.value);
        const dropping = value < draft[field];
        delete draft.position;
        draft[field] = value;
        readout.textContent = `${value}%`;
        writeDraftInputs();
        pushViz(device.id, loopMagnitude(device));
        scheduleManualFrame(dropping || value === 0);
    });
    const ticks = document.createElement('div');
    ticks.className = 'flex justify-between text-[8px] font-mono text-slate-500 px-0.5';
    ticks.setAttribute('aria-hidden', 'true');
    for (const mark of [0, 20, 40, 60, 80, 100]) {
        const n = document.createElement('span');
        n.textContent = String(mark);
        ticks.append(n);
    }
    row.append(head, input, ticks);
    parent.append(row);
}

function addStrokeRange(parent, device) {
    const draft = ensureDraft(device);
    const wrap = document.createElement('div');
    wrap.className = 'space-y-1';
    const head = document.createElement('span');
    head.className = 'flex justify-between text-[10px] font-semibold text-slate-300';
    const name = document.createElement('span');
    name.textContent = 'Stroke';
    const readout = document.createElement('span');
    readout.className = 'font-mono text-purple-300';
    readout.setAttribute('data-manual-readout', 'stroke');
    head.append(name, readout);
    const track = document.createElement('div');
    track.className = 'relative h-10 touch-none';
    track.setAttribute('data-stroke-range', device.id);
    const rail = document.createElement('div');
    rail.className = 'absolute left-3 right-3 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-slate-800';
    const fill = document.createElement('div');
    fill.className = 'absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-purple-400';
    fill.setAttribute('data-stroke-fill', '');
    const place = () => {
        readout.textContent = `${draft.strokeMin}–${draft.strokeMax}%`;
        fill.style.left = `calc(0.75rem + (100% - 1.5rem) * ${draft.strokeMin / 100})`;
        fill.style.width = `calc((100% - 1.5rem) * ${(draft.strokeMax - draft.strokeMin) / 100})`;
        for (const thumb of track.querySelectorAll('[data-stroke-thumb]')) {
            const which = thumb.getAttribute('data-stroke-thumb');
            const value = which === 'min' ? draft.strokeMin : draft.strokeMax;
            thumb.style.left = `calc(0.75rem + (100% - 1.5rem) * ${value / 100})`;
            thumb.setAttribute('aria-valuenow', String(value));
        }
    };
    const thumb = (which) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border-2 border-purple-400 shadow cursor-grab';
        btn.style.zIndex = which === 'max' ? '2' : '1';
        btn.setAttribute('data-stroke-thumb', which);
        btn.setAttribute('role', 'slider');
        btn.setAttribute('aria-label', which === 'min' ? 'Stroke from' : 'Stroke to');
        btn.setAttribute('aria-valuemin', '0');
        btn.setAttribute('aria-valuemax', '100');
        const apply = (value, urgent) => {
            const before = draft.strokeMax - draft.strokeMin;
            const ordered = orderStroke(draft.strokeMin, draft.strokeMax, which, value);
            delete draft.position;
            draft.strokeMin = ordered.strokeMin;
            draft.strokeMax = ordered.strokeMax;
            place();
            const shrinking = (draft.strokeMax - draft.strokeMin) < before;
            scheduleManualFrame(urgent || shrinking);
        };
        const valueFromEvent = (event) => {
            const rect = track.getBoundingClientRect();
            const span = Math.max(1, rect.width - 24);
            const x = event.clientX - rect.left - 12;
            return Math.round(Math.max(0, Math.min(100, (x / span) * 100)));
        };
        btn.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            btn.setPointerCapture(event.pointerId);
            const move = (ev) => apply(valueFromEvent(ev), false);
            const up = () => {
                btn.removeEventListener('pointermove', move);
                btn.removeEventListener('pointerup', up);
                btn.removeEventListener('pointercancel', up);
            };
            btn.addEventListener('pointermove', move);
            btn.addEventListener('pointerup', up);
            btn.addEventListener('pointercancel', up);
        });
        btn.addEventListener('keydown', (event) => {
            const step = event.shiftKey ? 10 : 1;
            const current = which === 'min' ? draft.strokeMin : draft.strokeMax;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                event.preventDefault();
                apply(current - step, true);
            } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                event.preventDefault();
                apply(current + step, true);
            }
        });
        return btn;
    };
    track.append(rail, fill, thumb('min'), thumb('max'));
    wrap.append(head, track);
    parent.append(wrap);
    strokePainters.set(device.id, place);
    place();
}

function styleForDevice(id) {
    return deviceStyles.get(id) || state.teaseMode || 'classic';
}

function modeOf(id) {
    const mode = deviceModes.get(id);
    return mode === 'float' || mode === 'loop' || mode === 'traditional' ? mode : 'slider';
}

function dotDevices() {
    return manualDevices.filter((device) => manualOwned.has(device.id) && modeOf(device.id) !== 'traditional');
}

function loopingDevices() {
    return dotDevices().filter((device) => modeOf(device.id) === 'loop' && manualLoops.has(device.id));
}

function paintManualStyleButtons() {
    document.querySelectorAll('[data-style]').forEach((btn) => {
        const owner = btn.getAttribute('data-style-for');
        const mode = owner ? styleForDevice(owner) : (state.teaseMode || 'classic');
        const on = btn.getAttribute('data-style') === mode;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.className = on
            ? 'px-2 py-1 rounded-lg bg-purple-600 text-white text-[10px] font-bold cursor-pointer'
            : 'px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer';
    });
}

function pickPlayStyle(device, mode) {
    if (isRemoteViewer || !device || !device.id) return;
    deviceStyles.set(device.id, mode);
    paintManualStyleButtons();
    if (isRemoteController) sendControllerCommand({ type: 'MODE_CHANGE', mode, enabled: true, device: device.id });
    else updateEngine();
}

function setDeviceOwner(device, you) {
    if (you) {
        manualOwned.add(device.id);
        manualReleased.delete(device.id);
        const draft = ensureDraft(device);
        draft.speed = 0;
        draft.level = 0;
        delete draft.position;
    } else {
        manualOwned.delete(device.id);
        manualReleased.add(device.id);
    }
    manualPatternOn = false;
    manualPatternCmd = null;
    writeDraftInputs();
    document.querySelectorAll(`[data-own-for="${CSS.escape(device.id)}"]`).forEach((btn) => {
        const on = btn.getAttribute('data-own') === 'you' ? you : !you;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.className = on
            ? 'px-2 py-1 text-[10px] font-bold bg-purple-600 text-white'
            : 'px-2 py-1 text-[10px] font-bold bg-slate-900 text-slate-400';
    });
    paintManualChrome();
    renderLoopLanes();
    ensureToySelection();
    scheduleManualFrame(true);
}

function renderManualDevices(devices) {
    const root = document.getElementById('manualDevices');
    if (!root) return;
    manualDevices = devices.filter((item) => item.connected && item.kind !== 'heart' && item.role !== 'off');
    let claimNew = false;
    for (const device of manualDevices) {
        if (!manualOwned.has(device.id) && !manualReleased.has(device.id)) {
            manualOwned.add(device.id);
            claimNew = true;
        }
    }
    const key = manualDevices.map((item) => `${item.id}:${item.kind}:${item.role}`).join('|');
    if (root.dataset.key === key) {
        root.dataset.count = String(manualDevices.length);
        if (claimNew && manualDriving) scheduleManualFrame(true);
        renderLoopLanes();
        ensureToySelection();
        return;
    }
    root.dataset.key = key;
    strokePainters.clear();
    root.replaceChildren();
    if (manualDevices.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'text-[10px] text-slate-400';
        empty.textContent = 'No toy is connected on their side yet. A stroker gets speed and one stroke bar. A vibrator gets one slider.';
        root.dataset.count = '0';
        root.append(empty);
        renderLoopLanes();
        return;
    }
    for (const device of manualDevices) {
        const you = manualOwned.has(device.id);
        const card = document.createElement('div');
        card.className = 'p-2.5 rounded-xl border border-slate-800 bg-slate-950 space-y-2 min-w-0';
        card.setAttribute('data-toy-card', device.id);
        card.addEventListener('click', (event) => {
            if (event.target.closest('button, input, [data-loop-lane], [data-stroke-range]')) return;
            selectToy(device.id);
        });
        const title = document.createElement('div');
        title.className = 'flex items-start justify-between gap-2';
        const name = document.createElement('span');
        name.className = 'text-xs font-bold text-slate-100 truncate';
        name.textContent = shortToyName(device.name);
        const role = document.createElement('span');
        role.className = 'text-[9px] uppercase tracking-wider text-slate-500 shrink-0';
        role.textContent = device.role;
        const modes = document.createElement('div');
        modes.className = 'flex shrink-0 overflow-hidden rounded-lg border border-slate-700';
        for (const choice of [['you', 'You'], ['edgeloop', 'EdgeLoop']]) {
            const picked = choice[0] === 'you' ? you : !you;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = choice[1];
            btn.setAttribute('data-own', choice[0]);
            btn.setAttribute('data-own-for', device.id);
            btn.setAttribute('aria-pressed', picked ? 'true' : 'false');
            btn.className = picked
                ? 'px-2 py-1 text-[10px] font-bold bg-purple-600 text-white'
                : 'px-2 py-1 text-[10px] font-bold bg-slate-900 text-slate-400';
            btn.addEventListener('click', () => setDeviceOwner(device, choice[0] === 'you'));
            modes.append(btn);
        }
        const corner = document.createElement('div');
        corner.className = 'min-w-0 flex flex-col gap-1';
        const toyModes = document.createElement('div');
        toyModes.className = 'flex flex-wrap gap-1';
        toyModes.setAttribute('data-toy-modes', device.id);
        for (const [mode, label] of [['slider', 'Slider'], ['float', 'Float'], ['loop', 'Loop'], ['traditional', 'Traditional']]) {
            const modeBtn = document.createElement('button');
            modeBtn.type = 'button';
            modeBtn.textContent = label;
            modeBtn.setAttribute('data-toy-mode', mode);
            modeBtn.setAttribute('data-toy-mode-for', device.id);
            modeBtn.addEventListener('click', () => setDeviceMode(device, mode));
            toyModes.append(modeBtn);
        }
        corner.append(name, role, toyModes);
        title.append(corner, modes);
        card.append(title);
        const stack = document.createElement('div');
        stack.className = 'grid min-h-[11rem] gap-1.5';
        stack.style.gridTemplateRows = '3fr 1fr';
        const controlWrap = document.createElement('div');
        controlWrap.className = 'relative min-h-[7.5rem]';
        const note = document.createElement('div');
        note.className = 'space-y-1.5' + (you ? ' hidden' : '');
        note.setAttribute('data-own-note', device.id);
        const noteText = document.createElement('p');
        noteText.className = 'text-[10px] text-slate-400 leading-snug';
        noteText.textContent = 'Pick a play style for this toy. Another toy on EdgeLoop can use a different one.';
        const styles = document.createElement('div');
        styles.className = 'flex flex-wrap gap-1';
        for (const [mode, label] of PLAY_STYLE_CHOICES) {
            const styleBtn = document.createElement('button');
            styleBtn.type = 'button';
            styleBtn.textContent = label;
            styleBtn.setAttribute('data-style', mode);
            styleBtn.setAttribute('data-style-for', device.id);
            styleBtn.addEventListener('click', () => pickPlayStyle(device, mode));
            styles.append(styleBtn);
        }
        note.append(noteText, styles);
        const controls = document.createElement('div');
        controls.className = 'space-y-2' + (you ? '' : ' hidden');
        controls.setAttribute('data-own-controls', device.id);
        const fields = controlsForKind(device.kind);
        if (device.kind === 'stroke') {
            const caption = document.createElement('p');
            caption.className = 'text-[10px] text-slate-500 leading-snug';
            caption.textContent = 'Speed is how fast it moves. The two dots are the bottom and the top of the stroke.';
            controls.append(caption);
        }
        if (fields.includes('speed')) addManualSlider(controls, device, 'speed', 'Speed');
        if (fields.includes('level')) addManualSlider(controls, device, 'level', controlLabel(device.kind));
        if (fields.includes('strokeMin') && fields.includes('strokeMax')) addStrokeRange(controls, device);
        const lane = document.createElement('div');
        lane.className = 'absolute inset-0 rounded-lg border border-slate-800 bg-slate-950 touch-none';
        lane.setAttribute('data-toy-lane', device.id);
        const scale = document.createElement('div');
        scale.className = 'absolute left-1 top-1 bottom-1 w-6 flex flex-col justify-between text-[8px] font-mono text-slate-500 text-right pointer-events-none';
        scale.setAttribute('aria-hidden', 'true');
        for (const mark of [100, 80, 60, 40, 20, 0]) {
            const n = document.createElement('span');
            n.textContent = String(mark);
            scale.append(n);
        }
        const track = document.createElement('div');
        track.className = 'absolute top-1 right-1 bottom-1 left-8 cursor-ns-resize';
        track.setAttribute('data-loop-lane', device.id);
        const fill = document.createElement('div');
        fill.className = 'absolute left-0 right-0 bottom-0 bg-purple-900/40 pointer-events-none';
        fill.setAttribute('data-loop-fill', device.id);
        const dot = document.createElement('div');
        dot.className = 'absolute left-1/2 -translate-x-1/2 w-[4.5rem] max-w-[80%] h-9 rounded-full bg-purple-500 border-2 border-white shadow-lg flex items-center justify-center px-1 pointer-events-none';
        dot.setAttribute('data-loop-dot', device.id);
        const bubble = document.createElement('span');
        bubble.className = 'text-[9px] font-bold text-white truncate leading-none';
        bubble.textContent = shortToyName(device.name);
        dot.append(bubble);
        track.append(fill);
        for (const mark of [100, 80, 60, 40, 20, 0]) {
            const line = document.createElement('div');
            line.className = 'absolute left-0 right-0 border-t border-dashed border-slate-500/80 pointer-events-none';
            line.style.top = `calc(${(100 - mark) / 100} * (100% - 2.75rem) + 1.125rem)`;
            line.setAttribute('aria-hidden', 'true');
            track.append(line);
        }
        track.append(dot);
        track.addEventListener('pointerdown', (event) => startLoopDrag(device, track, event));
        lane.append(scale, track);
        const chart = document.createElement('div');
        chart.className = 'relative h-full min-h-[2.75rem]';
        chart.setAttribute('data-toy-chart', device.id);
        const canvas = document.createElement('canvas');
        canvas.className = 'absolute inset-0 block w-full h-full rounded-md bg-slate-950 border border-slate-800';
        canvas.setAttribute('data-viz', device.id);
        chart.append(canvas);
        controlWrap.append(note, controls, lane);
        stack.append(controlWrap, chart);
        card.append(stack);
        root.append(card);
    }
    root.dataset.count = String(manualDevices.length);
    paintManualStyleButtons();
    renderLoopLanes();
    paintManualChrome();
    ensureToySelection();
    if (claimNew && manualDriving) scheduleManualFrame(true);
}

function patternPeaks() {
    return peaksFromValues(manualDevices.filter((device) => manualOwned.has(device.id)).map((device) => ensureDraft(device)));
}

function startManualPattern(id, extra = {}) {
    const devices = extra.devices || patternPeaks();
    if (!manualDriving || devices.length === 0) return;
    if (manualSendTimer) {
        clearTimeout(manualSendTimer);
        manualSendTimer = null;
    }
    manualEpoch += 1;
    manualPatternOn = true;
    manualVizStarted = Date.now();
    manualPatternCmd = {
        type: 'MANUAL_PATTERN',
        epoch: manualEpoch,
        id,
        periodMs: extra.periodMs || 2000,
        devices
    };
    if (extra.drawn) manualPatternCmd.drawn = extra.drawn;
    if (extra.tracks) manualPatternCmd.tracks = extra.tracks;
    if (extra.update) manualPatternCmd.update = true;
    if (extra.restart) manualPatternCmd.restart = extra.restart;
    sendControllerCommand(manualPatternCmd);
}

function publishDrawnLoops(restart) {
    const looping = new Set(loopingDevices().map((device) => device.id));
    const tracks = [];
    for (const [id, loop] of manualLoops) {
        if (looping.has(id)) tracks.push({ id, points: loop.points, periodMs: loop.periodMs });
    }
    if (!tracks.length) return;
    // Toys without a track play their own slider or float value alongside the loops.
    const devices = ownedDrafts().map((draft) => {
        const copy = { ...draft };
        if (looping.has(draft.id)) delete copy.position;
        return copy;
    });
    const updating = Boolean(manualPatternOn && manualPatternCmd && manualPatternCmd.id === 'drawn');
    startManualPattern('drawn', {
        periodMs: tracks[0].periodMs,
        tracks,
        devices,
        update: updating,
        restart: [].concat(restart || [])
    });
}

// "Lovense Hush" is shown as Hush. The Handy and other names stay whole.
function shortToyName(name) {
    const text = String(name || '').replace(/\s+/g, ' ').trim();
    const parts = text.split(' ');
    if (parts.length > 1 && parts[0].toLowerCase() === 'lovense') return parts.slice(1).join(' ');
    return text;
}

function selectedOwnedToy() {
    return manualDevices.find((device) => device.id === selectedToyId && manualOwned.has(device.id)) || null;
}

function paintToySelection() {
    document.querySelectorAll('[data-toy-card]').forEach((card) => {
        const on = card.getAttribute('data-toy-card') === selectedToyId && manualOwned.has(selectedToyId);
        card.setAttribute('data-selected', on ? 'yes' : 'no');
    });
    const label = document.getElementById('manualLoopTarget');
    if (!label) return;
    const device = selectedOwnedToy();
    label.textContent = device
        ? `Loops for ${shortToyName(device.name)}. Tap another box to switch. Save keeps this toy's loop.`
        : 'Tap a toy box, then a loop. Save keeps that toy\'s loop on this device.';
}

function ensureToySelection() {
    if (!selectedOwnedToy()) {
        const first = manualDevices.find((device) => manualOwned.has(device.id));
        selectedToyId = first ? first.id : '';
    }
    paintToySelection();
}

function selectToy(id) {
    if (!id || !manualOwned.has(id)) return;
    selectedToyId = id;
    paintToySelection();
}

// A loop button or Save acts on the toy box that is selected.
function playLoopOnToys(periodMs, shapeFor) {
    const device = selectedOwnedToy();
    const targets = device ? [device] : [];
    if (!manualDriving || !targets.length) {
        flashSaveLoopButton('Select a toy first');
        return;
    }
    cancelTouchReturn();
    const now = Date.now();
    for (const device of targets) {
        deviceModes.set(device.id, 'loop');
        const draft = ensureDraft(device);
        delete draft.position;
        manualLoops.set(device.id, { points: shapeFor(device), periodMs, startedAt: now });
    }
    manualTouchMode = 'loop';
    paintManualChrome();
    renderLoopLanes();
    startTouchViz();
    publishDrawnLoops(targets.map((device) => device.id));
}

function playBuiltInLoop(id) {
    playLoopOnToys(DEFAULT_PATTERN_MS, (device) => {
        const peak = peaksFromValues([ensureDraft(device)])[0];
        const field = controlsForKind(device.kind).includes('level') ? 'level' : 'speed';
        const top = field === 'level' ? peak.level : peak.speed;
        const levels = patternPreview(id, MAX_DRAWN_POINTS);
        return levels.map((value, index) => ({
            t: index / (levels.length - 1),
            [field]: Math.round((value * top) / 100)
        }));
    });
}

function paintManualChrome() {
    const owned = manualDevices.filter((device) => manualOwned.has(device.id));
    manualTraditional = owned.length > 0 && owned.every((device) => modeOf(device.id) === 'traditional');
    document.querySelectorAll('[data-own-controls]').forEach((el) => {
        const id = el.getAttribute('data-own-controls');
        const you = manualOwned.has(id);
        el.classList.toggle('hidden', !you || modeOf(id) !== 'traditional');
    });
    document.querySelectorAll('[data-own-note]').forEach((el) => {
        const id = el.getAttribute('data-own-note');
        el.classList.toggle('hidden', manualOwned.has(id));
    });
    document.querySelectorAll('[data-toy-lane]').forEach((el) => {
        const id = el.getAttribute('data-toy-lane');
        const you = manualOwned.has(id);
        el.classList.toggle('hidden', !you || modeOf(id) === 'traditional');
    });
    document.querySelectorAll('[data-toy-modes]').forEach((row) => {
        const id = row.getAttribute('data-toy-modes');
        const you = manualOwned.has(id);
        row.classList.toggle('hidden', !you);
    });
    document.querySelectorAll('[data-toy-mode]').forEach((btn) => {
        const id = btn.getAttribute('data-toy-mode-for');
        const on = manualOwned.has(id) && btn.getAttribute('data-toy-mode') === modeOf(id);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.className = on
            ? 'px-1.5 py-0.5 rounded-md bg-purple-600 text-white text-[9px] font-bold cursor-pointer'
            : 'px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-300 text-[9px] font-bold cursor-pointer';
    });
}

function applyModeToOwned(mode) {
    for (const device of manualDevices) {
        if (!manualOwned.has(device.id)) continue;
        if (mode !== 'loop') manualLoops.delete(device.id);
        deviceModes.set(device.id, mode);
        if (mode === 'traditional' || mode === 'slider') {
            const draft = ensureDraft(device);
            delete draft.position;
        }
    }
    if (mode !== 'loop') {
        manualPatternOn = false;
        manualPatternCmd = null;
        manualVizStarted = 0;
    }
    manualTouchMode = mode === 'float' ? 'float' : mode === 'loop' ? 'loop' : 'spring';
    paintManualChrome();
    renderLoopLanes();
    startTouchViz();
    scheduleManualFrame(true);
}

function setDeviceMode(device, mode) {
    if (!device || !manualOwned.has(device.id)) return;
    const prev = modeOf(device.id);
    const next = prev === mode ? 'slider' : mode;
    if (prev === 'loop' && next !== 'loop') manualLoops.delete(device.id);
    deviceModes.set(device.id, next);
    if (next === 'traditional' || next === 'slider') {
        const draft = ensureDraft(device);
        delete draft.position;
    }
    if (!loopingDevices().length) {
        manualPatternOn = false;
        manualPatternCmd = null;
        manualVizStarted = 0;
    }
    manualTouchMode = next === 'float' ? 'float' : next === 'loop' ? 'loop' : 'spring';
    paintManualChrome();
    renderLoopLanes();
    startTouchViz();
    if (next === 'slider' && prev === 'loop') easeToRest(device);
    else scheduleManualFrame(true);
}

function showSliderDots() {
    manualTraditional = false;
    paintManualChrome();
    renderLoopLanes();
    startTouchViz();
}

function setSliderMode() {
    applyModeToOwned('slider');
}

function setTraditional() {
    cancelTouchReturn();
    applyModeToOwned('traditional');
}

function setTouchMode(mode) {
    const owned = manualDevices.filter((device) => manualOwned.has(device.id));
    const all = owned.length > 0 && owned.every((device) => modeOf(device.id) === mode);
    applyModeToOwned(all ? 'slider' : mode);
}

function loopDevices() {
    return dotDevices();
}

function loopMagnitude(device) {
    const draft = ensureDraft(device);
    if (device.kind === 'stroke' && Number.isFinite(draft.position)) return draft.position;
    if (controlsForKind(device.kind).includes('level')) return draft.level;
    return draft.speed;
}

function placeLoopDot(id, value) {
    const dot = document.querySelector(`[data-loop-dot="${CSS.escape(id)}"]`);
    const v = Math.max(0, Math.min(100, Number(value) || 0));
    if (dot) dot.style.top = `calc(${(100 - v) / 100} * (100% - 2.75rem))`;
    const fill = document.querySelector(`[data-loop-fill="${CSS.escape(id)}"]`);
    if (fill) fill.style.height = `${v}%`;
    pushViz(id, v);
}

function renderLoopLanes() {
    for (const device of loopDevices()) placeLoopDot(device.id, loopMagnitude(device));
}

function loopSnapshot(t) {
    return {
        t,
        devices: loopDevices().map((device) => {
            const draft = ensureDraft(device);
            const point = { id: draft.id };
            if (device.kind === 'stroke' && Number.isFinite(draft.position)) point.position = draft.position;
            else if (controlsForKind(device.kind).includes('level')) point.level = draft.level;
            else point.speed = draft.speed;
            return point;
        })
    };
}

function applyLoopValue(device, value) {
    const draft = ensureDraft(device);
    if (device.kind === 'stroke') {
        draft.position = value;
        draft.speed = 0;
        draft.level = 0;
    } else if (controlsForKind(device.kind).includes('level')) {
        delete draft.position;
        draft.level = value;
    } else {
        delete draft.position;
        draft.speed = value;
    }
    placeLoopDot(device.id, value);
}

function pushViz(id, value) {
    const now = Date.now();
    const trail = vizTrail.get(id) || [];
    const last = trail[trail.length - 1];
    if (!last || now - last.t >= 40 || Math.abs(last.v - value) >= 1) trail.push({ t: now, v: value });
    const cutoff = now - 4000;
    while (trail.length && trail[0].t < cutoff) trail.shift();
    vizTrail.set(id, trail);
}

function cancelTouchReturn() {
    if (manualReturnTimer) {
        clearInterval(manualReturnTimer);
        manualReturnTimer = null;
    }
}

function syncDraftsFromPattern() {
    if (!manualPatternCmd || !manualPatternCmd.tracks) return;
    const frame = frameFromPattern(manualPatternCmd, Math.max(0, Date.now() - manualVizStarted));
    for (const output of frame.devices) {
        const device = manualDevices.find((item) => item.id === output.id);
        if (!device) continue;
        const value = Number.isFinite(Number(output.position)) ? output.position
            : Number.isFinite(Number(output.level)) ? output.level
            : output.speed;
        applyLoopValue(device, value);
    }
}

function easeToRest(devices) {
    const list = (Array.isArray(devices) ? devices : [devices]).map((device) => ({
        device,
        from: loopMagnitude(device)
    }));
    const began = Date.now();
    cancelTouchReturn();
    const tick = () => {
        const k = Math.min(1, (Date.now() - began) / 450);
        for (const item of list) {
            const value = Math.round(item.from * (1 - k));
            applyLoopValue(item.device, value);
            if (k >= 1 && item.device.kind === 'stroke') {
                const draft = ensureDraft(item.device);
                draft.position = 0;
                draft.speed = 0;
                draft.level = 0;
            }
        }
        scheduleManualFrame(k >= 1);
        if (k >= 1) cancelTouchReturn();
    };
    manualReturnTimer = setInterval(tick, 50);
    tick();
}

function startLoopDrag(device, lane, event) {
    if (!manualDriving || modeOf(device.id) === 'traditional') return;
    selectToy(device.id);
    event.preventDefault();
    lane.setPointerCapture(event.pointerId);
    cancelTouchReturn();
    if (modeOf(device.id) === 'loop') {
        manualLoops.delete(device.id);
        if (loopingDevices().length) publishDrawnLoops();
        else {
            manualPatternOn = false;
            manualPatternCmd = null;
            manualVizStarted = 0;
        }
    }
    const valueOf = (ev) => {
        const rect = lane.getBoundingClientRect();
        const y = rect.height ? (ev.clientY - rect.top) / rect.height : 1;
        return Math.round(Math.max(0, Math.min(100, (1 - Math.max(0, Math.min(1, y))) * 100)));
    };
    const started = Date.now();
    applyLoopValue(device, valueOf(event));
    manualGesture = { deviceId: device.id, started, samples: [loopSnapshot(0)] };
    scheduleManualFrame(true);
    const move = (ev) => {
        if (!manualGesture) return;
        applyLoopValue(device, valueOf(ev));
        manualGesture.samples.push(loopSnapshot(Date.now() - started));
        scheduleManualFrame(false);
    };
    const finish = () => {
        lane.removeEventListener('pointermove', move);
        lane.removeEventListener('pointerup', finish);
        lane.removeEventListener('pointercancel', finish);
        if (!manualGesture) return;
        const samples = manualGesture.samples;
        const elapsed = Date.now() - manualGesture.started;
        manualGesture = null;
        const moved = samples.some((sample) => {
            const first = samples[0].devices.find((item) => item.id === device.id);
            const current = sample.devices.find((item) => item.id === device.id);
            if (!first || !current) return false;
            const a = first.position ?? first.level ?? first.speed ?? 0;
            const b = current.position ?? current.level ?? current.speed ?? 0;
            return Math.abs(a - b) >= 3;
        });
        const action = touchRelease(modeOf(device.id) === 'float' ? 'float' : modeOf(device.id) === 'loop' ? 'loop' : 'spring', moved);
        if (action === 'loop') {
            const mine = samples.map((sample) => ({
                t: sample.t,
                devices: (sample.devices || []).filter((item) => item.id === device.id)
            }));
            const loop = loopFromTracks(mine, elapsed);
            const track = loop && loop.tracks && loop.tracks[0];
            if (track) {
                manualLoops.set(device.id, {
                    points: track.points,
                    periodMs: loop.periodMs,
                    startedAt: Date.now()
                });
                publishDrawnLoops(device.id);
                return;
            }
        }
        if (action === 'hold') {
            scheduleManualFrame(true);
            return;
        }
        easeToRest(device);
    };
    lane.addEventListener('pointermove', move);
    lane.addEventListener('pointerup', finish);
    lane.addEventListener('pointercancel', finish);
}

function paintVizCanvas(canvas) {
    const id = canvas.getAttribute('data-viz');
    const width = canvas.clientWidth || 80;
    const height = canvas.clientHeight || 40;
    const dpr = window.devicePixelRatio || 1;
    const pxW = Math.max(1, Math.floor(width * dpr));
    const pxH = Math.max(1, Math.floor(height * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const yOf = (value) => {
        const pad = 3;
        const v = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
        return pad + (1 - v) * (height - pad * 2);
    };
    const loop = manualLoops.get(id);
    const pattern = loop && loop.points && loop.points.length ? loop : (
        manualPatternOn && manualPatternCmd && Array.isArray(manualPatternCmd.tracks)
            ? manualPatternCmd.tracks.find((track) => track.id === id)
            : null
    );
    if (pattern && pattern.points.length) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        pattern.points.forEach((point, index) => {
            const value = point.position ?? point.level ?? point.speed ?? 0;
            const x = point.t * width;
            const y = yOf(value);
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        return;
    }
    const trail = vizTrail.get(id) || [];
    if (!trail.length) return;
    const now = Date.now();
    const windowMs = 2000;
    const start = now - windowMs;
    const xOf = (t) => ((t - start) / windowMs) * width;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    let drawing = false;
    const hold = (x, y) => {
        if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
        } else ctx.lineTo(x, y);
    };
    for (let i = 0; i < trail.length; i += 1) {
        const point = trail[i];
        const x = xOf(point.t);
        const y = yOf(point.v);
        if (x < 0) {
            const next = trail[i + 1];
            if (!next) {
                hold(0, y);
                continue;
            }
            const nx = xOf(next.t);
            if (nx <= 0) continue;
            const span = nx - x;
            const k = span <= 0 ? 1 : (0 - x) / span;
            hold(0, y + (yOf(next.v) - y) * k);
            continue;
        }
        hold(Math.min(width, x), y);
    }
    const last = trail[trail.length - 1];
    // Hold the latest level to the right edge. A dot parked on the last
    // sample slides left until the next sample and snaps back, which at
    // idle looks like it is bouncing off the side.
    hold(width, yOf(last.v));
    ctx.stroke();
}

function pointOnLoop(loop, now) {
    const period = Math.max(1, Number(loop.periodMs) || 1);
    const elapsed = Math.max(0, now - (loop.startedAt || now));
    const t = (elapsed % period) / period;
    const points = loop.points || [];
    if (!points.length) return 0;
    if (t <= points[0].t) return points[0].position ?? points[0].level ?? points[0].speed ?? 0;
    for (let i = 1; i < points.length; i += 1) {
        const b = points[i];
        const a = points[i - 1];
        if (t <= b.t) {
            const span = b.t - a.t;
            const k = span <= 0 ? 1 : (t - a.t) / span;
            const av = a.position ?? a.level ?? a.speed ?? 0;
            const bv = b.position ?? b.level ?? b.speed ?? 0;
            return Math.round(av + (bv - av) * k);
        }
    }
    const last = points[points.length - 1];
    return last.position ?? last.level ?? last.speed ?? 0;
}

function paintTouchViz() {
    const now = Date.now();
    if (manualLoops.size) {
        for (const [id, loop] of manualLoops) placeLoopDot(id, pointOnLoop(loop, now));
    } else if (manualPatternOn && manualPatternCmd) {
        const frame = frameFromPattern(manualPatternCmd, Math.max(0, now - manualVizStarted));
        for (const output of frame.devices) {
            const value = Number.isFinite(Number(output.position)) ? output.position
                : Number.isFinite(Number(output.level)) ? output.level
                : output.speed;
            placeLoopDot(output.id, value);
        }
    }
    document.querySelectorAll('[data-viz]').forEach((canvas) => paintVizCanvas(canvas));
}

function startTouchViz() {
    if (manualVizRaf || typeof requestAnimationFrame !== 'function') return;
    const tick = () => {
        manualVizRaf = requestAnimationFrame(tick);
        if (!manualDriving || !dotDevices().length || manualVizFrozen) return;
        paintTouchViz();
    };
    manualVizRaf = requestAnimationFrame(tick);
}

function stopTouchViz() {
    if (manualVizRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(manualVizRaf);
    manualVizRaf = 0;
}

const CUSTOM_LOOP_KEY = 'edgeloop_custom_loops';

function loadCustomLoops() {
    return sanitizeCustomLoops(safeParse(CUSTOM_LOOP_KEY, []));
}

function storeCustomLoops(loops) {
    safeSet(CUSTOM_LOOP_KEY, sanitizeCustomLoops(loops));
}

function sparkButton(label, levels, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-100 cursor-pointer';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 36 14');
    svg.setAttribute('width', '36');
    svg.setAttribute('height', '14');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const d = levels.map((level, index) => {
        const x = levels.length === 1 ? 0 : (index / (levels.length - 1)) * 36;
        const y = 13 - (Math.max(0, Math.min(100, level)) / 100) * 12;
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    const text = document.createElement('span');
    text.textContent = label;
    btn.append(svg, text);
    btn.addEventListener('click', onClick);
    return btn;
}

function playCustomLoop(loop) {
    playLoopOnToys(loop.periodMs, (device) => loop.points.map((point) => {
        const sample = { t: point.t };
        if (device.kind === 'stroke') sample.position = point.level;
        else if (controlsForKind(device.kind).includes('level')) sample.level = point.level;
        else sample.speed = point.level;
        return sample;
    }));
}

function flashSaveLoopButton(text) {
    const btn = document.getElementById('manualSaveLoopBtn');
    if (!btn) return;
    btn.textContent = text;
    clearTimeout(btn._resetTimer);
    btn._resetTimer = setTimeout(() => { btn.textContent = 'Save this loop'; }, 2200);
}

function saveCurrentLoop() {
    const device = selectedOwnedToy();
    if (!device) {
        flashSaveLoopButton('Select a toy first');
        return;
    }
    const loop = manualLoops.get(device.id);
    const entryName = shortToyName(device.name);
    if (!loop || modeOf(device.id) !== 'loop') {
        flashSaveLoopButton(`Draw a loop on ${entryName} first`);
        return;
    }
    const points = (loop.points || []).map((point) => ({
        t: point.t,
        level: point.position ?? point.level ?? point.speed ?? 0
    })).filter((point) => Number.isFinite(point.t) && Number.isFinite(point.level));
    if (points.length < 2) return;
    const named = typeof window.prompt === 'function' ? window.prompt(`Name the loop for ${entryName}`, 'My loop') : 'My loop';
    const name = String(named || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!name) return;
    const saved = loadCustomLoops();
    const id = `c${Date.now().toString(36)}`.slice(0, 24);
    saved.push({ id, name, periodMs: loop.periodMs || 2000, points });
    storeCustomLoops(saved.slice(-12));
    renderCustomLoopButtons();
    flashSaveLoopButton('Saved on this device');
}

function deleteCustomLoop(id, name) {
    const sure = typeof window.confirm !== 'function' || window.confirm(`Delete ${name}? This only removes it from this device.`);
    if (!sure) return;
    storeCustomLoops(loadCustomLoops().filter((loop) => loop.id !== id));
    renderCustomLoopButtons();
}

function renderCustomLoopButtons() {
    const patterns = document.getElementById('manualPatterns');
    if (!patterns) return;
    patterns.querySelectorAll('[data-custom-loop]').forEach((node) => node.remove());
    for (const loop of loadCustomLoops()) {
        const wrap = document.createElement('span');
        wrap.className = 'inline-flex items-stretch';
        wrap.setAttribute('data-custom-loop', loop.id);
        const btn = sparkButton(loop.name, loop.points.map((point) => point.level), () => playCustomLoop(loop));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Delete ${loop.name}`);
        remove.className = 'px-1.5 rounded-r-lg border border-l-0 border-slate-700 bg-slate-900 hover:bg-rose-950 text-[12px] font-bold text-slate-300 hover:text-rose-200 cursor-pointer';
        remove.addEventListener('click', (event) => {
            event.stopPropagation();
            deleteCustomLoop(loop.id, loop.name);
        });
        btn.classList.add('rounded-r-none');
        wrap.append(btn, remove);
        patterns.append(wrap);
    }
}

function initManualPanel() {
    const patterns = document.getElementById('manualPatterns');
    if (patterns && !patterns.dataset.ready) {
        patterns.dataset.ready = 'yes';
        for (const choice of PATTERN_CHOICES) {
            const btn = sparkButton(choice.label, patternPreview(choice.id), () => playBuiltInLoop(choice.id));
            patterns.append(btn);
        }
        renderCustomLoopButtons();
    }
    document.getElementById('manualSaveLoopBtn')?.addEventListener('click', () => saveCurrentLoop());
    paintManualChrome();
}

function applyRemoteTelemetry(data) {
    if (!data || data.type !== 'TELEMETRY') return;
    const previousStatus = state.sessionStatus;
    lastTelemetryAt = Date.now();
    // Telemetry proves the data channel is alive even after a signalling
    // error, so the stale check stays armed.
    remoteLinkUp = true;
    if (remoteLinkLost || remoteRoleSuffix !== 'Live') {
        // Also clears a transient "Signalling lost" once frames keep coming.
        remoteLinkLost = false;
        setRemoteRoleStatus('Live');
        hideAlertBanner('remote');
    }
    if (data.hr !== undefined) state.hrCurrent = data.hr;
    if (data.hrSeen === true || data.hrSeen === false) state.hrReadingSeen = data.hrSeen;
    else if (data.hr !== undefined) state.hrReadingSeen = true;
    if (data.seconds !== undefined) state.sessionSeconds = data.seconds;
    if (data.chosenTargetSeconds !== undefined) state.chosenTargetSeconds = data.chosenTargetSeconds;
    if (data.sessionStatus !== undefined) state.sessionStatus = data.sessionStatus;
    if (data.edges !== undefined) state.edges = data.edges;
    if (data.pauses !== undefined) state.pauses = data.pauses;
    if (data.strokerSpeed !== undefined) state.strokerSpeed = data.strokerSpeed;
    if (data.prostateSpeed !== undefined) state.prostateSpeed = data.prostateSpeed;
    if (data.history !== undefined) state.history = data.history;
    if (data.minHr !== undefined) state.effectiveMinHr = data.minHr;
    if (data.maxHr !== undefined) state.effectiveMaxHr = data.maxHr;
    if (data.edgeTriggerHr !== undefined) state.edgeTriggerHr = data.edgeTriggerHr;
    // The Edge Training card and the pullback input are host settings, so a
    // remote page mirrors the host rather than its own localStorage. Until a
    // frame carries them they stay blank (see syncParamsUI), never a number
    // from this browser.
    renderRemoteHostSettings(data);
    // The HOLD TO badge is written by the host's engine loop, which never
    // runs here, so a remote page labels the chart's pullback line itself.
    const remoteHoldBadge = document.getElementById('edgeHoldBadge');
    const remoteHoldText = document.getElementById('edgeHoldText');
    const showHoldBadge = shouldDrawPullbackLine(state.edgeTriggerHr, state.effectiveMaxHr);
    if (remoteHoldText && showHoldBadge) remoteHoldText.textContent = `${state.edgeTriggerHr}`;
    remoteHoldBadge?.classList.toggle('hidden', !showHoldBadge);
    if (data.teaseMode !== undefined) state.teaseMode = data.teaseMode;
    if (data.gameMode === 'off') state.gameMode = null;
    else if (data.gameMode !== undefined) state.gameMode = data.gameMode;
    if (data.activeMode !== undefined) state.activeMode = data.activeMode;
    if (data.calibrationPass === 'primary' || data.calibrationPass === 'dual') state.calibrationPass = data.calibrationPass;
    else if (data.calibrationPass === 'off') state.calibrationPass = null;
    if (data.teaseMode !== undefined || data.gameMode !== undefined || data.activeMode !== undefined || data.calibrationPass !== undefined) {
        highlightModeCard();
        renderModeDetail();
        renderCalibration();
        renderCameEarlyButton();
    }
    if (data.orgasmMode !== undefined && data.orgasmMode !== state.orgasmMode) setOrgasmMode(data.orgasmMode);
    if (data.ready !== undefined) state.remoteHostReady = data.ready;
    // Watchdog state is rendered, never evaluated, on a remote page.
    if (data.hrSignal) {
        state.hrSignalState = data.hrSignal.status;
        state.hrNoContact = data.hrSignal.noContact;
        renderHrSignal({
            status: state.hrSignalState,
            noContact: state.hrNoContact,
            sinceValidMs: data.hrSignal.silentMs
        });
    }
    checkReadiness();

    paintLiveHr();
    const maxInput = document.getElementById('maxHr');
    if (maxInput) maxInput.value = state.effectiveMaxHr;
    const strokerVal = document.getElementById('strokerVal');
    const strokerBar = document.getElementById('strokerBar');
    const prostateVal = document.getElementById('prostateVal');
    const prostateBar = document.getElementById('prostateBar');
    if (strokerVal) strokerVal.textContent = `${Math.round(state.strokerSpeed)}%`;
    if (strokerBar) strokerBar.style.width = `${state.strokerSpeed}%`;
    if (prostateVal) prostateVal.textContent = `${Math.round(state.prostateSpeed)}%`;
    if (prostateBar) prostateBar.style.width = `${state.prostateSpeed}%`;
    const edgeEl = document.getElementById('edgeCount');
    const pauseEl = document.getElementById('pauseCount');
    if (edgeEl) edgeEl.textContent = state.edges;
    if (pauseEl) pauseEl.textContent = state.pauses;
    updateTimerDisplay();
    redrawChart();
    if (Array.isArray(data.devices)) {
        state.remoteToyReady = data.devices.some((item) => item && item.connected && item.kind !== 'heart' && item.role !== 'off');
        paintRemoteDevices(data.devices);
        if (isRemoteController) renderManualDevices(data.devices);
    }
    if (data.intensity !== undefined && document.activeElement?.id !== 'intensitySlider') {
        state.intensityValue = data.intensity;
        paintIntensity(data.intensity);
    }
    const slowInput = document.getElementById('speedSlowestInput');
    const fastInput = document.getElementById('speedFastestInput');
    if (slowInput && data.speedSlowest !== undefined && document.activeElement !== slowInput) slowInput.value = String(data.speedSlowest);
    if (fastInput && data.speedFastest !== undefined && document.activeElement !== fastInput) fastInput.value = String(data.speedFastest);
    if (typeof data.manual === 'boolean' && isRemoteController) setManualModeUi(data.manual, true);
    if (isRemoteController) {
        const live = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN';
        const wasLive = previousStatus === 'RUNNING' || previousStatus === 'RAMPDOWN';
        if (live) manualVizFrozen = false;
        else if (wasLive) manualVizFrozen = true;
    }
    lockRemoteControls();
}

// A remote page renders the host's game settings; it never computes them.
function renderRemoteHostSettings(data) {
    const trainHold = document.getElementById('trainHoldSecondsInput');
    const trainEdges = document.getElementById('trainEdgesInput');
    const holdInput = document.getElementById('edgeHoldPercentInput');
    if (trainHold && data.trainHoldSeconds !== undefined) trainHold.value = data.trainHoldSeconds;
    if (trainEdges && data.trainEdges !== undefined) trainEdges.value = data.trainEdges;
    if (holdInput && data.edgeHoldPercent !== undefined) holdInput.value = data.edgeHoldPercent;
}

function syncTelemetry() {
    if (isRemotePage) return;
    const readiness = hardwareReadiness();
    deviceCatalog = sharedDeviceCatalog();
    const telemetry = {
        type: 'TELEMETRY',
        hr: state.hrCurrent,
        hrSeen: Boolean(state.hrReadingSeen),
        seconds: state.sessionSeconds,
        chosenTargetSeconds: state.chosenTargetSeconds,
        sessionStatus: state.sessionStatus,
        edges: state.edges,
        pauses: state.pauses,
        strokerSpeed: state.strokerSpeed,
        prostateSpeed: state.prostateSpeed,
        history: state.history,
        // The WORKING limits after every offset, so remote charts draw the
        // guide lines where edges really trigger.
        minHr: state.effectiveMinHr,
        maxHr: state.effectiveMaxHr,
        edgeTriggerHr: state.edgeTriggerHr,
        activeMode: state.activeMode,
        teaseMode: state.teaseMode,
        gameMode: state.gameMode || 'off',
        calibrationPass: state.calibrationPass === 'dual' ? 'dual' : state.calibrationPass === 'primary' ? 'primary' : 'off',
        // The host's game settings. A remote page holds its own persisted
        // copies of these; without them on the wire the Edge Training card a
        // partner is reading quotes THEIR numbers for the wearer's session.
        trainHoldSeconds: clampTrainHoldSeconds(advancedSettings.trainHoldSeconds),
        trainEdges: clampTrainEdges(advancedSettings.trainEdges),
        edgeHoldPercent: clampEdgeHoldPercent(advancedSettings.edgeHoldPercent),
        orgasmMode: state.orgasmMode,
        ready: readiness.hrReady && readiness.toyReady,
        manual: Boolean(manualLatch),
        intensity: state.intensityValue,
        speedSlowest: clampSpeedBound(advancedSettings.speedSlowest, 0),
        speedFastest: clampSpeedBound(advancedSettings.speedFastest, 100),
        strokeMin: clampSpeedBound(state.strokeMin, 0),
        strokeMax: clampSpeedBound(state.strokeMax, 100),
        devices: deviceCatalog,
        hrSignal: {
            status: state.hrSignalState,
            noContact: state.hrNoContact,
            silentMs: state.hrSignalSilentMs
        }
    };
    broadcastPeerTelemetry(telemetry);
    pushAgentTelemetry(telemetry);
    pushAgentState();
}

// Copy a share link. navigator.clipboard only exists in secure contexts
// (https / localhost): on plain http over a LAN fall back to selecting the
// field and execCommand('copy'). Never throws; when even that fails the
// text is left selected so the user can copy it by hand.
async function copyLinkFrom(inputId, btnId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (!input || !input.value) return false;
    let copied = false;
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(input.value);
            copied = true;
        }
    } catch (e) {
        copied = false;
    }
    if (!copied) {
        try {
            input.focus();
            input.select();
            input.setSelectionRange(0, input.value.length);
            copied = typeof document.execCommand === 'function' && document.execCommand('copy');
        } catch (e) {
            copied = false;
        }
    }
    if (btn) {
        btn.textContent = copied ? 'Copied!' : 'Select & copy';
        setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
    }
    if (!copied) {
        try {
            input.focus();
            input.select();
        } catch (e) { /* nothing more to do */ }
    }
    return copied;
}

document.getElementById('controlleeCopyBtn')?.addEventListener('click', () => {
    copyLinkFrom('controlleeShareUrl', 'controlleeCopyBtn').catch(() => {});
});
document.getElementById('agentCopyBtn')?.addEventListener('click', () => {
    copyLinkFrom('agentShareUrl', 'agentCopyBtn').catch(() => {});
});

let loadedScriptHash = '';
function storedScriptOffsets() {
    try {
        return readOffsets(JSON.parse(safeGet(SCRIPT_OFFSETS_STORAGE_KEY, '') || 'null'));
    } catch (e) {
        return {};
    }
}
function storedClimaxMarks() {
    try {
        return readClimaxMarks(JSON.parse(safeGet(SCRIPT_CLIMAX_STORAGE_KEY, '') || 'null'));
    } catch (e) {
        return {};
    }
}
if (!isRemotePage && scriptFeed && document.getElementById('playerVideo')) {
    const byId = (id) => document.getElementById(id);
    player = createPlayer({
        feed: scriptFeed,
        els: {
            video: byId('playerVideo'),
            stage: byId('playerStage'),
            stageEmpty: byId('playerStageEmpty'),
            hud: byId('playerHud'),
            hudHr: byId('hudHr'),
            hudMark: byId('hudMark'),
            hudPhase: byId('hudPhase'),
            hudEdges: byId('hudEdges'),
            hudTimer: byId('hudTimer'),
            hudPrimary: byId('hudPrimary'),
            hudSecondary: byId('hudSecondary'),
            hudNotice: byId('hudNotice'),
            hudBar: byId('hudBar'),
            hudPause: byId('hudPauseBtn'),
            hudStop: byId('hudStopBtn'),
            hudExit: byId('hudExitBtn'),
            hudSeek: byId('hudSeek'),
            hudVolume: byId('hudVolume'),
            hudMute: byId('hudMuteBtn'),
            climaxList: byId('playerClimaxList'),
            fileInput: byId('playerFileInput'),
            chooseBtn: byId('playerChooseBtn'),
            primaryBtn: byId('playerPrimaryBtn'),
            primaryInput: byId('playerPrimaryInput'),
            secondaryBtn: byId('playerSecondaryBtn'),
            secondaryInput: byId('playerSecondaryInput'),
            bothBtn: byId('playerBothBtn'),
            clearScriptsBtn: byId('playerClearScriptsBtn'),
            heatmap: byId('playerHeatmap'),
            heatmapHint: byId('playerHeatmapHint'),
            clearBtn: byId('playerClearBtn'),
            dropZone: byId('playerDrop'),
            packRow: byId('playerPackRow'),
            packSelect: byId('playerPackSelect'),
            pairList: byId('playerPairList'),
            error: byId('playerError'),
            playBtn: byId('playerPlayBtn'),
            muteBtn: byId('playerMuteBtn'),
            seek: byId('playerSeek'),
            scrub: byId('playerScrub'),
            seekThumb: byId('playerSeekThumb'),
            seekHeat: byId('playerSeekHeat'),
            markBtn: byId('playerMarkBtn'),
            time: byId('playerTime'),
            offsetMinus: byId('playerOffsetMinus'),
            offsetPlus: byId('playerOffsetPlus'),
            offsetValue: byId('playerOffsetValue'),
            theaterBtn: byId('playerTheaterBtn'),
            fullscreenBtn: byId('playerFullscreenBtn'),
            formatHint: byId('playerFormatHint'),
            videoUrl: byId('playerVideoUrl'),
            videoUrlBtn: byId('playerVideoUrlBtn')
        },
        handlers: {
            transport: () => ({
                coupled: videoCoupled({
                    activeMode: state.activeMode,
                    hasTrack: Boolean(scriptFeed?.hasTrack()),
                    hasVideo: Boolean(player?.hasVideo())
                }),
                sessionStatus: state.sessionStatus
            }),
            canChangeFiles: () => (state.activeMode === 'script' && (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'PAUSED' || state.sessionStatus === 'RAMPDOWN')
                ? 'Press STOP before changing the files.'
                : null),
            onScript: (script) => {
                loadedScriptHash = script.hash || '';
                scriptFeed.setTrack(script.track, script.meta);
                player?.setOffset(offsetFor(storedScriptOffsets(), script.hash));
                loadedClimaxMarks = climaxMarksFor(storedClimaxMarks(), script.hash);
                player?.setClimaxMarks(loadedClimaxMarks);
                if (state.teaseMode !== 'script') strokeBeforeScript = state.teaseMode || 'classic';
                applyModeSelection('script');
                channelConfig = 'primary';
                paintPlayerChannels();
                checkReadiness();
            },
            onSecondary: (script) => {
                secondaryTrack = script.track || null;
                channelConfig = 'secondary';
                paintPlayerChannels();
            },
            onSecondaryCleared: () => {
                secondaryTrack = null;
                paintPlayerChannels();
            },
            onClimax: (marks) => {
                loadedClimaxMarks = Array.isArray(marks) ? marks.slice() : [];
                if (!loadedScriptHash) return;
                const next = rememberClimaxMarks(storedClimaxMarks(), loadedScriptHash, loadedClimaxMarks, Date.now());
                safeSet(SCRIPT_CLIMAX_STORAGE_KEY, JSON.stringify(next));
            },
            onScriptCleared: () => {
                loadedScriptHash = '';
                loadedClimaxMarks = [];
                scriptFeed.setTrack(null);
                if (state.teaseMode === 'script') {
                    applyModeSelection(strokeBeforeScript && strokeBeforeScript !== 'script' ? strokeBeforeScript : 'classic');
                } else syncFollowScript();
                paintPlayerChannels();
                checkReadiness();
            },
            onImmersive: (on) => placeSessionControls(Boolean(on)),
            onControlActivity: () => syncSessionControlChrome(),
            onPlayRequest: () => playPauseBtn?.click(),
            onPauseRequest: () => {
                if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') pauseSession('Paused.', 'player');
            },
            onEnded: () => {
                const live = state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN' || state.sessionStatus === 'PAUSED';
                if (!live) return;
                if (advancedSettings.scriptContinueAfterVideo) {
                    continueAfterVideo();
                    return;
                }
                if (state.activeMode === 'survival') return;
                if (state.sessionStatus === 'RUNNING' && !state.endgameFired) {
                    state.scriptVideoClock = true;
                    state.chosenTargetSeconds = Math.max(1, state.sessionSeconds);
                    state.endgameFired = true;
                    handleTargetTimeReached();
                }
            },
            onDuration: () => {
                if (state.sessionStatus !== 'RUNNING' || state.endgameFired) return;
                if (advancedSettings.scriptContinueAfterVideo) return;
                if (!(state.activeMode === 'script' || state.teaseMode === 'script')) return;
                applyVideoSessionLength();
                updateTimerDisplay();
            },
            onStall: (seconds) => {
                if (state.activeMode === 'script' && state.sessionStatus === 'RUNNING') triggerDisconnectAlert(describeVideoStall(seconds), 'video');
            },
            onMediaError: (message) => {
                if (state.activeMode === 'script' && state.sessionStatus !== 'IDLE') triggerDisconnectAlert(`${message} Every toy was stopped and the session paused.`, 'video');
            },
            onOffset: (ms) => {
                if (!loadedScriptHash) return;
                const next = rememberOffset(storedScriptOffsets(), loadedScriptHash, ms, Date.now());
                safeSet(SCRIPT_OFFSETS_STORAGE_KEY, JSON.stringify(next));
            },
            onHudPause: () => { if (state.sessionStatus === 'RUNNING' || state.sessionStatus === 'RAMPDOWN') playPauseBtn?.click(); },
            onHudStop: () => stopBtn?.click(),
            onVideo: () => renderPlayerHardwareNotice(),
            onPlayButton: () => playPauseBtn?.click()
        }
    });
    // The desktop shell loads as its own module. It drives this player from
    // the headset clock, and it cannot see the binding above.
    window.edgeloopPlayer = player;
    const STROKE_MODEL_DETAILS = {
        cactus: 'Strokes get shorter as your heart rate climbs. At your edge, the toy skips strokes and the video keeps going.',
        keep: 'Strokes stay the shape in the file. Your heart rate only turns them down. A pause in the file is a real stop.'
    };
    function renderStrokeModel() {
        const model = advancedSettings.scriptStrokeModel === 'keep' ? 'keep' : 'cactus';
        document.querySelectorAll('.stroke-model-card').forEach((card) => {
            const on = card.getAttribute('data-stroke-model') === model;
            const check = card.querySelector('.stroke-model-check');
            const title = card.querySelector('.font-bold');
            if (on) {
                card.className = 'stroke-model-card text-left p-2 rounded-xl bg-purple-950/20 border border-purple-800 hover:border-purple-600 transition cursor-pointer flex flex-col justify-between';
                if (title) title.className = 'font-bold text-[11px] text-purple-300 flex justify-between items-center gap-1';
                check?.classList.remove('hidden');
            } else {
                card.className = 'stroke-model-card text-left p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition cursor-pointer flex flex-col justify-between';
                if (title) title.className = 'font-bold text-[11px] text-slate-200 flex justify-between items-center gap-1';
                check?.classList.add('hidden');
            }
        });
        const detail = document.getElementById('strokeModelDetail');
        if (detail) detail.textContent = STROKE_MODEL_DETAILS[model];
    }
    document.querySelectorAll('.stroke-model-card').forEach((card) => {
        card.addEventListener('click', () => {
            const next = card.getAttribute('data-stroke-model') === 'keep' ? 'keep' : 'cactus';
            advancedSettings.scriptStrokeModel = next;
            persistSettings();
            renderStrokeModel();
            updateEngine();
        });
    });
    renderStrokeModel();
    document.getElementById('playerFollowScript')?.addEventListener('change', () => {
        if (isRemoteViewer) {
            syncFollowScript();
            return;
        }
        const on = document.getElementById('playerFollowScript').checked;
        if (on) {
            if (state.teaseMode !== 'script') strokeBeforeScript = state.teaseMode || 'classic';
            applyModeSelection('script');
        } else if (state.teaseMode === 'script') {
            applyModeSelection(strokeBeforeScript && strokeBeforeScript !== 'script' ? strokeBeforeScript : 'classic');
        }
        syncFollowScript();
        if (isRemoteController) sendControllerCommand({ type: 'MODE_CHANGE', mode: state.teaseMode, enabled: true });
        else syncTelemetry();
    });
    function togglePlayer(force) {
        const section = document.getElementById('playerSection');
        const body = document.getElementById('playerBody');
        const header = document.getElementById('playerHeaderBtn');
        if (!section || !body) return;
        const open = typeof force === 'boolean' ? force : body.dataset.player !== 'on';
        section.classList.remove('hidden');
        body.classList.remove('hidden');
        if (!open && player && typeof player.leaveImmersive === 'function') player.leaveImmersive();
        header?.setAttribute('aria-expanded', open ? 'true' : 'false');
        placeSessionSetup(open);
        if (!open) channelConfig = null;
        paintPlayerChannels();
        paintAppMode();
    }
    closePlayerForMode = (open) => togglePlayer(open);
    function selectSolo() {
        if (!isRemotePage && sharingControl) stopSharing();
        togglePlayer(false);
    }
    function selectVideoPlayer() {
        if (!isRemotePage && sharingControl) stopSharing();
        togglePlayer(true);
    }
    document.getElementById('soloModeBtn')?.addEventListener('click', selectSolo);
    document.getElementById('playerHeaderBtn')?.addEventListener('click', selectVideoPlayer);
    document.getElementById('playerToggleBtn')?.addEventListener('click', () => togglePlayer());
    paintAppMode();
    document.getElementById('playerPrimaryConfigBtn')?.addEventListener('click', () => {
        channelConfig = channelConfig === 'primary' ? null : 'primary';
        paintPlayerChannels();
    });
    document.getElementById('playerSecondaryConfigBtn')?.addEventListener('click', () => {
        channelConfig = channelConfig === 'secondary' ? null : 'secondary';
        paintPlayerChannels();
    });
    document.getElementById('playerPrimaryEdgeBtn')?.addEventListener('click', () => {
        if (player?.script()) player.clearPrimary();
        else paintPlayerChannels();
    });
    document.getElementById('playerSecondaryEdgeBtn')?.addEventListener('click', () => {
        if (player?.secondary()) player.clearSecondaryScript();
        else paintPlayerChannels();
    });
    document.getElementById('playerClearPrimaryBtn')?.addEventListener('click', () => player?.clearPrimary());
    document.getElementById('playerClearSecondaryBtn')?.addEventListener('click', () => player?.clearSecondaryScript());
    function bindClimaxSeconds(id, read, write) {
        const input = document.getElementById(id);
        if (!input) return;
        input.value = String(read());
        input.addEventListener('change', () => {
            const next = write(input.value);
            input.value = String(next);
            persistSettings();
        });
    }
    bindClimaxSeconds(
        'scriptClimaxRampSeconds',
        () => clampClimaxPhaseSeconds(advancedSettings.scriptClimaxRampSeconds, DEFAULT_CLIMAX_RAMP_SECONDS),
        (value) => { advancedSettings.scriptClimaxRampSeconds = clampClimaxPhaseSeconds(value, DEFAULT_CLIMAX_RAMP_SECONDS); return advancedSettings.scriptClimaxRampSeconds; }
    );
    bindClimaxSeconds(
        'scriptClimaxSeconds',
        () => clampClimaxSeconds(advancedSettings.scriptClimaxSeconds),
        (value) => { advancedSettings.scriptClimaxSeconds = clampClimaxSeconds(value); return advancedSettings.scriptClimaxSeconds; }
    );
    bindClimaxSeconds(
        'scriptClimaxEaseSeconds',
        () => clampClimaxPhaseSeconds(advancedSettings.scriptClimaxEaseSeconds, DEFAULT_CLIMAX_EASE_SECONDS),
        (value) => { advancedSettings.scriptClimaxEaseSeconds = clampClimaxPhaseSeconds(value, DEFAULT_CLIMAX_EASE_SECONDS); return advancedSettings.scriptClimaxEaseSeconds; }
    );
    const continueAfter = document.getElementById('scriptContinueAfterVideo');
    if (continueAfter) {
        continueAfter.checked = Boolean(advancedSettings.scriptContinueAfterVideo);
        continueAfter.addEventListener('change', () => {
            advancedSettings.scriptContinueAfterVideo = continueAfter.checked;
            persistSettings();
            if (state.sessionStatus === 'RUNNING' && !state.endgameFired) {
                if (!continueAfter.checked) applyVideoSessionLength();
                else {
                    state.scriptVideoClock = false;
                    if (Number.isFinite(state.configuredTargetSeconds)) state.chosenTargetSeconds = state.configuredTargetSeconds;
                }
                updateTimerDisplay();
            }
        });
    }
    const beatToggle = document.getElementById('beatSyncToggle');
    if (beatToggle && handyHsp) {
        const savedOn = safeGet(BEAT_SYNC_CONSENT_KEY, '') === 'yes' && safeGet(BEAT_SYNC_STORAGE_KEY, '') === 'on';
        beatToggle.checked = savedOn;
        if (savedOn) handyHsp.setBeatSync(true);
        beatToggle.addEventListener('change', () => {
            if (beatToggle.checked && safeGet(BEAT_SYNC_CONSENT_KEY, '') !== 'yes') {
                if (!window.confirm(BEAT_SYNC_CONSENT_TEXT)) {
                    beatToggle.checked = false;
                    return;
                }
                safeSet(BEAT_SYNC_CONSENT_KEY, 'yes');
            }
            handyHsp.setBeatSync(beatToggle.checked);
            safeSet(BEAT_SYNC_STORAGE_KEY, beatToggle.checked ? 'on' : 'off');
            const line = document.getElementById('beatSyncRoute');
            if (line) {
                line.textContent = beatToggle.checked
                    ? 'On. With a funscript, the next few seconds of stroke positions go to The Handy. Firmware 4 or later.'
                    : 'Off. The Handy follows speed and depth. It does not chase each stroke in a file.';
            }
        });
        beatToggle.dispatchEvent(new Event('change'));
    }
    startLocalApp();
}

const loadedAppScripts = { stroke: '', vib: '' };

async function loadAppScript(which, file) {
    if (!file || !file.id || !player) return;
    if (loadedAppScripts[which] === file.id) return;
    const response = await fetch(`/app/script?id=${encodeURIComponent(file.id)}`);
    if (!response.ok) return;
    const body = await response.json();
    if (!body || typeof body.text !== 'string' || !body.name) return;
    const blob = new File([body.text], body.name, { type: 'application/json' });
    const ok = which === 'vib' ? await player.chooseSecondary(blob) : await player.choosePrimary(blob);
    if (ok) loadedAppScripts[which] = file.id;
}

function startLocalApp() {
    const card = document.getElementById('appSyncCard');
    if (!card || !player) return;
    fetch('/edgeloop-app.json', { cache: 'no-store' }).then((response) => {
        if (!response.ok) return null;
        return response.json();
    }).then((info) => {
        if (!info || info.app !== true) return;
        card.classList.remove('hidden');
        const hostInput = document.getElementById('appHeadsetHost');
        const portInput = document.getElementById('appHeadsetPort');
        const kindInput = document.getElementById('appSyncKind');
        const passwordInput = document.getElementById('appVlcPassword');
        const help = document.getElementById('appSyncHelp');
        const libraryInput = document.getElementById('appLibraryPath');
        const status = document.getElementById('appSyncStatus');
        const VLC_HELP = 'VLC plays the video on this computer. In VLC: Preferences, Show All, Interface, Main interfaces, turn on Web. Then Interface, Main interfaces, Lua, and set the HTTP password if you want one. Leave the password here empty when VLC has none. Port 8080 is the usual one. Play a file whose name matches a script in the folder.';
        const HEADSET_HELP = 'HereSphere or DeoVR plays the video. This app follows its clock and runs the toys. In the headset, turn on the timestamp server and put that address here. Port 23554 is the usual one. To test without a headset, choose VLC.';
        function applyKind() {
            const vlc = kindInput && kindInput.value === 'vlc';
            passwordInput?.classList.toggle('hidden', !vlc);
            if (help) help.textContent = vlc ? VLC_HELP : HEADSET_HELP;
            if (hostInput && !hostInput.value) hostInput.placeholder = vlc ? '127.0.0.1' : '192.168.1.20';
            if (portInput && document.activeElement !== portInput) {
                const current = Number(portInput.value);
                if (!current || current === 23554 || current === 8080) portInput.value = vlc ? '8080' : '23554';
            }
        }
        kindInput?.addEventListener('change', applyKind);
        const source = new EventSource('/app/events');
        source.onmessage = (event) => {
            let data = null;
            try { data = JSON.parse(event.data); } catch (e) { return; }
            if (!data || data.type !== 'sync') return;
            if (kindInput && data.source && document.activeElement !== kindInput && kindInput.value !== data.source) {
                kindInput.value = data.source === 'vlc' ? 'vlc' : 'headset';
                applyKind();
            }
            if (hostInput && data.host && document.activeElement !== hostInput) hostInput.value = data.host;
            if (portInput && data.port && document.activeElement !== portInput) portInput.value = String(data.port);
            if (libraryInput && data.library && document.activeElement !== libraryInput) libraryInput.value = data.library;
            if (player.usingExternalClock() || data.connected) {
                player.followExternal({
                    state: data.state === 'playing' ? 'playing' : 'paused',
                    mediaMs: data.mediaMs,
                    rate: data.rate
                });
            }
            const video = data.name ? `Video: ${data.name}. ` : '';
            const script = data.stroke ? `Script: ${data.stroke.name}. ` : (data.name ? 'No script with that name in the folder. ' : '');
            const who = data.source === 'vlc' ? 'VLC' : 'Headset';
            const link = data.connected ? `${who} connected. ` : (data.error || 'Not connected. ');
            const count = data.libraryCount ? `${data.libraryCount} scripts in the folder. ` : '';
            if (status) status.textContent = `${link}${count}${video}${script}Start the session here once a heart-rate monitor and a toy are connected. The player only supplies the time.`;
            if (data.scriptChanged) {
                loadAppScript('stroke', data.stroke).catch(() => {});
                loadAppScript('vib', data.vib).catch(() => {});
            }
        };
        document.getElementById('appConnectBtn')?.addEventListener('click', () => {
            fetch('/app/connect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    kind: kindInput ? kindInput.value : 'headset',
                    host: hostInput ? hostInput.value : '',
                    port: portInput ? portInput.value : 23554,
                    password: passwordInput ? passwordInput.value : ''
                })
            }).then((response) => response.json()).then((body) => {
                if (status && body && body.error) status.textContent = body.error;
            }).catch(() => {
                if (status) status.textContent = 'Could not reach the local app.';
            });
        });
        document.getElementById('appQuitBtn')?.addEventListener('click', () => {
            if (status) status.textContent = 'EdgeLoop is closing. The player connection closes with it.';
            fetch('/app/quit', { method: 'POST' }).catch(() => {});
        });
        document.getElementById('appLibraryBtn')?.addEventListener('click', () => {
            fetch('/app/library', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: libraryInput ? libraryInput.value : '' })
            }).then((response) => response.json()).then((body) => {
                if (status && body && body.error) status.textContent = body.error;
                else if (status && body && body.ok) status.textContent = `${body.count} videos and scripts in that folder.`;
            }).catch(() => {
                if (status) status.textContent = 'Could not read that folder.';
            });
        });
    }).catch(() => {});
}

// Boot Initialization
initHandyRoleUI();
renderLearningStatus();
syncParamsUI();
// A persisted mic setting waits for a tap (browser gesture rule).
if (advancedSettings.micEnabled && !isRemotePage) showMicReenable(true);
if (advancedSettings.voiceEnabled) paintIdlePrompt();
watchChartResize(document.getElementById('hrChart'), redrawChart);
if (isRemoteController) {
    initManualPanel();
}

function partnerFailure(message) {
    markRemoteLinkLost(`${message} The address on this phone says ?partner=. On the tablet, reload until the footer says v1.1.5.32, turn Share Control off and on, and copy the link again. The new link says ?agent=.`);
}

async function connectFromPartnerRoom(peerId) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
        try {
            const response = await fetch(`/api/room/${encodeURIComponent(peerId)}`, { cache: 'no-store' });
            if (response.ok) {
                const body = await response.json();
                if (isAgentToken(body && body.token)) {
                    connectAgentControl(body.token);
                    return;
                }
            }
        } catch (e) { /* the tablet may still be publishing the room */ }
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    const started = initRemotePeer(peerId, 'controller', {
        onConnected: () => {
            remoteLinkUp = true;
            remoteLinkLost = false;
            lastTelemetryAt = Date.now();
            setRemoteRoleStatus('Live');
            hideAlertBanner('remote');
            armManualDefault();
        },
        onTelemetryReceived: applyRemoteTelemetry,
        onDisconnected: () => {
            remoteLinkUp = false;
            partnerFailure('Host disconnected.');
        },
        onSignallingLost: () => setRemoteRoleStatus(remoteLinkLost ? 'Disconnected' : 'Signalling lost'),
        onPeerClosed: () => {
            remoteLinkUp = false;
            partnerFailure('The signalling connection closed.');
        },
        onPeerError: (message) => {
            remoteLinkUp = false;
            partnerFailure(`Signalling error: ${message}.`);
        }
    });
    if (!started) partnerFailure('This phone could not open the live link.');
}

if (agentRoom) {
    lockRemoteLimitInputs();
    lockRemoteControls();
    connectAgentControl(agentRoom);
} else if (partnerRoom && isRemoteController) {
    lockRemoteLimitInputs();
    lockRemoteControls();
    connectFromPartnerRoom(partnerRoom);
} else if (isRemotePage && remoteRoom) {
    lockRemoteLimitInputs();
    lockRemoteControls();
    const started = initRemotePeer(remoteRoom, isRemoteViewer ? 'viewer' : 'controller', {
        onConnected: () => {
            remoteLinkUp = true;
            remoteLinkLost = false;
            lastTelemetryAt = Date.now();
            setRemoteRoleStatus('Live');
            hideAlertBanner('remote');
            armManualDefault();
        },
        onTelemetryReceived: applyRemoteTelemetry,
        onDisconnected: () => {
            remoteLinkUp = false;
            markRemoteLinkLost('Host disconnected. Reload this link once the host has reopened Share Control.');
        },
        onSignallingLost: () => setRemoteRoleStatus(remoteLinkLost ? 'Disconnected' : 'Signalling lost'),
        onPeerClosed: () => {
            remoteLinkUp = false;
            markRemoteLinkLost('The signalling connection closed. Reload this link to reconnect.');
        },
        onPeerError: (message) => {
            remoteLinkUp = false;
            markRemoteLinkLost(`Signalling error: ${message}.`);
        }
    });
    if (!started) {
        markRemoteLinkLost('This remote link cannot start: the PeerJS signalling library could not be loaded (CDN blocked or offline).');
        setRemoteRoleStatus('Unavailable');
    }
}
checkReadiness();
updateEngine();
redrawChart();
if (!isRemotePage) maybeShowFirstRunWizard();
