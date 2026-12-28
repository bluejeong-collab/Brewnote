import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useBrew } from '../context/BrewContext';
import { ACCENT_PRESETS, BROTH_LIQUID_PRESETS, DEFAULT_BROTH_LIQUID_COLOR, DESIGN_EDITIONS } from '../data/defaults';
import { computeCustomAccentTokens, normalizeHex } from '../utils/color';
import {
  FALLBACK_GEMINI_MODELS,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  saveGeminiApiKey,
  saveGeminiModel,
  testGeminiApiKey
} from '../utils/geminiVision';
import {
  getBaristaSkillConfig,
  resetBaristaSkillToDefault,
  saveBaristaSkillConfig
} from '../utils/baristaSkill';
import {
  GIST_TOKEN_CREATE_URL,
  applyDevicePairingCode,
  buildDevicePairingUrl,
  clearGistSyncConfig,
  extractPairingCodeFromInput,
  getGistSyncConfig,
  markLocalStateUpdated,
  saveGistSyncConfig,
  verifyAndDiscoverGist
} from '../utils/gistSync';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  GOOGLE_APPS_SCRIPT_MANIFEST,
  clearGooglePhotosConfig,
  createSampleTestPhotoBase64,
  getGooglePhotosConfig,
  removePhotoFromGooglePhotosAlbum,
  saveGooglePhotosConfig,
  testGooglePhotosConnection,
  uploadPhotoToGooglePhotos
} from '../utils/googlePhotos';
import {
  IconArrowUpDown,
  IconBell,
  IconBook,
  IconCamera,
  IconClipboard,
  IconCloud,
  IconDownload,
  IconRefresh,
  IconSparkles,
  IconTent,
  IconTree,
  IconUpload
} from './Icons';
import type { SettingsSubTabId, ThemeMode } from '../types';

const SETTINGS_GROUPS: Array<{ id: SettingsSubTabId; label: string; sub: string }> = [
  { id: 'display', label: '화면 · 테마', sub: '6종 레이아웃 · 다크모드' },
  { id: 'brew', label: '추출 · 장비', sub: '캠핑 · 알림음 · 기본값' },
  { id: 'integrations', label: 'AI · 포토 연동', sub: 'Gemini · 스킬 · 포토' },
  { id: 'sync', label: '동기화 · 백업', sub: '클라우드 · 기기연결' }
];

const THEME_MODE_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'system', label: '자동 (기기)' },
  { id: 'dark', label: '다크 모드' },
  { id: 'light', label: '라이트 모드' }
];

function formatSyncTime(iso: string): string {
  if (!iso) return '기록 없음';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export const SettingsTab: React.FC = () => {
  const {
    state,
    setDesignEdition,
    setBrothLiquidColor,
    setSettingsSubTab,
    setThemeMode,
    setAccent,
    setCustomAccentHex,
    toggleSound,
    toggleCampingMode,
    toggleChristmasMode,
    toggleAuroraBg,
    resetSavedPrefs,
    setModal,
    exportStateJson,
    importStateJson,
    showToast,
    gistConnected,
    gistId,
    gistAutoSync,
    syncStatus,
    lastSyncAt,
    syncError,
    skillSyncRevision,
    refreshGistConfig,
    scheduleAutoSync,
    syncWithGist
  } = useBrew();

  const [hexDraft, setHexDraft] = useState(state.customAccentHex);
  const [apiKeyInput, setApiKeyInput] = useState(() => getSavedGeminiApiKey());
  const [savedKeyExists, setSavedKeyExists] = useState(() => Boolean(getSavedGeminiApiKey()));
  const [selectedModel, setSelectedModel] = useState(() => getSavedGeminiModel());
  const [availableModels, setAvailableModels] = useState<string[]>(FALLBACK_GEMINI_MODELS);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestMsg, setKeyTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // GitHub Gist Cloud Sync local form states
  const [gistTokenInput, setGistTokenInput] = useState(() => getGistSyncConfig().token);
  const [showGistToken, setShowGistToken] = useState(false);
  const [gistIdInput, setGistIdInput] = useState(() => getGistSyncConfig().gistId);
  const [testingGist, setTestingGist] = useState(false);
  const [gistMsg, setGistMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [gistAdvancedOpen, setGistAdvancedOpen] = useState(false);
  const [pairingOpen, setPairingOpen] = useState(false);
  const [pairingUrl, setPairingUrl] = useState('');
  const [pairingQrSvg, setPairingQrSvg] = useState('');

  // Google Photos Auto-Upload states
  const initialGPhotos = getGooglePhotosConfig();
  const [gphotosEnabled, setGphotosEnabled] = useState<boolean>(initialGPhotos.enabled);
  const [gphotosUrl, setGphotosUrl] = useState<string>(initialGPhotos.webAppUrl);
  const [gphotosAlbum, setGphotosAlbum] = useState<string>(initialGPhotos.albumTitle);
  const [gphotosSecret, setGphotosSecret] = useState<string>(initialGPhotos.secretKey);
  const [gphotosLastAt, setGphotosLastAt] = useState<string>(initialGPhotos.lastUploadAt);
  const [testingGphotos, setTestingGphotos] = useState<boolean>(false);
  const [uploadingSamplePhoto, setUploadingSamplePhoto] = useState<boolean>(false);
  const [removingSamplePhoto, setRemovingSamplePhoto] = useState<boolean>(false);
  const [lastSampleMedia, setLastSampleMedia] = useState<{
    albumId?: string;
    albumTitle?: string;
    mediaItemId?: string;
    fileName?: string;
  } | null>(null);
  const [gphotosMsg, setGphotosMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null);
  const [gphotosGuideOpen, setGphotosGuideOpen] = useState<boolean>(false);
  const [themeAdvancedOpen, setThemeAdvancedOpen] = useState<boolean>(false);

  useEffect(() => {
    setHexDraft(state.customAccentHex);
  }, [state.customAccentHex]);

  useEffect(() => {
    setGistIdInput(gistId);
  }, [gistId]);

  const initialSkill = getBaristaSkillConfig();
  const [skillEnabled, setSkillEnabled] = useState(initialSkill.enabled);
  const [skillName, setSkillName] = useState(initialSkill.name);
  const [skillContent, setSkillContent] = useState(initialSkill.content);
  const [skillCustomized, setSkillCustomized] = useState(initialSkill.isCustomized);
  const [skillEditorOpen, setSkillEditorOpen] = useState(false);
  const skillFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (skillSyncRevision === 0) return;
    const latest = getBaristaSkillConfig();
    setSkillEnabled(latest.enabled);
    setSkillName(latest.name);
    setSkillContent(latest.content);
    setSkillCustomized(latest.isCustomized);

    const latestGPhotos = getGooglePhotosConfig();
    setGphotosEnabled(latestGPhotos.enabled);
    setGphotosUrl(latestGPhotos.webAppUrl);
    setGphotosAlbum(latestGPhotos.albumTitle);
    setGphotosSecret(latestGPhotos.secretKey);
    setGphotosLastAt(latestGPhotos.lastUploadAt);

    const latestGist = getGistSyncConfig();
    setGistTokenInput(latestGist.token);
    setGistIdInput(latestGist.gistId);

    const latestGemKey = getSavedGeminiApiKey();
    setApiKeyInput(latestGemKey);
    setSavedKeyExists(Boolean(latestGemKey));
    setSelectedModel(getSavedGeminiModel());
  }, [skillSyncRevision]);

  const refreshPairingBundle = async () => {
    const url = buildDevicePairingUrl();
    setPairingUrl(url);
    try {
      const svg = await QRCode.toString(url, {
        type: 'svg',
        margin: 1,
        width: 180,
        color: {
          dark: '#111115',
          light: '#FFFFFF'
        }
      });
      setPairingQrSvg(svg);
    } catch {
      setPairingQrSvg('');
    }
  };

  const handleTogglePairingPanel = () => {
    const next = !pairingOpen;
    setPairingOpen(next);
    if (next) {
      void refreshPairingBundle();
    }
  };

  const handleConnectGist = async () => {
    const cleanToken = gistTokenInput.trim();
    if (!cleanToken) {
      showToast('GitHub 개인 토큰(PAT) 또는 기기 연결 링크를 입력해 주세요');
      return;
    }

    // 다른 기기에서 복사한 #pair=... 기기 연결 링크를 붙여넣은 경우 토큰·Gemini·구글포토를 한 번에 복원
    const pairingCode = extractPairingCodeFromInput(cleanToken);
    if (pairingCode) {
      const paired = applyDevicePairingCode(pairingCode);
      if (!paired.ok) {
        setGistMsg({ ok: false, text: `✕ ${paired.error || '연결 링크 오류'}` });
        return;
      }
      refreshGistConfig();
      if (paired.hasGistToken) {
        setTestingGist(true);
        const synced = await syncWithGist('smart', true);
        setTestingGist(false);
        refreshGistConfig();
        setGistMsg({
          ok: true,
          text: synced
            ? `✓ 기기 연결 링크로 (${paired.appliedParts.join(' · ')}) 복원 및 클라우드 데이터 병합을 완료했습니다.`
            : `✓ (${paired.appliedParts.join(' · ')}) 설정이 자동 입력되었습니다.`
        });
      } else {
        setGistMsg({
          ok: true,
          text: `✓ (${paired.appliedParts.join(' · ')}) 설정이 복원되었습니다.`
        });
      }
      showToast('기기 연결 설정이 적용되었습니다');
      return;
    }

    setTestingGist(true);
    setGistMsg(null);
    const res = await verifyAndDiscoverGist(cleanToken, gistIdInput.trim());
    if (!res.ok) {
      setTestingGist(false);
      setGistMsg({ ok: false, text: `✕ ${res.error || 'GitHub 연결 실패'}` });
      return;
    }

    saveGistSyncConfig({
      token: cleanToken,
      gistId: res.gistId || ''
    });
    setGistIdInput(res.gistId || '');
    refreshGistConfig();

    const synced = await syncWithGist('smart', true);
    setTestingGist(false);
    refreshGistConfig();

    if (synced) {
      const cfg = getGistSyncConfig();
      setGistIdInput(cfg.gistId);
      setGistMsg({
        ok: true,
        text: res.foundExisting
          ? `✓ @${res.username || 'GitHub'} 연결 완료 · 기존 비공개 Gist를 찾아 데이터를 병합했습니다.`
          : `✓ @${res.username || 'GitHub'} 연결 완료 · 새 비공개 Gist를 생성하고 현재 기기 데이터를 올렸습니다.`
      });
      showToast('GitHub Gist 클라우드 동기화 연결 완료');
    } else {
      setGistMsg({
        ok: true,
        text: `✓ @${res.username || 'GitHub'} 토큰이 저장되었습니다. 아래 버튼으로 동기화를 실행해 주세요.`
      });
    }
  };

  const handleToggleAutoSync = () => {
    const next = !gistAutoSync;
    saveGistSyncConfig({ autoSync: next });
    refreshGistConfig();
    showToast(next ? '자동 클라우드 동기화 ON (앱 시작 시 확인 · 변경 시 자동 업로드)' : '자동 클라우드 동기화 OFF (수동 버튼으로만 동기화)');
  };

  const handleSaveManualGistId = () => {
    saveGistSyncConfig({ gistId: gistIdInput.trim() });
    refreshGistConfig();
    showToast(gistIdInput.trim() ? 'Gist ID를 저장했습니다' : 'Gist ID를 비웠습니다 (다음 동기화 시 자동 탐색)');
  };

  const handleDisconnectGist = () => {
    clearGistSyncConfig();
    setGistTokenInput('');
    setGistIdInput('');
    setGistMsg(null);
    refreshGistConfig();
    showToast('이 기기의 클라우드 동기화 연결을 해제했습니다 (로컬 데이터는 유지됩니다)');
  };

  const handleSaveAndTestGooglePhotos = async () => {
    const cleanUrl = gphotosUrl.trim();
    const cleanAlbum = gphotosAlbum.trim() || 'BREWNOTE 추출 기록';
    if (!cleanUrl) {
      showToast('Google Apps Script 웹 앱 URL을 입력해 주세요');
      return;
    }
    setTestingGphotos(true);
    setGphotosMsg(null);
    const saved = saveGooglePhotosConfig({
      enabled: true,
      webAppUrl: cleanUrl,
      albumTitle: cleanAlbum,
      secretKey: gphotosSecret.trim()
    });
    setGphotosEnabled(saved.enabled);
    setGphotosAlbum(saved.albumTitle);

    const res = await testGooglePhotosConnection(saved);
    setTestingGphotos(false);
    setGphotosMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      markLocalStateUpdated();
      scheduleAutoSync();
      showToast(`구글 포토 "${res.albumTitle || cleanAlbum}" 앨범 연결 완료`);
    }
  };

  const handleTestSamplePhotoUpload = async () => {
    const cleanUrl = gphotosUrl.trim();
    const cleanAlbum = gphotosAlbum.trim() || 'BREWNOTE 추출 기록';
    if (!cleanUrl) {
      showToast('먼저 Google Apps Script 웹 앱 URL을 입력해 주세요');
      return;
    }
    setUploadingSamplePhoto(true);
    setGphotosMsg(null);
    saveGooglePhotosConfig({
      enabled: true,
      webAppUrl: cleanUrl,
      albumTitle: cleanAlbum,
      secretKey: gphotosSecret.trim()
    });
    try {
      const sampleBase64 = await createSampleTestPhotoBase64();
      const res = await uploadPhotoToGooglePhotos({
        imageBase64OrDataUrl: sampleBase64,
        fileName: `brewnote_test_${Date.now()}.jpg`,
        description: `[BREWNOTE 연동 테스트] ${new Date().toLocaleString('ko-KR')}`,
        albumTitle: cleanAlbum
      });
      if (res.ok) {
        const latest = getGooglePhotosConfig();
        setGphotosLastAt(latest.lastUploadAt);
        setLastSampleMedia({
          albumId: res.albumId,
          albumTitle: res.albumTitle || cleanAlbum,
          mediaItemId: res.mediaItemId,
          fileName: res.fileName
        });
        markLocalStateUpdated();
        scheduleAutoSync();
        setGphotosMsg({
          ok: true,
          text: `✓ 실제 테스트 이미지 업로드 성공! 옆의 [3. 테스트 사진 앨범 삭제 확인]을 눌러 삭제 연동도 바로 확인해 보세요.`,
          url: res.productUrl
        });
        showToast('테스트 사진 업로드 성공!');
      } else {
        setGphotosMsg({
          ok: false,
          text: `✕ 사진 업로드 실패 원인: ${res.error || '알 수 없는 오류'}`
        });
      }
    } catch (err) {
      setGphotosMsg({
        ok: false,
        text: `✕ ${err instanceof Error ? err.message : '테스트 이미지 생성 오류'}`
      });
    } finally {
      setUploadingSamplePhoto(false);
    }
  };

  const handleTestSamplePhotoRemove = async () => {
    if (!lastSampleMedia) return;
    setRemovingSamplePhoto(true);
    setGphotosMsg(null);
    const res = await removePhotoFromGooglePhotosAlbum({
      albumId: lastSampleMedia.albumId,
      albumTitle: lastSampleMedia.albumTitle || gphotosAlbum,
      mediaItemId: lastSampleMedia.mediaItemId,
      fileName: lastSampleMedia.fileName
    });
    setRemovingSamplePhoto(false);
    if (res.ok && res.removed) {
      setLastSampleMedia(null);
      setGphotosMsg({
        ok: true,
        text: '✓ 구글 포토 전용 앨범에서 테스트 사진 자동 제거까지 성공했습니다! (앨범 탭을 새로고침해 확인해 보세요)'
      });
      showToast('앨범에서 테스트 사진이 정상 제거되었습니다');
    } else {
      const errDetail = res.error || '지원하지 않는 action이거나 삭제 권한이 아직 반영되지 않았습니다.';
      setGphotosMsg({
        ok: false,
        text: `✕ 앨범 삭제 실패 원인: ${errDetail} — 아래 [연동 스크립트]에서 최신 appsscript.json과 Code.gs를 복사해 덮어쓰고, Apps Script에서 [실행(▷)] 권한 허용 후 [배포 관리 → 수정(✎) → 새 버전]으로 한 번만 업데이트해 주세요.`
      });
    }
  };

  const handleToggleGooglePhotosEnabled = () => {
    const next = !gphotosEnabled;
    const saved = saveGooglePhotosConfig({
      enabled: next,
      webAppUrl: gphotosUrl,
      albumTitle: gphotosAlbum,
      secretKey: gphotosSecret
    });
    setGphotosEnabled(saved.enabled);
    markLocalStateUpdated();
    scheduleAutoSync();
    showToast(
      next
        ? `구글 포토(${saved.albumTitle}) 자동 업로드 ON`
        : '구글 포토 자동 업로드 OFF'
    );
  };

  const handleDisconnectGooglePhotos = () => {
    clearGooglePhotosConfig();
    const def = getGooglePhotosConfig();
    setGphotosEnabled(def.enabled);
    setGphotosUrl('');
    setGphotosAlbum(def.albumTitle);
    setGphotosSecret('');
    setGphotosLastAt('');
    setGphotosMsg(null);
    showToast('구글 포토 자동 업로드 설정을 초기화했습니다');
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} 코드가 클립보드에 복사되었습니다`);
    } catch {
      showToast('클립보드 복사를 지원하지 않는 브라우저입니다');
    }
  };

  const handleToggleSkillEnabled = () => {
    const next = !skillEnabled;
    setSkillEnabled(next);
    const saved = saveBaristaSkillConfig({ enabled: next, name: skillName, content: skillContent });
    setSkillCustomized(saved.isCustomized);
    markLocalStateUpdated();
    scheduleAutoSync();
    showToast(next ? `AI 바리스타 스킬(${saved.name}) 적용 ON` : 'AI 바리스타 커스텀 스킬 적용 OFF');
  };

  const handleSaveSkill = () => {
    const saved = saveBaristaSkillConfig({ enabled: skillEnabled, name: skillName, content: skillContent });
    setSkillName(saved.name);
    setSkillContent(saved.content);
    setSkillCustomized(saved.isCustomized);
    markLocalStateUpdated();
    scheduleAutoSync();
    showToast(`커스텀 AI 스킬(${saved.name})이 저장되었습니다`);
  };

  const handleResetSkill = () => {
    const def = resetBaristaSkillToDefault();
    setSkillEnabled(def.enabled);
    setSkillName(def.name);
    setSkillContent(def.content);
    setSkillCustomized(def.isCustomized);
    markLocalStateUpdated();
    scheduleAutoSync();
    showToast('기본 스킬(home-cafe-barista) 원본으로 복원했습니다');
  };

  const handleImportSkillFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').trim();
      if (!text) {
        showToast('빈 파일입니다');
        return;
      }
      const matchName = text.match(/^name:\s*(.+)$/m);
      const nextName = matchName ? matchName[1].trim() : file.name.replace(/\.(md|txt)$/i, '') || skillName;
      const saved = saveBaristaSkillConfig({ enabled: true, name: nextName, content: text });
      setSkillEnabled(saved.enabled);
      setSkillName(saved.name);
      setSkillContent(saved.content);
      setSkillCustomized(saved.isCustomized);
      setSkillEditorOpen(true);
      markLocalStateUpdated();
      scheduleAutoSync();
      showToast(`스킬 파일(${saved.name})을 불러와 저장했습니다`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveApiKey = () => {
    const clean = apiKeyInput.trim();
    saveGeminiApiKey(clean);
    saveGeminiModel(selectedModel);
    setSavedKeyExists(Boolean(clean));
    setKeyTestMsg(null);
    markLocalStateUpdated();
    scheduleAutoSync();
    if (pairingOpen) void refreshPairingBundle();
    showToast(clean ? 'Gemini API 키와 모델을 저장했습니다 (클라우드 암호화 동기화됨)' : '저장된 Gemini API 키를 삭제했습니다');
  };

  const handleModelChange = (nextModel: string) => {
    setSelectedModel(nextModel);
    saveGeminiModel(nextModel);
    markLocalStateUpdated();
    scheduleAutoSync();
    showToast(nextModel === 'auto' ? 'Gemini 모델을 자동 선택으로 변경했습니다' : `Gemini 모델을 ${nextModel}로 변경했습니다`);
  };

  const handleTestApiKey = async () => {
    const clean = apiKeyInput.trim();
    if (!clean) {
      showToast('테스트할 Gemini API 키를 입력해 주세요');
      return;
    }
    setTestingKey(true);
    setKeyTestMsg(null);
    const res = await testGeminiApiKey(clean, selectedModel);
    setTestingKey(false);
    if (res.availableModels && res.availableModels.length > 0) {
      setAvailableModels(res.availableModels);
    }
    if (res.ok) {
      saveGeminiApiKey(clean);
      saveGeminiModel(selectedModel);
      setSavedKeyExists(true);
      markLocalStateUpdated();
      scheduleAutoSync();
      if (pairingOpen) void refreshPairingBundle();
      const bypassNote =
        res.skippedBusy && res.skippedBusy.length > 0
          ? ` (혼잡 모델 ${res.skippedBusy[0]} 자동 우회)`
          : '';
      setKeyTestMsg({
        ok: true,
        text: `✓ 연결 성공 (${res.model})${bypassNote} · 지금 바로 원두 사진 분석을 사용하실 수 있습니다.`
      });
    } else {
      if (res.availableModels && res.availableModels.length > 0) {
        saveGeminiApiKey(clean);
        setSavedKeyExists(true);
      }
      setKeyTestMsg({ ok: false, text: `✕ ${res.error || '연결 실패: 키를 다시 확인해 주세요.'}` });
    }
  };

  const previewTokens = computeCustomAccentTokens(hexDraft);

  const handleHexChange = (val: string) => {
    setHexDraft(val);
    const valid = normalizeHex(val);
    if (valid) setCustomAccentHex(valid);
  };

  const handleExport = () => {
    const json = exportStateJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brewnote-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('BREWNOTE 백업 JSON 파일을 저장했습니다');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importStateJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const savedDoseSummary = [
    state.prefs.dripDoseG != null ? `핸드드립 ${state.prefs.dripDoseG}g` : null,
    ...Object.entries(state.prefs.machineDoseMap).map(([id, g]) => {
      const m = state.machines.find((x) => x.id === id);
      return `${m?.name || id} ${g}g`;
    })
  ].filter(Boolean);

  const activeGroup: SettingsSubTabId = state.settingsSubTab || 'display';
  const integrationsConnected = savedKeyExists || (Boolean(gphotosUrl.trim()) && gphotosEnabled);

  return (
    <div className="space-y-3.5 max-w-4xl mx-auto">
      {/* Settings Header & 4-Category Group Switcher */}
      <section className="bn-card p-4 sm:p-5 space-y-3.5">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-[#8e8e98] font-semibold">SETTINGS</div>
          <h1 className="text-lg font-bold text-[#f5f5f3] mt-0.5">앱 설정</h1>
          <p className="text-xs sm:text-sm text-[#9a9aa6] mt-0.5">
            원하는 설정 그룹을 선택해 화면 테마, 추출 환경, AI·포토 연동, 클라우드 동기화를 관리하세요.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SETTINGS_GROUPS.map((grp) => {
            const active = activeGroup === grp.id;
            const showOnDot =
              (grp.id === 'integrations' && integrationsConnected) ||
              (grp.id === 'sync' && gistConnected);
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setSettingsSubTab(grp.id)}
                className={`px-3 py-2.5 text-left transition cursor-pointer !flex-col !items-start !justify-center ${
                  active ? 'bn-btn-accent' : 'bn-pill'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <span className="text-xs sm:text-sm font-bold leading-tight whitespace-nowrap">{grp.label}</span>
                  {showOnDot && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        background: active ? '#ffffff' : 'var(--bn-sage)',
                        boxShadow: active ? undefined : '0 0 6px rgba(56, 201, 133, 0.6)'
                      }}
                      title="연동 활성화됨"
                    />
                  )}
                </div>
                <span
                  className={`text-[11px] leading-tight mt-1 truncate w-full ${
                    active ? 'opacity-90' : 'text-[var(--bn-muted)]'
                  }`}
                >
                  {grp.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* [GROUP 4: 동기화 · 백업] 0. GitHub Gist Free Cloud Sync */}
      {activeGroup === 'sync' && (
      <section className="bn-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-[240px] flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <IconCloud size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">클라우드 동기화 (GitHub Gist · 무료)</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor: gistConnected ? 'rgba(99, 176, 125, 0.45)' : 'var(--bn-border)',
                  background: gistConnected ? 'var(--bn-sage-soft)' : 'transparent',
                  color: gistConnected ? 'var(--bn-sage)' : 'var(--bn-muted)'
                }}
              >
                {syncStatus === 'syncing' ? '동기화 중…' : gistConnected ? '연결됨' : '미설정'}
              </span>
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              원두·장비·레시피·추출 기록뿐 아니라 <strong>설정 화면의 모든 항목(Gemini API 키 암호화·구글 포토 앨범·바리스타 스킬·디자인 에디션·테마)</strong>을 비공개(Secret) Gist로 자동 동기화합니다.
            </p>
            <p className="text-xs text-[#9a9aa6] mt-1">
              ※ 한 번만 복사 가능한 GitHub 토큰도 아래 <strong>[토큰 복사]</strong> 또는 <strong>[모바일 · 다른 브라우저 QR/링크 연결]</strong>로 재발급 없이 언제든 다른 브라우저·핸드폰에 그대로 복제할 수 있습니다.
            </p>
          </div>
          <a
            href={GIST_TOKEN_CREATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold no-underline shrink-0"
          >
            10초 무료 토큰 발급 ↗
          </a>
        </div>

        {/* Token Input Row with Copy Button */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <input
              type={showGistToken ? 'text' : 'password'}
              value={gistTokenInput}
              onChange={(e) => setGistTokenInput(e.target.value)}
              placeholder="ghp_... 토큰 또는 다른 기기의 연결 링크(#pair=...) 붙여넣기"
              autoComplete="off"
              className="bn-input w-full px-3 py-2.5 pr-24 text-sm font-mono"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {gistTokenInput.trim() && (
                <button
                  type="button"
                  onClick={() => void handleCopyText(gistTokenInput.trim(), '저장된 GitHub 토큰')}
                  className="text-xs text-[#d4d4dc] hover:text-[#ffffff] px-1.5 py-1 cursor-pointer font-semibold"
                  title="현재 저장된 토큰 복사하기"
                >
                  복사
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGistToken((v) => !v)}
                className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] px-1.5 py-1 cursor-pointer"
              >
                {showGistToken ? '숨김' : '보기'}
              </button>
            </div>
          </div>
          <button
            type="button"
            disabled={testingGist || syncStatus === 'syncing'}
            onClick={() => void handleConnectGist()}
            className="bn-btn-accent px-4 py-2.5 text-sm shrink-0"
          >
            {testingGist ? '연결 확인 중...' : '연결 테스트 · 저장'}
          </button>
        </div>

        {/* One-Tap Cross-Browser & Mobile Pairing (QR Code + Secret Link) */}
        {(gistConnected || savedKeyExists || Boolean(gphotosUrl.trim())) && (
          <div className="bn-subcard p-3.5 space-y-3" style={{ borderLeft: '2px solid var(--bn-accent)' }}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f5f5f3]">
                  모바일 · 다른 브라우저 3초 연결 (토큰 재입력 불필요)
                </div>
                <div className="text-xs text-[#8e8e98] mt-0.5">
                  현재 브라우저의 클라우드 토큰 · Gemini API 키 · 구글 포토 설정을 QR 스캔이나 링크 1개로 그대로 옮깁니다.
                </div>
              </div>
              <button
                type="button"
                onClick={handleTogglePairingPanel}
                className={`px-3 py-1.5 text-xs font-bold shrink-0 ${pairingOpen ? 'bn-btn-ghost' : 'bn-btn-accent'}`}
              >
                {pairingOpen ? 'QR · 링크 닫기 ▲' : 'QR · 연결 링크 열기 ▼'}
              </button>
            </div>

            {pairingOpen && (
              <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row items-center gap-4">
                {pairingQrSvg && (
                  <div
                    className="p-2 bg-white rounded shrink-0 w-[164px] h-[164px] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                    dangerouslySetInnerHTML={{ __html: pairingQrSvg }}
                  />
                )}
                <div className="flex-1 space-y-2.5 text-xs text-[#b4b4be] min-w-0 w-full">
                  <div className="leading-relaxed">
                    1. <strong>모바일 연결</strong>: 핸드폰 카메라로 왼쪽 <strong>QR 코드</strong>를 찍어 열면 토큰·Gemini·구글 포토·데이터가 즉시 동기화됩니다.
                    <br />
                    2. <strong>다른 브라우저 / 카톡 전송</strong>: 아래 <strong>[통합 연결 링크 복사]</strong>를 눌러 다른 브라우저 주소창에 열거나(또는 위 토큰 칸에 붙여넣기) 바로 연결하세요.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const latestUrl = buildDevicePairingUrl();
                        setPairingUrl(latestUrl);
                        void handleCopyText(latestUrl, '기기 통합 연결 링크');
                      }}
                      className="bn-btn-accent px-3.5 py-2 text-xs font-bold"
                    >
                      <IconClipboard size={13} />
                      <span>통합 연결 링크 복사</span>
                    </button>
                    {gistTokenInput.trim() && (
                      <button
                        type="button"
                        onClick={() => void handleCopyText(gistTokenInput.trim(), '저장된 GitHub 토큰')}
                        className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
                      >
                        <IconClipboard size={13} />
                        <span>토큰 값만 복사</span>
                      </button>
                    )}
                  </div>
                  {pairingUrl && (
                    <input
                      type="text"
                      readOnly
                      value={pairingUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="bn-input w-full px-2.5 py-1.5 text-[11px] font-mono text-[#9a9aa6]"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {(gistMsg || syncError) && (
          <div
            className="text-xs font-medium"
            style={{
              color: syncError ? 'var(--bn-warn)' : gistMsg?.ok ? 'var(--bn-sage)' : 'var(--bn-warn)'
            }}
          >
            {syncError ? `✕ 동기화 오류: ${syncError}` : gistMsg?.text}
          </div>
        )}

        {/* Connected Controls */}
        {gistConnected ? (
          <div className="bn-subcard p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#f5f5f3]">자동 동기화</div>
                <div className="text-xs text-[#8e8e98] mt-0.5">
                  앱 시작 시 최신 상태 자동 병합 · 원두/기록 변경 시 2.5초 후 자동 업로드
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleAutoSync}
                className={`px-3.5 py-1.5 text-xs font-bold shrink-0 ${gistAutoSync ? 'bn-btn-accent' : 'bn-pill'}`}
              >
                {gistAutoSync ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.06]">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncWithGist('smart')}
                className="bn-btn-accent px-3.5 py-2 text-xs font-bold"
              >
                <IconRefresh size={13} className={syncStatus === 'syncing' ? 'animate-spin' : undefined} />
                <span>{syncStatus === 'syncing' ? '동기화 중...' : '지금 동기화 (스마트 병합)'}</span>
              </button>
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncWithGist('push')}
                className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
              >
                <IconUpload size={13} />
                <span>이 기기 → 클라우드 올리기</span>
              </button>
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncWithGist('pull')}
                className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
              >
                <IconDownload size={13} />
                <span>클라우드 → 이 기기 내려받기</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-xs text-[#8e8e98]">
              <span>
                마지막 동기화: <strong className="text-[#d4d4dc] tabular">{formatSyncTime(lastSyncAt)}</strong> · 현재 원두{' '}
                <strong className="text-[#d4d4dc] tabular">{state.beans.length}개</strong> · 기록{' '}
                <strong className="text-[#d4d4dc] tabular">{state.logs.length}건</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGistAdvancedOpen((v) => !v)}
                  className="text-xs text-[#9a9aa6] hover:text-[#f5f5f3] underline cursor-pointer"
                >
                  {gistAdvancedOpen ? '고급 설정 접기' : 'Gist ID 설정'}
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectGist}
                  className="bn-btn-ghost px-2.5 py-1 text-xs text-[#e03e36]"
                >
                  연결 해제
                </button>
              </div>
            </div>

            {gistAdvancedOpen && (
              <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
                <label className="text-xs text-[#9a9aa6] shrink-0">연결된 Gist ID</label>
                <input
                  type="text"
                  value={gistIdInput}
                  onChange={(e) => setGistIdInput(e.target.value)}
                  placeholder="비워두면 자동 탐색"
                  className="bn-input flex-1 min-w-[200px] px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleSaveManualGistId}
                  className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold shrink-0"
                >
                  ID 저장
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bn-subcard p-3.5 text-xs text-[#9a9aa6] space-y-1 leading-relaxed">
            <div className="font-semibold text-[#d4d4dc]">빠른 연결 순서 (1분 완료)</div>
            <div>1. 우측 상단 <strong>10초 무료 토큰 발급 ↗</strong> 클릭 → GitHub 로그인 → <code>gist</code> 체크 확인 후 맨 아래 <strong>Generate token</strong> 클릭</div>
            <div>2. 생성된 <code>ghp_...</code> 토큰을 복사해 PC에 붙여넣고 <strong>연결 테스트 · 저장</strong> 클릭</div>
            <div>3. 핸드폰(폴드8)에서도 같은 토큰을 붙여넣고 <strong>연결 테스트 · 저장</strong>을 누르면 PC와 자동으로 합쳐집니다.</div>
          </div>
        )}
      </section>
      )}

      {/* [GROUP 1: 화면 · 테마] Unified Design Editions, Screen Mode, Season Theme & Accent Palette */}
      {activeGroup === 'display' && (
      <section className="bn-card p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0 flex-1 basis-[260px]">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-[#f5f5f3]">디자인 에디션 · 화면 테마</h2>
              <span
                className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border"
                style={{
                  borderColor: 'var(--bn-accent-border)',
                  background: 'var(--bn-accent-soft)',
                  color: 'var(--bn-accent)'
                }}
              >
                {DESIGN_EDITIONS.find((e) => e.id === (state.designEdition || 'lumina'))?.name || '루미나 프리즘'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--bn-muted)] mt-0.5 leading-relaxed">
              6종 고유 레이아웃 에디션, 다크/라이트 화면 모드, 시즌 테마 및 포인트 컬러를 한곳에서 설정합니다.
            </p>
          </div>

          {/* Inline Screen Mode (System / Dark / Light) Segmented Switcher */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-full border shrink-0"
            style={{ background: 'var(--bn-subcard)', borderColor: 'var(--bn-border)' }}
            role="group"
            aria-label="화면 모드 선택"
          >
            {THEME_MODE_OPTIONS.map((opt) => {
              const active = (state.themeMode || 'system') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    active ? 'bn-btn-accent' : 'text-[var(--bn-muted)] hover:text-[var(--bn-ink)]'
                  }`}
                  style={!active ? { borderRadius: '9999px' } : undefined}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bn-editions-grid bn-stagger">
          {DESIGN_EDITIONS.map((ed) => {
            const currentEdition = state.designEdition || 'lumina';
            const active = currentEdition === ed.id;
            const isDefault = ed.id === 'lumina';
            return (
              <button
                key={ed.id}
                type="button"
                onClick={() => {
                  setDesignEdition(ed.id);
                  showToast(`✓ ${ed.name} (${ed.enName}) 에디션이 적용되었습니다`);
                }}
                className="bn-tilt-card p-3.5 text-left transition cursor-pointer flex flex-col justify-between gap-2.5 border min-w-0"
                style={{
                  borderRadius:
                    ed.id === 'kinetic'
                      ? '8px'
                      : ed.id === 'atelier' || ed.id === 'chrono'
                        ? '13px'
                        : '20px',
                  borderColor: active ? 'var(--bn-accent)' : 'var(--bn-border)',
                  borderWidth: active ? '1.5px' : '1px',
                  background: active ? 'var(--bn-accent-soft)' : 'var(--bn-subcard)',
                  boxShadow: active ? '0 10px 24px -10px var(--bn-accent-soft-hover)' : undefined
                }}
              >
                <div className="flex items-start justify-between gap-2.5 w-full">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-extrabold tracking-wider uppercase px-1.5 py-0.5 rounded border"
                        style={{
                          borderColor: active ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                          color: active ? 'var(--bn-accent)' : 'var(--bn-muted)',
                          background: 'var(--bn-surface)'
                        }}
                      >
                        {ed.code}
                      </span>
                      {isDefault && (
                        <span
                          className="text-[10px] font-extrabold px-1.5 py-0.5 rounded"
                          style={{
                            background: 'var(--bn-sage-soft)',
                            color: 'var(--bn-sage)'
                          }}
                        >
                          기본 테마
                        </span>
                      )}
                      {active && (
                        <span
                          className="text-[10.5px] font-extrabold"
                          style={{ color: 'var(--bn-accent)' }}
                        >
                          ● 적용 중
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-[15px] font-extrabold text-[var(--bn-ink)]">{ed.name}</span>
                      <span className="text-xs font-semibold text-[var(--bn-muted)]">{ed.enName}</span>
                    </div>
                  </div>

                  {/* 5-Color Signature Palette Chips */}
                  <div className="flex items-center -space-x-1 shrink-0 pt-0.5" aria-hidden="true">
                    {ed.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="w-5 h-5 rounded-full border"
                        style={{
                          background: hex,
                          borderColor: 'rgba(128,128,128,0.38)',
                          zIndex: i + 1
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="text-xs text-[var(--bn-muted)] leading-relaxed">{ed.desc}</div>

                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{
                      borderColor: 'var(--bn-border)',
                      background: 'var(--bn-surface)',
                      color: 'var(--bn-ink)'
                    }}
                  >
                    메뉴: {ed.navStyle}
                  </span>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{
                      borderColor: 'var(--bn-border)',
                      background: 'var(--bn-surface)',
                      color: 'var(--bn-ink)'
                    }}
                  >
                    CTA: {ed.ctaStyle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Smoked Broth Exclusive: Coffee-Tone Liquid Color Picker */}
        {(state.designEdition || 'lumina') === 'broth' && (() => {
          const curLiqHex = normalizeHex(state.brothLiquidColor) || DEFAULT_BROTH_LIQUID_COLOR;
          const curLiqPreset = BROTH_LIQUID_PRESETS.find((p) => p.hex.toUpperCase() === curLiqHex);
          return (
            <div className="bn-subcard p-3.5 space-y-2.5 bn-panel-enter">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[var(--bn-ink)]">
                    브로스 타이머 커피 액체 색상
                  </div>
                  <div className="text-[11px] text-[var(--bn-muted)] mt-0.5">
                    추출 용기에 차오르는 파도·기포·스팀과 강조 색상이 선택한 커피 톤으로 바뀝니다.
                  </div>
                </div>
                <label className="bn-btn-ghost px-3 py-1.5 flex items-center gap-2 cursor-pointer shrink-0">
                  <span
                    className="w-5 h-5 rounded-full border shrink-0"
                    style={{
                      background: curLiqHex,
                      borderColor: 'rgba(255,255,255,0.45)',
                      boxShadow: `0 0 10px ${curLiqHex}66`
                    }}
                  />
                  <span className="text-xs font-bold tabular">
                    {curLiqPreset ? curLiqPreset.label : curLiqHex}
                  </span>
                  <input
                    type="color"
                    value={curLiqHex}
                    onChange={(e) => setBrothLiquidColor(e.target.value)}
                    className="sr-only"
                    aria-label="브로스 타이머 액체 색상 직접 선택"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BROTH_LIQUID_PRESETS.map((preset) => {
                  const selected = curLiqHex === preset.hex.toUpperCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setBrothLiquidColor(preset.hex);
                        showToast(`☕ 브로스 액체 색상이 '${preset.label}'로 변경되었습니다`);
                      }}
                      className={`bn-pill px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        selected ? 'active' : ''
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border shrink-0"
                        style={{ background: preset.hex, borderColor: 'rgba(255,255,255,0.55)' }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Collapsible Optional Season & Custom Color Overrides so 6 Flagship Editions Stay Clean */}
        <div className="pt-2.5 border-t" style={{ borderColor: 'var(--bn-border)' }}>
          <button
            type="button"
            onClick={() => setThemeAdvancedOpen((v) => !v)}
            aria-expanded={themeAdvancedOpen}
            className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold text-[var(--bn-ink)]">
                추가 시즌 효과 · 개별 포인트 컬러 커스텀
              </span>
              <span className="text-[11px] text-[var(--bn-muted)] ml-1.5">
                {state.christmasMode
                  ? '(홀리데이 ON)'
                  : state.accent !== 'edition'
                    ? '(커스텀 강조색)'
                    : '(에디션 고유 팔레트)'}
              </span>
            </div>
            <span className="bn-pill px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
              {themeAdvancedOpen ? '접기 ▲' : '열기 ▼'}
            </span>
          </button>

          {themeAdvancedOpen && (
            <div className="space-y-3 mt-3">
        {/* Season Holiday Theme & Background Aurora Glow (Unified Inside Same Card) */}
        <div className="bn-subcard space-y-3">
          <div className="text-xs font-semibold text-[var(--bn-muted)]">시즌 테마 · 배경 효과</div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Christmas Holiday Theme */}
            <div
              className="p-3 rounded-2xl border flex items-center justify-between gap-2.5"
              style={{
                background: state.christmasMode
                  ? 'linear-gradient(135deg, rgba(226, 59, 78, 0.16), rgba(56, 184, 120, 0.14))'
                  : 'var(--bn-subcard)',
                borderColor: state.christmasMode ? 'rgba(243, 198, 111, 0.45)' : 'var(--bn-border)'
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    borderColor: 'rgba(243, 198, 111, 0.4)',
                    background: 'rgba(243, 198, 111, 0.12)',
                    color: 'var(--bn-gold, #f3c66f)'
                  }}
                >
                  <IconTree size={16} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#f7f7f9] truncate">크리스마스 홀리데이</div>
                  <div className="text-[11px] text-[var(--bn-muted)] truncate">
                    레드·그린·골드 &amp; 눈송이 무드
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleChristmasMode}
                className={`px-3 py-1.5 text-xs font-bold shrink-0 ${state.christmasMode ? 'bn-btn-accent' : 'bn-btn-ghost'}`}
              >
                {state.christmasMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Optional Background Aurora Glow */}
            <div
              className="p-3 rounded-2xl border flex items-center justify-between gap-2.5"
              style={{
                background: 'var(--bn-subcard)',
                borderColor: state.auroraBg ? 'var(--bn-accent-border)' : 'var(--bn-border)'
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-bold text-[#f7f7f9] flex items-center gap-1.5">
                  <IconSparkles size={14} />
                  <span className="truncate">배경 오로라 광원</span>
                </div>
                <div className="text-[11px] text-[var(--bn-muted)] truncate mt-0.5">
                  카드 뒤 은은한 컬러 광원 투과 (기본 OFF)
                </div>
              </div>
              <button
                type="button"
                onClick={toggleAuroraBg}
                className={`px-3 py-1.5 text-xs font-bold shrink-0 ${state.auroraBg ? 'bn-btn-accent' : 'bn-btn-ghost'}`}
              >
                {state.auroraBg ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>

        {/* Presets (Edition Signature Restore + Individual Color Overrides) */}
        <div className="bn-subcard space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[var(--bn-muted)]">포인트 컬러 (에디션 고유색 또는 커스텀)</span>
            {state.accent !== 'edition' && !state.christmasMode && (
              <span className="text-[11px] text-[var(--bn-muted)]">개별 강조색 오버라이드 적용 중</span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(() => {
              const curEd = DESIGN_EDITIONS.find((e) => e.id === (state.designEdition || 'lumina')) || DESIGN_EDITIONS[0];
              const isEditionPure = !state.christmasMode && state.accent === 'edition';
              return (
                <button
                  type="button"
                  onClick={() => {
                    setAccent('edition');
                    setHexDraft(curEd.swatches[3]);
                  }}
                  className="bn-subcard px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer transition col-span-full min-w-0"
                  style={{
                    borderColor: isEditionPure ? curEd.swatches[3] : 'var(--bn-border)',
                    borderBottom: isEditionPure ? `2px solid ${curEd.swatches[3]}` : undefined
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 border"
                    style={{
                      background: `linear-gradient(135deg, ${curEd.swatches[3]} 0%, ${curEd.swatches[4]} 100%)`,
                      borderColor: 'rgba(255,255,255,0.4)'
                    }}
                  />
                  <span className="text-sm font-bold text-[#f5f5f3] truncate">
                    {curEd.name} 고유 팔레트 (기본 추천)
                  </span>
                  {isEditionPure && (
                    <span className="ml-auto text-xs font-extrabold shrink-0" style={{ color: 'var(--bn-accent)' }}>
                      ✓ 적용 중
                    </span>
                  )}
                </button>
              );
            })()}
            {ACCENT_PRESETS.map((p) => {
              const active = !state.christmasMode && state.accent === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setAccent(p.id);
                    setHexDraft(p.hex);
                  }}
                  className="bn-subcard px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer transition"
                  style={{
                    borderColor: active ? p.hex : 'var(--bn-border)',
                    borderBottom: active ? `2px solid ${p.hex}` : undefined
                  }}
                >
                  <span className="w-5 h-5 rounded-[2px] shrink-0" style={{ background: p.hex }} />
                  <span className="text-sm font-medium text-[#f5f5f3] truncate">{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Color Picker Button (Opens Visual Spectrum Popup) + HEX */}
        <div className="bn-subcard p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#8e8e98]">커스텀 컬러 직접 선택</span>
            <span className="text-[11px] text-[var(--bn-muted)]">색상 버튼을 누르면 컬러 선택 팝업이 열립니다</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setModal({ type: 'colorPalette' })}
              className="bn-btn-ghost px-3 py-2 flex items-center gap-2.5 cursor-pointer shrink-0"
              title="클릭하여 팝업에서 색상 선택"
              aria-label="커스텀 색상 팝업 열기"
            >
              <span
                className="w-6 h-6 rounded-lg border shrink-0"
                style={{
                  background: previewTokens.hex,
                  borderColor: 'rgba(255,255,255,0.45)',
                  boxShadow: `0 0 10px ${previewTokens.soft}`
                }}
              />
              <span className="text-xs font-bold text-[#f5f5f3]">색상 선택</span>
            </button>
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder="#2563EB"
              className="bn-input w-28 px-3 py-2 text-sm font-mono uppercase"
            />
            <button
              type="button"
              onClick={() => setModal({ type: 'colorPalette' })}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition hover:opacity-90"
              style={{
                borderColor: previewTokens.hex,
                background: previewTokens.soft,
                color: previewTokens.hex
              }}
              title="클릭하여 팝업에서 다른 색상 고르기"
            >
              {!state.christmasMode && state.accent === 'custom' ? '✓ 적용 중' : '미리보기'}
            </button>
          </div>
        </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* [GROUP 2: 추출 · 장비] 3. Brewing & Equipment Preferences */}
      {activeGroup === 'brew' && (
      <section className="bn-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[#f5f5f3]">추출 · 장비 환경 설정</h2>

        <div className="divide-y divide-white/[0.06]">
          {/* Camping Mode */}
          <div className="py-3 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconTent size={15} />
                <span>캠핑 모드</span>
              </div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                켜면 자연 녹색 계열 테마로 전환되며 캠핑용으로 지정한 장비만 표시합니다.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModal({ type: 'campingGear' })}
                className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
              >
                캠핑 장비 선택
              </button>
              <button
                type="button"
                onClick={toggleCampingMode}
                className={`px-4 py-2 text-xs font-bold ${state.campingMode ? 'bn-btn-accent' : 'bn-pill'}`}
              >
                {state.campingMode ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Timer Sound */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconBell size={15} />
                <span>타이머 단계 알림음</span>
              </div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                푸어 단계 전환 및 추출 완료 시 차임 소리로 알려줍니다.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              className={`px-4 py-2 text-xs font-bold ${state.soundOn ? 'bn-btn-accent' : 'bn-pill'}`}
            >
              {state.soundOn ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Espresso Reorder / Hide */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconArrowUpDown size={15} />
                <span>에스프레소 레시피 순서 · 표시</span>
              </div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                브루잉 화면에 노출할 에스프레소 메뉴와 순서를 편집합니다.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModal({ type: 'espressoManage' })}
              className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold shrink-0"
            >
              편집 열기
            </button>
          </div>

          {/* Saved Defaults Reset */}
          <div className="py-3 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3]">저장된 기본 도징 · 마지막 선택값</div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                {savedDoseSummary.length > 0
                  ? `현재 저장됨: ${savedDoseSummary.join(' · ')}`
                  : '도징양이나 수온을 변경하면 자동으로 기본값으로 기억합니다.'}
              </div>
            </div>
            <button
              type="button"
              onClick={resetSavedPrefs}
              className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold shrink-0"
            >
              기본값 초기화
            </button>
          </div>
        </div>
      </section>
      )}

      {/* [GROUP 3: AI · 포토 연동] 4. Gemini Vision & Realtime Recipe AI Key + Barista Skill + Google Photos */}
      {activeGroup === 'integrations' && (
      <>
      <section className="bn-card p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <IconSparkles size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">Gemini AI 연동 (원두 사진 · 실시간 레시피)</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor: savedKeyExists ? 'rgba(99, 176, 125, 0.45)' : 'var(--bn-border)',
                  background: savedKeyExists ? 'var(--bn-sage-soft)' : 'transparent',
                  color: savedKeyExists ? 'var(--bn-sage)' : 'var(--bn-muted)'
                }}
              >
                {savedKeyExists ? '연결됨' : '미설정'}
              </span>
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              원두 봉투·쇼핑몰 캡처 자동 분석과 <strong>04단계 실시간 맞춤 레시피 생성</strong>에 사용됩니다. 클라우드 동기화 연결 시 API 키가 AES-GCM으로 암호화되어 내 모바일·다른 브라우저에도 자동 동기화됩니다.
            </p>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold no-underline shrink-0"
          >
            무료 API 키 발급 ↗
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <input
              type={showApiKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              autoComplete="off"
              className="bn-input w-full px-3 py-2.5 pr-12 text-sm font-mono"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#9a9aa6] hover:text-[#f5f5f3] px-1.5 py-1 cursor-pointer"
            >
              {showApiKey ? '숨김' : '보기'}
            </button>
          </div>
          <button
            type="button"
            disabled={testingKey}
            onClick={handleTestApiKey}
            className="bn-btn-accent px-4 py-2.5 text-sm shrink-0"
          >
            {testingKey ? '확인 중...' : '연결 테스트 · 저장'}
          </button>
          <button type="button" onClick={handleSaveApiKey} className="bn-btn-ghost px-3.5 py-2.5 text-sm shrink-0">
            저장
          </button>
          {savedKeyExists && (
            <button
              type="button"
              onClick={() => {
                setApiKeyInput('');
                saveGeminiApiKey('');
                setSavedKeyExists(false);
                setKeyTestMsg(null);
                showToast('저장된 Gemini API 키를 삭제했습니다');
              }}
              className="bn-btn-ghost px-3 py-2.5 text-xs text-[#e03e36] shrink-0"
            >
              삭제
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-[#9a9aa6] shrink-0">사용 모델</label>
          <select
            value={selectedModel}
            onChange={(e) => handleModelChange(e.target.value)}
            className="bn-input px-3 py-2 text-sm flex-1 min-w-[200px]"
          >
            <option value="auto">자동 선택 (초고속 Flash-Lite 우선 추천)</option>
            {availableModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {keyTestMsg && (
          <div
            className="text-xs font-medium"
            style={{ color: keyTestMsg.ok ? 'var(--bn-sage)' : 'var(--bn-warn)' }}
          >
            {keyTestMsg.text}
          </div>
        )}
      </section>

      {/* 4-B. Custom AI Barista Skill (System Instruction) */}
      <section className="bn-card p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <IconBook size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">AI 바리스타 커스텀 스킬 (지침)</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor: skillEnabled ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                  background: skillEnabled ? 'var(--bn-accent-soft)' : 'transparent',
                  color: skillEnabled ? 'var(--bn-accent)' : 'var(--bn-muted)'
                }}
              >
                {skillEnabled ? `${skillName} 적용 중` : '비활성'}
              </span>
              {skillCustomized && (
                <span
                  className="text-[11px] px-2 py-0.5 rounded-[2px] border text-[#b4b4be]"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  사용자 수정됨
                </span>
              )}
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              <strong>home-cafe-barista</strong> 스킬(장비·그라인더 캘리브레이션, 바디·단맛 취향, 원두 케미스트리 매트릭스, 추출 후기)이 기본 내장되어 있으며, 3단계 AI 실시간 레시피 생성 시 System Instruction으로 자동 반영됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSkillEnabled}
            className={`px-4 py-2 text-xs font-bold shrink-0 ${skillEnabled ? 'bn-btn-accent' : 'bn-pill'}`}
          >
            {skillEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSkillEditorOpen((v) => !v)}
            className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold"
          >
            {skillEditorOpen ? '▲ 스킬 지침 편집기 접기' : '▼ 스킬 지침 보기 · 직접 수정'}
          </button>
          <button
            type="button"
            onClick={() => skillFileInputRef.current?.click()}
            className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold"
          >
            <IconUpload size={13} />
            <span>SKILL.md / .txt 불러오기</span>
          </button>
          <button
            type="button"
            onClick={handleResetSkill}
            className="bn-btn-ghost px-3 py-2 text-xs"
          >
            기본 스킬 복원
          </button>
          <input
            ref={skillFileInputRef}
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            onChange={handleImportSkillFile}
            className="hidden"
          />
          <span className="text-xs text-[#8e8e98] tabular ml-auto">
            {skillContent.length.toLocaleString()}자
          </span>
        </div>

        {skillEditorOpen && (
          <div className="bn-subcard p-3.5 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs font-semibold text-[#9a9aa6] shrink-0">스킬 이름</label>
              <input
                type="text"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="home-cafe-barista"
                className="bn-input flex-1 min-w-[180px] px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveSkill}
                className="bn-btn-accent px-4 py-1.5 text-xs font-bold shrink-0"
              >
                스킬 저장
              </button>
            </div>
            <textarea
              rows={14}
              value={skillContent}
              onChange={(e) => setSkillContent(e.target.value)}
              placeholder="SKILL.md 또는 나만의 Gemini 바리스타 지침을 붙여넣으세요..."
              className="bn-input w-full px-3 py-2.5 text-xs font-mono leading-relaxed resize-y"
            />
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[#8e8e98]">
              <span>※ 하단 Dialed-In Tasting Notes에 새 원두 후기를 직접 추가해 저장하면 다음 레시피에 즉시 반영됩니다.</span>
              <button
                type="button"
                onClick={handleSaveSkill}
                className="bn-btn-accent px-4 py-2 text-xs font-bold shrink-0"
              >
                변경사항 저장
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4-C. Google Photos Specific Album Auto-Upload */}
      <section className="bn-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-[240px] flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <IconCamera size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">구글 포토 특정 앨범 자동 업로드</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor:
                    gphotosUrl.trim() && gphotosEnabled
                      ? 'rgba(99, 176, 125, 0.45)'
                      : 'var(--bn-border)',
                  background:
                    gphotosUrl.trim() && gphotosEnabled ? 'var(--bn-sage-soft)' : 'transparent',
                  color: gphotosUrl.trim() && gphotosEnabled ? 'var(--bn-sage)' : 'var(--bn-muted)'
                }}
              >
                {gphotosUrl.trim()
                  ? gphotosEnabled
                    ? `자동 업로드 ON (${gphotosAlbum || 'BREWNOTE 추출 기록'})`
                    : '일시 중지'
                  : '미설정'}
              </span>
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              추출 기록에서 사진을 찍거나 첨부해 저장할 때 내 구글 계정의 <strong>지정한 구글 포토 앨범</strong>(없으면 자동 생성)으로 자동 백업하며, 기록을 삭제하거나 사진을 교체하면 해당 앨범에서도 사진이 자동으로 제거됩니다.
            </p>
            <p className="text-xs text-[#6f6f7b] mt-1">
              ※ 구글 포토 공식 API 보안 정책상 외부 앱의 &apos;전체 보관함/휴지통 영구 삭제&apos; API는 제공되지 않아 지정된 전용 앨범 목록에서 자동 제외됩니다.
            </p>
          </div>

          {gphotosUrl.trim() && (
            <button
              type="button"
              onClick={handleToggleGooglePhotosEnabled}
              className={`px-3.5 py-1.5 text-xs font-bold shrink-0 ${
                gphotosEnabled ? 'bn-btn-accent' : 'bn-pill'
              }`}
            >
              {gphotosEnabled ? 'ON' : 'OFF'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="text-xs text-[#9a9aa6] font-semibold">저장할 구글 포토 앨범 이름</label>
            <input
              type="text"
              value={gphotosAlbum}
              onChange={(e) => setGphotosAlbum(e.target.value)}
              placeholder="BREWNOTE 추출 기록"
              className="bn-input w-full px-3 py-2 text-sm mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs text-[#9a9aa6] font-semibold">Google Apps Script 웹 앱 URL</label>
            <input
              type="url"
              value={gphotosUrl}
              onChange={(e) => setGphotosUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="bn-input w-full px-3 py-2 text-sm font-mono mt-1"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="password"
              value={gphotosSecret}
              onChange={(e) => setGphotosSecret(e.target.value)}
              placeholder="선택: 보안 키 (SECRET_KEY 사용 시)"
              className="bn-input w-52 px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              disabled={testingGphotos || uploadingSamplePhoto}
              onClick={() => void handleSaveAndTestGooglePhotos()}
              className="bn-btn-accent px-4 py-2 text-xs font-bold"
            >
              {testingGphotos ? '연결 · 앨범 확인 중...' : '1. 연결 · 앨범 저장'}
            </button>
            <button
              type="button"
              disabled={testingGphotos || uploadingSamplePhoto || removingSamplePhoto}
              onClick={() => void handleTestSamplePhotoUpload()}
              className="bn-btn-ghost px-3.5 py-2 text-xs font-bold"
            >
              <IconUpload size={13} />
              <span>{uploadingSamplePhoto ? '테스트 사진 전송 중...' : '2. 테스트 사진 올려보기'}</span>
            </button>
            {lastSampleMedia && (
              <button
                type="button"
                disabled={removingSamplePhoto}
                onClick={() => void handleTestSamplePhotoRemove()}
                className="bn-btn-ghost px-3.5 py-2 text-xs font-bold text-[#e03e36]"
              >
                {removingSamplePhoto ? '앨범에서 제거 중...' : '3. 테스트 사진 앨범 삭제 확인'}
              </button>
            )}
            {gphotosUrl.trim() && (
              <button
                type="button"
                onClick={handleDisconnectGooglePhotos}
                className="bn-btn-ghost px-3 py-2 text-xs text-[#e03e36]"
              >
                초기화
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setGphotosGuideOpen((v) => !v)}
            className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
          >
            {gphotosGuideOpen ? '▲ 연동 스크립트 접기' : '▼ 무료 구글 포토 연동 스크립트 · 설정 가이드'}
          </button>
        </div>

        {gphotosMsg && (
          <div
            className="text-xs font-medium space-y-1"
            style={{ color: gphotosMsg.ok ? 'var(--bn-sage)' : 'var(--bn-warn)' }}
          >
            <div>{gphotosMsg.text}</div>
            {gphotosMsg.url && (
              <div>
                <a
                  href={gphotosMsg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-[#f5f5f3]"
                >
                  ↗ 업로드된 구글 포토 사진 바로 열기
                </a>
              </div>
            )}
          </div>
        )}

        {gphotosLastAt && (
          <div className="text-xs text-[#8e8e98]">
            마지막 사진 업로드: <strong className="text-[#d4d4dc] tabular">{formatSyncTime(gphotosLastAt)}</strong>
          </div>
        )}

        {gphotosGuideOpen && (
          <div className="bn-subcard p-3.5 space-y-3 text-xs text-[#b4b4be] leading-relaxed">
            <div className="font-bold text-[#f5f5f3]">구글 포토 전용 앨범 자동 업로드 1회 연결 방법 (무료 · 로그인 만료 없음)</div>
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                <a
                  href="https://script.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#f5f5f3]"
                >
                  Google Apps Script (script.google.com)
                </a>
                에서 <strong>새 프로젝트</strong>를 만듭니다.
              </li>
              <li>
                좌측 <strong>프로젝트 설정(⚙)</strong>에서 <code>&quot;편집기에 appsscript.json 매니페스트 파일 표시&quot;</code>를 체크하고, Google Cloud 프로젝트(Photos Library API 사용 설정됨) 번호를 연결합니다.
              </li>
              <li>
                아래 두 복사 버튼으로 <code>appsscript.json</code>과 <code>Code.gs</code>를 각각 붙여넣고 저장합니다.
              </li>
              <li>
                우측 상단 <strong>배포 → 새 배포 → 유형: 웹 앱</strong> (실행 주체: <strong>나</strong>, 액세스 권한: <strong>모든 사용자</strong>)으로 배포한 뒤, 발급된 <code>https://script.google.com/macros/s/.../exec</code> 주소를 위 칸에 붙여넣고 <strong>연결 테스트 · 앨범 저장</strong>을 누르면 완료됩니다.
              </li>
            </ol>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyText(GOOGLE_APPS_SCRIPT_MANIFEST, 'appsscript.json')}
                className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold"
              >
                <IconClipboard size={13} />
                <span>appsscript.json 복사</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyText(GOOGLE_APPS_SCRIPT_CODE, 'Code.gs')}
                className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold"
              >
                <IconClipboard size={13} />
                <span>Code.gs 스크립트 복사</span>
              </button>
            </div>
          </div>
        )}
      </section>
      </>
      )}

      {/* [GROUP 4: 동기화 · 백업] 5. Data Backup & Restore */}
      {activeGroup === 'sync' && (
      <section className="bn-card p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f3]">데이터 백업 · 복원 (JSON)</h2>
          <p className="text-sm text-[#8e8e98] mt-0.5">
            기기에 저장된 원두·장비·레시피·추출 기록·설정을 JSON 파일로 저장하거나 복원합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleExport} className="bn-btn-accent px-4 py-2.5 text-sm">
            <IconDownload size={15} />
            <span>백업 파일 내보내기</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bn-btn-ghost px-4 py-2.5 text-sm font-semibold"
          >
            <IconUpload size={15} />
            <span>백업 파일 불러오기</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </section>
      )}
    </div>
  );
};
