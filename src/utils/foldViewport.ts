import { useEffect, useState } from 'react';
import type { SimMode } from '../types';

/**
 * 갤럭시 Z 폴드 시리즈(Fold 3~8) 실기기 CSS 뷰포트 기준점:
 * - 접힘(커버 디스플레이): 약 344px ~ 430px
 * - 펼침(메인 내부 디스플레이): One UI 화면 확대 설정에 따라 약 580px ~ 884px
 * 따라서 560px 이상이면 실기기 펼침 레이아웃(2단계 동시 표시)으로 전환합니다.
 */
export const FOLD_UNFOLDED_MIN_PX = 560;

/**
 * 데스크톱 전용 폴드 시뮬레이터 바 노출 기준 (PC 넓은 모니터에서만 시뮬레이터 프레임 적용)
 */
export const DESKTOP_SIM_MIN_PX = 1060;

export function detectHandheldDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;

  // 모바일 브라우저에서 '데스크톱 사이트' 옵션을 켠 경우에도 터치 폴더블/모바일 실기기임을 판별
  const hasCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const minScreenSide = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  if (hasCoarsePointer && (navigator.maxTouchPoints || 0) > 1 && minScreenSide < 980) {
    return true;
  }
  return false;
}

function readLiveViewportWidth(): number {
  if (typeof window === 'undefined') return 1200;
  return Math.round(document.documentElement?.clientWidth || window.innerWidth || 396);
}

export interface FoldViewportState {
  viewportWidth: number;
  isHandheld: boolean;
  /** PC 데스크톱 프리뷰 바가 활성화된 환경인지 여부 (실기기에서는 항상 false) */
  isDesktopSimActive: boolean;
  /** 실제 적용할 시뮬레이터 모드 (실기기에서는 항상 'wide' = 기기 실제 화면 크기에 100% 반응) */
  effectiveSimMode: SimMode;
  /** 현재 브루잉 화면을 펼침(2단계 동시 표시) 레이아웃으로 렌더링할지 여부 */
  isUnfoldedLayout: boolean;
}

export function useFoldViewport(simMode: SimMode): FoldViewportState {
  const [viewportWidth, setViewportWidth] = useState<number>(() => readLiveViewportWidth());
  const [isHandheld, setIsHandheld] = useState<boolean>(() => detectHandheldDevice());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;
    const settleTimers: number[] = [];

    const syncMetrics = () => {
      const nextW = readLiveViewportWidth();
      const nextHandheld = detectHandheldDevice();
      setViewportWidth((prev) => (prev === nextW ? prev : nextW));
      setIsHandheld((prev) => (prev === nextHandheld ? prev : nextHandheld));
    };

    // 갤럭시 폴드 물리 힌지 개폐(App Continuity) 시 안드로이드 WebView/Chrome 뷰포트가
    // 수십~수백 ms 뒤에 최종 갱신되는 경우까지 놓치지 않도록 즉시 + 지연 재측정 수행
    const handleTransition = () => {
      syncMetrics();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncMetrics);
      while (settleTimers.length > 0) {
        const id = settleTimers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
      settleTimers.push(window.setTimeout(syncMetrics, 120));
      settleTimers.push(window.setTimeout(syncMetrics, 320));
    };

    syncMetrics();

    const mqUnfolded = window.matchMedia(`(min-width: ${FOLD_UNFOLDED_MIN_PX}px)`);
    const mqDesktop = window.matchMedia(`(min-width: ${DESKTOP_SIM_MIN_PX}px)`);

    window.addEventListener('resize', handleTransition);
    window.addEventListener('orientationchange', handleTransition);
    window.addEventListener('pageshow', handleTransition);
    document.addEventListener('visibilitychange', handleTransition);
    window.visualViewport?.addEventListener('resize', handleTransition);
    mqUnfolded.addEventListener('change', handleTransition);
    mqDesktop.addEventListener('change', handleTransition);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.documentElement) {
      ro = new ResizeObserver(() => syncMetrics());
      ro.observe(document.documentElement);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      while (settleTimers.length > 0) {
        const id = settleTimers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
      window.removeEventListener('resize', handleTransition);
      window.removeEventListener('orientationchange', handleTransition);
      window.removeEventListener('pageshow', handleTransition);
      document.removeEventListener('visibilitychange', handleTransition);
      window.visualViewport?.removeEventListener('resize', handleTransition);
      mqUnfolded.removeEventListener('change', handleTransition);
      mqDesktop.removeEventListener('change', handleTransition);
      ro?.disconnect();
    };
  }, []);

  const isDesktopSimActive = !isHandheld && viewportWidth >= DESKTOP_SIM_MIN_PX;
  const effectiveSimMode: SimMode = isDesktopSimActive ? simMode : 'wide';

  const isUnfoldedLayout =
    effectiveSimMode === 'folded'
      ? false
      : effectiveSimMode === 'unfolded'
        ? true
        : viewportWidth >= FOLD_UNFOLDED_MIN_PX;

  return {
    viewportWidth,
    isHandheld,
    isDesktopSimActive,
    effectiveSimMode,
    isUnfoldedLayout
  };
}
