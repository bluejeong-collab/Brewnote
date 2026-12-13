import React, { useRef } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIPPERS, POUR_METHODS } from '../data/equipment';
import { beanFreshness } from '../utils/brewCalc';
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
    togglePourMethodCamping,
    exportStateJson,
    importStateJson,
    showToast
  } = useBrew();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <div className="space-y-4">
      {/* Header + Subtabs */}
      <div className="bn-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#8e8e98] font-semibold">
              BEANS &amp; GEAR
            </div>
            <h2 className="text-base font-bold text-[#f5f5f3] mt-0.5">원두 · 장비 관리</h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setModal({ type: 'campingGear' })}
              className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold"
            >
              ⛺ 캠핑 장비 일괄 설정
            </button>
            {state.gearSubTab === 'beans' && (
              <button
                type="button"
                onClick={() => setModal({ type: 'addBean' })}
                className="bn-btn-accent px-3 py-1.5 text-xs"
              >
                + 원두 추가 (URL)
              </button>
            )}
            {state.gearSubTab === 'grinders' && (
              <button
                type="button"
                onClick={() => setModal({ type: 'addGrinder' })}
                className="bn-btn-accent px-3 py-1.5 text-xs"
              >
                + 그라인더 추가
              </button>
            )}
            {state.gearSubTab === 'machines' && (
              <button
                type="button"
                onClick={() => setModal({ type: 'addMachine' })}
                className="bn-btn-accent px-3 py-1.5 text-xs"
              >
                + 머신 추가
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setGearSubTab(t.id)}
              className={`bn-pill px-3 py-1.5 text-xs ${state.gearSubTab === t.id ? 'active' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* BEANS SUBTAB */}
      {state.gearSubTab === 'beans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2">
          {state.beans.map((b) => {
            const fresh = beanFreshness(b);
            const pct = Math.max(0, Math.min(100, Math.round((b.remainingGrams / Math.max(1, b.totalGrams)) * 100)));
            return (
              <div key={b.id} className="bn-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px]"
                        style={{
                          background:
                            fresh.tone === 'sage'
                              ? 'var(--bn-sage-soft)'
                              : fresh.tone === 'warn'
                                ? 'var(--bn-warn-soft)'
                                : 'rgba(255,255,255,0.06)',
                          color:
                            fresh.tone === 'sage'
                              ? 'var(--bn-sage)'
                              : fresh.tone === 'warn'
                                ? 'var(--bn-warn)'
                                : '#9a9aa6'
                        }}
                      >
                        {fresh.label}
                      </span>
                      <span className="text-[11px] text-[#8e8e98]">{b.roastDate || '일자 미입력'}</span>
                    </div>
                    <h3 className="text-[14px] font-bold text-[#f5f5f3] truncate">{b.name}</h3>
                    <div className="text-xs text-[#8e8e98]">
                      {b.roastery} · {b.origin} · {b.process} · {b.roastLevel}
                    </div>
                  </div>
                  <div className="text-right tabular shrink-0">
                    <div className="text-sm font-bold text-[#f5f5f3]">{b.remainingGrams}g</div>
                    <div className="text-[10px] text-[#6e6e78]">/ {b.totalGrams}g</div>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-white/[0.06] rounded-[1px] overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: 'var(--bn-accent)' }} />
                </div>

                {b.flavorNotes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {b.flavorNotes.map((n, idx) => (
                      <span key={idx} className="px-2 py-0.5 text-[10px] rounded-[2px] bg-white/[0.06] text-[#d6d6dc]">
                        #{n}
                      </span>
                    ))}
                  </div>
                )}

                {b.nextDialInNote && (
                  <div className="text-[11px] text-[#a0a0aa] bg-[#0f0f12] px-2.5 py-1.5 rounded">
                    🎯 다음 추출 메모: {b.nextDialInNote}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.05]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleBeanFrozen(b.id)}
                      className="bn-btn-ghost px-2.5 py-1 text-[11px]"
                    >
                      {b.isFrozen ? '❄ 냉동 해제' : '❄ 냉동 보관'}
                    </button>
                    {b.sourceUrl && (
                      <a
                        href={b.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bn-btn-ghost px-2.5 py-1 text-[11px] no-underline"
                      >
                        상품 ↗
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBean(b.id)}
                    className="text-[11px] text-[#8e8e98] hover:text-[#e03e36] cursor-pointer px-2 py-1"
                  >
                    삭제
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GRINDERS SUBTAB */}
      {state.gearSubTab === 'grinders' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2">
          {state.grinders.map((g) => (
            <div key={g.id} className="bn-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#8e8e98]">
                      {g.type === 'manual' ? '✋ 수동' : '⚡ 전동'}
                    </span>
                    {g.isDefaultDrip && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white/[0.08] text-[#f5f5f3]">
                        드립 기본
                      </span>
                    )}
                    {g.isDefaultEspresso && (
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-[2px]"
                        style={{ background: 'var(--bn-accent-soft)', color: 'var(--bn-accent)' }}
                      >
                        에스프레소 기본
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14px] font-bold text-[#f5f5f3] mt-0.5">{g.name}</h3>
                  <div className="text-xs text-[#8e8e98]">{g.burr}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleGrinderCamping(g.id)}
                  className={`px-2.5 py-1 text-[11px] rounded font-semibold cursor-pointer ${
                    g.isCamping ? 'bn-btn-accent' : 'bn-pill'
                  }`}
                >
                  ⛺ 캠핑 {g.isCamping ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="text-xs text-[#a0a0aa] tabular">
                드립 {g.dripRange[0]}~{g.dripRange[1]} {g.unit} · 에스프레소 {g.espRange[0]}~{g.espRange[1]} {g.unit}
              </div>
              {g.note && <div className="text-[11px] text-[#787882]">{g.note}</div>}

              <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setDefaultGrinder(g.id, 'drip')}
                  className="bn-btn-ghost px-2.5 py-1 text-[11px]"
                >
                  드립 기본 지정
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultGrinder(g.id, 'espresso')}
                  className="bn-btn-ghost px-2.5 py-1 text-[11px]"
                >
                  에스프레소 기본 지정
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MACHINES SUBTAB */}
      {state.gearSubTab === 'machines' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bn-grid-2">
          {state.machines.map((m) => (
            <div key={m.id} className="bn-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#8e8e98]">
                      {m.type === 'manual_press' ? '수동 포터블' : '반자동 머신'}
                    </span>
                    {m.isDefault && (
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-[2px]"
                        style={{ background: 'var(--bn-accent-soft)', color: 'var(--bn-accent)' }}
                      >
                        기본 머신
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14px] font-bold text-[#f5f5f3] mt-0.5">{m.name}</h3>
                  <div className="text-xs text-[#8e8e98]">{m.subtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMachineCamping(m.id)}
                  className={`px-2.5 py-1 text-[11px] rounded font-semibold cursor-pointer ${
                    m.isCamping ? 'bn-btn-accent' : 'bn-pill'
                  }`}
                >
                  ⛺ 캠핑 {m.isCamping ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="text-xs text-[#a0a0aa] tabular">
                {m.portafilterMm}mm · 권장 도징 {m.recommendedDoseG}g · {m.pressureBar} bar · 기본 {m.defaultTempC}°C
              </div>
              {m.warmupNote && <div className="text-[11px] text-[#787882]">{m.warmupNote}</div>}

              <div className="pt-2 border-t border-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setDefaultMachine(m.id)}
                  className="bn-btn-ghost px-2.5 py-1 text-[11px]"
                >
                  기본 에스프레소 머신으로 지정
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DRIPPERS & POUR TOOLS SUBTAB */}
      {state.gearSubTab === 'drippers' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#8e8e98]">드리퍼 (5종)</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bn-grid-2">
              {DRIPPERS.map((d) => {
                const isCamp = state.campingDrippers.includes(d.id);
                return (
                  <div key={d.id} className="bn-card p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#f5f5f3]">{d.name}</div>
                      <div className="text-xs text-[#8e8e98]">{d.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDripperCamping(d.id)}
                      className={`px-2.5 py-1 text-[11px] rounded font-semibold cursor-pointer shrink-0 ${
                        isCamp ? 'bn-btn-accent' : 'bn-pill'
                      }`}
                    >
                      ⛺ 캠핑 {isCamp ? 'ON' : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#8e8e98]">푸어 방식 · 주수 도구 (2종)</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bn-grid-2">
              {POUR_METHODS.map((p) => {
                const isCamp = state.campingPourMethods.includes(p.id);
                return (
                  <div key={p.id} className="bn-card p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#f5f5f3]">{p.name}</div>
                      <div className="text-xs text-[#8e8e98]">{p.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePourMethodCamping(p.id)}
                      className={`px-2.5 py-1 text-[11px] rounded font-semibold cursor-pointer shrink-0 ${
                        isCamp ? 'bn-btn-accent' : 'bn-pill'
                      }`}
                    >
                      ⛺ 캠핑 {isCamp ? 'ON' : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Offline PWA Data Backup / Restore */}
      <div className="bn-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#f5f5f3]">로컬 데이터 백업 · 복원 (JSON)</div>
          <div className="text-[11px] text-[#8e8e98] mt-0.5">
            서버 없이 기기에 저장된 원두·장비·레시피·추출 기록을 파일로 내보내거나 복원합니다.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={handleExport} className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold">
            ⬇ 백업 내보내기
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold"
          >
            ⬆ 백업 불러오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
};
