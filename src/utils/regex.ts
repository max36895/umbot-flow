/**
 * Global regex constants for the Flow.
 * Created once, reused across all files for better performance.
 */

// === Template variable patterns ===

/** Matches {{variable}} template syntax (включая dotted-имена user.name, как в CLI) */
export const TEMPLATE_VAR_REGEX = /\{\{([\w.]+)\}\}/g;

// === ChatPreview patterns ===

// Согласие/отказ — ровно те же паттерны, что Text.isSayTrue/isSayFalse в umbot 3.2.0:
// превью обязано отвечать как сгенерированный бот. Ключевое слово — отдельное слово
// («да», но не «когда»/«абракадабра»); «ок», «ага», «хорошо» согласием в umbot не считаются.
// Отрицание перед согласием («не согласен») или после «конечно» («конечно нет»,
// «конечно не дам») подтверждением не считается.
const WORD_START = '(?<![a-zа-яё0-9_])';
const WORD_END = '(?![a-zа-яё0-9_])';

/** Согласие пользователя (Text.isSayTrue umbot) */
export const IS_SAY_TRUE_REGEX = new RegExp(
    `${WORD_START}(?:да|конечно)${WORD_END}` +
        `(?!\\s+не(?:т)?${WORD_END})` +
        `|(?<!не\\s)${WORD_START}(?:соглас|подтвер)`,
    'iu',
);

/** Отказ пользователя (Text.isSayFalse umbot) */
export const IS_SAY_FALSE_REGEX = new RegExp(`${WORD_START}(?:нет|неа|не)${WORD_END}`, 'iu');

/** Нормализация как Text.normalizeSayText: пунктуация и лишние пробелы не меняют смысл. */
export function normalizeSayText(text: string): string {
    return text
        .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Согласие пользователя — как Text.isSayTrue (umbot 3.2.0). */
export function isSayTrue(text: string): boolean {
    const normalized = text ? normalizeSayText(text) : '';
    return normalized ? IS_SAY_TRUE_REGEX.test(normalized) : false;
}

/** Отказ пользователя — как Text.isSayFalse (umbot 3.2.0). */
export function isSayFalse(text: string): boolean {
    const normalized = text ? normalizeSayText(text) : '';
    return normalized ? IS_SAY_FALSE_REGEX.test(normalized) : false;
}

/**
 * Ссылка — как Text.isUrl umbot: схема http(s):// без учёта регистра,
 * строка должна разбираться как URL.
 */
export function isUrl(text: string): boolean {
    if (!/^https?:\/\//i.test(text)) return false;
    try {
        new URL(text);
        return true;
    } catch {
        return false;
    }
}

// === Validator patterns ===

/** Validates JS identifier (letter/$/_ + letters/digits/$/_, cannot start with digit) */
export const JS_IDENTIFIER_REGEX = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

// === Template generator patterns ===

/** Characters that need escaping in regex */
export const REGEX_ESCAPE_CHARS = /[.*+?^${}()|[\]\\]/g;

/** Matches non-Unicode letters/numbers (for sanitizeIdentifier) */
export const NON_UNICODE_CHARS = /[^\p{L}\p{N}_$]/gu;

/** Matches leading digit (for sanitizeIdentifier prefix) */
export const LEADING_DIGIT_REGEX = /^(\p{N})/u;

// === Package name patterns ===

/** Matches non-alphanumeric characters except hyphens */
export const NON_ALPHANUMERIC_HYPHEN = /[^a-z0-9-]/gi;

/** Matches multiple consecutive hyphens */
export const MULTIPLE_HYPHENS = /-+/g;

/** Matches leading/trailing hyphens */
export const LEADING_TRAILING_HYPHENS = /^-+|-+$/g;
