import type { AppState, Bean, BrewLog, EspressoMachine, Grinder, Recipe } from '../types';
import { getBaristaSkillConfig, saveBaristaSkillConfig } from './baristaSkill';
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
    accent: state.accent,
    customAccentHex: state.customAccentHex,
    fontSize: state.fontSize,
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
      : {})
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

  const nextBeanId = mergedBeans.some((b) => b.id === local.session.beanId)
    ? local.session.beanId
    : mergedBeans[0]?.id || local.session.beanId;

  return mergeAndMigrateState({
    ...primary,
    tab: local.tab,
    brewStep: local.brewStep,
    simMode: local.simMode,
    gearSubTab: local.gearSubTab,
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
  const migrated = mergeAndMigrateState({
    ...local,
    ...remotePayload.appState,
    tab: local.tab,
    brewStep: local.brewStep,
    simMode: local.simMode,
    gearSubTab: local.gearSubTab,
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
