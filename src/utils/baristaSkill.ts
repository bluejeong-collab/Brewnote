import { DEFAULT_BARISTA_SKILL_CONTENT, DEFAULT_BARISTA_SKILL_NAME } from '../data/defaultBaristaSkill';

const SKILL_CONTENT_KEY = 'brewnote_custom_barista_skill_v1';
const SKILL_NAME_KEY = 'brewnote_custom_barista_skill_name_v1';
const SKILL_ENABLED_KEY = 'brewnote_custom_barista_skill_enabled_v1';

export interface BaristaSkillConfig {
  enabled: boolean;
  name: string;
  content: string;
  isCustomized: boolean;
}

export function getBaristaSkillConfig(): BaristaSkillConfig {
  try {
    const savedContent = localStorage.getItem(SKILL_CONTENT_KEY);
    const savedName = localStorage.getItem(SKILL_NAME_KEY);
    const savedEnabled = localStorage.getItem(SKILL_ENABLED_KEY);

    const enabled = savedEnabled === null ? true : savedEnabled === 'true';
    const content = savedContent !== null && savedContent.trim().length > 0 ? savedContent : DEFAULT_BARISTA_SKILL_CONTENT;
    const name = savedName !== null && savedName.trim().length > 0 ? savedName.trim() : DEFAULT_BARISTA_SKILL_NAME;
    const isCustomized = savedContent !== null && savedContent.trim() !== DEFAULT_BARISTA_SKILL_CONTENT.trim();

    return { enabled, name, content, isCustomized };
  } catch {
    return {
      enabled: true,
      name: DEFAULT_BARISTA_SKILL_NAME,
      content: DEFAULT_BARISTA_SKILL_CONTENT,
      isCustomized: false
    };
  }
}

export function saveBaristaSkillConfig(next: { enabled: boolean; name: string; content: string }): BaristaSkillConfig {
  const cleanName = next.name.trim() || DEFAULT_BARISTA_SKILL_NAME;
  const cleanContent = next.content.trim() || DEFAULT_BARISTA_SKILL_CONTENT;
  try {
    localStorage.setItem(SKILL_ENABLED_KEY, String(next.enabled));
    localStorage.setItem(SKILL_NAME_KEY, cleanName);
    localStorage.setItem(SKILL_CONTENT_KEY, cleanContent);
  } catch {
    // Ignore storage quota errors
  }
  return getBaristaSkillConfig();
}

export function resetBaristaSkillToDefault(): BaristaSkillConfig {
  try {
    localStorage.removeItem(SKILL_CONTENT_KEY);
    localStorage.removeItem(SKILL_NAME_KEY);
    localStorage.setItem(SKILL_ENABLED_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
  return getBaristaSkillConfig();
}
