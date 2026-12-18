import React, { useEffect, useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { ACCENT_PRESETS, FLAVOR_CHIPS } from '../data/defaults';
import { POUR_TECHNIQUES } from '../data/techniques';
import { fmtTime } from '../utils/brewCalc';
import { parseBeanFromTextAndUrl, tryFetchBeanMetadata } from '../utils/beanParser';
import { analyzeBeanImagesWithGemini, getSavedGeminiApiKey } from '../utils/geminiVision';
import { isGooglePhotosReady, prepareLogPhoto } from '../utils/googlePhotos';
import { computeCustomAccentTokens, hexToHsv, hsvToHex, normalizeHex } from '../utils/color';
import { IconCamera, IconClipboard, IconImage, IconLink, IconSettings, IconSparkles, IconTent } from './Icons';
import type { BrewMode, DripTierId, EspTierId, SensoryProfile } from '../types';

const ModalShell: React.FC<{
  title: React.ReactNode;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, children }) => (
  <div
    className="bn-modal-backdrop"
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      className="bn-card bn-modal-card w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden border"
      style={{
        background: 'var(--bn-modal-bg)',
        backdropFilter: 'blur(32px) saturate(195%)',
        WebkitBackdropFilter: 'blur(32px) saturate(195%)',
        borderColor: 'var(--bn-border-strong)'
      }}
    >
      <div
        className="px-4 py-3.5 border-b flex items-start justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--bn-border)' }}
      >
        <div>
          <h3 className="text-[15px] font-bold text-[#f9fafb] flex items-center gap-1.5">{title}</h3>
          {subtitle && <p className="text-[11px] text-[var(--bn-muted)] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="bn-btn-ghost w-7 h-7 !rounded-full text-xs flex items-center justify-center shrink-0"
          aria-label="닫기"
        >
          ✕
        </button>
      </div>
      <div className="p-4 overflow-y-auto space-y-3.5">{children}</div>
    </div>
  </div>
);

const AddBeanModal: React.FC<{ initialUrl?: string; initialText?: string; initialTitle?: string }> = ({
  initialUrl = '',
  initialText = '',
  initialTitle = ''
}) => {
  const { closeModal, addBean, openSettings, showToast } = useBrew();
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [pasteInput, setPasteInput] = useState(
    [initialTitle, initialText].filter(Boolean).join('\n').trim()
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusTone, setStatusTone] = useState<'ok' | 'warn'>('ok');
  const [fetchedPreview, setFetchedPreview] = useState<{ title: string; summary: string } | null>(null);

  const [imageItems, setImageItems] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const hasGeminiKey = Boolean(getSavedGeminiApiKey());

  const [name, setName] = useState('');
  const [roastery, setRoastery] = useState('');
  const [origin, setOrigin] = useState('');
  const [process, setProcess] = useState('워시드');
  const [roastLevel, setRoastLevel] = useState('중약배전');
  const [roastDate, setRoastDate] = useState(new Date().toISOString().slice(0, 10));
  const [grams, setGrams] = useState('200');
  const [notesText, setNotesText] = useState('');
  const [sourceUrl, setSourceUrl] = useState(initialUrl);

  useEffect(() => {
    return () => {
      imageItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const appendImages = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) return;
    setImageItems((prev) => {
      const remain = Math.max(0, 4 - prev.length);
      const next = incoming.slice(0, remain).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file)
      }));
      return [...prev, ...next];
    });
  };

  const removeImageAt = (idx: number) => {
    setImageItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const applyParsed = (
    parsed: ReturnType<typeof parseBeanFromTextAndUrl>,
    msg: string,
    tone: 'ok' | 'warn' = 'ok'
  ) => {
    if (parsed.name) setName(parsed.name);
    if (parsed.roastery) setRoastery(parsed.roastery);
    if (parsed.origin) setOrigin(parsed.origin);
    if (parsed.process) setProcess(parsed.process);
    if (parsed.roastLevel) setRoastLevel(parsed.roastLevel);
    if (parsed.grams) setGrams(String(parsed.grams));
    if (parsed.notes.length > 0) setNotesText(parsed.notes.join(', '));
    if (parsed.sourceUrl) setSourceUrl(parsed.sourceUrl);
    setStatusTone(tone);
    setStatusMsg(msg);
  };

  const handleAnalyzeImagesWithAI = async () => {
    const apiKey = getSavedGeminiApiKey();
    if (!apiKey) {
      showToast('설정 탭에서 무료 Gemini API 키를 먼저 등록해 주세요');
      return;
    }
    if (imageItems.length === 0) {
      showToast('분석할 상세페이지 캡처 또는 원두 봉투 사진을 선택해 주세요');
      return;
    }
    setAiAnalyzing(true);
    setFetchedPreview(null);
    setStatusTone('ok');
    setStatusMsg(`AI가 이미지 ${imageItems.length}장에서 원두명·로스터리·맛·가공·배전도·원산지를 판독하는 중...`);
    try {
      const res = await analyzeBeanImagesWithGemini(
        imageItems.map((i) => i.file),
        apiKey,
        urlInput.trim()
      );
      if (res.aiSummary) {
        setFetchedPreview({
          title: `AI 판독 요약 (${res.model})`,
          summary: res.aiSummary
        });
      }
      applyParsed(
        res.parsed,
        `✓ AI가 이미지에서 원두 정보를 자동 추출했습니다. 아래 항목을 확인 후 저장해 주세요.`,
        'ok'
      );
    } catch (err) {
      setStatusTone('warn');
      setStatusMsg(err instanceof Error ? err.message : '이미지 AI 분석 중 오류가 발생했습니다.');
    } finally {
      setAiAnalyzing(false);
    }
  };

  const runUrlAnalysis = async (targetUrl: string) => {
    const clean = targetUrl.trim();
    if (!clean) {
      showToast('원두 판매 페이지 URL을 입력해 주세요');
      return;
    }
    setAnalyzing(true);
    setFetchedPreview(null);
    setStatusTone('ok');
    setStatusMsg('대상 웹페이지에 접속해 본문 정보를 불러오는 중...');
    const res = await tryFetchBeanMetadata(clean);
    setAnalyzing(false);

    if (res.fetched) {
      if (res.pageTitle || res.pageSummary) {
        setFetchedPreview({
          title: res.pageTitle || '',
          summary: res.pageSummary || ''
        });
      }
      const sourceLabel =
        res.method === 'jina'
          ? '웹페이지 본문 분석'
          : res.method === 'microlink'
            ? '웹페이지 메타데이터 분석'
            : '웹페이지 직접 접속';
      applyParsed(
        res.parsed,
        `✓ 실제 페이지에 접속해 원두 정보를 자동 추출했습니다. (${sourceLabel})`,
        'ok'
      );
    } else {
      applyParsed(
        res.parsed,
        '⚠ 외부 접속이 차단된 쇼핑몰(스마트스토어·아임웹 등)입니다. 상단 [📷 스크린샷/사진 AI 분석]에 상세페이지 캡처를 올리시면 이미지 속 맛·배전도·원산지까지 바로 추출됩니다.',
        'warn'
      );
    }
  };

  const handleAnalyzeUrl = () => runUrlAnalysis(urlInput);

  const handleClipboardOneTap = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        showToast('클립보드가 비어 있습니다');
        return;
      }
      if (/^https?:\/\/\S+$/i.test(clip)) {
        setUrlInput(clip);
        await runUrlAnalysis(clip);
      } else {
        const embeddedUrl = (clip.match(/https?:\/\/[^\s]+/i) || [])[0] || urlInput;
        if (embeddedUrl && !urlInput) setUrlInput(embeddedUrl);
        setPasteInput(clip);
        const parsed = parseBeanFromTextAndUrl(embeddedUrl, clip);
        applyParsed(
          parsed,
          parsed.fromJson
            ? '✓ 클립보드 JSON에서 원두 정보를 자동 입력했습니다.'
            : '✓ 클립보드 본문에서 원두명·원산지·가공·배전·컵노트를 자동 추출했습니다.',
          'ok'
        );
      }
    } catch {
      showToast('클립보드 접근 권한이 거부되어 아래 칸에 직접 붙여넣어 주세요');
      setStatusTone('warn');
    }
  };

  useEffect(() => {
    const sharedText = [initialTitle, initialText].filter(Boolean).join('\n').trim();
    if (sharedText) {
      const parsed = parseBeanFromTextAndUrl(initialUrl, sharedText);
      applyParsed(parsed, '✓ 공유받은 상품 정보에서 원두 항목을 자동으로 채웠습니다.', 'ok');
    } else if (initialUrl) {
      runUrlAnalysis(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnalyzeText = () => {
    if (!pasteInput.trim()) {
      showToast('상품 설명 텍스트나 JSON을 붙여넣어 주세요');
      return;
    }
    const parsed = parseBeanFromTextAndUrl(urlInput.trim(), pasteInput);
    applyParsed(
      parsed,
      parsed.fromJson
        ? '✓ JSON 데이터에서 원두 정보를 자동 입력했습니다.'
        : '✓ 텍스트에서 원두명·원산지·가공·배전·컵노트를 자동 추출했습니다.',
      'ok'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('원두 이름을 입력해 주세요');
      return;
    }
    const total = Math.max(20, Number(grams) || 200);
    const flavorNotes = notesText
      .split(/[,·/|#]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    addBean({
      id: `bean_${Date.now()}`,
      name: name.trim(),
      roastery: roastery.trim() || '로스터리',
      origin: origin.trim() || '싱글 오리진',
      process,
      roastLevel,
      roastDate,
      totalGrams: total,
      remainingGrams: total,
      isFrozen: false,
      sourceUrl: (sourceUrl || urlInput).trim() || undefined,
      flavorNotes,
      nextDialInNote: '',
      nextDialIn: null
    });
    closeModal();
  };

  return (
    <ModalShell
      title="새 원두 등록 (사진 AI · URL 자동 분석)"
      subtitle="상세페이지 캡처·봉투 사진을 올리면 AI가 원두명·로스터리·맛·배전도·원산지를 자동으로 읽어옵니다."
      onClose={closeModal}
    >
      <div
        className="space-y-3"
        onPaste={(e) => {
          const items = e.clipboardData?.items;
          if (!items) return;
          const pastedImages: File[] = [];
          for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith('image/')) {
              const f = items[i].getAsFile();
              if (f) pastedImages.push(f);
            }
          }
          if (pastedImages.length > 0) {
            appendImages(pastedImages);
            showToast(`클립보드 이미지 ${pastedImages.length}장을 추가했습니다`);
          }
        }}
      >
        {/* 1. AI Image / Screenshot Vision Analysis Box */}
        <div
          className="bn-subcard p-3.5 space-y-2.5"
          style={{ borderLeft: '2px solid var(--bn-accent)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold inline-flex items-center gap-1.5" style={{ color: 'var(--bn-accent)' }}>
              <IconCamera size={14} />
              <span>스크린샷 · 봉투 사진 AI 자동 분석</span>
            </span>
            <span className="text-xs text-[#9a9aa6] tabular">{imageItems.length} / 4장</span>
          </div>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              if (e.target.files) appendImages(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              if (e.target.files) appendImages(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          {!hasGeminiKey ? (
            <div
              className="border rounded p-3 space-y-2"
              style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
            >
              <div className="text-xs text-[#c8c8d2] leading-relaxed">
                스마트스토어 상세 이미지나 원두 봉투 사진을 AI로 자동 판독하려면 <strong>설정 탭</strong>에 무료 Gemini API 키를 1회 등록해 주세요.
              </div>
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  openSettings('integrations');
                }}
                className="bn-btn-accent px-3 py-1.5 text-xs"
              >
                <IconSettings size={13} />
                <span>설정에서 무료 Gemini API 키 등록하기 →</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={aiAnalyzing || imageItems.length >= 4}
                  onClick={() => cameraInputRef.current?.click()}
                  className="bn-btn-ghost py-2.5 px-3 text-xs font-bold disabled:opacity-40"
                >
                  <IconCamera size={15} />
                  <span>카메라 촬영</span>
                </button>
                <button
                  type="button"
                  disabled={aiAnalyzing || imageItems.length >= 4}
                  onClick={() => imageInputRef.current?.click()}
                  className="bn-btn-ghost py-2.5 px-3 text-xs font-semibold disabled:opacity-40"
                >
                  <IconImage size={15} />
                  <span>갤러리 · 캡처</span>
                </button>
              </div>

              <button
                type="button"
                disabled={aiAnalyzing || imageItems.length === 0}
                onClick={handleAnalyzeImagesWithAI}
                className="bn-btn-accent w-full py-2.5 px-3.5 text-sm font-bold disabled:opacity-40"
              >
                <IconSparkles size={15} />
                <span>
                  {aiAnalyzing
                    ? 'AI 판독 중...'
                    : `AI로 원두 정보 자동 추출${imageItems.length > 0 ? ` (${imageItems.length}장)` : ''}`}
                </span>
              </button>

              {imageItems.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {imageItems.map((item, idx) => (
                    <div
                      key={item.previewUrl}
                      className="relative aspect-square rounded overflow-hidden border border-white/[0.12] bg-[#0a0a0c]"
                    >
                      <img src={item.previewUrl} alt={`업로드 ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImageAt(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-black/80 text-white text-[10px] flex items-center justify-center cursor-pointer"
                        aria-label="이미지 삭제"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-xs text-[#9a9aa6]">
                원두 봉투 앞·뒷면을 촬영하거나 스마트스토어 캡처 1~2장을 함께 올리면 더 정확합니다. (최대 4장)
              </div>
            </>
          )}
        </div>

        {/* 2. URL & Clipboard Auto-Parser Box */}
        <div className="bn-subcard p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#d6d6de] inline-flex items-center gap-1.5">
              <IconLink size={13} />
              <span>URL · 클립보드 자동 분석 (선택)</span>
            </span>
            <button
              type="button"
              disabled={analyzing}
              onClick={handleClipboardOneTap}
              className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold shrink-0"
            >
              <IconClipboard size={13} />
              <span>클립보드</span>
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAnalyzeUrl();
                }
              }}
              placeholder="https://smartstore.naver.com/..."
              className="bn-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyzeUrl}
              className="bn-btn-ghost px-3 py-2 text-xs font-semibold shrink-0"
            >
              {analyzing ? '접속 중...' : '페이지 분석'}
            </button>
          </div>

          {statusMsg && (
            <div
              className="text-xs leading-relaxed"
              style={{ color: statusTone === 'ok' ? 'var(--bn-sage)' : 'var(--bn-warn)' }}
            >
              {statusMsg}
            </div>
          )}

          {fetchedPreview && (fetchedPreview.title || fetchedPreview.summary) && (
            <div
              className="border rounded px-3 py-2 space-y-0.5 text-xs"
              style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
            >
              {fetchedPreview.title && (
                <div className="text-[#f5f5f3] font-semibold truncate">{fetchedPreview.title}</div>
              )}
              {fetchedPreview.summary && (
                <div className="text-[#9a9aa6] line-clamp-2">{fetchedPreview.summary}</div>
              )}
            </div>
          )}

          <details className="text-xs text-[#9a9aa6]">
            <summary className="cursor-pointer hover:text-[#f5f5f3]">
              상품 설명 텍스트 / JSON 직접 붙여넣기 (선택)
            </summary>
            <div className="mt-2 space-y-2">
              <textarea
                rows={3}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="쇼핑몰 상품 설명을 그대로 복사·붙여넣기 하거나 JSON을 붙여넣으세요"
                className="bn-input w-full px-3 py-2 text-sm resize-none"
              />
              <button type="button" onClick={handleAnalyzeText} className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold">
                텍스트/JSON 자동 파싱 적용
              </button>
            </div>
          </details>
        </div>
      </div>

      {/* Bean Form */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원두명 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 에티오피아 구지 워시드"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
              required
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">로스터리</label>
            <input
              type="text"
              value={roastery}
              onChange={(e) => setRoastery(e.target.value)}
              placeholder="예: 모모스 커피"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원산지</label>
            <input
              type="text"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="에티오피아"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">가공방식</label>
            <select
              value={process}
              onChange={(e) => setProcess(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              {['워시드', '내추럴', '허니', '애너로빅', '디카페인'].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">배전도</label>
            <select
              value={roastLevel}
              onChange={(e) => setRoastLevel(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              {['약배전', '중약배전', '중배전', '중강배전', '강배전'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">로스팅 일자</label>
            <input
              type="date"
              value={roastDate}
              onChange={(e) => setRoastDate(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">용량 (g)</label>
            <input
              type="number"
              min={20}
              max={2000}
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1 tabular"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[#8e8e98]">컵노트 / 맛 (쉼표로 구분)</label>
          <input
            type="text"
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder="예: 자스민, 복숭아, 베르가못"
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs">
            원두 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const PROCESS_OPTIONS = ['워시드', '내추럴', '허니', '애너로빅', '디카페인'];
const ROAST_LEVEL_OPTIONS = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];

const EditBeanModal: React.FC<{ beanId: string }> = ({ beanId }) => {
  const { state, closeModal, updateBean, openSettings, showToast } = useBrew();
  const bean = state.beans.find((b) => b.id === beanId);

  const [name, setName] = useState(bean?.name || '');
  const [roastery, setRoastery] = useState(bean?.roastery || '');
  const [origin, setOrigin] = useState(bean?.origin || '');
  const [process, setProcess] = useState(bean?.process || '워시드');
  const [roastLevel, setRoastLevel] = useState(bean?.roastLevel || '중약배전');
  const [roastDate, setRoastDate] = useState(bean?.roastDate || new Date().toISOString().slice(0, 10));
  const [totalGrams, setTotalGrams] = useState(String(bean?.totalGrams ?? 200));
  const [remainingGrams, setRemainingGrams] = useState(String(bean?.remainingGrams ?? 200));
  const [isFrozen, setIsFrozen] = useState(Boolean(bean?.isFrozen));
  const [notesText, setNotesText] = useState((bean?.flavorNotes || []).join(', '));
  const [sourceUrl, setSourceUrl] = useState(bean?.sourceUrl || '');
  const [nextDialInNote, setNextDialInNote] = useState(bean?.nextDialInNote || '');
  const [clearSavedDialIn, setClearSavedDialIn] = useState(false);

  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [analyzingUrl, setAnalyzingUrl] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusTone, setStatusTone] = useState<'ok' | 'warn'>('ok');
  const [imageItems, setImageItems] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const hasGeminiKey = Boolean(getSavedGeminiApiKey());

  useEffect(() => {
    return () => {
      imageItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!bean) {
    return (
      <ModalShell title="원두 수정" onClose={closeModal}>
        <div className="text-xs text-[#9a9aa6] py-4 text-center">해당 원두를 찾을 수 없습니다.</div>
      </ModalShell>
    );
  }

  const processChoices = PROCESS_OPTIONS.includes(process) ? PROCESS_OPTIONS : [process, ...PROCESS_OPTIONS];
  const roastChoices = ROAST_LEVEL_OPTIONS.includes(roastLevel)
    ? ROAST_LEVEL_OPTIONS
    : [roastLevel, ...ROAST_LEVEL_OPTIONS];

  const currentNotesList = notesText
    .split(/[,·/|#]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleNoteChip = (chip: string) => {
    if (currentNotesList.includes(chip)) {
      setNotesText(currentNotesList.filter((n) => n !== chip).join(', '));
    } else {
      setNotesText([...currentNotesList, chip].join(', '));
    }
  };

  const appendImages = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) return;
    setImageItems((prev) => {
      const remain = Math.max(0, 4 - prev.length);
      const next = incoming.slice(0, remain).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file)
      }));
      return [...prev, ...next];
    });
  };

  const removeImageAt = (idx: number) => {
    setImageItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const applyParsedToForm = (parsed: ReturnType<typeof parseBeanFromTextAndUrl>, msg: string, tone: 'ok' | 'warn') => {
    if (parsed.name) setName(parsed.name);
    if (parsed.roastery) setRoastery(parsed.roastery);
    if (parsed.origin) setOrigin(parsed.origin);
    if (parsed.process) setProcess(parsed.process);
    if (parsed.roastLevel) setRoastLevel(parsed.roastLevel);
    if (parsed.grams) {
      setTotalGrams(String(parsed.grams));
    }
    if (parsed.notes.length > 0) setNotesText(parsed.notes.join(', '));
    if (parsed.sourceUrl) setSourceUrl(parsed.sourceUrl);
    setStatusTone(tone);
    setStatusMsg(msg);
  };

  const handleReanalyzeImages = async () => {
    const apiKey = getSavedGeminiApiKey();
    if (!apiKey) {
      showToast('설정 탭에서 무료 Gemini API 키를 먼저 등록해 주세요');
      return;
    }
    if (imageItems.length === 0) {
      showToast('분석할 원두 봉투 사진이나 캡처 이미지를 선택해 주세요');
      return;
    }
    setAiAnalyzing(true);
    setStatusTone('ok');
    setStatusMsg(`AI가 이미지 ${imageItems.length}장에서 원두 정보를 읽어오는 중...`);
    try {
      const res = await analyzeBeanImagesWithGemini(
        imageItems.map((i) => i.file),
        apiKey,
        sourceUrl.trim()
      );
      applyParsedToForm(res.parsed, '✓ AI가 이미지에서 원두 정보를 채웠습니다. 확인 후 저장해 주세요.', 'ok');
    } catch (err) {
      setStatusTone('warn');
      setStatusMsg(err instanceof Error ? err.message : '이미지 AI 분석 중 오류가 발생했습니다.');
    } finally {
      setAiAnalyzing(false);
    }
  };

  const handleReanalyzeUrl = async () => {
    const clean = sourceUrl.trim();
    if (!clean) {
      showToast('분석할 상품 URL을 입력해 주세요');
      return;
    }
    setAnalyzingUrl(true);
    setStatusTone('ok');
    setStatusMsg('상품 페이지 정보를 불러오는 중...');
    const res = await tryFetchBeanMetadata(clean);
    setAnalyzingUrl(false);
    if (res.fetched) {
      applyParsedToForm(res.parsed, '✓ 상품 페이지에서 원두 정보를 불러왔습니다.', 'ok');
    } else {
      applyParsedToForm(
        res.parsed,
        '⚠ 외부 접속이 제한된 페이지입니다. 위 사진 AI 분석에 캡처 이미지를 올리면 정확히 추출됩니다.',
        'warn'
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('원두 이름을 입력해 주세요');
      return;
    }
    const parsedRemaining = Math.max(0, +(Number(remainingGrams) || 0).toFixed(1));
    const parsedTotal = Math.max(1, Math.max(parsedRemaining, Number(totalGrams) || bean.totalGrams || 200));
    const flavorNotes = notesText
      .split(/[,·/|#]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    updateBean(bean.id, {
      name: name.trim(),
      roastery: roastery.trim() || '로스터리',
      origin: origin.trim() || '싱글 오리진',
      process,
      roastLevel,
      roastDate,
      totalGrams: parsedTotal,
      remainingGrams: parsedRemaining,
      isFrozen,
      sourceUrl: sourceUrl.trim() || undefined,
      flavorNotes,
      nextDialInNote: clearSavedDialIn ? '' : nextDialInNote.trim(),
      ...(clearSavedDialIn ? { nextDialIn: null } : {})
    });
  };

  return (
    <ModalShell
      title="원두 정보 수정"
      subtitle="배전도나 가공방식을 변경하면 현재 선택된 원두의 권장 수온·분쇄도도 자동으로 맞춰집니다."
      onClose={closeModal}
    >
      {/* Optional AI / URL Re-fill */}
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold text-[var(--bn-muted)] hover:text-[var(--bn-ink)] select-none">
          📷 봉투 사진 AI · 상품 URL로 정보 다시 채우기 (선택)
        </summary>
        <div className="mt-2.5 pt-2.5 border-t space-y-2.5" style={{ borderColor: 'var(--bn-border)' }}>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              if (e.target.files) appendImages(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              if (e.target.files) appendImages(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          {!hasGeminiKey ? (
            <button
              type="button"
              onClick={() => {
                closeModal();
                openSettings('integrations');
              }}
              className="bn-btn-ghost w-full py-2 text-xs font-semibold"
            >
              <IconSettings size={13} />
              <span>설정에서 무료 Gemini API 키 등록 후 사진 AI 분석 사용 →</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={aiAnalyzing || imageItems.length >= 4}
                  onClick={() => cameraInputRef.current?.click()}
                  className="bn-btn-ghost py-2 px-3 text-xs font-semibold disabled:opacity-40"
                >
                  <IconCamera size={14} />
                  <span>카메라 촬영</span>
                </button>
                <button
                  type="button"
                  disabled={aiAnalyzing || imageItems.length >= 4}
                  onClick={() => imageInputRef.current?.click()}
                  className="bn-btn-ghost py-2 px-3 text-xs font-semibold disabled:opacity-40"
                >
                  <IconImage size={14} />
                  <span>갤러리 · 캡처</span>
                </button>
              </div>
              {imageItems.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {imageItems.map((item, idx) => (
                    <div
                      key={item.previewUrl}
                      className="relative aspect-square rounded overflow-hidden border border-white/[0.12] bg-[#0a0a0c]"
                    >
                      <img src={item.previewUrl} alt={`이미지 ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImageAt(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-black/80 text-white text-[10px] flex items-center justify-center cursor-pointer"
                        aria-label="이미지 제거"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={aiAnalyzing || imageItems.length === 0}
                onClick={handleReanalyzeImages}
                className="bn-btn-accent w-full py-2 text-xs font-bold disabled:opacity-40"
              >
                <IconSparkles size={14} />
                <span>{aiAnalyzing ? 'AI 판독 중...' : `사진 AI로 항목 채우기 (${imageItems.length}장)`}</span>
              </button>
            </div>
          )}
          {statusMsg && (
            <div
              className="text-xs leading-relaxed"
              style={{ color: statusTone === 'ok' ? 'var(--bn-sage)' : 'var(--bn-warn)' }}
            >
              {statusMsg}
            </div>
          )}
        </div>
      </details>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원두명 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 에티오피아 예가체프 워시드"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
              required
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">로스터리</label>
            <input
              type="text"
              value={roastery}
              onChange={(e) => setRoastery(e.target.value)}
              placeholder="예: 프릳츠 커피"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원산지</label>
            <input
              type="text"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="에티오피아"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">가공방식</label>
            <select
              value={process}
              onChange={(e) => setProcess(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              {processChoices.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">배전도</label>
            <select
              value={roastLevel}
              onChange={(e) => setRoastLevel(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              {roastChoices.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">로스팅 일자</label>
            <input
              type="date"
              value={roastDate}
              onChange={(e) => setRoastDate(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">현재 잔여량 (g)</label>
            <input
              type="number"
              min={0}
              max={5000}
              step="0.5"
              value={remainingGrams}
              onChange={(e) => setRemainingGrams(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1 tabular font-bold"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">총 용량 (g)</label>
            <input
              type="number"
              min={1}
              max={5000}
              step="1"
              value={totalGrams}
              onChange={(e) => setTotalGrams(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1 tabular"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs text-[#f5f5f3] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isFrozen}
              onChange={(e) => setIsFrozen(e.target.checked)}
              className="accent-[var(--bn-accent)] w-4 h-4"
            />
            <span>❄️ 냉동 보관 중 (에이징 정지)</span>
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRemainingGrams(String(Math.max(0, +((Number(remainingGrams) || 0) - 18).toFixed(1))))
              }
              className="bn-pill px-2.5 py-1 text-[11px] tabular"
            >
              -18g 차감
            </button>
            <button
              type="button"
              onClick={() => setRemainingGrams(totalGrams)}
              className="bn-pill px-2.5 py-1 text-[11px]"
            >
              총용량으로 리필
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] text-[#8e8e98]">컵노트 / 맛 (쉼표로 구분)</label>
          <input
            type="text"
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder="예: 자스민, 복숭아, 베르가못"
            className="bn-input w-full px-2.5 py-1.5 text-xs"
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {FLAVOR_CHIPS.map((chip) => {
              const active = currentNotesList.includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleNoteChip(chip)}
                  className={`bn-pill px-2.5 py-1 text-[11px] ${active ? 'active' : ''}`}
                >
                  #{chip}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[#8e8e98]">판매 페이지 / 참고 URL (선택)</label>
          <div className="flex gap-1.5 mt-1">
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://smartstore.naver.com/..."
              className="bn-input flex-1 px-2.5 py-1.5 text-xs"
            />
            {sourceUrl.trim() && (
              <button
                type="button"
                disabled={analyzingUrl}
                onClick={handleReanalyzeUrl}
                className="bn-btn-ghost px-2.5 py-1.5 text-[11px] font-semibold shrink-0"
              >
                {analyzingUrl ? '분석 중...' : 'URL 분석'}
              </button>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] text-[#8e8e98]">다음 추출 메모 (선택)</label>
            {(bean.nextDialIn || nextDialInNote) && !clearSavedDialIn && (
              <button
                type="button"
                onClick={() => {
                  setClearSavedDialIn(true);
                  setNextDialInNote('');
                }}
                className="text-[11px] text-[#9a9aa6] hover:text-[var(--bn-accent)] cursor-pointer"
              >
                저장된 피드백 세팅 초기화
              </button>
            )}
          </div>
          <input
            type="text"
            value={nextDialInNote}
            onChange={(e) => {
              setClearSavedDialIn(false);
              setNextDialInNote(e.target.value);
            }}
            placeholder="예: 칼리타 185 · 10.8 눈금 · 93°C 추천"
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs font-bold">
            수정 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const AddGrinderModal: React.FC = () => {
  const { closeModal, addGrinder, showToast } = useBrew();
  const [name, setName] = useState('');
  const [type, setType] = useState<'electric' | 'manual'>('manual');
  const [burr, setBurr] = useState('48mm 코니컬 스틸');
  const [unit, setUnit] = useState('클릭');
  const [dripMin, setDripMin] = useState('50');
  const [dripMax, setDripMax] = useState('80');
  const [espMin, setEspMin] = useState('25');
  const [espMax, setEspMax] = useState('40');
  const [isCamping, setIsCamping] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('그라인더 이름을 입력해 주세요');
      return;
    }
    const dMin = Number(dripMin) || 50;
    const dMax = Number(dripMax) || 80;
    const eMin = Number(espMin) || 25;
    const eMax = Number(espMax) || 40;
    const step = unit === '눈금' || unit === '다이얼' ? 0.1 : 1;

    addGrinder({
      id: `g_custom_${Date.now()}`,
      name: name.trim(),
      type,
      burr: burr.trim() || '커스텀 버',
      unit: unit.trim() || '클릭',
      scaleLabel: unit.trim() || '클릭',
      stepSize: step,
      dialStepFine: step < 1 ? 0.2 : 2,
      dripRange: [dMin, dMax],
      dripDefault: +((dMin + dMax) / 2).toFixed(step < 1 ? 1 : 0),
      espRange: [eMin, eMax],
      espDefault: +((eMin + eMax) / 2).toFixed(step < 1 ? 1 : 0),
      rpm: null,
      isDefaultDrip: false,
      isDefaultEspresso: false,
      isCamping,
      note: '사용자 추가 그라인더'
    });
    closeModal();
  };

  return (
    <ModalShell title="그라인더 추가" onClose={closeModal}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">그라인더명 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 코만단테 C40"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
              required
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">유형</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'electric' | 'manual')}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              <option value="manual">수동 (핸드그라인더)</option>
              <option value="electric">전동 그라인더</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">버 스펙</label>
            <input
              type="text"
              value={burr}
              onChange={(e) => setBurr(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">단위</label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="클릭 / 눈금 / 다이얼"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">드립 범위 (최소 ~ 최대)</label>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={dripMin}
                onChange={(e) => setDripMin(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs tabular"
              />
              <span className="text-[#8e8e98]">~</span>
              <input
                type="number"
                step="0.1"
                value={dripMax}
                onChange={(e) => setDripMax(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs tabular"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">에스프레소 범위 (최소 ~ 최대)</label>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="number"
                step="0.1"
                value={espMin}
                onChange={(e) => setEspMin(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs tabular"
              />
              <span className="text-[#8e8e98]">~</span>
              <input
                type="number"
                step="0.1"
                value={espMax}
                onChange={(e) => setEspMax(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs tabular"
              />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#d6d6dc] cursor-pointer">
          <input
            type="checkbox"
            checked={isCamping}
            onChange={(e) => setIsCamping(e.target.checked)}
            className="accent-[var(--bn-accent)]"
          />
          <span className="inline-flex items-center gap-1.5">
            <IconTent size={13} />
            <span>캠핑 장비로 등록 (캠핑 모드 시 목록에 표시)</span>
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs">
            그라인더 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const AddMachineModal: React.FC = () => {
  const { closeModal, addMachine, showToast } = useBrew();
  const [name, setName] = useState('');
  const [type, setType] = useState<'semi_auto' | 'manual_press'>('semi_auto');
  const [portafilterMm, setPortafilterMm] = useState('58');
  const [recommendedDoseG, setRecommendedDoseG] = useState('18');
  const [pressureBar, setPressureBar] = useState('9');
  const [defaultTempC, setDefaultTempC] = useState('93');
  const [isCamping, setIsCamping] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('머신 이름을 입력해 주세요');
      return;
    }
    addMachine({
      id: `m_custom_${Date.now()}`,
      name: name.trim(),
      subtitle: type === 'manual_press' ? '수동 포터블 에스프레소' : '반자동 에스프레소 머신',
      type,
      portafilterMm: Number(portafilterMm) || 58,
      basketType: `${portafilterMm}mm 비가압 바스켓`,
      recommendedDoseG: Number(recommendedDoseG) || 18,
      pressureBar: Number(pressureBar) || 9,
      hasPid: type === 'semi_auto',
      defaultTempC: Number(defaultTempC) || 93,
      hasPreInfusion: true,
      defaultPreInfusionSec: 5,
      mediaModes: ['분쇄 원두'],
      isDefault: false,
      isCamping,
      warmupNote: '추출 전 그룹헤드와 포터필터를 충분히 예열하세요.'
    });
    closeModal();
  };

  return (
    <ModalShell title="에스프레소 머신 추가" onClose={closeModal}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">머신명 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 플레어 58 / 렐릿 비앙카"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
              required
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">방식</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'semi_auto' | 'manual_press')}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              <option value="semi_auto">반자동 머신</option>
              <option value="manual_press">수동 포터블 / 레버</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">구경(mm)</label>
            <input
              type="number"
              value={portafilterMm}
              onChange={(e) => setPortafilterMm(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">권장 도징(g)</label>
            <input
              type="number"
              value={recommendedDoseG}
              onChange={(e) => setRecommendedDoseG(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">압력(bar)</label>
            <input
              type="number"
              value={pressureBar}
              onChange={(e) => setPressureBar(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">수온(°C)</label>
            <input
              type="number"
              value={defaultTempC}
              onChange={(e) => setDefaultTempC(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#d6d6dc] cursor-pointer">
          <input
            type="checkbox"
            checked={isCamping}
            onChange={(e) => setIsCamping(e.target.checked)}
            className="accent-[var(--bn-accent)]"
          />
          <span className="inline-flex items-center gap-1.5">
            <IconTent size={13} />
            <span>캠핑 장비로 등록</span>
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs">
            머신 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const AddRecipeModal: React.FC = () => {
  const { closeModal, addRecipe, showToast } = useBrew();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BrewMode>('drip');
  const [brewer, setBrewer] = useState('v60');
  const [dripTier, setDripTier] = useState<Exclude<DripTierId, 'all'>>('official');
  const [espTier, setEspTier] = useState<Exclude<EspTierId, 'all'>>('classic');
  const [doseG, setDoseG] = useState('18');
  const [ratio, setRatio] = useState('15');
  const [tempC, setTempC] = useState('93');
  const [desc, setDesc] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('레시피 이름을 입력해 주세요');
      return;
    }
    const d = Number(doseG) || 18;
    const r = Number(ratio) || (category === 'drip' ? 15 : 2);
    const t = Number(tempC) || 93;

    addRecipe({
      id: `r_custom_${Date.now()}`,
      title: title.trim(),
      category,
      ...(category === 'drip'
        ? {
            dripTier,
            brewer,
            pourMethod: 'kettle',
            grindZone: 'drip_med',
            steps: [
              { label: '뜸 들이기 (Bloom)', durationSec: 40, waterRatio: 0.2, tip: '원두 전체를 고르게 적십니다.' },
              { label: '1차 푸어', durationSec: 55, waterRatio: 0.45, tip: '나선형으로 일정하게 주수합니다.' },
              { label: '2차 마무리 푸어', durationSec: 75, waterRatio: 0.35, tip: '중앙 위주로 부드럽게 마무리합니다.' }
            ]
          }
        : {
            espTier,
            brewer: 'espresso',
            grindZone: 'esp_std',
            targetMinSec: 25,
            targetMaxSec: 32,
            pressureNote: '9 bar 표준',
            bypassWaterMl: 0,
            waterOrder: 'none',
            phases: [
              { label: '프리인퓨전', startSec: 0, endSec: 6, pressure: '3~4 bar' },
              { label: '본 추출', startSec: 6, endSec: 30, pressure: '9 bar' }
            ]
          }),
      doseG: d,
      ratio: r,
      tempC: t,
      grindNote: category === 'drip' ? '중간 분쇄' : '에스프레소 표준 세분쇄',
      desc: desc.trim() || '나만의 커스텀 추출 레시피',
      isCustom: true
    });
    closeModal();
  };

  return (
    <ModalShell title="새 레시피 추가" onClose={closeModal}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-[11px] text-[#8e8e98]">레시피 이름 *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 나만의 V60 3단 단맛 레시피"
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">모드</label>
            <select
              value={category}
              onChange={(e) => {
                const next = e.target.value as BrewMode;
                setCategory(next);
                setRatio(next === 'drip' ? '15' : '2');
              }}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              <option value="drip">핸드드립</option>
              <option value="espresso">에스프레소</option>
            </select>
          </div>
          {category === 'drip' ? (
            <div>
              <label className="text-[11px] text-[#8e8e98]">드리퍼</label>
              <select
                value={brewer}
                onChange={(e) => setBrewer(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs mt-1"
              >
                {DRIPPERS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="text-[11px] text-[#8e8e98]">분류</label>
              <select
                value={espTier}
                onChange={(e) => setEspTier(e.target.value as Exclude<EspTierId, 'all'>)}
                className="bn-input w-full px-2 py-1.5 text-xs mt-1"
              >
                <option value="classic">기본 샷</option>
                <option value="specialty">스페셜티 프로토콜</option>
                <option value="drink">베이스 음료</option>
              </select>
            </div>
          )}
        </div>

        {category === 'drip' && (
          <div>
            <label className="text-[11px] text-[#8e8e98]">드립 티어</label>
            <select
              value={dripTier}
              onChange={(e) => setDripTier(e.target.value as Exclude<DripTierId, 'all'>)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1"
            >
              <option value="official">공식</option>
              <option value="beginner">초보자용 안정</option>
              <option value="championship">챔피언십</option>
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">도징(g)</label>
            <input
              type="number"
              step="0.5"
              value={doseG}
              onChange={(e) => setDoseG(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">비율 (1:X)</label>
            <input
              type="number"
              step="0.1"
              value={ratio}
              onChange={(e) => setRatio(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">수온(°C)</label>
            <input
              type="number"
              value={tempC}
              onChange={(e) => setTempC(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] text-[#8e8e98]">설명</label>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="추출 포인트나 향미 특징을 적어주세요"
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1 resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs">
            레시피 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const EspressoManageModal: React.FC = () => {
  const {
    state,
    closeModal,
    moveEspressoRecipe,
    toggleEspressoRecipeVisible,
    showAllEspressoRecipes,
    resetEspressoOrderAndVisibility
  } = useBrew();

  const espList = state.recipes.filter((r) => r.category === 'espresso');

  return (
    <ModalShell
      title="에스프레소 레시피 순서 · 표시 설정"
      subtitle="브루잉 화면에 노출할 항목과 순서를 자유롭게 편집할 수 있습니다."
      onClose={closeModal}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#8e8e98]">
          표시 중 {espList.filter((r) => !r.hidden).length} / {espList.length}개
        </span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={showAllEspressoRecipes} className="bn-btn-ghost px-2.5 py-1 text-[11px]">
            모두 표시
          </button>
          <button
            type="button"
            onClick={resetEspressoOrderAndVisibility}
            className="bn-btn-ghost px-2.5 py-1 text-[11px]"
          >
            기본 순서 복원
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {espList.map((rec, idx) => (
          <div
            key={rec.id}
            className="bn-subcard px-3 py-2 flex items-center justify-between gap-2"
            style={{ opacity: rec.hidden ? 0.55 : 1 }}
          >
            <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
              <input
                type="checkbox"
                checked={!rec.hidden}
                onChange={() => toggleEspressoRecipeVisible(rec.id)}
                className="accent-[var(--bn-accent)]"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f5f5f3] truncate">{rec.title}</div>
                <div className="text-[10px] text-[#8e8e98] tabular">
                  1:{rec.ratio} · {rec.tempC}°C
                </div>
              </div>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveEspressoRecipe(rec.id, -1)}
                className="bn-btn-ghost w-7 h-7 text-[11px] disabled:opacity-30"
                title="위로 이동"
              >
                ▲
              </button>
              <button
                type="button"
                disabled={idx === espList.length - 1}
                onClick={() => moveEspressoRecipe(rec.id, 1)}
                className="bn-btn-ghost w-7 h-7 text-[11px] disabled:opacity-30"
                title="아래로 이동"
              >
                ▼
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end pt-2 border-t border-white/[0.06]">
        <button type="button" onClick={closeModal} className="bn-btn-accent px-4 py-2 text-xs">
          완료
        </button>
      </div>
    </ModalShell>
  );
};

const CampingGearModal: React.FC = () => {
  const {
    state,
    closeModal,
    toggleDripperCamping,
    togglePourMethodCamping,
    toggleGrinderCamping,
    toggleMachineCamping
  } = useBrew();

  return (
    <ModalShell
      title={
        <>
          <IconTent size={15} />
          <span>캠핑 장비 일괄 설정</span>
        </>
      }
      subtitle="체크된 장비만 캠핑 모드 ON 시 브루잉 화면에 리스트업됩니다."
      onClose={closeModal}
    >
      <div className="space-y-3">
        <div>
          <div className="text-[11px] font-bold text-[#8e8e98] mb-1.5">드리퍼</div>
          <div className="grid grid-cols-2 gap-1.5">
            {DRIPPERS.map((d) => {
              const checked = state.campingDrippers.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDripperCamping(d.id)}
                  className={`bn-pill px-2.5 py-2 text-xs text-left ${checked ? 'active' : ''}`}
                >
                  {checked ? '✓ ' : ''}
                  {d.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-[#8e8e98] mb-1.5">푸어 방식 (주수 도구)</div>
          <div className="grid grid-cols-2 gap-1.5">
            {POUR_METHODS.map((p) => {
              const checked = state.campingPourMethods.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePourMethodCamping(p.id)}
                  className={`bn-pill px-2.5 py-2 text-xs text-left ${checked ? 'active' : ''}`}
                >
                  {checked ? '✓ ' : ''}
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-[#8e8e98] mb-1.5">그라인더</div>
          <div className="grid grid-cols-2 gap-1.5">
            {state.grinders.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => toggleGrinderCamping(g.id)}
                className={`bn-pill px-2.5 py-2 text-xs text-left ${g.isCamping ? 'active' : ''}`}
              >
                {g.isCamping ? '✓ ' : ''}
                {g.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-[#8e8e98] mb-1.5">에스프레소 머신</div>
          <div className="grid grid-cols-2 gap-1.5">
            {state.machines.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMachineCamping(m.id)}
                className={`bn-pill px-2.5 py-2 text-xs text-left ${m.isCamping ? 'active' : ''}`}
              >
                {m.isCamping ? '✓ ' : ''}
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2 border-t border-white/[0.06]">
        <button type="button" onClick={closeModal} className="bn-btn-accent px-4 py-2 text-xs">
          완료
        </button>
      </div>
    </ModalShell>
  );
};

const POPUP_QUICK_SWATCHES: string[] = [
  '#EF4444', '#F43F5E', '#EC4899', '#D946EF', '#A855F7', '#8B5CF6', '#6366F1', '#3B82F6',
  '#2563EB', '#0EA5E9', '#06B6D4', '#14B8A6', '#10B981', '#22C55E', '#84CC16', '#EAB308',
  '#F59E0B', '#F97316', '#EA580C', '#D48C4E', '#A16207', '#64748B', '#94A3B8', '#F8FAFC'
];

const ColorPaletteModal: React.FC = () => {
  const { state, closeModal, setAccent, setCustomAccentHex, toggleChristmasMode, showToast } = useBrew();

  const initialSnapshotRef = useRef({
    accent: state.accent,
    customAccentHex: state.customAccentHex,
    christmasMode: Boolean(state.christmasMode)
  });

  const startHex = normalizeHex(state.customAccentHex) || '#2563EB';
  const [hsv, setHsv] = useState(() => hexToHsv(startHex));
  const [hexDraft, setHexDraft] = useState(startHex);

  const previewTokens = computeCustomAccentTokens(hexDraft);

  const applyHexLive = (nextHex: string, syncHsv = true) => {
    setHexDraft(nextHex);
    const valid = normalizeHex(nextHex);
    if (valid) {
      if (syncHsv) setHsv(hexToHsv(valid));
      setCustomAccentHex(valid);
    }
  };

  const updateFromSvPad = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    const nextHsv = { h: hsv.h, s, v };
    setHsv(nextHsv);
    const nextHex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
    setHexDraft(nextHex);
    setCustomAccentHex(nextHex);
  };

  const updateFromHueBar = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const h = Math.round(ratio * 360);
    const nextHsv = { ...hsv, h: h >= 360 ? 359 : h };
    setHsv(nextHsv);
    const nextHex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
    setHexDraft(nextHex);
    setCustomAccentHex(nextHex);
  };

  const handleCancel = () => {
    const snap = initialSnapshotRef.current;
    if (snap.accent === 'custom') {
      setCustomAccentHex(snap.customAccentHex);
    } else {
      setAccent(snap.accent);
    }
    if (snap.christmasMode !== Boolean(state.christmasMode)) {
      toggleChristmasMode();
    }
    closeModal();
  };

  const handleConfirm = () => {
    const valid = normalizeHex(hexDraft) || previewTokens.hex;
    setCustomAccentHex(valid);
    showToast(`커스텀 강조색상(${valid})이 적용되었습니다`);
    closeModal();
  };

  return (
    <ModalShell
      title="커스텀 컬러 선택"
      subtitle="색상 패드를 터치·드래그하거나 아래 색상 칩을 눌러 원하는 컬러를 바로 골라보세요."
      onClose={closeModal}
    >
      {/* 1. Interactive 2D Saturation / Brightness Spectrum Pad + 360° Hue Slider */}
      <div className="space-y-3">
        <div
          className="relative w-full h-44 rounded-2xl overflow-hidden border touch-none select-none cursor-crosshair"
          style={{
            backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
            borderColor: 'var(--bn-border-strong)'
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromSvPad(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1 || e.pointerType === 'touch') {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                updateFromSvPad(e);
              }
            }
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
          />
          <span
            className="pointer-events-none absolute w-5 h-5 rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              background: previewTokens.hex,
              boxShadow: '0 2px 8px rgba(0,0,0,0.65)'
            }}
          />
        </div>

        {/* Rainbow Hue Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--bn-muted)]">
            <span>색상 스펙트럼 (좌우 드래그)</span>
            <span className="font-mono font-bold text-[#f5f5f3]">{previewTokens.hex}</span>
          </div>
          <div
            className="relative w-full h-6 rounded-full border touch-none select-none cursor-pointer"
            style={{
              borderColor: 'var(--bn-border-strong)',
              background:
                'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromHueBar(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1 || e.pointerType === 'touch') {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  updateFromHueBar(e);
                }
              }
            }}
          >
            <span
              className="pointer-events-none absolute top-1/2 w-6 h-6 rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${(hsv.h / 360) * 100}%`,
                background: `hsl(${hsv.h}, 100%, 50%)`,
                boxShadow: '0 2px 6px rgba(0,0,0,0.6)'
              }}
            />
          </div>
        </div>
      </div>

      {/* 2. Quick Visual Color Chips (No Code Memorization Needed) */}
      <div className="bn-subcard p-3 space-y-2">
        <div className="text-[11px] font-semibold text-[var(--bn-muted)]">빠른 색상 칩 선택</div>
        <div className="grid grid-cols-8 gap-2">
          {POPUP_QUICK_SWATCHES.map((swHex) => {
            const isSelected = previewTokens.hex.toUpperCase() === swHex.toUpperCase();
            return (
              <button
                key={swHex}
                type="button"
                onClick={() => applyHexLive(swHex, true)}
                aria-label={`색상 ${swHex}`}
                title={swHex}
                className="w-full aspect-square rounded-full cursor-pointer transition-transform hover:scale-110"
                style={{
                  background: swHex,
                  border: isSelected ? '2.5px solid #ffffff' : '1px solid rgba(255,255,255,0.22)',
                  boxShadow: isSelected ? `0 0 0 2px ${swHex}, 0 4px 10px rgba(0,0,0,0.45)` : undefined
                }}
              />
            );
          })}
        </div>
      </div>

      {/* 3. Live Preview & Optional HEX Code */}
      <div className="bn-subcard p-3 flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-xl border shrink-0"
            style={{
              background: previewTokens.hex,
              borderColor: 'rgba(255,255,255,0.35)',
              boxShadow: `0 6px 16px -4px ${previewTokens.soft}`
            }}
          />
          <div>
            <div className="text-[11px] text-[var(--bn-muted)]">선택된 컬러 코드</div>
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => applyHexLive(e.target.value, true)}
              placeholder="#2563EB"
              className="bn-input w-28 px-2.5 py-1 text-xs font-mono uppercase mt-0.5"
            />
          </div>
        </div>

        <span
          className="px-3.5 py-2 rounded-xl text-xs font-bold border"
          style={{
            background: previewTokens.hex,
            color: previewTokens.fg,
            borderColor: previewTokens.border
          }}
        >
          버튼 미리보기
        </span>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--bn-border)' }}>
        <button type="button" onClick={handleCancel} className="bn-btn-ghost px-4 py-2 text-xs font-semibold">
          취소
        </button>
        <button type="button" onClick={handleConfirm} className="bn-btn-accent px-4 py-2 text-xs font-bold">
          이 색상 적용
        </button>
      </div>
    </ModalShell>
  );
};

const PourGuideModal: React.FC<{ recipeId: string }> = ({ recipeId }) => {
  const { state, closeModal } = useBrew();
  const recipe = state.recipes.find((r) => r.id === recipeId);
  if (!recipe) return null;

  const techIds =
    recipe.techniques && recipe.techniques.length > 0
      ? recipe.techniques
      : recipe.category === 'drip'
        ? ['bloom_swirl', 'spiral']
        : ['esp_classic'];

  return (
    <ModalShell title={`${recipe.title} · 추출 도해 가이드`} subtitle={recipe.desc} onClose={closeModal}>
      <div className="space-y-3">
        {techIds.map((tid) => {
          const guide = POUR_TECHNIQUES[tid];
          if (!guide) return null;
          return (
            <div key={tid} className="bn-subcard p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#f5f5f3]">{guide.title}</div>
              <div
                className="p-2 rounded border"
                style={{ background: 'var(--bn-surface)', borderColor: 'var(--bn-border)' }}
                dangerouslySetInnerHTML={{ __html: guide.svg }}
              />
              <p className="text-xs text-[#b8b8c2] leading-relaxed">{guide.summary}</p>
              <ul className="space-y-1 text-[11px] text-[#9a9aa6] list-disc pl-4">
                {guide.steps.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
        {recipe.guideUrl ? (
          <a
            href={recipe.guideUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bn-btn-ghost px-3 py-2 text-xs no-underline"
          >
            ↗ {recipe.guideLabel || '외부 가이드 열기'}
          </a>
        ) : (
          <span />
        )}
        <button type="button" onClick={closeModal} className="bn-btn-accent px-4 py-2 text-xs">
          닫기
        </button>
      </div>
    </ModalShell>
  );
};

const EDIT_FEEDBACK_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'under', label: '시고 밍밍함' },
  { id: 'over', label: '쓰고 떫음' },
  { id: 'weak', label: '연함' },
  { id: 'strong', label: '진함' },
  { id: 'channeling', label: '시면서 씀' },
  { id: 'balanced', label: '밸런스 우수' }
];

const EDIT_SENSORY_ITEMS: Array<{ key: keyof SensoryProfile; label: string }> = [
  { key: 'acidity', label: '산미' },
  { key: 'sweetness', label: '단맛' },
  { key: 'body', label: '바디' },
  { key: 'bitterness', label: '쓴맛' },
  { key: 'aftertaste', label: '여운' }
];

const EditLogModal: React.FC<{ logId: string }> = ({ logId }) => {
  const { state, closeModal, updateLog, showToast } = useBrew();
  const log = state.logs.find((l) => l.id === logId);

  const [category, setCategory] = useState<BrewMode>(log?.category || 'drip');
  const [beanId, setBeanId] = useState<string>(() => {
    if (!log) return '';
    return state.beans.some((b) => b.id === log.beanId) ? log.beanId : '__custom__';
  });
  const [beanName, setBeanName] = useState<string>(log?.beanName || '');
  const [recipeTitle, setRecipeTitle] = useState<string>(log?.recipeTitle || '');
  const [equipmentName, setEquipmentName] = useState<string>(log?.equipmentName || '');
  const [grinderName, setGrinderName] = useState<string>(log?.grinderName || '');
  const [grinderSetting, setGrinderSetting] = useState<string>(log?.grinderSetting || '');
  const [doseG, setDoseG] = useState<string>(String(log?.doseG ?? 18));
  const [yieldG, setYieldG] = useState<string>(String(log?.yieldG ?? 270));
  const [bypassWaterMl, setBypassWaterMl] = useState<string>(String(log?.bypassWaterMl ?? 0));
  const [tempC, setTempC] = useState<string>(String(log?.tempC ?? 92));
  const [totalTimeSec, setTotalTimeSec] = useState<string>(String(log?.totalTimeSec ?? 160));
  const [preInfusionSec, setPreInfusionSec] = useState<string>(String(log?.preInfusionSec ?? 0));
  const [rating, setRating] = useState<number>(log?.rating ?? 4);
  const [tasteFeedback, setTasteFeedback] = useState<string>(log?.tasteFeedback || 'balanced');
  const [sensory, setSensory] = useState<SensoryProfile>(
    log?.sensory ? { ...log.sensory } : { acidity: 3, sweetness: 3, body: 3, bitterness: 3, aftertaste: 3 }
  );
  const [flavors, setFlavors] = useState<string[]>(log?.flavors ? [...log.flavors] : []);
  const [notes, setNotes] = useState<string>(log?.notes || '');
  const [suggestedAction, setSuggestedAction] = useState<string>(log?.suggestedAction || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(log?.photoDataUrl);
  const [pendingHighRes, setPendingHighRes] = useState<string | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  if (!log) return null;

  const allFlavorOptions = Array.from(new Set([...FLAVOR_CHIPS, ...flavors]));

  const handleBeanSelectChange = (val: string) => {
    setBeanId(val);
    if (val !== '__custom__') {
      const found = state.beans.find((b) => b.id === val);
      if (found) setBeanName(found.name);
    }
  };

  const toggleFlavor = (fl: string) => {
    setFlavors((prev) => (prev.includes(fl) ? prev.filter((x) => x !== fl) : [...prev, fl]));
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoLoading(true);
    try {
      const prepared = await prepareLogPhoto(file);
      setPhotoDataUrl(prepared.previewDataUrl);
      setPendingHighRes(prepared.uploadBase64);
      showToast(
        isGooglePhotosReady()
          ? '새 사진이 준비되었습니다 · 저장 시 구글 포토 앨범에도 자동 업로드됩니다'
          : '사진이 변경되었습니다'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '사진을 처리하지 못했습니다');
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedBeanId = beanId === '__custom__' ? '' : beanId;
    const resolvedBeanName =
      beanId !== '__custom__'
        ? state.beans.find((b) => b.id === beanId)?.name || beanName.trim() || '미지정 원두'
        : beanName.trim() || '미지정 원두';

    updateLog(
      log.id,
      {
        category,
        beanId: resolvedBeanId,
        beanName: resolvedBeanName,
        recipeTitle: recipeTitle.trim() || log.recipeTitle,
        equipmentName: equipmentName.trim() || log.equipmentName,
        grinderName: grinderName.trim() || log.grinderName,
        grinderSetting: grinderSetting.trim() || log.grinderSetting,
        doseG: Math.max(1, Number(doseG) || log.doseG),
        yieldG: Math.max(1, Number(yieldG) || log.yieldG),
        bypassWaterMl: category === 'espresso' ? Math.max(0, Number(bypassWaterMl) || 0) : 0,
        tempC: Math.max(70, Math.min(100, Math.round(Number(tempC) || log.tempC))),
        totalTimeSec: Math.max(0, Math.round(Number(totalTimeSec) || 0)),
        preInfusionSec: category === 'espresso' ? Math.max(0, Math.round(Number(preInfusionSec) || 0)) : 0,
        rating,
        tasteFeedback: tasteFeedback || 'balanced',
        sensory: { ...sensory },
        flavors,
        notes: notes.trim(),
        suggestedAction: suggestedAction.trim(),
        photoDataUrl
      },
      pendingHighRes
    );
  };

  return (
    <ModalShell
      title="추출 기록 수정"
      subtitle="원두·추출 수치·분쇄 눈금·맛 평가·메모 및 사진을 자유롭게 수정할 수 있습니다."
      onClose={closeModal}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Category & Rating */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {(['drip', 'espresso'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCategory(m)}
                className={`bn-pill px-3 py-1.5 text-xs font-bold ${category === m ? 'active' : ''}`}
              >
                {m === 'drip' ? '핸드드립' : '에스프레소'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setRating(st)}
                className="text-xl leading-none px-0.5 cursor-pointer"
                style={{ color: st <= rating ? 'var(--bn-accent)' : '#3a3a44' }}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        {/* Bean & Recipe */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원두 선택</label>
            <select
              value={beanId}
              onChange={(e) => handleBeanSelectChange(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            >
              {state.beans.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              <option value="__custom__">직접 입력</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">레시피명</label>
            <input
              type="text"
              value={recipeTitle}
              onChange={(e) => setRecipeTitle(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        </div>

        {beanId === '__custom__' && (
          <div>
            <label className="text-[11px] text-[#8e8e98]">원두명 직접 입력</label>
            <input
              type="text"
              value={beanName}
              onChange={(e) => setBeanName(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        )}

        {/* Equipment & Grinder */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">추출 장비</label>
            <input
              type="text"
              value={equipmentName}
              onChange={(e) => setEquipmentName(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">그라인더</label>
            <input
              type="text"
              value={grinderName}
              onChange={(e) => setGrinderName(e.target.value)}
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">분쇄 눈금</label>
            <input
              type="text"
              value={grinderSetting}
              onChange={(e) => setGrinderSetting(e.target.value)}
              placeholder="예: 8.0 다이얼"
              className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
            />
          </div>
        </div>

        {/* Numeric Extraction Metrics */}
        <div className="grid grid-cols-4 gap-2">
          <div>
            <label className="text-[11px] text-[#8e8e98]">원두량(g)</label>
            <input
              type="number"
              step="0.5"
              value={doseG}
              onChange={(e) => setDoseG(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">
              추출량({category === 'drip' ? 'ml' : 'g'})
            </label>
            <input
              type="number"
              step="0.5"
              value={yieldG}
              onChange={(e) => setYieldG(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">물 온도(°C)</label>
            <input
              type="number"
              value={tempC}
              onChange={(e) => setTempC(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
          <div>
            <label className="text-[11px] text-[#8e8e98]">
              시간(초 · {fmtTime(Number(totalTimeSec) || 0)})
            </label>
            <input
              type="number"
              value={totalTimeSec}
              onChange={(e) => setTotalTimeSec(e.target.value)}
              className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
            />
          </div>
        </div>

        {category === 'espresso' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-[#8e8e98]">가수 / 우유량 (ml)</label>
              <input
                type="number"
                value={bypassWaterMl}
                onChange={(e) => setBypassWaterMl(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#8e8e98]">프리인퓨전 (초)</label>
              <input
                type="number"
                value={preInfusionSec}
                onChange={(e) => setPreInfusionSec(e.target.value)}
                className="bn-input w-full px-2 py-1.5 text-xs mt-1 tabular"
              />
            </div>
          </div>
        )}

        {/* Taste Feedback */}
        <div className="space-y-1.5">
          <label className="text-[11px] text-[#8e8e98]">맛 피드백</label>
          <div className="grid grid-cols-3 gap-1.5">
            {EDIT_FEEDBACK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTasteFeedback(opt.id)}
                className={`bn-pill px-2.5 py-1.5 text-xs ${tasteFeedback === opt.id ? 'active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5 Sensory Wide Inline Touch Bars */}
        <div className="space-y-1.5 pt-1">
          <label className="text-[11px] text-[#8e8e98]">향미 밸런스 (1 약함 ~ 5 강함)</label>
          <div className="space-y-1.5">
            {EDIT_SENSORY_ITEMS.map((item) => {
              const curVal = sensory[item.key] || 3;
              return (
                <div
                  key={item.key}
                  className="flex items-center rounded-[4px] border overflow-hidden"
                  style={{
                    background: 'var(--bn-subcard)',
                    borderColor: 'var(--bn-border-strong)'
                  }}
                >
                  <div
                    className="w-[68px] shrink-0 px-2.5 py-1.5 flex items-center justify-between border-r text-xs"
                    style={{ borderColor: 'var(--bn-border)' }}
                  >
                    <span className="font-bold text-[#f5f5f3]">{item.label}</span>
                    <span className="font-extrabold tabular" style={{ color: 'var(--bn-accent)' }}>
                      {curVal}
                    </span>
                  </div>
                  <div className="flex-1 grid grid-cols-5 gap-1 p-1">
                    {[1, 2, 3, 4, 5].map((lv) => {
                      const isFilled = lv <= curVal;
                      const isCurrent = lv === curVal;
                      return (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => setSensory((prev) => ({ ...prev, [item.key]: lv }))}
                          className="h-8 rounded-[3px] text-xs tabular cursor-pointer transition"
                          style={{
                            background: isCurrent
                              ? 'var(--bn-accent)'
                              : isFilled
                                ? 'var(--bn-accent-soft)'
                                : 'var(--bn-track-bg)',
                            border: isCurrent
                              ? '1.5px solid var(--bn-accent)'
                              : isFilled
                                ? '1px solid var(--bn-accent-border)'
                                : '1px solid var(--bn-border)',
                            color: isCurrent ? 'var(--bn-accent-fg)' : isFilled ? 'var(--bn-ink)' : 'var(--bn-muted)',
                            fontWeight: isCurrent ? 800 : 600
                          }}
                        >
                          {lv}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Flavor Chips */}
        <div className="space-y-1.5">
          <label className="text-[11px] text-[#8e8e98]">느껴진 향미</label>
          <div className="flex flex-wrap gap-1.5">
            {allFlavorOptions.map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => toggleFlavor(fl)}
                className={`bn-pill px-2.5 py-1 text-xs ${flavors.includes(fl) ? 'active' : ''}`}
              >
                #{fl}
              </button>
            ))}
          </div>
        </div>

        {/* Photo Attachment / Replace */}
        <div className="bn-subcard p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#d6d6de] inline-flex items-center gap-1.5">
              <IconCamera size={13} />
              <span>추출 사진</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={photoLoading}
                onClick={() => cameraRef.current?.click()}
                className="bn-btn-ghost px-2.5 py-1 text-xs"
              >
                촬영
              </button>
              <button
                type="button"
                disabled={photoLoading}
                onClick={() => galleryRef.current?.click()}
                className="bn-btn-ghost px-2.5 py-1 text-xs"
              >
                갤러리
              </button>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoDataUrl(undefined);
                    setPendingHighRes(undefined);
                  }}
                  className="bn-btn-ghost px-2 py-1 text-xs text-[#e03e36]"
                >
                  삭제
                </button>
              )}
            </div>
          </div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoFile}
            className="hidden"
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoFile}
            className="hidden"
          />
          {photoDataUrl && (
            <img
              src={photoDataUrl}
              alt="기록 사진"
              className="w-full max-h-44 object-cover rounded border border-white/[0.1]"
            />
          )}
        </div>

        {/* Notes & Dial-in Action */}
        <div>
          <label className="text-[11px] text-[#8e8e98]">테이스팅 메모</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1 resize-none"
          />
        </div>
        <div>
          <label className="text-[11px] text-[#8e8e98]">다이얼링 인 처방 메모 (선택)</label>
          <input
            type="text"
            value={suggestedAction}
            onChange={(e) => setSuggestedAction(e.target.value)}
            className="bn-input w-full px-2.5 py-1.5 text-xs mt-1"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.06]">
          <button type="button" onClick={closeModal} className="bn-btn-ghost px-3.5 py-2 text-xs">
            취소
          </button>
          <button type="submit" className="bn-btn-accent px-4 py-2 text-xs font-bold">
            수정 내용 저장
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export const Modals: React.FC = () => {
  const { modal } = useBrew();
  if (!modal) return null;

  switch (modal.type) {
    case 'addBean':
      return (
        <AddBeanModal
          initialUrl={modal.initialUrl}
          initialText={modal.initialText}
          initialTitle={modal.initialTitle}
        />
      );
    case 'editBean':
      return <EditBeanModal beanId={modal.beanId} />;
    case 'addGrinder':
      return <AddGrinderModal />;
    case 'addMachine':
      return <AddMachineModal />;
    case 'addRecipe':
      return <AddRecipeModal />;
    case 'espressoManage':
      return <EspressoManageModal />;
    case 'campingGear':
      return <CampingGearModal />;
    case 'colorPalette':
      return <ColorPaletteModal />;
    case 'pourGuide':
      return <PourGuideModal recipeId={modal.recipeId} />;
    case 'editLog':
      return <EditLogModal logId={modal.logId} />;
    default:
      return null;
  }
};
