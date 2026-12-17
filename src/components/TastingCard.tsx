import React, { useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { FLAVOR_CHIPS } from '../data/defaults';
import { computeDialInAdvice } from '../utils/brewCalc';
import { getGooglePhotosConfig, isGooglePhotosReady, prepareLogPhoto } from '../utils/googlePhotos';
import { IconCamera, IconCloud, IconImage, IconSettings } from './Icons';
import type { SensoryProfile } from '../types';

const FEEDBACK_OPTIONS: Array<{ id: string; label: string; sub: string }> = [
  { id: 'under', label: '시고 밍밍함', sub: '과소추출' },
  { id: 'over', label: '쓰고 떫음', sub: '과다추출' },
  { id: 'weak', label: '연함', sub: '비율 축소' },
  { id: 'strong', label: '진함', sub: '비율 확대' },
  { id: 'channeling', label: '시면서 씀', sub: '채널링' },
  { id: 'balanced', label: '밸런스 우수', sub: '세팅 유지' }
];

const SENSORY_ITEMS: Array<{ key: keyof SensoryProfile; label: string }> = [
  { key: 'acidity', label: '산미' },
  { key: 'sweetness', label: '단맛' },
  { key: 'body', label: '바디' },
  { key: 'bitterness', label: '쓴맛' },
  { key: 'aftertaste', label: '여운' }
];

export const TastingCard: React.FC = () => {
  const {
    state,
    activeBean,
    activeGrinder,
    activeRecipe,
    setRating,
    setTasteFeedback,
    setSensory,
    toggleFlavorChip,
    setSessionNotes,
    setSessionPhoto,
    setSaveNextDialIn,
    saveBrewLog,
    setTab,
    showToast
  } = useBrew();

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const s = state.session;
  const advice = computeDialInAdvice(state, activeGrinder, activeRecipe);
  const gphotosCfg = getGooglePhotosConfig();
  const gphotosReady = isGooglePhotosReady();

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const prepared = await prepareLogPhoto(file);
      setSessionPhoto(prepared.previewDataUrl, prepared.uploadBase64);
      showToast(
        gphotosReady
          ? `사진 첨부 완료 · 기록 저장 시 구글 포토 "${gphotosCfg.albumTitle}" 앨범에 자동 업로드됩니다`
          : '추출 사진이 첨부되었습니다'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '사진을 불러오지 못했습니다');
    } finally {
      setProcessingPhoto(false);
    }
  };

  return (
    <section id="tasting-card" className="bn-card p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-[0.14em] text-[#9a9aa6] font-semibold">
            TASTING &amp; DIAL-IN
          </div>
          <h3 className="text-base font-bold text-[#f5f5f3] mt-0.5">맛 피드백 · 다음 추출 반영</h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="text-2xl leading-none px-0.5 cursor-pointer transition-transform hover:scale-110"
              style={{ color: star <= s.rating ? 'var(--bn-accent)' : '#3a3a44' }}
              aria-label={`${star}점`}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      {/* 6 Taste Feedback Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {FEEDBACK_OPTIONS.map((opt) => {
          const active = s.tasteFeedback === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTasteFeedback(active ? '' : opt.id)}
              className={`bn-pill px-3 py-2.5 text-left transition ${active ? 'active' : ''}`}
            >
              <div className="text-sm font-bold leading-tight">{opt.label}</div>
              <div className={`text-xs mt-0.5 ${active ? 'opacity-85' : 'text-[#8e8e98]'}`}>{opt.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Real-time Dial-in Prescription */}
      {advice && (
        <div
          className="p-3.5 rounded space-y-2"
          style={{
            background: 'var(--bn-accent-soft)',
            borderLeft: '3px solid var(--bn-accent)'
          }}
        >
          <div className="text-sm font-bold text-[#f5f5f3] leading-relaxed">{advice.primary}</div>
          <div className="text-xs text-[#d6d6de] leading-relaxed">{advice.secondary}</div>
          {activeBean && (
            <label className="flex items-center gap-2 pt-2 border-t border-white/[0.1] text-xs text-[#f5f5f3] cursor-pointer">
              <input
                type="checkbox"
                checked={s.saveNextDialIn}
                onChange={(e) => setSaveNextDialIn(e.target.checked)}
                className="accent-[var(--bn-accent)] w-4 h-4"
              />
              <span>
                저장 시 <strong>{activeBean.name}</strong> 다음 추출에 이 분쇄도·수온·비율 자동 반영
              </span>
            </label>
          )}
        </div>
      )}

      {/* 5 Sensory Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
        {SENSORY_ITEMS.map((item) => (
          <div key={item.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#b0b0ba] font-medium">{item.label}</span>
              <span className="font-bold tabular text-[#f5f5f3]">{s.sensory[item.key]} / 5</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={s.sensory[item.key]}
              onChange={(e) => setSensory(item.key, Number(e.target.value))}
              className="bn-range"
            />
          </div>
        ))}
      </div>

      {/* Flavor Chips */}
      <div className="space-y-2">
        <div className="text-xs text-[#9a9aa6] font-medium">느껴진 향미 (복수 선택)</div>
        <div className="flex flex-wrap gap-2">
          {FLAVOR_CHIPS.map((fl) => {
            const active = s.flavors.includes(fl);
            return (
              <button
                key={fl}
                type="button"
                onClick={() => toggleFlavorChip(fl)}
                className={`bn-pill px-3 py-1.5 text-xs ${active ? 'active' : ''}`}
              >
                #{fl}
              </button>
            );
          })}
        </div>
      </div>

      {/* Extraction Photo Capture / Upload (+ Auto Google Photos Album Backup) */}
      <div className="bn-subcard p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-[#f5f5f3] inline-flex items-center gap-1.5">
            <IconCamera size={14} />
            <span>추출 사진 첨부</span>
          </span>
          {gphotosReady ? (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1"
              style={{
                borderColor: 'rgba(99, 176, 125, 0.45)',
                background: 'var(--bn-sage-soft)',
                color: 'var(--bn-sage)'
              }}
            >
              <IconCloud size={12} />
              <span>구글 포토 ({gphotosCfg.albumTitle}) 자동 업로드 ON</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="text-[11px] text-[#9a9aa6] hover:text-[#f5f5f3] inline-flex items-center gap-1 cursor-pointer"
            >
              <IconSettings size={12} />
              <span>구글 포토 자동 업로드 설정 →</span>
            </button>
          )}
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoSelect}
          className="hidden"
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoSelect}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={processingPhoto}
            onClick={() => cameraRef.current?.click()}
            className="bn-btn-ghost py-2 px-3 text-xs font-semibold"
          >
            <IconCamera size={14} />
            <span>{processingPhoto ? '처리 중...' : '카메라 촬영'}</span>
          </button>
          <button
            type="button"
            disabled={processingPhoto}
            onClick={() => galleryRef.current?.click()}
            className="bn-btn-ghost py-2 px-3 text-xs font-semibold"
          >
            <IconImage size={14} />
            <span>갤러리 선택</span>
          </button>
        </div>

        {s.photoDataUrl && (
          <div className="relative rounded overflow-hidden border border-white/[0.12] bg-[#0a0a0c] max-h-52">
            <img
              src={s.photoDataUrl}
              alt="추출 사진 미리보기"
              className="w-full max-h-52 object-cover"
            />
            <button
              type="button"
              onClick={() => setSessionPhoto(undefined)}
              className="absolute top-2 right-2 px-2.5 py-1 rounded bg-black/80 text-white text-xs font-semibold cursor-pointer"
            >
              ✕ 사진 제거
            </button>
          </div>
        )}
      </div>

      {/* Notes + Save */}
      <div className="space-y-2.5">
        <textarea
          rows={2}
          value={s.notes}
          onChange={(e) => setSessionNotes(e.target.value)}
          placeholder="한 줄 테이스팅 메모 (예: 자스민 향이 화사하고 깔끔한 여운)"
          className="bn-input w-full px-3.5 py-2.5 text-sm resize-none"
        />
        <button
          type="button"
          disabled={processingPhoto}
          onClick={saveBrewLog}
          className="bn-btn-accent w-full py-3.5 text-base font-bold disabled:opacity-50"
        >
          {processingPhoto ? '사진 변환 중... 잠시만 기다려 주세요' : '추출 기록 저장하기 (기록 탭 이동)'}
        </button>
      </div>
    </section>
  );
};
