import type { AppState, Bean, BrewLog, EspressoMachine, Grinder, Recipe } from '../types';
import { getBaristaSkillConfig, saveBaristaSkillConfig } from './baristaSkill';
import {
  getAutoAiRecipeEnabled,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  saveAutoAiRecipeEnabled,
  saveGeminiApiKey,
  saveGeminiModel
} from './geminiVision';
import { getGooglePhotosConfig, saveGooglePhotosConfig } from './googlePhotos';
import { mergeAndMigrateState } from './storage';

const GIST_TOKEN_KEY = 'brewnote_gist_token_v1';
const GIST_ID_KEY = 'brewnote_gist_id_v1';
const GIST_AUTO_KEY = 'brewnote_gist_auto_v1';
const GIST_LAST_SYNC_KEY = 'brewnote_gist_last_sync_v1';
const LOCAL_UPDATED_AT_KEY = 'brewnote_local_updated_at_v1';

export const GIST_SYNC_FILENAME = 'brewnote-sync-data.json';
export const GIST_SYNC_DESCRIPTION = 'BREWNOTE Coffee Guide — Private Cloud Sync Data';
export const GIST_TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=BREWNOTE-Cloud-Sync';

export interface GistSyncConfig {
  token: string;
  gistId: string;
  autoSync: boolean;
  lastSyncAt: string;
  localUpdatedAt: string;
}

export interface GistSyncPayload {
  schemaVersion: 1;
  updatedAt: string;
  appState: Partial<AppState>;
  baristaSkill?: {
    enabled: boolean;
    name: string;
    content: string;
  };
  googlePhotos?: {
    enabled: boolean;
    webAppUrl: string;
    albumTitle: string;
    secretKey: string;
  };
  geminiConfig?: {
    encryptedApiKey?: string;
    decryptedApiKey?: string;
    model?: string;
    autoAiRecipe?: boolean;
  };
}

export interface DevicePairingBundle {
  v: 1;
  t?: string;
  g?: string;
  a?: boolean;
  k?: string;
  m?: string;
  r?: boolean;
  pu?: string;
  pa?: string;
  ps?: string;
  pe?: boolean;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deriveAesKeyFromToken(token: string): Promise<CryptoKey> {
  const enc = new TextEncoder().encode('brewnote-sync-aes-v1:' + token.trim());
  const hash = await crypto.subtle.digest('SHA-256', enc);
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/**
 * GitHub/Google 시크릿 스캐너 오탐 및 평문 노출을 막기 위해 사용자 토큰 기반 AES-GCM으로 API 키를 암호화
 */
export async function encryptSecretWithToken(plainText: string, token: string): Promise<string> {
  const clean = plainText.trim();
  if (!clean || !token.trim() || typeof crypto === 'undefined' || !crypto.subtle) return '';
  try {
    const key = await deriveAesKeyFromToken(token);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(clean)
    );
    const combined = new Uint8Array(iv.length + cipherBuf.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(cipherBuf), iv.length);
    return 'aes1:' + bytesToBase64(combined);
  } catch {
    return '';
  }
}

export async function decryptSecretWithToken(encText: string, token: string): Promise<string> {
  if (!encText || !encText.startsWith('aes1:') || !token.trim() || typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }
  try {
    const raw = base64ToBytes(encText.slice(5));
    if (raw.length <= 12) return '';
    const iv = raw.slice(0, 12);
    const cipher = raw.slice(12);
    const key = await deriveAesKeyFromToken(token);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return new TextDecoder().decode(plainBuf).trim();
  } catch {
    return '';
  }
}

/**
 * 다른 브라우저·모바일에서 토큰 재발급 없이 한 번에 모든 연결 설정을 복제하는 보안 연결 URL 생성
 * (#pair=... 해시 프래그먼트는 서버로 전송되지 않고 브라우저 내부에서만 처리됩니다)
 */
export function buildDevicePairingUrl(): string {
  const gist = getGistSyncConfig();
  const gphotos = getGooglePhotosConfig();
  const geminiKey = getSavedGeminiApiKey();
  const bundle: DevicePairingBundle = {
    v: 1,
    ...(gist.token ? { t: gist.token, g: gist.gistId || undefined, a: gist.autoSync } : {}),
    ...(geminiKey ? { k: geminiKey } : {}),
    m: getSavedGeminiModel(),
    r: getAutoAiRecipeEnabled(),
    ...(gphotos.webAppUrl
      ? {
          pu: gphotos.webAppUrl,
          pa: gphotos.albumTitle,
          ps: gphotos.secretKey || undefined,
          pe: gphotos.enabled
        }
      : {})
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(bundle));
  const b64url = bytesToBase64(jsonBytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://bluejeong-collab.github.io/Brewnote/';
  return `${baseUrl}#pair=${b64url}`;
}

export function extractPairingCodeFromInput(rawInput: string): string | null {
  const clean = (rawInput || '').trim();
  if (!clean) return null;
  const match = clean.match(/(?:#|\?|&|^)pair=([A-Za-z0-9_-]+)/);
  if (match && match[1]) return match[1];
  if (clean.startsWith('BNPAIR:')) return clean.slice(7).trim();
  return null;
}

export function applyDevicePairingCode(codeOrUrl: string): {
  ok: boolean;
  hasGistToken: boolean;
  appliedParts: string[];
  error?: string;
} {
  const code = extractPairingCodeFromInput(codeOrUrl) || codeOrUrl.trim();
  if (!code) return { ok: false, hasGistToken: false, appliedParts: [], error: '연결 코드가 비어 있습니다.' };

  try {
    let b64 = code.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const jsonStr = new TextDecoder().decode(base64ToBytes(b64));
    const bundle = JSON.parse(jsonStr) as DevicePairingBundle;
    if (!bundle || typeof bundle !== 'object' || bundle.v !== 1) {
      return { ok: false, hasGistToken: false, appliedParts: [], error: '유효한 BREWNOTE 기기 연결 링크가 아닙니다.' };
    }

    const appliedParts: string[] = [];
    if (bundle.t) {
      saveGistSyncConfig({
        token: bundle.t,
        gistId: bundle.g || '',
        autoSync: bundle.a !== false
      });
      appliedParts.push('클라우드 동기화 토큰');
    }
    if (bundle.k) {
      saveGeminiApiKey(bundle.k);
      appliedParts.push('Gemini API 키');
    }
    if (bundle.m) {
      saveGeminiModel(bundle.m);
    }
    if (bundle.r !== undefined) {
      saveAutoAiRecipeEnabled(Boolean(bundle.r));
    }
    if (bundle.pu) {
      saveGooglePhotosConfig({
        webAppUrl: bundle.pu,
        albumTitle: bundle.pa || 'BREWNOTE 추출 기록',
        secretKey: bundle.ps || '',
        enabled: bundle.pe !== false
      });
      appliedParts.push('구글 포토 앨범 연동');
    }

    if (appliedParts.length === 0) {
      return { ok: false, hasGistToken: false, appliedParts: [], error: '연결 링크에 저장된 토큰/키 정보가 없습니다.' };
    }
    return {
      ok: true,
      hasGistToken: Boolean(bundle.t),
      appliedParts
    };
  } catch {
    return { ok: false, hasGistToken: false, appliedParts: [], error: '연결 링크 형식을 읽지 못했습니다.' };
  }
}

export function getGistSyncConfig(): GistSyncConfig {
  try {
    return {
      token: (localStorage.getItem(GIST_TOKEN_KEY) || '').trim(),
      gistId: (localStorage.getItem(GIST_ID_KEY) || '').trim(),
      autoSync: localStorage.getItem(GIST_AUTO_KEY) !== 'false',
      lastSyncAt: (localStorage.getItem(GIST_LAST_SYNC_KEY) || '').trim(),
      localUpdatedAt: (localStorage.getItem(LOCAL_UPDATED_AT_KEY) || '').trim()
    };
  } catch {
    return {
      token: '',
      gistId: '',
      autoSync: true,
      lastSyncAt: '',
      localUpdatedAt: ''
    };
  }
}

export function saveGistSyncConfig(partial: Partial<GistSyncConfig>): GistSyncConfig {
  try {
    if (partial.token !== undefined) {
      const clean = partial.token.trim();
      if (clean) localStorage.setItem(GIST_TOKEN_KEY, clean);
      else localStorage.removeItem(GIST_TOKEN_KEY);
    }
    if (partial.gistId !== undefined) {
      const clean = partial.gistId.trim();
      if (clean) localStorage.setItem(GIST_ID_KEY, clean);
      else localStorage.removeItem(GIST_ID_KEY);
    }
    if (partial.autoSync !== undefined) {
      localStorage.setItem(GIST_AUTO_KEY, String(partial.autoSync));
    }
    if (partial.lastSyncAt !== undefined) {
      if (partial.lastSyncAt) localStorage.setItem(GIST_LAST_SYNC_KEY, partial.lastSyncAt);
      else localStorage.removeItem(GIST_LAST_SYNC_KEY);
    }
    if (partial.localUpdatedAt !== undefined) {
      if (partial.localUpdatedAt) localStorage.setItem(LOCAL_UPDATED_AT_KEY, partial.localUpdatedAt);
      else localStorage.removeItem(LOCAL_UPDATED_AT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return getGistSyncConfig();
}

export function clearGistSyncConfig(): void {
  try {
    localStorage.removeItem(GIST_TOKEN_KEY);
    localStorage.removeItem(GIST_ID_KEY);
    localStorage.removeItem(GIST_LAST_SYNC_KEY);
  } catch {
    // Ignore
  }
}

export function markLocalStateUpdated(iso?: string): string {
  const ts = iso || new Date().toISOString();
  try {
    localStorage.setItem(LOCAL_UPDATED_AT_KEY, ts);
  } catch {
    // Ignore
  }
  return ts;
}

async function githubFetch(url: string, token: string, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...((init.headers as Record<string, string>) || {})
    };
    if (init.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    return await fetch(url, { ...init, headers, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function parseGitHubError(status: number, bodyText: string): string {
  let msg = '';
  try {
    const parsed = JSON.parse(bodyText);
    msg = String(parsed?.message || '');
  } catch {
    msg = bodyText.slice(0, 120);
  }
  if (status === 401) return 'GitHub 토큰이 유효하지 않거나 만료되었습니다. 토큰을 다시 확인해 주세요.';
  if (status === 403) return `GitHub 접근 권한이 부족합니다 (gist 권한 필요). ${msg}`.trim();
  if (status === 404) return '연결된 Gist를 찾을 수 없습니다. Gist ID를 비우고 다시 연결해 주세요.';
  return msg || `GitHub API 오류 (HTTP ${status})`;
}

/**
 * GitHub 토큰 확인 + 기존 brewnote-sync-data.json 비공개 Gist 자동 탐색
 */
export async function verifyAndDiscoverGist(
  token: string,
  existingGistId = ''
): Promise<{ ok: boolean; username?: string; gistId?: string; foundExisting?: boolean; error?: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) return { ok: false, error: 'GitHub 개인 토큰(PAT)을 입력해 주세요.' };

  try {
    const userResp = await githubFetch('https://api.github.com/user', cleanToken);
    if (!userResp.ok) {
      return { ok: false, error: parseGitHubError(userResp.status, await userResp.text()) };
    }
    const userJson = await userResp.json();
    const username = String(userJson?.login || '');

    // 1. 기존 지정된 Gist ID가 있으면 먼저 확인
    if (existingGistId.trim()) {
      const checkResp = await githubFetch(
        `https://api.github.com/gists/${encodeURIComponent(existingGistId.trim())}`,
        cleanToken
      );
      if (checkResp.ok) {
        return { ok: true, username, gistId: existingGistId.trim(), foundExisting: true };
      }
    }

    // 2. 계정 내 Gist 목록에서 brewnote-sync-data.json 자동 탐색
    const listResp = await githubFetch('https://api.github.com/gists?per_page=100', cleanToken);
    if (!listResp.ok) {
      return { ok: false, error: parseGitHubError(listResp.status, await listResp.text()) };
    }
    const list: Array<{ id?: string; files?: Record<string, unknown> }> = await listResp.json();
    const matched = Array.isArray(list)
      ? list.find((g) => g.files && Object.prototype.hasOwnProperty.call(g.files, GIST_SYNC_FILENAME))
      : undefined;

    if (matched?.id) {
      return { ok: true, username, gistId: matched.id, foundExisting: true };
    }
    return { ok: true, username, gistId: '', foundExisting: false };
  } catch (e) {
    const isAbort = e instanceof DOMException && e.name === 'AbortError';
    return {
      ok: false,
      error: isAbort ? 'GitHub 서버 응답 시간이 초과되었습니다.' : e instanceof Error ? e.message : '네트워크 오류'
    };
  }
}

/**
 * 민감 정보·일시적 UI 상태를 제외하고 클라우드 동기화용 페이로드 구성
 */
export function buildSyncPayload(state: AppState, updatedAt?: string): GistSyncPayload {
  const cleanState: Partial<AppState> = {
    designEdition: state.designEdition,
    brothLiquidColor: state.brothLiquidColor,
    accent: state.accent,
    customAccentHex: state.customAccentHex,
    fontSize: state.fontSize,
    fontFamily: state.fontFamily,
    themeMode: state.themeMode,
    christmasMode: state.christmasMode,
    auroraBg: state.auroraBg,
    soundOn: state.soundOn,
    campingMode: state.campingMode,
    campingDrippers: [...state.campingDrippers],
    campingPourMethods: [...state.campingPourMethods],
    prefs: structuredClone(state.prefs),
    beans: structuredClone(state.beans),
    grinders: structuredClone(state.grinders),
    machines: structuredClone(state.machines),
    recipes: structuredClone(state.recipes),
    logs: structuredClone(state.logs)
  };

  const skill = getBaristaSkillConfig();
  const gphotos = getGooglePhotosConfig();
  return {
    schemaVersion: 1,
    updatedAt: updatedAt || new Date().toISOString(),
    appState: cleanState,
    baristaSkill: {
      enabled: skill.enabled,
      name: skill.name,
      content: skill.content
    },
    ...(gphotos.webAppUrl
      ? {
          googlePhotos: {
            enabled: gphotos.enabled,
            webAppUrl: gphotos.webAppUrl,
            albumTitle: gphotos.albumTitle,
            secretKey: gphotos.secretKey
          }
        }
      : {}),
    geminiConfig: {
      model: getSavedGeminiModel(),
      autoAiRecipe: getAutoAiRecipeEnabled()
    }
  };
}

/**
 * 현재 기기 상태를 비공개 Gist로 업로드 (Gist가 없으면 자동 생성)
 */
export async function pushStateToGist(
  state: AppState,
  tokenOverride?: string,
  gistIdOverride?: string
): Promise<{ gistId: string; updatedAt: string; created: boolean }> {
  const cfg = getGistSyncConfig();
  const token = (tokenOverride ?? cfg.token).trim();
  let gistId = (gistIdOverride ?? cfg.gistId).trim();

  if (!token) {
    throw new Error('GitHub 토큰이 설정되지 않았습니다.');
  }

  // gistId가 아직 없으면 기존 Gist가 있는지 먼저 자동 탐색 (중복 생성 방지)
  if (!gistId) {
    const probe = await verifyAndDiscoverGist(token);
    if (!probe.ok) throw new Error(probe.error || 'GitHub 연결 확인 실패');
    if (probe.gistId) gistId = probe.gistId;
  }

  const updatedAt = new Date().toISOString();
  const payload = buildSyncPayload(state, updatedAt);
  const geminiKey = getSavedGeminiApiKey();
  if (geminiKey) {
    const encKey = await encryptSecretWithToken(geminiKey, token);
    if (encKey) {
      payload.geminiConfig = {
        ...payload.geminiConfig,
        encryptedApiKey: encKey
      };
    }
  }
  const contentStr = JSON.stringify(payload, null, 2);

  if (gistId) {
    const resp = await githubFetch(
      `https://api.github.com/gists/${encodeURIComponent(gistId)}`,
      token,
      {
        method: 'PATCH',
        body: JSON.stringify({
          description: GIST_SYNC_DESCRIPTION,
          files: {
            [GIST_SYNC_FILENAME]: { content: contentStr }
          }
        })
      }
    );
    if (!resp.ok) {
      throw new Error(parseGitHubError(resp.status, await resp.text()));
    }
    saveGistSyncConfig({ gistId, lastSyncAt: updatedAt, localUpdatedAt: updatedAt });
    return { gistId, updatedAt, created: false };
  }

  // 새 비공개(Secret) Gist 생성
  const createResp = await githubFetch('https://api.github.com/gists', token, {
    method: 'POST',
    body: JSON.stringify({
      description: GIST_SYNC_DESCRIPTION,
      public: false,
      files: {
        [GIST_SYNC_FILENAME]: { content: contentStr }
      }
    })
  });
  if (!createResp.ok) {
    throw new Error(parseGitHubError(createResp.status, await createResp.text()));
  }
  const created = await createResp.json();
  const newGistId = String(created?.id || '');
  if (!newGistId) throw new Error('생성된 Gist ID를 확인하지 못했습니다.');
  saveGistSyncConfig({ gistId: newGistId, lastSyncAt: updatedAt, localUpdatedAt: updatedAt });
  return { gistId: newGistId, updatedAt, created: true };
}

/**
 * 클라우드 Gist에서 동기화 데이터 내려받기
 */
export async function pullPayloadFromGist(
  tokenOverride?: string,
  gistIdOverride?: string
): Promise<{ gistId: string; payload: GistSyncPayload } | null> {
  const cfg = getGistSyncConfig();
  const token = (tokenOverride ?? cfg.token).trim();
  let gistId = (gistIdOverride ?? cfg.gistId).trim();

  if (!token) {
    throw new Error('GitHub 토큰이 설정되지 않았습니다.');
  }

  if (!gistId) {
    const probe = await verifyAndDiscoverGist(token);
    if (!probe.ok) throw new Error(probe.error || 'GitHub 연결 확인 실패');
    if (!probe.gistId) return null;
    gistId = probe.gistId;
    saveGistSyncConfig({ gistId });
  }

  const resp = await githubFetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, token);
  if (!resp.ok) {
    throw new Error(parseGitHubError(resp.status, await resp.text()));
  }
  const gist = await resp.json();
  const fileObj = gist?.files?.[GIST_SYNC_FILENAME];
  if (!fileObj) {
    return null;
  }

  let rawText = String(fileObj.content || '');
  if (fileObj.truncated && fileObj.raw_url) {
    const rawResp = await fetch(String(fileObj.raw_url));
    if (rawResp.ok) rawText = await rawResp.text();
  }
  if (!rawText.trim()) return null;

  const parsed = JSON.parse(rawText) as GistSyncPayload;
  if (!parsed || typeof parsed !== 'object' || !parsed.appState) {
    throw new Error('클라우드 Gist 데이터 형식이 올바르지 않습니다.');
  }
  if (parsed.geminiConfig?.encryptedApiKey) {
    const dec = await decryptSecretWithToken(parsed.geminiConfig.encryptedApiKey, token);
    if (dec) {
      parsed.geminiConfig.decryptedApiKey = dec;
    }
  }
  return { gistId, payload: parsed };
}

function mergeById<T extends { id: string; updatedAt?: string }>(primary: T[], secondary: T[]): T[] {
  const secondaryMap = new Map<string, T>();
  for (const item of secondary) {
    if (item?.id && !secondaryMap.has(item.id)) {
      secondaryMap.set(item.id, item);
    }
  }

  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of primary) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    const other = secondaryMap.get(item.id);
    if (other?.updatedAt) {
      const pTime = Date.parse(item.updatedAt || '') || 0;
      const sTime = Date.parse(other.updatedAt) || 0;
      out.push(sTime > pTime ? other : item);
    } else {
      out.push(item);
    }
  }
  for (const item of secondary) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/**
 * 로컬 상태와 클라우드 상태를 스마트 병합 (양쪽 기기에서 각자 추가한 원두·기록·장비·레시피 모두 보존)
 */
export function mergeStatesSmart(local: AppState, remotePayload: GistSyncPayload, localUpdatedAt: string): AppState {
  const remoteMigrated = mergeAndMigrateState({
    ...local,
    ...remotePayload.appState,
    // 현재 기기의 화면 위치·타이머 상태는 유지
    tab: local.tab,
    brewStep: local.brewStep,
    simMode: local.simMode,
    gearSubTab: local.gearSubTab,
    settingsSubTab: local.settingsSubTab,
    session: {
      ...local.session,
      timerRunning: false
    }
  });

  const remoteTime = Date.parse(remotePayload.updatedAt || '') || 0;
  const localTime = Date.parse(localUpdatedAt || '') || 0;
  const remoteNewer = remoteTime >= localTime;

  const primary = remoteNewer ? remoteMigrated : local;
  const secondary = remoteNewer ? local : remoteMigrated;

  const mergedBeans: Bean[] = mergeById(primary.beans, secondary.beans);
  const mergedGrinders: Grinder[] = mergeById(primary.grinders, secondary.grinders);
  const mergedMachines: EspressoMachine[] = mergeById(primary.machines, secondary.machines);
  const mergedRecipes: Recipe[] = mergeById(primary.recipes, secondary.recipes);
  const mergedLogs: BrewLog[] = mergeById(primary.logs, secondary.logs).sort(
    (a, b) => (Date.parse(b.brewedAt) || 0) - (Date.parse(a.brewedAt) || 0)
  );

  // 커스텀 바리스타 스킬도 클라우드가 더 최신이면 반영
  if (remoteNewer && remotePayload.baristaSkill?.content) {
    saveBaristaSkillConfig(remotePayload.baristaSkill);
  }

  // 구글 포토 웹앱 설정도 비어있거나 클라우드가 더 최신이면 자동 동기화 (PC -> 모바일 자동 적용)
  const localGPhotos = getGooglePhotosConfig();
  if (remotePayload.googlePhotos?.webAppUrl && (remoteNewer || !localGPhotos.webAppUrl)) {
    saveGooglePhotosConfig(remotePayload.googlePhotos);
  }

  // Gemini API 키(암호화 복호화본) · 선택 모델 · 자동 생성 설정도 기기 간 자동 동기화
  if (remotePayload.geminiConfig) {
    const localGemKey = getSavedGeminiApiKey();
    if (remotePayload.geminiConfig.decryptedApiKey && (remoteNewer || !localGemKey)) {
      saveGeminiApiKey(remotePayload.geminiConfig.decryptedApiKey);
    }
    if (remoteNewer && remotePayload.geminiConfig.model) {
      saveGeminiModel(remotePayload.geminiConfig.model);
    }
    if (remoteNewer && remotePayload.geminiConfig.autoAiRecipe !== undefined) {
      saveAutoAiRecipeEnabled(Boolean(remotePayload.geminiConfig.autoAiRecipe));
    }
  }

  const nextBeanId = mergedBeans.some((b) => b.id === local.session.beanId)
    ? local.session.beanId
    : mergedBeans[0]?.id || local.session.beanId;

  return mergeAndMigrateState({
    ...primary,
    tab: local.tab,
    brewStep: local.brewStep,
    simMode: local.simMode,
    gearSubTab: local.gearSubTab,
    settingsSubTab: local.settingsSubTab,
    beans: mergedBeans,
    grinders: mergedGrinders,
    machines: mergedMachines,
    recipes: mergedRecipes,
    logs: mergedLogs,
    session: {
      ...local.session,
      beanId: nextBeanId,
      timerRunning: false
    }
  });
}

/**
 * 클라우드 데이터로 로컬을 완전히 대체(내려받기)할 때 사용
 */
export function applyRemotePayloadFull(local: AppState, remotePayload: GistSyncPayload): AppState {
  if (remotePayload.baristaSkill?.content) {
    saveBaristaSkillConfig(remotePayload.baristaSkill);
  }
  if (remotePayload.googlePhotos?.webAppUrl) {
    saveGooglePhotosConfig(remotePayload.googlePhotos);
  }
  if (remotePayload.geminiConfig) {
    if (remotePayload.geminiConfig.decryptedApiKey) {
      saveGeminiApiKey(remotePayload.geminiConfig.decryptedApiKey);
    }
    if (remotePayload.geminiConfig.model) {
      saveGeminiModel(remotePayload.geminiConfig.model);
    }
    if (remotePayload.geminiConfig.autoAiRecipe !== undefined) {
      saveAutoAiRecipeEnabled(Boolean(remotePayload.geminiConfig.autoAiRecipe));
    }
  }
  const migrated = mergeAndMigrateState({
    ...local,
    ...remotePayload.appState,
    tab: local.tab,
    brewStep: local.brewStep,
    simMode: local.simMode,
    gearSubTab: local.gearSubTab,
    settingsSubTab: local.settingsSubTab,
    session: {
      ...local.session,
      timerRunning: false
    }
  });
  if (migrated.beans.length > 0 && !migrated.beans.some((b) => b.id === migrated.session.beanId)) {
    migrated.session.beanId = migrated.beans[0].id;
  }
  return migrated;
}
