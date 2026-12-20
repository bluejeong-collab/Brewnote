import React, { useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { fmtTime } from '../utils/brewCalc';
import { isGooglePhotosReady } from '../utils/googlePhotos';
import { IconCloud, IconExternalLink, IconSettings, IconUpload } from './Icons';

const FEEDBACK_LABEL: Record<string, string> = {
  under: '시고 밍밍함',
  over: '쓰고 떫음',
  weak: '연함',
  strong: '진함',
  channeling: '시면서 씀',
  balanced: '밸런스 우수'
};

export const LogsTab: React.FC = () => {
  const { state, setModal, openSettings, deleteLog, uploadLogPhotoToGoogle, uploadingPhotoLogId } = useBrew();
  const [filter, setFilter] = useState<'all' | 'drip' | 'espresso'>('all');
  const gphotosReady = isGooglePhotosReady();

  const logs = state.logs.filter((l) => (filter === 'all' ? true : l.category === filter));
  const avgRating =
    state.logs.length > 0
      ? (state.logs.reduce((acc, l) => acc + l.rating, 0) / state.logs.length).toFixed(1)
      : '0.0';
  const totalBeansUsed = Math.round(state.logs.reduce((acc, l) => acc + l.doseG, 0));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="bn-card p-3.5">
          <div className="text-xs text-[#9a9aa6]">총 추출 기록</div>
          <div className="text-xl sm:text-2xl font-bold tabular text-[#f5f5f3] mt-1">{state.logs.length}회</div>
        </div>
        <div className="bn-card p-3.5">
          <div className="text-xs text-[#9a9aa6]">평균 별점</div>
          <div className="text-xl sm:text-2xl font-bold tabular mt-1" style={{ color: 'var(--bn-accent)' }}>
            ★ {avgRating}
          </div>
        </div>
        <div className="bn-card p-3.5">
          <div className="text-xs text-[#9a9aa6]">누적 원두 소비</div>
          <div className="text-xl sm:text-2xl font-bold tabular text-[#f5f5f3] mt-1">{totalBeansUsed}g</div>
        </div>
      </div>

      <div className="flex items-center gap-2 px-0.5">
        {(
          [
            ['all', '전체'],
            ['drip', '핸드드립'],
            ['espresso', '에스프레소']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`bn-pill px-3.5 py-2 text-sm ${filter === id ? 'active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {logs.length === 0 ? (
        <div className="bn-card p-8 text-center text-sm text-[#9a9aa6]">
          아직 저장된 추출 기록이 없습니다. 브루잉 후 맛 피드백을 남겨보세요.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 bn-grid-2 bn-stagger items-start">
          {logs.map((log) => (
            <div key={log.id} className="bn-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-[2px]"
                      style={{ background: 'var(--bn-accent-soft)', color: 'var(--bn-accent)' }}
                    >
                      {log.category === 'drip' ? '핸드드립' : '에스프레소'}
                    </span>
                    <span className="text-xs text-[#9a9aa6] tabular">
                      {new Date(log.brewedAt).toLocaleString('ko-KR', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                    {log.tasteFeedback && (
                      <span className="text-xs px-2 py-0.5 rounded-[2px] bg-white/[0.07] text-[#e4e4ec]">
                        {FEEDBACK_LABEL[log.tasteFeedback] || log.tasteFeedback}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#f5f5f3]">
                    {log.beanName} · <span className="font-medium text-[#b8b8c2]">{log.recipeTitle}</span>
                  </h3>
                  <div className="text-sm text-[#9a9aa6] tabular mt-1">
                    {log.equipmentName} · {log.grinderName} {log.grinderSetting} · {log.doseG}g → {log.yieldG}
                    {log.category === 'drip' ? 'ml' : 'g'}
                    {log.bypassWaterMl > 0 ? ` (+${log.bypassWaterMl}ml)` : ''} · {log.tempC}°C ·{' '}
                    {fmtTime(log.totalTimeSec)}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1.5">
                  <div className="text-base font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                    {'★'.repeat(log.rating)}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'editLog', logId: log.id })}
                      className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold"
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLog(log.id)}
                      className="text-xs text-[#8e8e98] hover:text-[#e03e36] px-1.5 py-1 cursor-pointer"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              </div>

              {log.photoDataUrl && (
                <div className="space-y-1.5">
                  <div className="rounded overflow-hidden border border-white/[0.1] bg-[#0a0a0c] max-h-64">
                    <img
                      src={log.photoDataUrl}
                      alt={`${log.beanName} 추출 사진`}
                      className="w-full max-h-64 object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                    {uploadingPhotoLogId === log.id ? (
                      <span className="text-[#c8c8d2] inline-flex items-center gap-1.5">
                        <IconCloud size={13} />
                        <span>구글 포토 앨범에 업로드 중...</span>
                      </span>
                    ) : log.googlePhotoUploaded ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="font-semibold inline-flex items-center gap-1"
                          style={{ color: 'var(--bn-sage)' }}
                        >
                          <IconCloud size={13} />
                          <span>✓ 구글 포토 ({log.googlePhotoAlbum || '전용 앨범'}) 업로드됨</span>
                        </span>
                        {log.googlePhotoUrl && (
                          <a
                            href={log.googlePhotoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#b4b4be] hover:text-[#f5f5f3] inline-flex items-center gap-1 underline"
                          >
                            <span>구글 포토 열기</span>
                            <IconExternalLink size={11} />
                          </a>
                        )}
                        {gphotosReady && (
                          <button
                            type="button"
                            onClick={() => void uploadLogPhotoToGoogle(log.id)}
                            className="text-[#8e8e98] hover:text-[#f5f5f3] underline cursor-pointer"
                          >
                            재업로드
                          </button>
                        )}
                      </div>
                    ) : gphotosReady ? (
                      <div className="space-y-1 w-full">
                        {log.googlePhotoError && (
                          <div className="text-xs" style={{ color: 'var(--bn-warn)' }}>
                            ✕ 업로드 실패 원인: {log.googlePhotoError}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => void uploadLogPhotoToGoogle(log.id)}
                          className="bn-btn-ghost px-2.5 py-1 text-xs font-semibold"
                        >
                          <IconUpload size={12} />
                          <span>구글 포토 앨범에 올리기</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSettings('integrations')}
                        className="bn-btn-ghost px-2.5 py-1 text-xs text-[#b4b4be]"
                      >
                        <IconSettings size={12} />
                        <span>이 기기에 구글 포토 URL 미연결 · 설정에서 연결하기 →</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {log.flavors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {log.flavors.map((fl, idx) => (
                    <span key={idx} className="px-2.5 py-0.5 text-xs rounded-[2px] bg-white/[0.07] text-[#e4e4ec]">
                      #{fl}
                    </span>
                  ))}
                </div>
              )}

              {log.notes && <p className="text-sm text-[#e4e4ec] leading-relaxed">{log.notes}</p>}

              {log.suggestedAction && (
                <div className="bn-subcard text-xs text-[#b4b4be] px-3 py-2">
                  다이얼링 인 처방 · {log.suggestedAction}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
