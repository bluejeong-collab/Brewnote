import React, { useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIPPERS, DRIP_TIERS, ESP_TIERS } from '../data/equipment';
import { fmtDoseG, fmtTime } from '../utils/brewCalc';
import { EditionCtaButton } from './EditionUi';
import { IconArrowUpDown, IconCompass, IconExternalLink } from './Icons';
import type { BrewMode, DripTierId, EspTierId } from '../types';

const DRIP_TIER_NAME: Record<string, string> = {
  official: '공식',
  beginner: '초보자용 안정',
  championship: '챔피언십'
};

const ESP_TIER_NAME: Record<string, string> = {
  classic: '기본 샷',
  specialty: '스페셜티',
  drink: '베이스 음료'
};

export const RecipesTab: React.FC = () => {
  const { state, setModal, loadRecipeFromLibrary, toggleEspressoRecipeVisible } = useBrew();

  const [cat, setCat] = useState<BrewMode>('drip');
  const [dripperFilter, setDripperFilter] = useState<string>('all');
  const [dripTierFilter, setDripTierFilter] = useState<DripTierId>('all');
  const [espTierFilter, setEspTierFilter] = useState<EspTierId>('all');

  const recipes = state.recipes.filter((r) => {
    if (r.category !== cat) return false;
    if (cat === 'drip') {
      if (dripperFilter === 'simpledrip') {
        if (r.pourMethod !== 'simpledrip') return false;
      } else if (dripperFilter !== 'all') {
        if (r.pourMethod === 'simpledrip' || r.brewer !== dripperFilter) return false;
      }
      if (dripTierFilter !== 'all' && r.dripTier !== dripTierFilter) return false;
    } else {
      if (espTierFilter !== 'all' && r.espTier !== espTierFilter) return false;
    }
    return true;
  });

  const dripperLabel = (id: string) => DRIPPERS.find((d) => d.id === id)?.name || id;

  return (
    <div className="space-y-4">
      <div className="bn-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-[#9a9aa6] font-semibold">RECIPE LIBRARY</div>
            <h2 className="text-lg font-bold text-[#f5f5f3] mt-0.5">레시피 라이브러리 ({recipes.length}종)</h2>
          </div>
          <div className="flex items-center gap-2">
            {cat === 'espresso' && (
              <button
                type="button"
                onClick={() => setModal({ type: 'espressoManage' })}
                className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
              >
                <IconArrowUpDown size={13} />
                <span>순서 · 표시</span>
              </button>
            )}
            <EditionCtaButton
              onClick={() => setModal({ type: 'addRecipe' })}
              size="sm"
              trailingSymbol="+"
            >
              <span>레시피 추가</span>
            </EditionCtaButton>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 max-w-sm">
          <button
            type="button"
            onClick={() => setCat('drip')}
            className={`py-2.5 text-sm font-bold ${cat === 'drip' ? 'bn-btn-accent' : 'bn-pill'}`}
          >
            핸드드립
          </button>
          <button
            type="button"
            onClick={() => setCat('espresso')}
            className={`py-2.5 text-sm font-bold ${cat === 'espresso' ? 'bn-btn-accent' : 'bn-pill'}`}
          >
            에스프레소
          </button>
        </div>

        {cat === 'drip' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDripperFilter('all')}
                className={`bn-pill px-3 py-1.5 text-xs ${dripperFilter === 'all' ? 'active' : ''}`}
              >
                전체 드리퍼
              </button>
              {DRIPPERS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDripperFilter(d.id)}
                  className={`bn-pill px-3 py-1.5 text-xs ${dripperFilter === d.id ? 'active' : ''}`}
                >
                  {d.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDripperFilter('simpledrip')}
                className={`bn-pill px-3 py-1.5 text-xs ${dripperFilter === 'simpledrip' ? 'active' : ''}`}
              >
                TIMEMORE SimpleDrip
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {DRIP_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDripTierFilter(t.id)}
                  className={`bn-pill px-3 py-1.5 text-xs ${dripTierFilter === t.id ? 'active' : ''}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {ESP_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEspTierFilter(t.id)}
                className={`bn-pill px-3 py-1.5 text-xs ${espTierFilter === t.id ? 'active' : ''}`}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
        {recipes.map((rec) => {
          const isDrip = rec.category === 'drip';
          const timeText = isDrip
            ? fmtTime((rec.steps || []).reduce((acc, st) => acc + st.durationSec, 0))
            : `${rec.targetMinSec || 25}~${rec.targetMaxSec || 32}초`;
          const tag = isDrip
            ? DRIP_TIER_NAME[rec.dripTier || 'official'] || '드립'
            : ESP_TIER_NAME[rec.espTier || 'classic'] || '에스프레소';

          return (
            <div
              key={rec.id}
              className="bn-card p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              style={{ opacity: rec.hidden ? 0.58 : 1 }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                      style={{
                        borderColor: 'var(--bn-accent-border)',
                        background: 'var(--bn-accent-soft)',
                        color: 'var(--bn-accent)'
                      }}
                    >
                      {tag}
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-[2px] border text-[#b4b4be]"
                      style={{ borderColor: 'var(--bn-border)' }}
                    >
                      {isDrip
                        ? rec.pourMethod === 'simpledrip'
                          ? 'SimpleDrip 공용'
                          : dripperLabel(rec.brewer)
                        : rec.pressureNote || '9 bar'}
                    </span>
                    {rec.hidden && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-[2px] border text-[#9a9aa6]"
                        style={{ borderColor: 'var(--bn-border)' }}
                      >
                        목록 숨김
                      </span>
                    )}
                  </div>
                  <span className="text-xs tabular text-[#9a9aa6] shrink-0">
                    권장 {fmtDoseG(rec.aiRecommendedDoseG || rec.doseG)}g · 1:{rec.ratio} · {rec.tempC}°C · {timeText}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#f5f5f3]">{rec.title}</h3>
                <p className="text-sm text-[#a6a6b2] leading-relaxed">{rec.desc}</p>
                <div className="text-xs text-[#8e8e98]">
                  분쇄: {rec.grindNote}
                  {!isDrip && rec.bypassWaterMl ? ` · 적정 가수/우유 ${rec.bypassWaterMl}ml` : ''}
                </div>
                <div
                  className="pt-2 border-t text-xs space-y-0.5"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  <div className="tabular text-[#c8c8d2]">
                    최적 원두량:{' '}
                    <strong style={{ color: 'var(--bn-accent)' }}>
                      {fmtDoseG(rec.aiRecommendedDoseG || rec.doseG)}g
                    </strong>
                    {rec.sweetSpotRangeG && (
                      <span className="text-[#8e8e98]">
                        {' '}
                        (스윗스팟 {fmtDoseG(rec.sweetSpotRangeG[0])}~{fmtDoseG(rec.sweetSpotRangeG[1])}g)
                      </span>
                    )}
                  </div>
                  {(rec.aiDoseAdvice || rec.doseReason) && (
                    <div className="text-[11px] text-[#9a9aa6] leading-relaxed">
                      {rec.aiDoseAdvice || rec.doseReason}
                    </div>
                  )}
                </div>
              </div>

              <div
                className="flex items-center justify-between gap-2 pt-3 border-t"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'pourGuide', recipeId: rec.id })}
                    className="bn-btn-ghost px-3 py-1.5 text-xs"
                  >
                    <IconCompass size={13} />
                    <span>도해</span>
                  </button>
                  {rec.guideUrl && (
                    <a
                      href={rec.guideUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bn-btn-ghost px-3 py-1.5 text-xs no-underline"
                    >
                      <IconExternalLink size={12} />
                      <span>설명</span>
                    </a>
                  )}
                  {!isDrip && (
                    <button
                      type="button"
                      onClick={() => toggleEspressoRecipeVisible(rec.id)}
                      className="bn-btn-ghost px-3 py-1.5 text-xs"
                    >
                      {rec.hidden ? '표시' : '숨김'}
                    </button>
                  )}
                </div>
                <EditionCtaButton
                  onClick={() => loadRecipeFromLibrary(rec.id)}
                  size="sm"
                  trailingSymbol="→"
                >
                  <span>불러오기</span>
                </EditionCtaButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
