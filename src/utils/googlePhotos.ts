const GPHOTOS_STORAGE_KEY = 'brewnote_google_photos_v1';

export interface GooglePhotosConfig {
  enabled: boolean;
  webAppUrl: string;
  albumTitle: string;
  secretKey: string;
  lastUploadAt: string;
}

const DEFAULT_ALBUM_TITLE = 'BREWNOTE 추출 기록';

export function getGooglePhotosConfig(): GooglePhotosConfig {
  try {
    const raw = localStorage.getItem(GPHOTOS_STORAGE_KEY);
    if (!raw) {
      return {
        enabled: true,
        webAppUrl: '',
        albumTitle: DEFAULT_ALBUM_TITLE,
        secretKey: '',
        lastUploadAt: ''
      };
    }
    const parsed = JSON.parse(raw) as Partial<GooglePhotosConfig>;
    return {
      enabled: parsed.enabled !== false,
      webAppUrl: (parsed.webAppUrl || '').trim(),
      albumTitle: (parsed.albumTitle || DEFAULT_ALBUM_TITLE).trim() || DEFAULT_ALBUM_TITLE,
      secretKey: (parsed.secretKey || '').trim(),
      lastUploadAt: (parsed.lastUploadAt || '').trim()
    };
  } catch {
    return {
      enabled: true,
      webAppUrl: '',
      albumTitle: DEFAULT_ALBUM_TITLE,
      secretKey: '',
      lastUploadAt: ''
    };
  }
}

export function saveGooglePhotosConfig(partial: Partial<GooglePhotosConfig>): GooglePhotosConfig {
  const cur = getGooglePhotosConfig();
  const next: GooglePhotosConfig = {
    enabled: partial.enabled !== undefined ? Boolean(partial.enabled) : cur.enabled,
    webAppUrl: partial.webAppUrl !== undefined ? partial.webAppUrl.trim() : cur.webAppUrl,
    albumTitle:
      partial.albumTitle !== undefined
        ? partial.albumTitle.trim() || DEFAULT_ALBUM_TITLE
        : cur.albumTitle,
    secretKey: partial.secretKey !== undefined ? partial.secretKey.trim() : cur.secretKey,
    lastUploadAt: partial.lastUploadAt !== undefined ? partial.lastUploadAt.trim() : cur.lastUploadAt
  };
  try {
    localStorage.setItem(GPHOTOS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearGooglePhotosConfig(): void {
  try {
    localStorage.removeItem(GPHOTOS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function isGooglePhotosReady(): boolean {
  const cfg = getGooglePhotosConfig();
  return Boolean(cfg.enabled && cfg.webAppUrl);
}

export function extractBase64FromDataUrl(dataUrlOrBase64: string): string {
  const clean = (dataUrlOrBase64 || '').trim();
  const commaIdx = clean.indexOf(',');
  return commaIdx >= 0 ? clean.slice(commaIdx + 1) : clean;
}

function resizeImageElement(img: HTMLImageElement, maxDim: number, quality: number): string {
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('이미지 변환 컨텍스트를 생성하지 못했습니다.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 추출 기록용 사진 처리:
 * - previewDataUrl: 앱 내 기록 탭 즉시 표시 및 백업/동기화용 경량 이미지 (최대 520px)
 * - uploadBase64: 구글 포토 앨범 백업용 고화질 JPEG Base64 (최대 1800px)
 */
export async function prepareLogPhoto(
  file: File
): Promise<{ previewDataUrl: string; uploadBase64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('사진 파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('지원하지 않는 이미지 형식입니다.'));
      img.onload = () => {
        try {
          const previewDataUrl = resizeImageElement(img, 520, 0.74);
          const highResDataUrl = resizeImageElement(img, 1800, 0.86);
          resolve({
            previewDataUrl,
            uploadBase64: extractBase64FromDataUrl(highResDataUrl)
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('이미지 변환에 실패했습니다.'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function postToAppsScript(
  webAppUrl: string,
  payload: Record<string, unknown>,
  timeoutMs = 35000
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    // text/plain Simple Request를 사용하여 브라우저 CORS Preflight 차단 없이 Apps Script 웹앱과 통신
    const resp = await fetch(webAppUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!resp.ok) {
      throw new Error(`웹 앱 응답 오류 (HTTP ${resp.status})`);
    }
    const text = await resp.text();
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error('웹 앱 응답이 JSON 형식이 아닙니다. 배포 권한을 "모든 사용자(Anyone)"로 설정했는지 확인해 주세요.');
    }
  } finally {
    window.clearTimeout(timer);
  }
}

export async function testGooglePhotosConnection(
  override?: Partial<GooglePhotosConfig>
): Promise<{ ok: boolean; albumTitle?: string; albumId?: string; message: string }> {
  const cfg = { ...getGooglePhotosConfig(), ...(override || {}) };
  const url = cfg.webAppUrl.trim();
  if (!url) {
    return { ok: false, message: 'Google Apps Script 웹 앱 URL(https://script.google.com/macros/s/.../exec)을 입력해 주세요.' };
  }
  try {
    const res = await postToAppsScript(
      url,
      {
        action: 'ping',
        secretKey: cfg.secretKey.trim(),
        albumTitle: cfg.albumTitle.trim() || DEFAULT_ALBUM_TITLE
      },
      20000
    );
    if (res.ok) {
      const albumTitle = String(res.albumTitle || cfg.albumTitle || DEFAULT_ALBUM_TITLE);
      const albumId = String(res.albumId || '');
      return {
        ok: true,
        albumTitle,
        albumId,
        message: `✓ 연결 성공 · 구글 포토 "${albumTitle}" 앨범 자동 업로드가 준비되었습니다.`
      };
    }
    return {
      ok: false,
      message: `✕ ${String(res.error || '구글 포토 앨범 확인에 실패했습니다.')}`
    };
  } catch (e) {
    const isAbort = e instanceof DOMException && e.name === 'AbortError';
    return {
      ok: false,
      message: `✕ ${isAbort ? '연결 시간이 초과되었습니다 (20초).' : e instanceof Error ? e.message : '네트워크 오류'}`
    };
  }
}

export async function uploadPhotoToGooglePhotos(params: {
  imageBase64OrDataUrl: string;
  fileName: string;
  description: string;
  albumTitle?: string;
}): Promise<{
  ok: boolean;
  albumTitle?: string;
  albumId?: string;
  mediaItemId?: string;
  fileName?: string;
  productUrl?: string;
  error?: string;
}> {
  const cfg = getGooglePhotosConfig();
  if (!cfg.webAppUrl) {
    return { ok: false, error: '설정 탭에서 구글 포토 웹 앱 URL을 먼저 연결해 주세요.' };
  }
  const base64 = extractBase64FromDataUrl(params.imageBase64OrDataUrl);
  if (!base64) {
    return { ok: false, error: '업로드할 사진 데이터가 없습니다.' };
  }
  const targetAlbum = (params.albumTitle || cfg.albumTitle || DEFAULT_ALBUM_TITLE).trim();
  const safeFileName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

  try {
    const res = await postToAppsScript(cfg.webAppUrl, {
      action: 'upload',
      secretKey: cfg.secretKey,
      albumTitle: targetAlbum,
      fileName: safeFileName,
      mimeType: 'image/jpeg',
      imageBase64: base64,
      description: params.description
    });

    if (res.ok) {
      const now = new Date().toISOString();
      saveGooglePhotosConfig({ lastUploadAt: now });
      return {
        ok: true,
        albumTitle: String(res.albumTitle || targetAlbum),
        albumId: res.albumId ? String(res.albumId) : undefined,
        mediaItemId: res.mediaItemId ? String(res.mediaItemId) : undefined,
        fileName: safeFileName,
        productUrl: res.productUrl ? String(res.productUrl) : undefined
      };
    }
    return {
      ok: false,
      error: String(res.error || '구글 포토 업로드 실패')
    };
  } catch (e) {
    const isAbort = e instanceof DOMException && e.name === 'AbortError';
    return {
      ok: false,
      error: isAbort ? '구글 포토 업로드 시간 초과 (35초)' : e instanceof Error ? e.message : '네트워크 오류'
    };
  }
}

export async function removePhotoFromGooglePhotosAlbum(params: {
  logId?: string;
  albumId?: string;
  albumTitle?: string;
  mediaItemId?: string;
  fileName?: string;
  productUrl?: string;
}): Promise<{ ok: boolean; removed?: boolean; error?: string }> {
  const cfg = getGooglePhotosConfig();
  if (!cfg.webAppUrl) {
    return { ok: false, error: '구글 포토 웹 앱 URL이 설정되지 않았습니다.' };
  }
  try {
    const res = await postToAppsScript(
      cfg.webAppUrl,
      {
        action: 'remove',
        secretKey: cfg.secretKey,
        logId: params.logId || '',
        albumId: params.albumId || '',
        albumTitle: (params.albumTitle || cfg.albumTitle || DEFAULT_ALBUM_TITLE).trim(),
        mediaItemId: params.mediaItemId || '',
        fileName: (params.fileName || '').replace(/[^a-zA-Z0-9._-]/g, '_'),
        productUrl: params.productUrl || ''
      },
      25000
    );
    if (res.ok) {
      return { ok: true, removed: Boolean(res.removed) };
    }
    return { ok: false, error: String(res.error || '구글 포토 앨범에서 사진 제거 실패') };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '네트워크 오류' };
  }
}

export async function createSampleTestPhotoBase64(): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('캔버스를 생성하지 못했습니다.');

  ctx.fillStyle = '#121216';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#E03E36';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = '#F5F5F3';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('BREWNOTE', 48, 100);

  ctx.fillStyle = '#E03E36';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Google Photos 자동 업로드 테스트', 48, 148);

  ctx.fillStyle = '#B4B4BE';
  ctx.font = '18px sans-serif';
  ctx.fillText(`업로드 시각: ${new Date().toLocaleString('ko-KR')}`, 48, 210);
  ctx.fillText('이 이미지가 앨범에 보이면 연동이 완벽히 완료된 것입니다.', 48, 250);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  return extractBase64FromDataUrl(dataUrl);
}

export const GOOGLE_APPS_SCRIPT_MANIFEST = `{
  "timeZone": "Asia/Seoul",
  "dependencies": {},
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE_ANONYMOUS"
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/photoslibrary.appendonly",
    "https://www.googleapis.com/auth/photoslibrary.readonly.appcreateddata",
    "https://www.googleapis.com/auth/photoslibrary.edit.appcreateddata",
    "https://www.googleapis.com/auth/script.external_request"
  ]
}`;

export const GOOGLE_APPS_SCRIPT_CODE = `// BREWNOTE → Google Photos 특정 앨범 자동 업로드 & 기록 삭제 시 앨범 사진 자동 제거 브릿지 (Code.gs)
// 선택사항: 보안 키를 사용하려면 아래 SECRET_KEY에 원하는 문자열을 적고 앱 설정에도 똑같이 입력하세요.
const SECRET_KEY = '';

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function findExistingAlbumId(albumTitle, token) {
  const title = (albumTitle || 'BREWNOTE 추출 기록').trim();
  const props = PropertiesService.getScriptProperties();
  const cacheKey = 'ALBUM_ID_' + title;
  const cached = props.getProperty(cacheKey);
  if (cached) return cached;

  const listResp = UrlFetchApp.fetch('https://photoslibrary.googleapis.com/v1/albums?pageSize=50', {
    method: 'get',
    headers: { Authorization: 'Bearer ' + token },
    muteHttpExceptions: true
  });
  if (listResp.getResponseCode() === 200) {
    const listData = JSON.parse(listResp.getContentText() || '{}');
    const albums = listData.albums || [];
    for (let i = 0; i < albums.length; i++) {
      if (albums[i].title === title && albums[i].id) {
        props.setProperty(cacheKey, albums[i].id);
        return albums[i].id;
      }
    }
  }
  return '';
}

function ensureAlbumId(albumTitle, token, forceRefresh) {
  const title = (albumTitle || 'BREWNOTE 추출 기록').trim();
  const props = PropertiesService.getScriptProperties();
  const cacheKey = 'ALBUM_ID_' + title;
  if (forceRefresh) {
    props.deleteProperty(cacheKey);
  }
  const existing = findExistingAlbumId(title, token);
  if (existing) return existing;

  // 없으면 새 전용 앨범 자동 생성
  const createResp = UrlFetchApp.fetch('https://photoslibrary.googleapis.com/v1/albums', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ album: { title: title } }),
    muteHttpExceptions: true
  });
  if (createResp.getResponseCode() !== 200) {
    throw new Error('앨범 생성 실패 (' + createResp.getResponseCode() + '): ' + createResp.getContentText());
  }
  const created = JSON.parse(createResp.getContentText());
  props.setProperty(cacheKey, created.id);
  return created.id;
}

function callBatchCreate(albumId, token, fileName, uploadToken, description) {
  return UrlFetchApp.fetch('https://photoslibrary.googleapis.com/v1/mediaItems:batchCreate', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({
      albumId: albumId,
      newMediaItems: [
        {
          description: String(description || '').slice(0, 950),
          simpleMediaItem: {
            fileName: fileName,
            uploadToken: uploadToken
          }
        }
      ]
    }),
    muteHttpExceptions: true
  });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (SECRET_KEY && body.secretKey !== SECRET_KEY) {
      return jsonOut({ ok: false, error: '보안 키(Secret Key)가 일치하지 않습니다.' });
    }

    const token = ScriptApp.getOAuthToken();
    const albumTitle = (body.albumTitle || 'BREWNOTE 추출 기록').trim();

    if (body.action === 'ping') {
      const albumId = ensureAlbumId(albumTitle, token, false);
      return jsonOut({ ok: true, albumTitle: albumTitle, albumId: albumId });
    }

    if (body.action === 'upload') {
      let albumId = ensureAlbumId(albumTitle, token, false);
      const cleanB64 = String(body.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
      const bytes = Utilities.base64Decode(cleanB64);
      const mimeType = body.mimeType || 'image/jpeg';
      const safeFileName = String(body.fileName || ('brewnote_' + Date.now() + '.jpg')).replace(/[^a-zA-Z0-9._-]/g, '_');
      // UrlFetchApp이 Content-Type 헤더를 image/jpeg로 덮어쓰지 않도록 application/octet-stream Blob으로 생성
      const rawBlob = Utilities.newBlob(bytes, 'application/octet-stream', safeFileName);

      // Step 1: Raw 바이트 업로드 -> uploadToken 획득
      const upResp = UrlFetchApp.fetch('https://photoslibrary.googleapis.com/v1/uploads', {
        method: 'post',
        contentType: 'application/octet-stream',
        headers: {
          Authorization: 'Bearer ' + token,
          'X-Goog-Upload-Content-Type': mimeType,
          'X-Goog-Upload-File-Name': safeFileName,
          'X-Goog-Upload-Protocol': 'raw'
        },
        payload: rawBlob,
        muteHttpExceptions: true
      });
      if (upResp.getResponseCode() !== 200) {
        return jsonOut({ ok: false, error: '바이트 업로드 실패: ' + upResp.getContentText() });
      }
      const uploadToken = upResp.getContentText().trim();

      // Step 2: 미디어 아이템 생성 및 지정 앨범에 추가 (삭제된 앨범 캐시일 경우 1회 자동 갱신)
      let batchResp = callBatchCreate(albumId, token, safeFileName, uploadToken, body.description);
      if (batchResp.getResponseCode() !== 200) {
        albumId = ensureAlbumId(albumTitle, token, true);
        batchResp = callBatchCreate(albumId, token, safeFileName, uploadToken, body.description);
      }
      if (batchResp.getResponseCode() !== 200) {
        return jsonOut({ ok: false, error: '앨범 등록 실패: ' + batchResp.getContentText() });
      }

      const batchJson = JSON.parse(batchResp.getContentText() || '{}');
      const first = (batchJson.newMediaItemResults && batchJson.newMediaItemResults[0]) || {};
      const status = first.status || {};
      const item = first.mediaItem || {};

      // batchCreate는 개별 아이템 실패 시에도 HTTP 200을 반환하므로 내부 status.code 및 mediaItem.id를 반드시 검증
      if ((status.code && status.code !== 0) || !item.id) {
        return jsonOut({
          ok: false,
          error: '구글 포토 이미지 등록 실패: ' + (status.message || JSON.stringify(first))
        });
      }

      return jsonOut({
        ok: true,
        albumTitle: albumTitle,
        albumId: albumId,
        mediaItemId: item.id,
        productUrl: item.productUrl || ''
      });
    }

    if (body.action === 'remove') {
      const targetAlbumId = body.albumId || findExistingAlbumId(albumTitle, token);
      if (!targetAlbumId) {
        return jsonOut({ ok: true, removed: false, note: '대상 앨범을 찾지 못했습니다.' });
      }

      let targetMediaId = String(body.mediaItemId || '').trim();

      // mediaItemId가 저장되기 전에 업로드된 이전 기록 사진도 파일명/기록ID로 앨범 내 검색하여 자동 매칭
      if (!targetMediaId && (body.fileName || body.logId || body.productUrl)) {
        const searchResp = UrlFetchApp.fetch('https://photoslibrary.googleapis.com/v1/mediaItems:search', {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + token },
          payload: JSON.stringify({ albumId: targetAlbumId, pageSize: 100 }),
          muteHttpExceptions: true
        });
        if (searchResp.getResponseCode() === 200) {
          const searchJson = JSON.parse(searchResp.getContentText() || '{}');
          const items = searchJson.mediaItems || [];
          const wantFile = String(body.fileName || '').toLowerCase();
          const wantLogId = String(body.logId || '').toLowerCase();
          for (let i = 0; i < items.length; i++) {
            const fn = String(items[i].filename || '').toLowerCase();
            if (
              (wantFile && fn === wantFile) ||
              (wantLogId && fn.indexOf(wantLogId) !== -1) ||
              (body.productUrl && items[i].productUrl === body.productUrl)
            ) {
              targetMediaId = items[i].id || '';
              break;
            }
          }
        }
      }

      if (!targetMediaId) {
        return jsonOut({ ok: true, removed: false, note: '앨범 내 일치하는 사진 항목이 없습니다.' });
      }

      const rmResp = UrlFetchApp.fetch(
        'https://photoslibrary.googleapis.com/v1/albums/' + encodeURIComponent(targetAlbumId) + ':batchRemoveMediaItems',
        {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + token },
          payload: JSON.stringify({ mediaItemIds: [targetMediaId] }),
          muteHttpExceptions: true
        }
      );

      if (rmResp.getResponseCode() !== 200) {
        const errTxt = rmResp.getContentText();
        if (rmResp.getResponseCode() === 403) {
          return jsonOut({
            ok: false,
            error: 'appsscript.json에 edit.appcreateddata 권한 추가 후 Apps Script에서 [실행] 권한 재승인 및 [새 버전 배포]가 필요합니다.'
          });
        }
        return jsonOut({ ok: false, error: '앨범 사진 제거 실패: ' + errTxt });
      }

      return jsonOut({ ok: true, removed: true, mediaItemId: targetMediaId });
    }

    return jsonOut({ ok: false, error: '지원하지 않는 action입니다.' });
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}`;
