import React, { useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { DRIP_TIERS, ESP_TIERS } from '../data/equipment';
import {
  beanFreshness,
  computeDripSchedule,
  fmtNum,
  fmtTime,
  formatGrinderVal,
  getRecipeGrindSpec
} from '../utils/brewCalc';
import { TimerPanel } from './TimerPanel';

const DRIP_TIER_LABELS: Record<string, string> = {
  official: '공식',
  beginner: '초보자',
  championship: '챔피언십'
};

const ESP_TIER_LABELS: Record<string, string> = {
  classic: '기본 샷',
  specialty: '스페셜티',
  drink: '베이스 음료'
};

export const BrewTab: React.FC = () => {
  const {
    state,
    setModal,
    activeBean,
    activeGrinder,
    activeMachine,
    activeRecipe,
    activeDrippers,
    activePourMethods,
    activeGrinders,
    activeMachines,
    filteredSessionRecipes,
    toggleCampingMode,
    selectBean,
    applyBeanDialInById,
    revertToRecipeDefaults,
    selectMode,
    selectDripper,
    selectPourMethod,
    selectDripTier,
    selectEspTier,
    selectMachine,
    setPopPressMedia,
    selectGrinder,
    setGrinderRpm,
    adjustGrinderVal,
    applyRecommendedGrind,
    selectRecipe,
    adjustDose,
    adjustRatio,
    adjustTemp,
    toggleIced,
    toggleEyCalc,
    setTdsPercent
  } = useBrew();

  const [showAllBeans, setShowAllBeans] = useState(false);

  const s = state.session;
  const isDrip = s.mode === 'drip';
  const visibleBeans = showAllBeans ? state.beans : state.beans.slice(0, 4);

  const grindSpec = getRecipeGrindSpec(activeGrinder, activeRecipe, isDrip ? null : activeMachine);
  const fullRange = isDrip ? activeGrinder.dripRange : activeGrinder.espRange;
  const spanMin = Math.min(fullRange[0], grindSpec.min);
  const spanMax = Math.max(fullRange[1], grindSpec.max);
  const pad = Math.max((spanMax - spanMin) * 0.2, activeGrinder.stepSize * 2);
  const scaleMin = Math.max(0, spanMin - pad);
  const scaleMax = spanMax + pad;
  const toPct = (v: number) => Math.max(0, Math.min(100, ((v - scaleMin) / Math.max(0.01, scaleMax - scaleMin)) * 100));
  const zoneLeftPct = toPct(grindSpec.min);
  const zoneWidthPct = Math.max(4, toPct(grindSpec.max) - zoneLeftPct);
  const startPct = toPct(grindSpec.start);
  const curPct = toPct(s.grinderValue);
  const inZone = s.grinderValue >= grindSpec.min && s.grinderValue <= grindSpec.max;

  const totalWaterMl = Math.round(s.doseG * s.ratio);
  const targetYieldG = +(s.doseG * s.ratio).toFixed(1);
  const dripSched = isDrip ? computeDripSchedule(activeRecipe, totalWaterMl, s.isIced) : null;

  const hasSavedDose = isDrip
    ? state.prefs.dripDoseG != null
    : state.prefs.machineDoseMap[activeMachine.id] != null;

  const tdsNum = parseFloat(s.tdsPercent);
  const eyPercent =
    !Number.isNaN(tdsNum) && tdsNum > 0 && s.doseG > 0
      ? ((isDrip ? totalWaterMl * 0.88 : s.actualYieldG) * tdsNum) / s.doseG
      : null;

  const bypassMl = !isDrip ? activeRecipe.bypassWaterMl || 0 : 0;

  return (
    <div className="bn-split-grid">
      {/* LEFT COLUMN: 3-Step Configuration */}
      <div className="bn-left-col space-y-4">
        {/* STEP 01: Bean Selection */}
        <section className="bn-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] tabular"
                style={{ background: 'var(--bn-accent)', color: 'var(--bn-accent-fg)' }}
              >
                01
              </span>
              <h2 className="text-[14px] font-bold text-[#f5f5f3]">원두 선택</h2>
              <span className="text-[11px] text-[#8e8e98] tabular">{state.beans.length}종</span>
            </div>
            <button
              type="button"
              onClick={() => setModal({ type: 'addBean' })}
              className="bn-btn-ghost px-2.5 py-1 text-[11px] font-semibold"
            >
              + 원두 추가 (URL)
            </button>
          </div>

          {state.beans.length === 0 ? (
            <div className="bn-subcard p-4 text-center text-xs text-[#8e8e98]">
              등록된 원두가 없습니다. 우측 상단 <strong>+ 원두 추가</strong>로 등록해보세요.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleBeans.map((bean) => {
                  const selected = activeBean?.id === bean.id;
                  const fresh = beanFreshness(bean);
                  const remainPct = Math.max(0, Math.min(100, Math.round((bean.remainingGrams / Math.max(1, bean.totalGrams)) * 100)));
                  return (
                    <button
                      key={bean.id}
                      type="button"
                      onClick={() => selectBean(bean.id)}
                      className="text-left p-3 rounded transition cursor-pointer relative"
                      style={{
                        background: selected ? '#1b1b22' : '#0f0f12',
                        border: '1px solid rgba(255,255,255,0.05)',
                        borderBottom: selected ? '2px solid var(--bn-accent)' : '1px solid rgba(255,255,255,0.05)'
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1">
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
                        <span className="text-[11px] tabular text-[#8e8e98]">
                          {bean.remainingGrams}g / {bean.totalGrams}g
                        </span>
                      </div>
                      <div className="text-[13px] font-bold text-[#f5f5f3] truncate">{bean.name}</div>
                      <div className="text-[11px] text-[#8e8e98] truncate mt-0.5">
                        {bean.roastery || '로스터리 미입력'} · {bean.roastLevel} · {bean.process}
                      </div>
                      <div className="w-full h-1 bg-white/[0.06] rounded-[1px] mt-2 overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${remainPct}%`,
                            background: selected ? 'var(--bn-accent)' : 'rgba(255,255,255,0.22)'
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {state.beans.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllBeans((v) => !v)}
                  className="w-full bn-btn-ghost py-1.5 text-[11px] text-[#a0a0aa]"
                >
                  {showAllBeans ? '원두 목록 접기 ▲' : `나머지 ${state.beans.length - 4}종 더 보기 ▼`}
                </button>
              )}

              {/* Pure Taste Info Row (No duplicate bean name/roastery/origin/process) */}
              {activeBean && (
                <div className="bn-subcard px-3 py-2 flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--bn-accent)' }}>
                    맛
                  </span>
                  {activeBean.flavorNotes && activeBean.flavorNotes.length > 0 ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {activeBean.flavorNotes.map((note, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 text-[11px] rounded-[2px] bg-white/[0.06] text-[#e8e8ee]"
                        >
                          #{note}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#6e6e78]">등록된 컵노트가 없습니다</span>
                  )}
                </div>
              )}

              {/* Previous Feedback Auto-Applied Banner */}
              {activeBean && s.appliedDialIn && s.appliedDialIn.beanId === activeBean.id && (
                <div
                  className="px-3 py-2.5 rounded flex items-start justify-between gap-2"
                  style={{
                    background: 'var(--bn-accent-soft)',
                    borderLeft: '2px solid var(--bn-accent)'
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11px] font-bold text-[#f5f5f3]">
                      ✓ {s.appliedDialIn.feedbackLabel}
                    </div>
                    <div className="text-[11px] text-[#d0d0d8]">
                      {s.appliedDialIn.changes.join(' · ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={revertToRecipeDefaults}
                    className="bn-btn-ghost px-2 py-1 text-[10px] shrink-0"
                  >
                    기본값 복원
                  </button>
                </div>
              )}

              {/* Saved dial-in available but not currently applied */}
              {activeBean &&
                activeBean.nextDialIn &&
                (!s.appliedDialIn || s.appliedDialIn.beanId !== activeBean.id) && (
                  <div className="bn-subcard px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#a0a0aa] truncate">
                      저장된 추천 세팅: {activeBean.nextDialInNote || activeBean.nextDialIn.feedbackLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => applyBeanDialInById(activeBean.id)}
                      className="bn-btn-accent px-2.5 py-1 text-[10px] shrink-0"
                    >
                      세팅 적용
                    </button>
                  </div>
                )}
            </>
          )}
        </section>

        {/* STEP 02: Mode & Equipment */}
        <section className="bn-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] tabular"
                style={{ background: 'var(--bn-accent)', color: 'var(--bn-accent-fg)' }}
              >
                02
              </span>
              <h2 className="text-[14px] font-bold text-[#f5f5f3]">추출 모드 &amp; 장비</h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleCampingMode}
                className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer transition ${
                  state.campingMode ? 'bn-btn-accent' : 'bn-pill'
                }`}
              >
                ⛺ {state.campingMode ? '캠핑 모드 ON' : '캠핑 모드'}
              </button>
              {state.campingMode && (
                <button
                  type="button"
                  onClick={() => setModal({ type: 'campingGear' })}
                  className="bn-btn-ghost px-2 py-1 text-[11px]"
                >
                  장비 선택
                </button>
              )}
            </div>
          </div>

          {state.campingMode && (
            <div
              className="px-3 py-2 rounded text-[11px] flex items-center justify-between gap-2"
              style={{ background: 'var(--bn-accent-soft)', borderLeft: '2px solid var(--bn-accent)' }}
            >
              <span className="text-[#e8e8ee]">
                ⛺ 캠핑 모드 활성 · 캠핑용으로 지정된 장비만 표시됩니다
              </span>
              <button
                type="button"
                onClick={() => setModal({ type: 'campingGear' })}
                className="underline font-semibold text-[#f5f5f3] shrink-0 cursor-pointer"
              >
                편집
              </button>
            </div>
          )}

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => selectMode('drip')}
              className={`py-2.5 text-xs font-bold rounded transition cursor-pointer ${
                isDrip ? 'bn-btn-accent' : 'bn-pill'
              }`}
            >
              핸드드립 (Pour Over)
            </button>
            <button
              type="button"
              onClick={() => selectMode('espresso')}
              className={`py-2.5 text-xs font-bold rounded transition cursor-pointer ${
                !isDrip ? 'bn-btn-accent' : 'bn-pill'
              }`}
            >
              에스프레소 (Espresso)
            </button>
          </div>

          {/* Dripper + Pour Method OR Espresso Machine */}
          {isDrip ? (
            <div className="space-y-3">
              {/* Drippers */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#8e8e98] font-medium">드리퍼</div>
                {activeDrippers.length === 0 ? (
                  <div className="bn-subcard p-3 text-xs text-[#8e8e98] flex items-center justify-between">
                    <span>선택된 캠핑 드리퍼가 없습니다.</span>
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'campingGear' })}
                      className="bn-btn-accent px-2.5 py-1 text-[11px]"
                    >
                      캠핑 장비 설정
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {activeDrippers.map((d) => {
                      const active = s.dripperId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => selectDripper(d.id)}
                          className={`bn-pill px-2.5 py-1.5 text-xs ${active ? 'active' : ''}`}
                        >
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pour Method (Water delivery tool) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#8e8e98] font-medium">푸어 방식 (주수 도구)</span>
                  {s.pourMethod === 'simpledrip' && (
                    <span className="text-[10px]" style={{ color: 'var(--bn-accent)' }}>
                      13홀 샤워 어시스트 · 여과 드리퍼 공용
                    </span>
                  )}
                </div>
                {activePourMethods.length === 0 ? (
                  <div className="bn-subcard p-2.5 text-xs text-[#8e8e98]">
                    캠핑용 푸어 방식이 선택되지 않았습니다.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {activePourMethods.map((pm) => {
                      const active = (s.pourMethod || 'kettle') === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => selectPourMethod(pm.id)}
                          className={`bn-pill px-3 py-2 text-left ${active ? 'active' : ''}`}
                        >
                          <div className="text-xs font-semibold">{pm.name}</div>
                          <div className={`text-[10px] mt-0.5 ${active ? 'opacity-85' : 'text-[#6e6e78]'}`}>
                            {pm.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#8e8e98] font-medium">에스프레소 머신</span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'addMachine' })}
                  className="text-[11px] text-[#8e8e98] hover:text-[#f5f5f3] cursor-pointer"
                >
                  + 머신 추가
                </button>
              </div>
              {activeMachines.length === 0 ? (
                <div className="bn-subcard p-3 text-xs text-[#8e8e98] flex items-center justify-between">
                  <span>선택된 캠핑 머신이 없습니다.</span>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'campingGear' })}
                    className="bn-btn-accent px-2.5 py-1 text-[11px]"
                  >
                    캠핑 장비 설정
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {activeMachines.map((m) => {
                    const active = activeMachine.id === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => selectMachine(m.id)}
                        className="text-left p-2.5 rounded transition cursor-pointer"
                        style={{
                          background: active ? '#1b1b22' : '#0f0f12',
                          border: '1px solid rgba(255,255,255,0.05)',
                          borderBottom: active ? '2px solid var(--bn-accent)' : '1px solid rgba(255,255,255,0.05)'
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#f5f5f3] truncate">{m.name}</span>
                          <span className="text-[10px] tabular text-[#8e8e98] shrink-0">
                            {m.portafilterMm}mm · {m.pressureBar}bar
                          </span>
                        </div>
                        <div className="text-[10px] text-[#8e8e98] truncate mt-0.5">{m.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Pop & Press Media selector */}
              {activeMachine.mediaModes && activeMachine.mediaModes.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-[#8e8e98] mr-1">추출 방식:</span>
                  {activeMachine.mediaModes.map((mm) => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => setPopPressMedia(mm)}
                      className={`bn-pill px-2.5 py-1 text-[11px] ${s.popPressMedia === mm ? 'active' : ''}`}
                    >
                      {mm}
                    </button>
                  ))}
                </div>
              )}

              {activeMachine.warmupNote && (
                <div className="text-[11px] text-[#8e8e98] bg-[#0f0f12] px-2.5 py-1.5 rounded">
                  💡 {activeMachine.warmupNote}
                </div>
              )}
            </div>
          )}

          {/* Grinder Selection + Proposal B Precision Ruler Gauge */}
          <div className="pt-2.5 border-t border-white/[0.05] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#8e8e98] font-medium">그라인더 &amp; 정밀 분쇄도</span>
              <button
                type="button"
                onClick={() => setModal({ type: 'addGrinder' })}
                className="text-[11px] text-[#8e8e98] hover:text-[#f5f5f3] cursor-pointer"
              >
                + 그라인더 추가
              </button>
            </div>

            {activeGrinders.length === 0 ? (
              <div className="bn-subcard p-3 text-xs text-[#8e8e98] flex items-center justify-between">
                <span>선택된 캠핑 그라인더가 없습니다.</span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'campingGear' })}
                  className="bn-btn-accent px-2.5 py-1 text-[11px]"
                >
                  캠핑 장비 설정
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {activeGrinders.map((g) => {
                  const active = activeGrinder.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGrinder(g.id)}
                      className={`bn-pill px-2.5 py-1.5 text-xs ${active ? 'active' : ''}`}
                    >
                      {g.type === 'manual' ? '✋ ' : '⚡ '}
                      {g.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Proposal B Precision Ruler Scale Box */}
            <div className="bn-subcard p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-[#f5f5f3]">{grindSpec.label}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] text-[#a0a0aa] tabular">
                      {grindSpec.micron}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8e8e98] mt-0.5 tabular">
                    세부 권장 {formatGrinderVal(activeGrinder, grindSpec.min)} ~{' '}
                    {formatGrinderVal(activeGrinder, grindSpec.max)} · 시작점{' '}
                    <strong className="text-[#f5f5f3]">{formatGrinderVal(activeGrinder, grindSpec.start)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyRecommendedGrind}
                  className="bn-btn-ghost px-2 py-1 text-[10px] font-semibold shrink-0"
                >
                  시작값 맞추기
                </button>
              </div>

              {/* Precision Ruler Gauge */}
              <div className="space-y-1">
                <div className="relative h-6 bg-[#141417] border border-white/[0.06] rounded-[2px] overflow-hidden bn-scale-ticks">
                  {/* Recommended Zone Highlight */}
                  <div
                    className="absolute top-0 bottom-0"
                    style={{
                      left: `${zoneLeftPct}%`,
                      width: `${zoneWidthPct}%`,
                      background: 'var(--bn-accent-soft)',
                      borderLeft: '1px solid var(--bn-accent-border)',
                      borderRight: '1px solid var(--bn-accent-border)'
                    }}
                  />
                  {/* Recommended Start Marker */}
                  <div
                    className="absolute top-0 bottom-0 w-[1.5px] bg-white/45"
                    style={{ left: `${startPct}%` }}
                    title={`권장 시작값 ${formatGrinderVal(activeGrinder, grindSpec.start)}`}
                  />
                  {/* Current Grind Value Needle */}
                  <div
                    className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 transition-all"
                    style={{
                      left: `${curPct}%`,
                      background: inZone ? 'var(--bn-accent)' : 'var(--bn-warn)'
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#6e6e78] tabular">
                  <span>곱게 ({formatGrinderVal(activeGrinder, scaleMin)})</span>
                  <span style={{ color: inZone ? 'var(--bn-sage)' : 'var(--bn-warn)' }}>
                    {inZone ? '● 권장 구간 내' : '▲ 권장 구간 이탈'}
                  </span>
                  <span>굵게 ({formatGrinderVal(activeGrinder, scaleMax)})</span>
                </div>
              </div>

              {/* Grinder Dial Controls */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-[#8e8e98] truncate">{activeGrinder.burr}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustGrinderVal(-1)}
                    className="bn-btn-ghost w-8 h-8 text-sm font-bold"
                    title="곱게"
                  >
                    -
                  </button>
                  <div className="min-w-[84px] text-center font-bold text-sm tabular text-[#f5f5f3]">
                    {formatGrinderVal(activeGrinder, s.grinderValue)}
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustGrinderVal(1)}
                    className="bn-btn-ghost w-8 h-8 text-sm font-bold"
                    title="굵게"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Timemore 064S Variable RPM */}
              {activeGrinder.rpm != null && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.05]">
                  <span className="text-[11px] text-[#8e8e98]">가변 RPM</span>
                  <div className="flex items-center gap-1">
                    {[800, 900, 1100, 1400].map((rpm) => (
                      <button
                        key={rpm}
                        type="button"
                        onClick={() => setGrinderRpm(rpm)}
                        className={`bn-pill px-2 py-0.5 text-[10px] tabular ${s.grinderRpm === rpm ? 'active' : ''}`}
                      >
                        {rpm}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {grindSpec.basketTip && (
                <div className="text-[11px] text-[#d97b48] bg-[#d97b48]/10 px-2.5 py-1.5 rounded">
                  ⚙ {grindSpec.basketTip}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* STEP 03: Recipe & Live Ratio Calculator */}
        <section className="bn-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] tabular"
                style={{ background: 'var(--bn-accent)', color: 'var(--bn-accent-fg)' }}
              >
                03
              </span>
              <h2 className="text-[14px] font-bold text-[#f5f5f3]">맞춤 레시피 &amp; 비율 계산기</h2>
            </div>

            <div className="flex items-center gap-1.5">
              {!isDrip && (
                <button
                  type="button"
                  onClick={() => setModal({ type: 'espressoManage' })}
                  className="bn-btn-ghost px-2.5 py-1 text-[11px] font-semibold"
                >
                  ↕ 순서 · 표시
                </button>
              )}
              <button
                type="button"
                onClick={() => setModal({ type: 'addRecipe' })}
                className="bn-btn-ghost px-2 py-1 text-[11px]"
              >
                + 추가
              </button>
            </div>
          </div>

          {/* Tier / Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {isDrip
              ? DRIP_TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectDripTier(t.id)}
                    className={`bn-pill px-2.5 py-1 text-[11px] shrink-0 ${s.dripTier === t.id ? 'active' : ''}`}
                  >
                    {t.name}
                  </button>
                ))
              : ESP_TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectEspTier(t.id)}
                    className={`bn-pill px-2.5 py-1 text-[11px] shrink-0 ${s.espTier === t.id ? 'active' : ''}`}
                  >
                    {t.name}
                  </button>
                ))}
          </div>

          {/* Recipe Cards */}
          {filteredSessionRecipes.length === 0 ? (
            <div className="bn-subcard p-4 text-center text-xs text-[#8e8e98] space-y-2">
              <div>현재 필터 조건에 표시할 레시피가 없습니다.</div>
              {!isDrip && (
                <button
                  type="button"
                  onClick={() => setModal({ type: 'espressoManage' })}
                  className="bn-btn-accent px-3 py-1.5 text-xs"
                >
                  에스프레소 순서·표시 설정 열기
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredSessionRecipes.map((rec) => {
                const active = activeRecipe.id === rec.id;
                const badgeText = isDrip
                  ? DRIP_TIER_LABELS[rec.dripTier || 'official'] || '레시피'
                  : ESP_TIER_LABELS[rec.espTier || 'classic'] || '샷';
                const recTime = isDrip
                  ? fmtTime((rec.steps || []).reduce((acc, st) => acc + st.durationSec, 0))
                  : `${rec.targetMinSec || 25}~${rec.targetMaxSec || 32}s`;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => selectRecipe(rec.id)}
                    className="text-left p-3 rounded transition cursor-pointer"
                    style={{
                      background: active ? '#1b1b22' : '#0f0f12',
                      border: '1px solid rgba(255,255,255,0.05)',
                      borderBottom: active ? '2px solid var(--bn-accent)' : '1px solid rgba(255,255,255,0.05)'
                    }}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px]"
                        style={{
                          background: active ? 'var(--bn-accent-soft)' : 'rgba(255,255,255,0.06)',
                          color: active ? 'var(--bn-accent)' : '#94949e'
                        }}
                      >
                        {badgeText}
                      </span>
                      <span className="text-[10px] text-[#8e8e98] tabular">
                        1:{rec.ratio} · {rec.tempC}°C · {recTime}
                      </span>
                    </div>
                    <div className="text-[13px] font-bold text-[#f5f5f3] truncate">{rec.title}</div>
                    <div className="text-[11px] text-[#8e8e98] line-clamp-1 mt-0.5">{rec.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Recipe Detail & Live Ratio Calculator */}
          <div className="bn-subcard p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f5f5f3]">{activeRecipe.title}</div>
                <div className="text-[11px] text-[#8e8e98] mt-0.5 leading-relaxed">{activeRecipe.desc}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setModal({ type: 'pourGuide', recipeId: activeRecipe.id })}
                  className="bn-btn-ghost px-2 py-1 text-[11px] font-semibold"
                >
                  📐 도해
                </button>
                {activeRecipe.guideUrl && (
                  <a
                    href={activeRecipe.guideUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bn-btn-ghost px-2 py-1 text-[11px] no-underline"
                    title={activeRecipe.guideLabel || '외부 설명 보기'}
                  >
                    ↗ 설명
                  </a>
                )}
              </div>
            </div>

            {/* HOT / ICE toggle for Drip */}
            {isDrip && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#8e8e98]">추출 스타일</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleIced(false)}
                    className={`bn-pill px-2.5 py-1 text-[11px] ${!s.isIced ? 'active' : ''}`}
                  >
                    🔥 HOT
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleIced(true)}
                    className={`bn-pill px-2.5 py-1 text-[11px] ${s.isIced ? 'active' : ''}`}
                  >
                    🧊 ICE 급랭
                  </button>
                </div>
              </div>
            )}

            {/* 3 Steppers: Dose (auto-saved Default) / Ratio / Temp */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#141417] p-2 rounded border border-white/[0.05] text-center space-y-1">
                <div className="text-[10px] text-[#8e8e98]">
                  원두 도징{hasSavedDose ? ' · 기본' : ''}
                </div>
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => adjustDose(-1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    -
                  </button>
                  <span className="text-sm font-bold tabular text-[#f5f5f3]">{s.doseG}g</span>
                  <button type="button" onClick={() => adjustDose(1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    +
                  </button>
                </div>
              </div>

              <div className="bg-[#141417] p-2 rounded border border-white/[0.05] text-center space-y-1">
                <div className="text-[10px] text-[#8e8e98]">추출 비율</div>
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => adjustRatio(-1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    -
                  </button>
                  <span className="text-sm font-bold tabular text-[#f5f5f3]">1:{fmtNum(s.ratio, 1)}</span>
                  <button type="button" onClick={() => adjustRatio(1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    +
                  </button>
                </div>
              </div>

              <div className="bg-[#141417] p-2 rounded border border-white/[0.05] text-center space-y-1">
                <div className="text-[10px] text-[#8e8e98]">추출 수온</div>
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => adjustTemp(-1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    -
                  </button>
                  <span className="text-sm font-bold tabular text-[#f5f5f3]">{s.tempC}°C</span>
                  <button type="button" onClick={() => adjustTemp(1)} className="bn-btn-ghost w-6 h-6 text-xs">
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Water / Yield / Appropriate Bypass Display (No unnecessary slider) */}
            <div className="bg-[#141417] px-3 py-2.5 rounded border border-white/[0.05] space-y-1.5 text-xs">
              {isDrip ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8e8e98]">총 목표 물량</span>
                    <span className="font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                      {totalWaterMl}ml
                    </span>
                  </div>
                  {s.isIced && dripSched && (
                    <div className="flex items-center justify-between text-[11px] text-[#a0a0aa]">
                      <span>급랭 분할 (60% / 40%)</span>
                      <span className="tabular font-semibold text-[#f5f5f3]">
                        뜨거운 물 {dripSched.hotWater}ml + 얼음 {dripSched.iceGrams}g
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8e8e98]">목표 샷 추출량</span>
                    <span className="font-bold tabular" style={{ color: 'var(--bn-accent)' }}>
                      {fmtNum(targetYieldG, 1)}g
                    </span>
                  </div>
                  {bypassMl > 0 && (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/[0.05]">
                      <span className="text-[#8e8e98]">
                        {activeRecipe.waterOrder === 'milk_after' ? '권장 스팀 밀크' : '적정 가수량'}
                      </span>
                      <span className="font-semibold tabular text-[#f5f5f3]">
                        {bypassMl}ml ·{' '}
                        <span className="text-[#9a9aa6] font-normal">
                          {activeRecipe.waterOrder === 'water_first'
                            ? '온수 먼저 → 위에 샷 추출'
                            : activeRecipe.waterOrder === 'shot_first'
                              ? '샷 먼저 → 온수/냉수 추가'
                              : '샷 추출 후 스팀 밀크 푸어'}
                        </span>
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Optional EY% Extraction Yield Calculator */}
            <div className="pt-1">
              <button
                type="button"
                onClick={toggleEyCalc}
                className="text-[11px] text-[#8e8e98] hover:text-[#f5f5f3] cursor-pointer"
              >
                {s.showEyCalc ? '▼ EY% 수율 계산기 접기' : '▶ EY% 추출 수율 계산기 (TDS 입력)'}
              </button>
              {s.showEyCalc && (
                <div className="mt-2 flex items-center justify-between gap-2 bg-[#141417] px-3 py-2 rounded border border-white/[0.05]">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#8e8e98]">TDS (%)</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder={isDrip ? '1.35' : '9.50'}
                      value={s.tdsPercent}
                      onChange={(e) => setTdsPercent(e.target.value)}
                      className="bn-input w-20 px-2 py-1 text-xs tabular"
                    />
                  </div>
                  <div className="text-xs tabular">
                    <span className="text-[#8e8e98] mr-1.5">추정 EY</span>
                    <span className="font-bold" style={{ color: 'var(--bn-accent)' }}>
                      {eyPercent != null ? `${eyPercent.toFixed(1)}%` : '--'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: Timer + Tasting */}
      <div className="bn-right-col">
        <TimerPanel />
      </div>
    </div>
  );
};
