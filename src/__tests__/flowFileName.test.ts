import { describe, expect, it } from 'vitest';
import { getFlowFileName } from '../utils/flowFileName';

describe('getFlowFileName', () => {
    it.each([
        ['', 'flow.json'],
        ['pizza-bot_2', 'pizza-bot_2.json'],
        ['My pizza bot!', 'My_pizza_bot_.json'],
        ['магазин', '_.json'],
        ['../bot;$(echo x)', '_bot_echo_x_.json'],
    ])('преобразует %j в имя без shell-метасимволов', (name, expected) => {
        expect(getFlowFileName(name)).toBe(expected);
    });
});
