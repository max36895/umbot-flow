import type {
    ActionBlock,
    CommandNodeData,
    ConditionNodeData,
    ConditionOperator,
    FlowButton,
    FlowDocument,
    FlowEdge,
    FlowNodeData,
} from '../types/flow';
import { DEFAULT_METADATA } from '../types/flow';
import { getLocale, type Locale } from '../i18n';

/**
 * Стартовые шаблоны-сценарии для /app?demo=<slug>.
 * Каждый — честный FlowDocument: валиден по схеме, проходится в превью
 * и экспортируется в CLI (`umbot create from-flow`) с тем же поведением.
 *
 * Модель umbot: вопрос задаёт блок ПЕРЕД шагом, шаг сохраняет ответ;
 * кнопка без цели отправляет свой текст, кнопка с targetNodeId сразу
 * выполняет блок-цель; «Условие» ветвит по переменной; HTTP — в «Действии».
 */

export type DemoSlug = 'anketa' | 'quiz' | 'faq';

function isDemoSlug(value: string | null | undefined): value is DemoSlug {
    return value === 'anketa' || value === 'quiz' || value === 'faq';
}

/** Достаёт slug шаблона из query-строки. Неизвестный/пустой ?demo= → null. */
export function parseDemoSlug(search: string): DemoSlug | null {
    const raw = new URLSearchParams(search).get('demo')?.trim().toLowerCase() ?? '';
    return isDemoSlug(raw) ? raw : null;
}

type Text = (ru: string, en: string) => string;

const button = (title: string, targetNodeId?: string): FlowButton => ({
    title,
    type: 'action',
    ...(targetNodeId ? { targetNodeId } : {}),
});

const nextEdge = (from: string, to: string): FlowEdge => ({ from, to, type: 'next' });
const trueEdge = (from: string, to: string): FlowEdge => ({
    from,
    to,
    type: 'branch_true',
});
const falseEdge = (from: string, to: string): FlowEdge => ({
    from,
    to,
    type: 'branch_false',
});

function commandNode(
    id: string,
    text: string,
    buttons: FlowButton[],
    extra: Partial<Pick<CommandNodeData, 'slots' | 'role'>> = {},
): FlowNodeData {
    return {
        type: 'command',
        id,
        name: id,
        slots: extra.slots ?? [],
        isPattern: false,
        response: { text, buttons, sounds: [] },
        ...(extra.role ? { role: extra.role } : {}),
    };
}

function responseNode(
    id: string,
    text: string,
    extra: { buttons?: FlowButton[]; isEnd?: boolean } = {},
): FlowNodeData {
    return {
        type: 'response',
        id,
        name: id,
        response: {
            text,
            buttons: extra.buttons ?? [],
            sounds: [],
            ...(extra.isEnd ? { isEnd: true } : {}),
        },
    };
}

function stepNode(
    id: string,
    saveTo: string,
    text: string,
    extra: { saveAs?: 'original' | 'lowercase'; varComment?: string } = {},
): FlowNodeData {
    return {
        type: 'step',
        id,
        name: id,
        prompt: { text, buttons: [] },
        saveTo,
        saveAs: extra.saveAs ?? 'original',
        ...(extra.varComment ? { varComment: extra.varComment } : {}),
    };
}

function conditionNode(
    id: string,
    variable: string,
    operator: ConditionOperator,
    value: string,
): FlowNodeData {
    const node: ConditionNodeData = { type: 'condition', id, name: id, variable, operator, value };
    return node;
}

function actionNode(id: string, actions: ActionBlock[]): FlowNodeData {
    return { type: 'action', id, name: id, actions, text: '', buttons: [] };
}

function meta(
    name: string,
    description: string,
    fallback: string,
): Omit<FlowDocument, 'nodes' | 'edges'> {
    return {
        ...DEFAULT_METADATA,
        name,
        description,
        fallback: { text: fallback },
        welcome: { text: '', buttons: [] },
        helpText: { text: '' },
    };
}

/** Анкета записи: услуга → имя → телефон → проверка → HTTP в CRM → подтверждение. */
function buildAnketa(t: Text, isRu: boolean): FlowDocument {
    const services = isRu
        ? ['Стрижка', 'Маникюр', 'Окрашивание']
        : ['Haircut', 'Manicure', 'Coloring'];
    return {
        ...meta(
            'anketa-bot',
            t(
                'Шаблон: запись клиентов — услуга, имя, телефон и заявка в CRM',
                'Template: booking form — service, name, phone and a CRM request',
            ),
            t(
                'Не понял ответ. Напишите «записаться», чтобы начать запись.',
                'Didn’t understand. Type “book” to start a booking.',
            ),
        ),
        nodes: [
            commandNode(
                'welcome',
                t(
                    'Здравствуйте! Я помогу записаться на услугу. Нажмите «Записаться».',
                    'Hello! I can help you book a service. Press “Book”.',
                ),
                [button(t('Записаться', 'Book'))],
                {
                    role: 'welcome',
                    slots: isRu ? ['привет', 'здравствуйте'] : ['hello', 'hi'],
                },
            ),
            commandNode(
                'book',
                t('На какую услугу хотите записаться?', 'Which service would you like to book?'),
                services.map((s) => button(s)),
                { slots: isRu ? ['записаться', 'запись'] : ['book', 'booking'] },
            ),
            stepNode(
                'ask_service',
                'service',
                t('Отлично, {{service}}! Как вас зовут?', 'Great, {{service}}! What is your name?'),
                { varComment: t('Выбранная услуга', 'Selected service') },
            ),
            stepNode(
                'ask_name',
                'userName',
                t(
                    'Приятно познакомиться, {{userName}}! Укажите номер телефона для связи.',
                    'Nice to meet you, {{userName}}! Please share your phone number.',
                ),
                { varComment: t('Имя клиента', 'Customer name') },
            ),
            stepNode('ask_phone', 'phone', '', {
                varComment: t('Телефон клиента', 'Customer phone'),
            }),
            conditionNode('check_phone', 'phone', 'isNotEmpty', ''),
            actionNode('send_crm', [
                {
                    type: 'http_request',
                    method: 'POST',
                    url: 'https://api.example.com/crm/leads',
                    headers: '{"Content-Type":"application/json"}',
                    body: '{"service":"{{service}}","name":"{{userName}}","phone":"{{phone}}"}',
                    saveResponseTo: 'crmResponse',
                },
            ]),
            responseNode(
                'confirm',
                t(
                    'Готово, {{userName}}! Вы записаны на «{{service}}». Номер для связи: {{phone}}.',
                    'Done, {{userName}}! Your booking for “{{service}}” is confirmed. Contact number: {{phone}}.',
                ),
                { isEnd: true },
            ),
            responseNode(
                'retry_phone',
                t(
                    'Похоже, номер не указан. Напишите телефон ещё раз.',
                    'It looks like the phone number is empty. Please enter it again.',
                ),
            ),
        ],
        edges: [
            nextEdge('book', 'ask_service'),
            nextEdge('ask_service', 'ask_name'),
            nextEdge('ask_name', 'ask_phone'),
            nextEdge('ask_phone', 'check_phone'),
            trueEdge('check_phone', 'send_crm'),
            falseEdge('check_phone', 'retry_phone'),
            nextEdge('send_crm', 'confirm'),
            nextEdge('retry_phone', 'ask_phone'),
        ],
    };
}

/** Квиз с ветвлением: первый ответ выбирает вторую ветку вопросов, затем результат. */
function buildQuiz(t: Text, isRu: boolean): FlowDocument {
    const sea = t('У моря', 'By the sea');
    const mountains = t('В горах', 'In the mountains');
    const beach = t('Пляж', 'Beach');
    const active = t('Активный отдых', 'Active holiday');
    const hiking = t('Походы', 'Hiking');
    const spa = t('Тишина и спа', 'Quiet spa');
    const restart = t('Пройти ещё раз', 'Try again');
    const lower = (value: string) => value.toLowerCase();
    const resultButtons = [button(restart, 'start')];

    return {
        ...meta(
            'quiz-bot',
            t(
                'Шаблон: квиз с ветвлением — вопросы зависят от выбранных ответов',
                'Template: branching quiz — questions depend on the chosen answers',
            ),
            t(
                'Не понял ответ. Нажмите «Начать», чтобы пройти квиз заново.',
                'Didn’t understand. Press “Start” to retake the quiz.',
            ),
        ),
        nodes: [
            commandNode(
                'welcome',
                t(
                    'Привет! Это мини-квиз: узнаем, какой отдых вам подойдёт. Нажмите «Начать».',
                    'Hi! This is a mini quiz: let’s find the holiday that suits you. Press “Start”.',
                ),
                [button(t('Начать', 'Start'))],
                {
                    role: 'welcome',
                    slots: isRu ? ['привет', 'здравствуйте'] : ['hello', 'hi'],
                },
            ),
            commandNode(
                'start',
                t(
                    'Вопрос 1 из 2: Где вам комфортнее отдыхать?',
                    'Question 1 of 2: Where do you prefer to relax?',
                ),
                [button(sea), button(mountains)],
                { slots: isRu ? ['начать', 'квиз', 'старт'] : ['start', 'quiz'] },
            ),
            stepNode('q1', 'q1', '', { saveAs: 'lowercase' }),
            conditionNode('check_q1_sea', 'q1', 'eq', lower(sea)),
            responseNode(
                'ask_sea',
                t(
                    'Вопрос 2 из 2: Что предпочитаете у моря?',
                    'Question 2 of 2: What do you prefer by the sea?',
                ),
                { buttons: [button(beach), button(active)] },
            ),
            stepNode('q2_sea', 'q2', '', { saveAs: 'lowercase' }),
            conditionNode('check_sea_beach', 'q2', 'eq', lower(beach)),
            responseNode(
                'result_beach',
                t(
                    'Вам подойдёт спокойный пляжный отпуск: море, книга и никаких будильников.',
                    'A calm beach holiday suits you: sea, a book and no alarms.',
                ),
                { buttons: resultButtons },
            ),
            responseNode(
                'result_active',
                t(
                    'Вам по душе активный отдых: сёрфинг, дайвинг и прогулки по побережью.',
                    'You are into active holidays: surfing, diving and coastal walks.',
                ),
                { buttons: resultButtons },
            ),
            responseNode(
                'ask_mountains',
                t(
                    'Вопрос 2 из 2: Что вам ближе в горах?',
                    'Question 2 of 2: What do you prefer in the mountains?',
                ),
                { buttons: [button(hiking), button(spa)] },
            ),
            stepNode('q2_mountains', 'q2', '', { saveAs: 'lowercase' }),
            conditionNode('check_mountain_hiking', 'q2', 'eq', lower(hiking)),
            responseNode(
                'result_hiking',
                t(
                    'Вам подойдут походы с палатками, перевалы и виды, ради которых стоит подняться.',
                    'Hiking with a tent, mountain passes and views worth the climb suit you.',
                ),
                { buttons: resultButtons },
            ),
            responseNode(
                'result_spa',
                t(
                    'Вам подойдёт уютный спа-отель в горах: тишина, массаж и вид из окна.',
                    'A cosy mountain spa hotel suits you: silence, massage and a room with a view.',
                ),
                { buttons: resultButtons },
            ),
        ],
        edges: [
            nextEdge('start', 'q1'),
            nextEdge('q1', 'check_q1_sea'),
            trueEdge('check_q1_sea', 'ask_sea'),
            falseEdge('check_q1_sea', 'ask_mountains'),
            nextEdge('ask_sea', 'q2_sea'),
            nextEdge('q2_sea', 'check_sea_beach'),
            trueEdge('check_sea_beach', 'result_beach'),
            falseEdge('check_sea_beach', 'result_active'),
            nextEdge('ask_mountains', 'q2_mountains'),
            nextEdge('q2_mountains', 'check_mountain_hiking'),
            trueEdge('check_mountain_hiking', 'result_hiking'),
            falseEdge('check_mountain_hiking', 'result_spa'),
        ],
    };
}

/** FAQ-бот поддержки: помощь с разделами, ответы по темам и fallback. */
function buildFaq(t: Text, isRu: boolean): FlowDocument {
    const helpTitle = t('Помощь', 'Help');
    const topics = [
        {
            id: 'faq_delivery',
            title: t('Доставка', 'Delivery'),
            slots: isRu ? ['доставка', 'сроки доставки'] : ['delivery', 'shipping'],
            text: t(
                'Доставка по России занимает 2–5 рабочих дней, по Москве и Санкт-Петербургу — 1–2 дня. Курьер привезёт заказ в удобный интервал.',
                'Delivery within Russia takes 2–5 business days, 1–2 days in major cities. The courier will bring the order at a convenient time slot.',
            ),
        },
        {
            id: 'faq_payment',
            title: t('Оплата', 'Payment'),
            slots: isRu ? ['оплата', 'как оплатить'] : ['payment', 'how to pay'],
            text: t(
                'Оплатить заказ можно картой онлайн, по счёту для юрлиц или наличными курьеру при получении.',
                'You can pay online by card, by invoice for companies, or in cash to the courier on delivery.',
            ),
        },
        {
            id: 'faq_return',
            title: t('Возврат', 'Return'),
            slots: isRu ? ['возврат', 'вернуть товар'] : ['return', 'refund'],
            text: t(
                'Вернуть товар можно в течение 14 дней после получения — напишите на support@example.com и укажите номер заказа.',
                'You can return an item within 14 days after delivery — email support@example.com and include your order number.',
            ),
        },
    ];

    return {
        ...meta(
            'faq-bot',
            t(
                'Шаблон: FAQ-бот поддержки — разделы, ответы и fallback',
                'Template: support FAQ bot — topics, answers and fallback',
            ),
            t(
                'Не понял вопрос. Напишите «помощь» — покажу разделы, или напишите на support@example.com.',
                'Didn’t understand. Type “help” to see the topics or email support@example.com.',
            ),
        ),
        nodes: [
            commandNode(
                'welcome',
                t(
                    'Здравствуйте! Я бот поддержки. Напишите «помощь», чтобы увидеть разделы.',
                    'Hello! I’m a support bot. Type “help” to see the topics.',
                ),
                [button(helpTitle)],
                {
                    role: 'welcome',
                    slots: isRu ? ['привет', 'здравствуйте'] : ['hello', 'hi'],
                },
            ),
            commandNode(
                'help',
                t('Выберите тему:', 'Choose a topic:'),
                topics.map((x) => button(x.title)),
                {
                    role: 'help',
                    slots: isRu ? ['помощь', 'что ты умеешь'] : ['help', 'what can you do'],
                },
            ),
            ...topics.map((topic): FlowNodeData =>
                commandNode(topic.id, topic.text, [button(helpTitle)], { slots: topic.slots }),
            ),
            commandNode(
                'fallback',
                t(
                    'Не понял вопрос. Напишите «помощь» — покажу разделы, или напишите на support@example.com.',
                    'Didn’t understand. Type “help” to see the topics or email support@example.com.',
                ),
                [button(helpTitle)],
                { role: 'fallback' },
            ),
        ],
        edges: [],
    };
}

export function buildDemoDocument(slug: DemoSlug, locale: Locale = getLocale()): FlowDocument {
    const isRu = locale === 'ru';
    const t: Text = (ru, en) => (isRu ? ru : en);
    switch (slug) {
        case 'anketa':
            return buildAnketa(t, isRu);
        case 'quiz':
            return buildQuiz(t, isRu);
        case 'faq':
            return buildFaq(t, isRu);
    }
}
