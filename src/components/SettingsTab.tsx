import React, { useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { ACCENT_PRESETS, CURATED_PALETTE_SWATCHES } from '../data/defaults';
import { computeCustomAccentTokens, normalizeHex } from '../utils/color';
import type { FontSizeMode } from '../types';

const FONT_SIZE_OPTIONS: Array<{ id: FontSizeMode; label: string; desc: string }> = [
  { id: 'normal', label: '기본 (큰 글씨)', desc: '가독성 최적화 기본 크기' },
  { id: 'large', label: '더 크게', desc: '한눈에 들어오는 큼직한 화면' },
  { id: 'xlarge', label: '최대 크기', desc: '추출 중 멀리서도 또렷하게' }
];

export const SettingsTab: React.FC = () => {
  const {
    state,
    setFontSize,
    setAccent,
    setCustomAccentHex,
    toggleSound,
    toggleCampingMode,
    resetSavedPrefs,
    setModal,
    exportStateJson,
    importStateJson,
    showToast
  } = useBrew();

  const [hexDraft, setHexDraft] = useState(state.customAccentHex);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewTokens = computeCustomAccentTokens(hexDraft);

  const handleHexChange = (val: string) => {
    setHexDraft(val);
    const valid = normalizeHex(val);
    if (valid) setCustomAccentHex(valid);
  };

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

  const savedDoseSummary = [
    state.prefs.dripDoseG != null ? `핸드드립 ${state.prefs.dripDoseG}g` : null,
    ...Object.entries(state.prefs.machineDoseMap).map(([id, g]) => {
      const m = state.machines.find((x) => x.id === id);
      return `${m?.name || id} ${g}g`;
    })
  ].filter(Boolean);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <div className="text-xs uppercase tracking-[0.14em] text-[#8e8e98] font-semibold">SETTINGS</div>
        <h1 className="text-xl font-bold text-[#f5f5f3] mt-1">앱 설정</h1>
        <p className="text-sm text-[#9a9aa6] mt-0.5">
          글자 크기, 강조색상, 캠핑 장비, 알림음, 데이터 백업을 한곳에서 관리합니다.
        </p>
      </div>

      {/* 1. Font Size */}
      <section className="bn-card p-5 space-y-3.5">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f3]">글자 크기</h2>
          <p className="text-sm text-[#8e8e98] mt-0.5">화면 전체 글씨와 버튼 크기를 즉시 조절합니다.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {FONT_SIZE_OPTIONS.map((opt) => {
            const active = state.fontSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFontSize(opt.id)}
                className={`p-3.5 text-left rounded transition cursor-pointer ${active ? 'bn-btn-accent' : 'bn-pill'}`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className={`text-xs mt-1 ${active ? 'opacity-85' : 'text-[#8e8e98]'}`}>{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Accent Color & Custom Palette */}
      <section className="bn-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f3]">강조색상 · 커스텀 팔레트</h2>
          <p className="text-sm text-[#8e8e98] mt-0.5">
            매트 블랙 화면의 포인트 컬러를 자유롭게 선택할 수 있습니다.
          </p>
        </div>

        {/* 6 Presets */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#8e8e98]">기본 프리셋 (6색)</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ACCENT_PRESETS.map((p) => {
              const active = state.accent === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setAccent(p.id);
                    setHexDraft(p.hex);
                  }}
                  className="bn-subcard px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer transition"
                  style={{
                    borderColor: active ? '#f5f5f3' : 'rgba(255,255,255,0.06)',
                    borderBottom: active ? `2px solid ${p.hex}` : undefined
                  }}
                >
                  <span className="w-5 h-5 rounded-[2px] shrink-0" style={{ background: p.hex }} />
                  <span className="text-sm font-medium text-[#f5f5f3] truncate">{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Color Picker + HEX */}
        <div className="bn-subcard p-4 space-y-3">
          <div className="text-xs font-semibold text-[#8e8e98]">커스텀 컬러 직접 선택</div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={previewTokens.hex}
              onChange={(e) => handleHexChange(e.target.value)}
              className="w-14 h-11 rounded cursor-pointer bg-transparent border-0"
              aria-label="커스텀 색상 선택"
            />
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => handleHexChange(e.target.value)}
              placeholder="#2563EB"
              className="bn-input w-32 px-3 py-2 text-sm font-mono uppercase"
            />
            <div
              className="px-4 py-2 rounded text-sm font-bold"
              style={{ background: previewTokens.hex, color: previewTokens.fg }}
            >
              적용 미리보기
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
            {CURATED_PALETTE_SWATCHES.map((sw) => {
              const active = state.accent === 'custom' && state.customAccentHex.toUpperCase() === sw.hex.toUpperCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => handleHexChange(sw.hex)}
                  className="bg-[#141417] border px-2.5 py-2 rounded flex items-center gap-2 text-left cursor-pointer"
                  style={{
                    borderColor: active ? '#f5f5f3' : 'rgba(255,255,255,0.06)'
                  }}
                >
                  <span className="w-4 h-4 rounded-[2px] shrink-0" style={{ background: sw.hex }} />
                  <span className="text-xs text-[#e4e4ec] truncate">{sw.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Brewing & Equipment Preferences */}
      <section className="bn-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[#f5f5f3]">추출 · 장비 환경 설정</h2>

        <div className="divide-y divide-white/[0.06]">
          {/* Camping Mode */}
          <div className="py-3 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3]">⛺ 캠핑 모드</div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                켜면 캠핑용으로 선택한 드리퍼·푸어 도구·그라인더·머신만 표시합니다.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModal({ type: 'campingGear' })}
                className="bn-btn-ghost px-3 py-2 text-xs font-semibold"
              >
                캠핑 장비 선택
              </button>
              <button
                type="button"
                onClick={toggleCampingMode}
                className={`px-4 py-2 text-xs font-bold rounded cursor-pointer ${
                  state.campingMode ? 'bn-btn-accent' : 'bn-pill'
                }`}
              >
                {state.campingMode ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Timer Sound */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3]">🔔 타이머 단계 알림음</div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                푸어 단계 전환 및 추출 완료 시 차임 소리로 알려줍니다.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              className={`px-4 py-2 text-xs font-bold rounded cursor-pointer ${
                state.soundOn ? 'bn-btn-accent' : 'bn-pill'
              }`}
            >
              {state.soundOn ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Espresso Reorder / Hide */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3]">↕ 에스프레소 레시피 순서 · 표시</div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                브루잉 화면에 노출할 에스프레소 메뉴와 순서를 편집합니다.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModal({ type: 'espressoManage' })}
              className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold shrink-0"
            >
              편집 열기
            </button>
          </div>

          {/* Saved Defaults Reset */}
          <div className="py-3 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3]">저장된 기본 도징 · 마지막 선택값</div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                {savedDoseSummary.length > 0
                  ? `현재 저장됨: ${savedDoseSummary.join(' · ')}`
                  : '도징양이나 수온을 변경하면 자동으로 기본값으로 기억합니다.'}
              </div>
            </div>
            <button
              type="button"
              onClick={resetSavedPrefs}
              className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold shrink-0"
            >
              기본값 초기화
            </button>
          </div>
        </div>
      </section>

      {/* 4. Data Backup & Restore */}
      <section className="bn-card p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f3]">데이터 백업 · 복원 (JSON)</h2>
          <p className="text-sm text-[#8e8e98] mt-0.5">
            기기에 저장된 원두·장비·레시피·추출 기록·설정을 JSON 파일로 저장하거나 복원합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleExport} className="bn-btn-accent px-4 py-2.5 text-sm">
            ⬇ 백업 파일 내보내기
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bn-btn-ghost px-4 py-2.5 text-sm font-semibold"
          >
            ⬆ 백업 파일 불러오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </section>
    </div>
  );
};
