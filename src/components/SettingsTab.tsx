import React, { useRef, useState } from 'react';
import { useBrew } from '../context/BrewContext';
import { ACCENT_PRESETS, CURATED_PALETTE_SWATCHES } from '../data/defaults';
import { computeCustomAccentTokens, normalizeHex } from '../utils/color';
import {
  FALLBACK_GEMINI_MODELS,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  saveGeminiApiKey,
  saveGeminiModel,
  testGeminiApiKey
} from '../utils/geminiVision';
import {
  getBaristaSkillConfig,
  resetBaristaSkillToDefault,
  saveBaristaSkillConfig
} from '../utils/baristaSkill';
import { IconArrowUpDown, IconBell, IconBook, IconDownload, IconSparkles, IconTent, IconUpload } from './Icons';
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
  const [apiKeyInput, setApiKeyInput] = useState(() => getSavedGeminiApiKey());
  const [savedKeyExists, setSavedKeyExists] = useState(() => Boolean(getSavedGeminiApiKey()));
  const [selectedModel, setSelectedModel] = useState(() => getSavedGeminiModel());
  const [availableModels, setAvailableModels] = useState<string[]>(FALLBACK_GEMINI_MODELS);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestMsg, setKeyTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialSkill = getBaristaSkillConfig();
  const [skillEnabled, setSkillEnabled] = useState(initialSkill.enabled);
  const [skillName, setSkillName] = useState(initialSkill.name);
  const [skillContent, setSkillContent] = useState(initialSkill.content);
  const [skillCustomized, setSkillCustomized] = useState(initialSkill.isCustomized);
  const [skillEditorOpen, setSkillEditorOpen] = useState(false);
  const skillFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleToggleSkillEnabled = () => {
    const next = !skillEnabled;
    setSkillEnabled(next);
    const saved = saveBaristaSkillConfig({ enabled: next, name: skillName, content: skillContent });
    setSkillCustomized(saved.isCustomized);
    showToast(next ? `AI 바리스타 스킬(${saved.name}) 적용 ON` : 'AI 바리스타 커스텀 스킬 적용 OFF');
  };

  const handleSaveSkill = () => {
    const saved = saveBaristaSkillConfig({ enabled: skillEnabled, name: skillName, content: skillContent });
    setSkillName(saved.name);
    setSkillContent(saved.content);
    setSkillCustomized(saved.isCustomized);
    showToast(`커스텀 AI 스킬(${saved.name})이 저장되었습니다`);
  };

  const handleResetSkill = () => {
    const def = resetBaristaSkillToDefault();
    setSkillEnabled(def.enabled);
    setSkillName(def.name);
    setSkillContent(def.content);
    setSkillCustomized(def.isCustomized);
    showToast('기본 스킬(home-cafe-barista) 원본으로 복원했습니다');
  };

  const handleImportSkillFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').trim();
      if (!text) {
        showToast('빈 파일입니다');
        return;
      }
      const matchName = text.match(/^name:\s*(.+)$/m);
      const nextName = matchName ? matchName[1].trim() : file.name.replace(/\.(md|txt)$/i, '') || skillName;
      const saved = saveBaristaSkillConfig({ enabled: true, name: nextName, content: text });
      setSkillEnabled(saved.enabled);
      setSkillName(saved.name);
      setSkillContent(saved.content);
      setSkillCustomized(saved.isCustomized);
      setSkillEditorOpen(true);
      showToast(`스킬 파일(${saved.name})을 불러와 저장했습니다`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveApiKey = () => {
    const clean = apiKeyInput.trim();
    saveGeminiApiKey(clean);
    saveGeminiModel(selectedModel);
    setSavedKeyExists(Boolean(clean));
    setKeyTestMsg(null);
    showToast(clean ? 'Gemini API 키와 모델을 저장했습니다' : '저장된 Gemini API 키를 삭제했습니다');
  };

  const handleModelChange = (nextModel: string) => {
    setSelectedModel(nextModel);
    saveGeminiModel(nextModel);
    showToast(nextModel === 'auto' ? 'Gemini 모델을 자동 선택으로 변경했습니다' : `Gemini 모델을 ${nextModel}로 변경했습니다`);
  };

  const handleTestApiKey = async () => {
    const clean = apiKeyInput.trim();
    if (!clean) {
      showToast('테스트할 Gemini API 키를 입력해 주세요');
      return;
    }
    setTestingKey(true);
    setKeyTestMsg(null);
    const res = await testGeminiApiKey(clean, selectedModel);
    setTestingKey(false);
    if (res.availableModels && res.availableModels.length > 0) {
      setAvailableModels(res.availableModels);
    }
    if (res.ok) {
      saveGeminiApiKey(clean);
      saveGeminiModel(selectedModel);
      setSavedKeyExists(true);
      const bypassNote =
        res.skippedBusy && res.skippedBusy.length > 0
          ? ` (혼잡 모델 ${res.skippedBusy[0]} 자동 우회)`
          : '';
      setKeyTestMsg({
        ok: true,
        text: `✓ 연결 성공 (${res.model})${bypassNote} · 지금 바로 원두 사진 분석을 사용하실 수 있습니다.`
      });
    } else {
      if (res.availableModels && res.availableModels.length > 0) {
        saveGeminiApiKey(clean);
        setSavedKeyExists(true);
      }
      setKeyTestMsg({ ok: false, text: `✕ ${res.error || '연결 실패: 키를 다시 확인해 주세요.'}` });
    }
  };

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
              className="px-4 py-2 rounded text-sm font-bold border"
              style={{
                borderColor: previewTokens.hex,
                background: previewTokens.soft,
                color: previewTokens.hex
              }}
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
                  className="border px-2.5 py-2 rounded flex items-center gap-2 text-left cursor-pointer"
                  style={{
                    background: 'var(--bn-surface)',
                    borderColor: active ? '#f5f5f3' : 'var(--bn-border)'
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
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconTent size={15} />
                <span>캠핑 모드</span>
              </div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                켜면 자연 녹색 계열 테마로 전환되며 캠핑용으로 지정한 장비만 표시합니다.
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
                className={`px-4 py-2 text-xs font-bold ${state.campingMode ? 'bn-btn-accent' : 'bn-pill'}`}
              >
                {state.campingMode ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Timer Sound */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconBell size={15} />
                <span>타이머 단계 알림음</span>
              </div>
              <div className="text-xs text-[#8e8e98] mt-0.5">
                푸어 단계 전환 및 추출 완료 시 차임 소리로 알려줍니다.
              </div>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              className={`px-4 py-2 text-xs font-bold ${state.soundOn ? 'bn-btn-accent' : 'bn-pill'}`}
            >
              {state.soundOn ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Espresso Reorder / Hide */}
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#f5f5f3] flex items-center gap-2">
                <IconArrowUpDown size={15} />
                <span>에스프레소 레시피 순서 · 표시</span>
              </div>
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

      {/* 4. Gemini Vision & Realtime Recipe AI Key */}
      <section className="bn-card p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <IconSparkles size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">Gemini AI 연동 (원두 사진 · 실시간 레시피)</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor: savedKeyExists ? 'rgba(99, 176, 125, 0.45)' : 'var(--bn-border)',
                  background: savedKeyExists ? 'var(--bn-sage-soft)' : 'transparent',
                  color: savedKeyExists ? 'var(--bn-sage)' : 'var(--bn-muted)'
                }}
              >
                {savedKeyExists ? '연결됨' : '미설정'}
              </span>
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              원두 봉투·쇼핑몰 캡처 자동 분석과 <strong>3단계 실시간 맞춤 레시피 생성</strong>에 사용됩니다. 키는 이 기기 브라우저에만 저장되며 JSON 백업에는 포함되지 않습니다.
            </p>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="bn-btn-ghost px-3 py-1.5 text-xs font-semibold no-underline shrink-0"
          >
            무료 API 키 발급 ↗
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <input
              type={showApiKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              autoComplete="off"
              className="bn-input w-full px-3 py-2.5 pr-12 text-sm font-mono"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#9a9aa6] hover:text-[#f5f5f3] px-1.5 py-1 cursor-pointer"
            >
              {showApiKey ? '숨김' : '보기'}
            </button>
          </div>
          <button
            type="button"
            disabled={testingKey}
            onClick={handleTestApiKey}
            className="bn-btn-accent px-4 py-2.5 text-sm shrink-0"
          >
            {testingKey ? '확인 중...' : '연결 테스트 · 저장'}
          </button>
          <button type="button" onClick={handleSaveApiKey} className="bn-btn-ghost px-3.5 py-2.5 text-sm shrink-0">
            저장
          </button>
          {savedKeyExists && (
            <button
              type="button"
              onClick={() => {
                setApiKeyInput('');
                saveGeminiApiKey('');
                setSavedKeyExists(false);
                setKeyTestMsg(null);
                showToast('저장된 Gemini API 키를 삭제했습니다');
              }}
              className="bn-btn-ghost px-3 py-2.5 text-xs text-[#e03e36] shrink-0"
            >
              삭제
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-[#9a9aa6] shrink-0">사용 모델</label>
          <select
            value={selectedModel}
            onChange={(e) => handleModelChange(e.target.value)}
            className="bn-input px-3 py-2 text-sm flex-1 min-w-[200px]"
          >
            <option value="auto">자동 선택 (내 API 키의 최신 Flash 모델)</option>
            {availableModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {keyTestMsg && (
          <div
            className="text-xs font-medium"
            style={{ color: keyTestMsg.ok ? 'var(--bn-sage)' : 'var(--bn-warn)' }}
          >
            {keyTestMsg.text}
          </div>
        )}
      </section>

      {/* 4-B. Custom AI Barista Skill (System Instruction) */}
      <section className="bn-card p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <IconBook size={16} />
              <h2 className="text-base font-bold text-[#f5f5f3]">AI 바리스타 커스텀 스킬 (지침)</h2>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-[2px] border"
                style={{
                  borderColor: skillEnabled ? 'var(--bn-accent-border)' : 'var(--bn-border)',
                  background: skillEnabled ? 'var(--bn-accent-soft)' : 'transparent',
                  color: skillEnabled ? 'var(--bn-accent)' : 'var(--bn-muted)'
                }}
              >
                {skillEnabled ? `${skillName} 적용 중` : '비활성'}
              </span>
              {skillCustomized && (
                <span
                  className="text-[11px] px-2 py-0.5 rounded-[2px] border text-[#b4b4be]"
                  style={{ borderColor: 'var(--bn-border)' }}
                >
                  사용자 수정됨
                </span>
              )}
            </div>
            <p className="text-sm text-[#8e8e98] mt-1 leading-relaxed">
              <strong>home-cafe-barista</strong> 스킬(장비·그라인더 캘리브레이션, 바디·단맛 취향, 원두 케미스트리 매트릭스, 추출 후기)이 기본 내장되어 있으며, 3단계 AI 실시간 레시피 생성 시 System Instruction으로 자동 반영됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSkillEnabled}
            className={`px-4 py-2 text-xs font-bold shrink-0 ${skillEnabled ? 'bn-btn-accent' : 'bn-pill'}`}
          >
            {skillEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSkillEditorOpen((v) => !v)}
            className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold"
          >
            {skillEditorOpen ? '▲ 스킬 지침 편집기 접기' : '▼ 스킬 지침 보기 · 직접 수정'}
          </button>
          <button
            type="button"
            onClick={() => skillFileInputRef.current?.click()}
            className="bn-btn-ghost px-3.5 py-2 text-xs font-semibold"
          >
            <IconUpload size={13} />
            <span>SKILL.md / .txt 불러오기</span>
          </button>
          <button
            type="button"
            onClick={handleResetSkill}
            className="bn-btn-ghost px-3 py-2 text-xs"
          >
            기본 스킬 복원
          </button>
          <input
            ref={skillFileInputRef}
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            onChange={handleImportSkillFile}
            className="hidden"
          />
          <span className="text-xs text-[#8e8e98] tabular ml-auto">
            {skillContent.length.toLocaleString()}자
          </span>
        </div>

        {skillEditorOpen && (
          <div className="bn-subcard p-3.5 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-xs font-semibold text-[#9a9aa6] shrink-0">스킬 이름</label>
              <input
                type="text"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="home-cafe-barista"
                className="bn-input flex-1 min-w-[180px] px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveSkill}
                className="bn-btn-accent px-4 py-1.5 text-xs font-bold shrink-0"
              >
                스킬 저장
              </button>
            </div>
            <textarea
              rows={14}
              value={skillContent}
              onChange={(e) => setSkillContent(e.target.value)}
              placeholder="SKILL.md 또는 나만의 Gemini 바리스타 지침을 붙여넣으세요..."
              className="bn-input w-full px-3 py-2.5 text-xs font-mono leading-relaxed resize-y"
            />
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[#8e8e98]">
              <span>※ 하단 Dialed-In Tasting Notes에 새 원두 후기를 직접 추가해 저장하면 다음 레시피에 즉시 반영됩니다.</span>
              <button
                type="button"
                onClick={handleSaveSkill}
                className="bn-btn-accent px-4 py-2 text-xs font-bold shrink-0"
              >
                변경사항 저장
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Data Backup & Restore */}
      <section className="bn-card p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#f5f5f3]">데이터 백업 · 복원 (JSON)</h2>
          <p className="text-sm text-[#8e8e98] mt-0.5">
            기기에 저장된 원두·장비·레시피·추출 기록·설정을 JSON 파일로 저장하거나 복원합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleExport} className="bn-btn-accent px-4 py-2.5 text-sm">
            <IconDownload size={15} />
            <span>백업 파일 내보내기</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bn-btn-ghost px-4 py-2.5 text-sm font-semibold"
          >
            <IconUpload size={15} />
            <span>백업 파일 불러오기</span>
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
