import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ExportDialog from '../components/Toolbar/ExportDialog';
import useFlowStore from '../store/flowStore';
import useUiStore from '../store/uiStore';
import { setLocale } from '../i18n';
import type { FlowDocument } from '../types/flow';

/**
 * Диалог «Проверить и экспортировать»:
 * демо-флоу UM-13 (inject из исповедальни) содержит намеренных
 * блоков-сирот. Без подсказки «2 ошибки» при первом заходе читаются
 * как «я что-то сломал» — диалог обязан объяснить учебный характер.
 */

const UM13_DEMO: FlowDocument = {
    schemaVersion: '1.0',
    name: 'um-13',
    version: '13.0.13',
    description: 'UM-13 demo',
    platforms: ['telegram'],
    database: { type: 'file', config: {} },
    mode: 'prod',
    isLocalStorage: true,
    fallback: { text: 'UM-13: я вас не понял' },
    welcome: { text: '', buttons: [] },
    helpText: { text: '' },
    variables: {},
    nodes: [
        // связанная цепочка (валидна)…
        {
            type: 'command',
            id: 'welcome',
            name: 'welcome',
            slots: [],
            isPattern: false,
            role: 'welcome',
            response: { text: 'Привет', buttons: [], sounds: [] },
        },
        { type: 'end', id: 'end_um13' },
        // …и намеренный блок-сирота как в реальном демо
        {
            type: 'command',
            id: 'orphan',
            name: 'command',
            slots: [],
            isPattern: false,
            response: { text: '', buttons: [], sounds: [] },
        },
    ],
    edges: [{ from: 'welcome', to: 'end_um13', type: 'next' }],
} as unknown as FlowDocument;

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

beforeEach(() => {
    useUiStore.setState({ exportDialogOpen: true, selectedNodeId: null });
    useFlowStore.getState().clearHistory();
    setLocale('ru');
    localStorage.clear();
});

describe('ExportDialog: подсказка про учебное демо', () => {
    it('демо um-13 с ошибками показывает пояснение «учебный пример»', () => {
        useFlowStore.getState().fromJSON(UM13_DEMO);
        render(<ExportDialog />);
        expect(screen.getByText(/учебный пример/i)).toBeInTheDocument();
    });

    it('обычный проект с ошибками НЕ показывает демо-подсказку', () => {
        useFlowStore.getState().fromJSON({ ...UM13_DEMO, name: 'my-shop-bot' });
        render(<ExportDialog />);
        expect(screen.queryByText(/учебный пример/i)).not.toBeInTheDocument();
    });

    it('демо um-13 без ошибок не показывает подсказку (нечего объяснять)', () => {
        useFlowStore.getState().fromJSON({
            ...UM13_DEMO,
            nodes: UM13_DEMO.nodes.filter((n) => n.id !== 'orphan'),
        } as FlowDocument);
        render(<ExportDialog />);
        expect(screen.queryByText(/учебный пример/i)).not.toBeInTheDocument();
    });
});

describe('ExportDialog: имя файла', () => {
    it.each(['ru', 'en'] as const)(
        'скачивает файл с именем из кнопки и CLI-команды (%s)',
        (locale) => {
            setLocale(locale);
            useFlowStore.getState().fromJSON({
                ...UM13_DEMO,
                name: 'My pizza bot!',
                nodes: UM13_DEMO.nodes.filter((n) => n.id !== 'orphan'),
            });
            const createUrl = vi.fn(() => 'blob:flow');
            const revokeUrl = vi.fn();
            vi.stubGlobal(
                'URL',
                Object.assign(class extends URL {}, {
                    createObjectURL: createUrl,
                    revokeObjectURL: revokeUrl,
                }),
            );
            const downloads: string[] = [];
            vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
                this: HTMLAnchorElement,
            ) {
                downloads.push(this.download);
            });
            render(<ExportDialog />);
            const button = screen.getByRole('button', { name: /My_pizza_bot_\.json/ });
            expect(
                screen.getByText('npx umbot create from-flow My_pizza_bot_.json --output ./my-bot'),
            ).toBeInTheDocument();
            fireEvent.click(button);
            expect(downloads).toEqual(['My_pizza_bot_.json']);
            expect(createUrl).toHaveBeenCalledOnce();
            expect(revokeUrl).toHaveBeenCalledWith('blob:flow');
        },
    );
});
