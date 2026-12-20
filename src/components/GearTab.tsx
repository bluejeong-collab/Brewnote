import React from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { beanFreshness } from '../utils/brewCalc';
import { EditionCtaButton } from './EditionUi';
import { IconExternalLink, IconHand, IconSnowflake, IconTent, IconZap } from './Icons';
import type { GearSubTabId } from '../types';

const SUB_TABS: Array<{ id: GearSubTabId; label: string }> = [
  { id: 'beans', label: '원두' },
  { id: 'grinders', label: '그라인더' },
  { id: 'machines', label: '머신' },
  { id: 'drippers', label: '드리퍼·도구' }
];

export const GearTab: React.FC = () => {
  const {
    state,
    setGearSubTab,
    setModal,
    deleteBean,
    toggleBeanFrozen,
    setDefaultGrinder,
    toggleGrinderCamping,
    setDefaultMachine,
    toggleMachineCamping,
    toggleDripperCamping,
    togglePourMethodCamping
  } = useBrew();

  return (
    <div className="space-y-4">
      <div className="bn-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-[#9a9aa6] font-semibold">BEANS &amp; GEAR</div>
            <h2 className="text-lg font-bold text-[#f5f5f3] mt-0.5">원두 · 장비 관리</h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {state.gearSubTab === 'beans' && (
              <EditionCtaButton
                onClick={() => setModal({ type: 'addBean' })}
                size="sm"
                trailingSymbol="+"
              >
                <span>원두 추가</span>
              </EditionCtaButton>
            )}
            {state.gearSubTab === 'grinders' && (
              <EditionCtaButton
                onClick={() => setModal({ type: 'addGrinder' })}
                size="sm"
                trailingSymbol="+"
              >
                <span>그라인더 추가</span>
              </EditionCtaButton>
            )}
            {state.gearSubTab === 'machines' && (
              <EditionCtaButton
                onClick={() => setModal({ type: 'addMachine' })}
                size="sm"
                trailingSymbol="+"
              >
                <span>머신 추가</span>
              </EditionCtaButton>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setGearSubTab(t.id)}
              className={`bn-pill px-3.5 py-2 text-sm ${state.gearSubTab === t.id ? 'active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* BEANS */}
      {state.gearSubTab === 'beans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
          {state.beans.map((b) => {
            const fresh = beanFreshness(b);
            const pct = Math.max(0, Math.min(100, Math.round((b.remainingGrams / Math.max(1, b.totalGrams)) * 100)));
            return (
              <div key={b.id} className="bn-card p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                        style={{
                          borderColor:
                            fresh.tone === 'sage'
                              ? 'rgba(99, 176, 125, 0.4)'
                              : fresh.tone === 'warn'
                                ? 'rgba(217, 131, 78, 0.4)'
                                : 'var(--bn-border)',
                          background:
                            fresh.tone === 'sage'
                              ? 'var(--bn-sage-soft)'
                              : fresh.tone === 'warn'
                                ? 'var(--bn-warn-soft)'
                                : 'transparent',
                          color:
                            fresh.tone === 'sage'
                              ? 'var(--bn-sage)'
                              : fresh.tone === 'warn'
                                ? 'var(--bn-warn)'
                                : 'var(--bn-muted)'
                        }}
                      >
                        {fresh.label}
                      </span>
                      <span className="text-xs text-[#9a9aa6]">{b.roastDate || '일자 미입력'}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#f5f5f3]">{b.name}</h3>
                    <div className="text-sm text-[#9a9aa6] mt-0.5">
                      {b.roastery} · {b.origin} · {b.process} · {b.roastLevel}
                    </div>
                  </div>
                  <div className="text-right tabular shrink-0">
                    <div className="text-base font-bold text-[#f5f5f3]">{b.remainingGrams}g</div>
                    <div className="text-xs text-[#8e8e98]">/ {b.totalGrams}g</div>
                  </div>
                </div>

                <div className="w-full h-1 bg-white/[0.07] rounded-[1px] overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: 'var(--bn-accent)' }} />
                </div>

                {b.flavorNotes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {b.flavorNotes.map((n, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-0.5 text-xs rounded-[2px] border text-[#e4e4ec]"
                        style={{ borderColor: 'var(--bn-border)' }}
                      >
                        #{n}
                      </span>
                    ))}
                  </div>
                )}

                {b.nextDialInNote && (
                  <div className="bn-subcard text-xs text-[#b4b4be] px-3 py-2">
                    다음 추출 메모 · {b.nextDialInNote}
                  </div>
                )}

                <div
                  className="flex items-center justify-between gap-2 pt-2.5 border-t"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'editBean', beanId: b.id })}
                      className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold"
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBeanFrozen(b.id)}
                      className="bn-btn-ghost px-3 py-1.5 text-xs"
                    >
                      <IconSnowflake size={13} />
                      <span>{b.isFrozen ? '냉동 해제' : '냉동 보관'}</span>
                    </button>
                    {b.sourceUrl && (
                      <a
                        href={b.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bn-btn-ghost px-3 py-1.5 text-xs no-underline"
                      >
                        <IconExternalLink size={12} />
                        <span>상품</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBean(b.id)}
                    className="text-xs text-[#9a9aa6] hover:text-[#e03e36] cursor-pointer px-2 py-1"
                  >
                    삭제
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GRINDERS */}
      {state.gearSubTab === 'grinders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
          {state.grinders.map((g) => (
            <div key={g.id} className="bn-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-[#9a9aa6] inline-flex items-center gap-1">
                      {g.type === 'manual' ? <IconHand size={12} /> : <IconZap size={12} />}
                      <span>{g.type === 'manual' ? '수동' : '전동'}</span>
                    </span>
                    {g.isDefaultDrip && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-[2px] border text-[#f5f5f3]"
                        style={{ borderColor: 'var(--bn-border)' }}
                      >
                        드립 기본
                      </span>
                    )}
                    {g.isDefaultEspresso && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-[2px] border"
                        style={{
                          borderColor: 'var(--bn-accent-border)',
                          background: 'var(--bn-accent-soft)',
                          color: 'var(--bn-accent)'
                        }}
                      >
                        에스프레소 기본
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#f5f5f3] mt-1">{g.name}</h3>
                  <div className="text-sm text-[#9a9aa6]">{g.burr}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGrinderCamping(g.id)}
                  className={`px-3 py-1.5 text-xs font-semibold ${g.isCamping ? 'bn-btn-accent' : 'bn-pill'}`}
                >
                  <IconTent size={13} />
                  <span>캠핑 {g.isCamping ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="text-sm text-[#b4b4be] tabular">
                드립 {g.dripRange[0]}~{g.dripRange[1]} {g.unit} · 에스프레소 {g.espRange[0]}~{g.espRange[1]} {g.unit}
              </div>
              {g.note && <div className="text-xs text-[#8e8e98]">{g.note}</div>}

              <div
                className="flex items-center gap-2 pt-2.5 border-t"
                style={{ borderColor: 'var(--bn-border)' }}
              >
                <button
                  type="button"
                  onClick={() => setDefaultGrinder(g.id, 'drip')}
                  className="bn-btn-ghost px-3 py-1.5 text-xs"
                >
                  드립 기본 지정
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultGrinder(g.id, 'espresso')}
                  className="bn-btn-ghost px-3 py-1.5 text-xs"
                >
                  에스프레소 기본 지정
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MACHINES */}
      {state.gearSubTab === 'machines' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
          {state.machines.map((m) => (
            <div key={m.id} className="bn-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#9a9aa6]">
                      {m.type === 'manual_press' ? '수동 포터블' : '반자동 머신'}
                    </span>
                    {m.isDefault && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-[2px] border"
                        style={{
                          borderColor: 'var(--bn-accent-border)',
                          background: 'var(--bn-accent-soft)',
                          color: 'var(--bn-accent)'
                        }}
                      >
                        기본 머신
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#f5f5f3] mt-1">{m.name}</h3>
                  <div className="text-sm text-[#9a9aa6]">{m.subtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMachineCamping(m.id)}
                  className={`px-3 py-1.5 text-xs font-semibold ${m.isCamping ? 'bn-btn-accent' : 'bn-pill'}`}
                >
                  <IconTent size={13} />
                  <span>캠핑 {m.isCamping ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="text-sm text-[#b4b4be] tabular">
                {m.portafilterMm}mm · 권장 도징 {m.recommendedDoseG}g · {m.pressureBar} bar · 기본 {m.defaultTempC}°C
              </div>
              {m.warmupNote && <div className="text-xs text-[#8e8e98]">{m.warmupNote}</div>}

              <div className="pt-2.5 border-t" style={{ borderColor: 'var(--bn-border)' }}>
                <button
                  type="button"
                  onClick={() => setDefaultMachine(m.id)}
                  className="bn-btn-ghost px-3 py-1.5 text-xs"
                >
                  기본 에스프레소 머신으로 지정
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DRIPPERS & POUR TOOLS */}
      {state.gearSubTab === 'drippers' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="text-sm font-bold text-[#9a9aa6]">드리퍼 (5종)</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
              {DRIPPERS.map((d) => {
                const isCamp = state.campingDrippers.includes(d.id);
                return (
                  <div key={d.id} className="bn-card p-4 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-[#f5f5f3]">{d.name}</div>
                      <div className="text-sm text-[#9a9aa6]">{d.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDripperCamping(d.id)}
                      className={`px-3 py-1.5 text-xs font-semibold shrink-0 ${isCamp ? 'bn-btn-accent' : 'bn-pill'}`}
                    >
                      <IconTent size={13} />
                      <span>캠핑 {isCamp ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-sm font-bold text-[#9a9aa6]">푸어 방식 · 주수 도구 (2종)</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2 bn-stagger">
              {POUR_METHODS.map((p) => {
                const isCamp = state.campingPourMethods.includes(p.id);
                return (
                  <div key={p.id} className="bn-card p-4 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-[#f5f5f3]">{p.name}</div>
                      <div className="text-sm text-[#9a9aa6]">{p.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePourMethodCamping(p.id)}
                      className={`px-3 py-1.5 text-xs font-semibold shrink-0 ${isCamp ? 'bn-btn-accent' : 'bn-pill'}`}
                    >
                      <IconTent size={13} />
                      <span>캠핑 {isCamp ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
