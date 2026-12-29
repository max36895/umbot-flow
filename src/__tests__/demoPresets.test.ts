import { describe, it, expect, beforeEach } from 'vitest';
import { buildDemoDocument, parseDemoSlug, type DemoSlug } from '../utils/demoPresets';
import { validate, getFlowWarnings } from '../utils/validator';
import { startDialog, sendInput, type DialogState, type TurnResult } from '../utils/previewEngine';
import { setLocale, type Locale } from '../i18n';
import type { CommandNodeData } from '../types/flow';

function play(
    doc: ReturnType<typeof buildDemoDocument>,
    inputs: string[],
): { start: TurnResult; turns: TurnResult[] } {
    const start = startDialog(doc);
    let state: DialogState = start.state;
    const turns: TurnResult[] = [];
    for (const input of inputs) {
        const turn = sendInput(doc, state, input);
        turns.push(turn);
        state = turn.state;
    }
    return { start, turns };
}

describe('parseDemoSlug: ?demo=', () => {
    it('распознаёт известные slug без учёта регистра и среди других параметров', () => {
        expect(parseDemoSlug('?demo=anketa')).toBe('anketa');
        expect(parseDemoSlug('?demo=QUIZ')).toBe('quiz');
        expect(parseDemoSlug('foo=1&demo=faq&bar=2')).toBe('faq');
        expect(parseDemoSlug('demo=anketa')).toBe('anketa');
    });

    it('неизвестный или пустой slug игнорируется', () => {
        expect(parseDemoSlug('')).toBeNull();
        expect(parseDemoSlug('?foo=bar')).toBeNull();
        expect(parseDemoSlug('?demo=')).toBeNull();
        expect(parseDemoSlug('?demo=unknown')).toBeNull();
        expect(parseDemoSlug('?demo=anketa2')).toBeNull();
    });
});

describe('demoPresets: валидность документов', () => {
    const slugs: DemoSlug[] = ['anketa', 'quiz', 'faq'];
    const locales: Locale[] = ['ru', 'en'];

    for (const slug of slugs) {
        for (const locale of locales) {
            it(`${slug} (${locale}) проходит validate() и не даёт предупреждений`, () => {
                const doc = buildDemoDocument(slug, locale);
                expect(validate(doc)).toEqual([]);
                expect(getFlowWarnings(doc)).toEqual([]);
                expect(doc.name).toBe(`${slug}-bot`);
            });
        }
    }

    it('тексты локализованы: RU с кириллицей, EN без неё', () => {
        for (const slug of slugs) {
            expect(buildDemoDocument(slug, 'ru').description).toMatch(/[а-яё]/i);
            expect(buildDemoDocument(slug, 'en').description).not.toMatch(/[а-яё]/i);
        }
    });

    it('anketa сохраняет service, userName и phone', () => {
        const doc = buildDemoDocument('anketa', 'ru');
        const saveTos = doc.nodes
            .filter((n) => n.type === 'step')
            .map((n) => (n as { saveTo?: string }).saveTo);
        expect(saveTos).toEqual(expect.arrayContaining(['service', 'userName', 'phone']));
    });

    it('quiz ветвит вопросы условиями, faq содержит help и fallback', () => {
        const quiz = buildDemoDocument('quiz', 'ru');
        const conditions = quiz.nodes.filter((n) => n.type === 'condition');
        expect(conditions.length).toBeGreaterThanOrEqual(3);
        for (const cond of conditions) {
            const branches = quiz.edges.filter((e) => e.from === cond.id).map((e) => e.type);
            expect(branches).toEqual(expect.arrayContaining(['branch_true', 'branch_false']));
        }

        const faq = buildDemoDocument('faq', 'ru');
        const roles = faq.nodes
            .filter((n) => n.type === 'command')
            .map((n) => (n as CommandNodeData).role);
        expect(roles).toEqual(expect.arrayContaining(['help', 'fallback']));
    });
});

describe('demoPresets в превью: anketa', () => {
    beforeEach(() => setLocale('ru'));

    it('услуга → имя → телефон → подтверждение', () => {
        const doc = buildDemoDocument('anketa', 'ru');
        const { start, turns } = play(doc, ['Записаться', 'Стрижка', 'Иван', '+7 999 123-45-67']);
        expect(start.reply?.text).toContain('Здравствуйте');
        expect(start.reply?.buttons?.map((b) => b.title)).toContain('Записаться');

        const [book, service, name, phone] = turns as [
            TurnResult,
            TurnResult,
            TurnResult,
            TurnResult,
        ];
        expect(book.reply?.text).toContain('На какую услугу');
        expect(book.state.waitStep).toBe('ask_service');
        expect(service.reply?.text).toContain('Как вас зовут');
        expect(service.state.vars.service).toBe('Стрижка');
        expect(service.state.waitStep).toBe('ask_name');
        expect(name.reply?.text).toContain('телефон');
        expect(name.state.vars.userName).toBe('Иван');
        expect(name.state.waitStep).toBe('ask_phone');

        expect(phone.reply?.text).toContain('имитация HTTP POST');
        expect(phone.reply?.text).toContain('Готово, Иван!');
        expect(phone.reply?.text).toContain('«Стрижка»');
        expect(phone.reply?.text).toContain('+7 999 123-45-67');
        expect(phone.state.vars.phone).toBe('+7 999 123-45-67');
        expect(phone.state.vars.crmResponse).toBeTruthy();
        expect(phone.state.waitStep).toBeNull();
    });

    it('пустой телефон: условие возвращает к шагу телефона', () => {
        const doc = buildDemoDocument('anketa', 'ru');
        const { turns } = play(doc, ['Записаться', 'Стрижка', 'Иван', '']);
        const retry = turns[3]!;
        expect(retry.reply?.text).toContain('номер не указан');
        expect(retry.state.waitStep).toBe('ask_phone');
    });

    it('английская версия проходит тот же сценарий', () => {
        setLocale('en');
        const doc = buildDemoDocument('anketa', 'en');
        const { start, turns } = play(doc, ['Book', 'Haircut', 'Alex', '+1 555 0100']);
        expect(start.reply?.text).toContain('Hello');
        expect(turns[0]!.reply?.text).toContain('Which service');
        expect(turns[1]!.state.vars.service).toBe('Haircut');
        expect(turns[3]!.reply?.text).toContain('Alex');
        expect(turns[3]!.reply?.text).toContain('Haircut');
    });
});

describe('demoPresets в превью: quiz', () => {
    beforeEach(() => setLocale('ru'));

    it('ветка «у моря» → вопрос про море → результат', () => {
        const doc = buildDemoDocument('quiz', 'ru');
        const { start, turns } = play(doc, ['Начать', 'У моря', 'Пляж']);
        expect(start.reply?.text).toContain('Привет');
        expect(turns[0]!.reply?.text).toContain('Вопрос 1 из 2');
        expect(turns[0]!.state.waitStep).toBe('q1');

        expect(turns[1]!.reply?.text).toContain('Что предпочитаете у моря');
        expect(turns[1]!.reply?.buttons?.map((b) => b.title)).toEqual(['Пляж', 'Активный отдых']);
        expect(turns[1]!.state.vars.q1).toBe('у моря');
        expect(turns[1]!.state.waitStep).toBe('q2_sea');

        expect(turns[2]!.reply?.text).toContain('пляжный отпуск');
        expect(turns[2]!.state.vars.q2).toBe('пляж');
        expect(turns[2]!.state.waitStep).toBeNull();
    });

    it('ветка «в горах» задаёт другой второй вопрос', () => {
        const doc = buildDemoDocument('quiz', 'ru');
        const { turns } = play(doc, ['Начать', 'В горах', 'Походы']);
        expect(turns[1]!.reply?.text).toContain('Что вам ближе в горах');
        expect(turns[1]!.reply?.buttons?.map((b) => b.title)).toEqual(['Походы', 'Тишина и спа']);
        expect(turns[1]!.state.waitStep).toBe('q2_mountains');
        expect(turns[2]!.reply?.text).toContain('походы с палатками');
    });

    it('второй ответ тоже ветвит: «Активный отдых» → другой результат', () => {
        const doc = buildDemoDocument('quiz', 'ru');
        const { turns } = play(doc, ['Начать', 'У моря', 'Активный отдых']);
        expect(turns[2]!.reply?.text).toContain('сёрфинг');
    });

    it('кнопка «Пройти ещё раз» запускает квиз заново', () => {
        const doc = buildDemoDocument('quiz', 'ru');
        const { turns } = play(doc, ['Начать', 'У моря', 'Пляж']);
        const result = turns[2]!;
        const restart = result.reply?.buttons?.find((b) => b.title === 'Пройти ещё раз');
        expect(restart?.target).toBe('start');
        const again = sendInput(doc, result.state, restart!.title, restart!.target);
        expect(again.reply?.text).toContain('Вопрос 1 из 2');
        expect(again.state.waitStep).toBe('q1');
    });
});

describe('demoPresets в превью: faq', () => {
    beforeEach(() => setLocale('ru'));

    it('помощь показывает темы, тема отвечает, неизвестный ввод — fallback', () => {
        const doc = buildDemoDocument('faq', 'ru');
        const { start, turns } = play(doc, ['Помощь', 'Доставка', 'абракадабра']);
        expect(start.reply?.text).toContain('бот поддержки');

        expect(turns[0]!.reply?.text).toContain('Выберите тему');
        expect(turns[0]!.reply?.buttons?.map((b) => b.title)).toEqual([
            'Доставка',
            'Оплата',
            'Возврат',
        ]);

        expect(turns[1]!.reply?.text).toContain('2–5 рабочих дней');
        expect(turns[2]!.reply?.text).toContain('Не понял вопрос');
        expect(turns[2]!.reply?.buttons?.map((b) => b.title)).toEqual(['Помощь']);
    });

    it('кнопка «Помощь» из fallback возвращает к разделам', () => {
        const doc = buildDemoDocument('faq', 'ru');
        const { turns } = play(doc, ['абракадабра']);
        const helpButton = turns[0]!.reply?.buttons?.[0];
        expect(helpButton?.title).toBe('Помощь');
        const next = sendInput(doc, turns[0]!.state, helpButton!.title);
        expect(next.reply?.text).toContain('Выберите тему');
    });

    it('английская версия: help → delivery → fallback', () => {
        setLocale('en');
        const doc = buildDemoDocument('faq', 'en');
        const { start, turns } = play(doc, ['Help', 'Delivery', 'nonsense']);
        expect(start.reply?.text).toContain('support bot');
        expect(turns[0]!.reply?.text).toContain('Choose a topic');
        expect(turns[0]!.reply?.buttons?.map((b) => b.title)).toEqual([
            'Delivery',
            'Payment',
            'Return',
        ]);
        expect(turns[1]!.reply?.text).toContain('business days');
        expect(turns[2]!.reply?.text).toContain('understand');
    });
});
