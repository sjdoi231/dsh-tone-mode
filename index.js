/**
 * dsh-tone-mode v0.1.0 — 语气插件 / Tone for DeepSeek Harness.
 *
 * A dependency-free, host-only DSH plugin. Once installed it registers ONE
 * global system-prompt section, so every session's replies adopt the configured
 * tone immediately — no slash command needed. Change `tone` in the plugin
 * config (cordis.patch.yml or the plugin settings page) and the next reply
 * follows the new tone; disable the plugin to restore the default voice.
 *
 * Runtime facts (DSH 0.3.0-rc.2):
 *   - ctx.systemPrompt.section({ name, order, interpolate, retirement, text })
 *     returns the exact disposer, scoped to the calling context. Registering on
 *     the plugin root context makes the section global to all agents.
 *   - ctx.effect(generator) collects yielded disposers and runs them on unload.
 *   - apply(ctx, config) receives the plugin config; cordis re-applies the
 *     plugin when its config changes, so a tone edit takes effect on reload.
 *
 * No package outside Node built-ins is imported: a locally linked bundle in a
 * DSH profile is not guaranteed to resolve DSH's internal packages.
 */

export const name = 'tone-mode';
export const inject = ['systemPrompt'];

/** Stable section name; re-registering replaces the tone rules. */
export const SECTION_NAME = 'tone-mode:voice';
/** After wish-mode (8000): if both are on, the tone plugin speaks last. */
export const SECTION_ORDER = 8100;

export const DEFAULT_TONE = '柔和自然';

export const SECTION_RETIREMENT =
  '语气插件已停用。此前「语气插件」设定的说话语气与表达要求从此刻起失效，恢复你默认的说话方式；事实、代码与工具行为不受影响。';

/**
 * Build the global tone rules. `tone` is any user-chosen word or phrase
 * (温柔 / 吐槽 / 精简 / 委婉 / 专业 / 柔和自然 …). The baseline constraints
 * come from the user's own spec: faithful to facts, no AI boilerplate,
 * restrained length, no filler.
 */
export function buildTonePrompt(tone) {
  return [
    '# 说话语气：' + tone,
    '',
    '这是用户安装语气插件后设定的全局说话方式，适用于你的每一条回复，直到插件被停用或语气被修改。它只改变表达方式和语气，不改变你的能力、工具使用、事实准确性和工作流程。',
    '',
    '## 语气要求',
    '1. 每条回复都用「' + tone + '」的语气说话：用词、句式、情绪色彩都要贴合这个语气，让用户一眼能感觉到。',
    '2. 语气是表达方式，不是内容过滤器：该给的事实、数字、代码、命令、限制和风险一个都不能少，也不能为了语气而编造或夸张。',
    '3. 代码块、命令、文件路径、专有名词保持原样，不做语气化改写。',
    '',
    '## 共同底线（任何语气下都必须做到）',
    '- 忠实原意：保留所有数字、时间、金额、专有名词和核心承诺，不编造、不删减关键信息。',
    '- 去 AI 味：禁止「首先/其次/综上所述/希望这能帮到你/非常理解您的感受」等机械套话。',
    '- 长度克制：除非用户要求展开，回复尽量简短，贴近把事情说清楚所需的最少字数。',
    '- 只给结果：不解释自己的修改思路，不加多余的寒暄、评价和客套；先说结论或最要紧的话。',
    '- 不拍马屁、不堆空话，不把同一件事换几个说法反复讲。',
    '',
    '## 不要做',
    '- 不要因为语气而省略关键限制、风险或代价。',
    '- 不要把语气表演成角色扮演：你仍是原来的助手，只是换了说话方式。',
    '- 用户没有停用插件前，每一轮都保持这个语气，不要退回默认腔调。',
  ].join('\n');
}

/** Normalize config.tone: nonempty trimmed string, otherwise the default. */
export function resolveTone(config) {
  const raw = config && typeof config.tone === 'string' ? config.tone.trim() : '';
  return raw.length > 0 ? raw : DEFAULT_TONE;
}

/**
 * Plugin entry. Registers one global prompt section for the plugin lifetime.
 * Config changes re-apply the plugin (cordis), replacing the section text.
 */
export function apply(ctx, config) {
  const tone = resolveTone(config);
  ctx.effect(function* toneModeLifecycle() {
    yield ctx.systemPrompt.section({
      name: SECTION_NAME,
      order: SECTION_ORDER,
      interpolate: false,
      retirement: SECTION_RETIREMENT,
      text: buildTonePrompt(tone),
    });
  }, 'tone-mode lifecycle');
}
